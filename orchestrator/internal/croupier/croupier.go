// Package croupier is the house orchestrator of Tavern Royale. It keeps the
// roulette table turning: it opens rounds with a commitment, and once a
// round closes it reveals the seed and opens the next one (Advance).
//
// The croupier keeps no state of its own besides the master secret: every
// decision is taken from the realm state, so it can be restarted at any time
// and picks up where it left off.
package croupier

import (
	"context"
	"encoding/hex"
	"fmt"
	"log/slog"
	"regexp"
	"strconv"
	"strings"
	"time"

	"tavern21/orchestrator/fairness"
)

type Config struct {
	Realm           string        // realm package path; with the epoch it scopes the round seeds
	PollInterval    time.Duration // state polling while a countdown runs or a reveal is due
	IdleInterval    time.Duration // state polling while the table waits for a first bet
	MaxBackoff      time.Duration // longest wait after repeated errors
	MinFreeBank     int64         // chips: fund when bank - reserved drops below
	TargetFreeBank  int64         // chips: top the free bank up to this
	LowGNOT         int64         // ugnot: alert when the house balance drops below
	BalanceInterval time.Duration // how often the house GNOT balance is checked
}

func DefaultConfig() Config {
	return Config{
		PollInterval:    2 * time.Second,
		IdleInterval:    5 * time.Second,
		MaxBackoff:      60 * time.Second,
		MinFreeBank:     50_000,
		TargetFreeBank:  200_000,
		LowGNOT:         20_000_000, // 20 GNOT
		BalanceInterval: 10 * time.Minute,
	}
}

type Croupier struct {
	cfg    Config
	chain  Chain
	master []byte
	alert  Alerter
	log    *slog.Logger

	lastBalanceCheck time.Time
	failures         int
	last             *State // latest state read, to pick the next poll interval
}

func New(cfg Config, chain Chain, master []byte, alert Alerter, log *slog.Logger) (*Croupier, error) {
	if len(master) < 32 {
		return nil, fmt.Errorf("master secret must be at least 32 bytes")
	}
	if cfg.Realm == "" {
		return nil, fmt.Errorf("config: Realm (package path) is required")
	}
	if alert == nil {
		alert = NopAlerter{}
	}
	return &Croupier{cfg: cfg, chain: chain, master: master, alert: alert, log: log}, nil
}

// Run loops until ctx is cancelled.
func (c *Croupier) Run(ctx context.Context) error {
	c.log.Info("croupier started", "realm", c.cfg.Realm, "poll", c.cfg.PollInterval, "idle", c.cfg.IdleInterval)
	for {
		err := c.Tick()
		if err != nil {
			c.failures++
			c.log.Error("tick failed", "err", err, "consecutive", c.failures)
			if c.failures == 5 || c.failures%50 == 0 {
				c.alert.Alert("tick-failing", fmt.Sprintf("croupier failing %d times in a row: %v", c.failures, err))
			}
		} else {
			if c.failures >= 5 {
				c.alert.Alert("tick-recovered", "croupier recovered after "+fmt.Sprint(c.failures)+" failures")
			}
			c.failures = 0
		}
		wait := NextDelay(c.cfg, c.last, c.failures, err)
		if err != nil {
			c.log.Info("waiting before the next try", "wait", wait)
		}
		select {
		case <-ctx.Done():
			c.log.Info("croupier stopped")
			return nil
		case <-time.After(wait):
		}
	}
}

var retryAfterRe = regexp.MustCompile(`(?i)retry after (\d+)`)

// RateLimitWait returns how long the RPC asked us to wait, if err is a rate
// limit ("Per-IP rate limit exceeded; retry after 600 seconds").
func RateLimitWait(err error) (time.Duration, bool) {
	if err == nil || !strings.Contains(strings.ToLower(err.Error()), "rate limit") {
		return 0, false
	}
	if m := retryAfterRe.FindStringSubmatch(err.Error()); m != nil {
		if s, convErr := strconv.Atoi(m[1]); convErr == nil {
			return time.Duration(s) * time.Second, true
		}
	}
	return time.Minute, true
}

// NextDelay picks the wait before the next tick:
//   - rate limited: exactly what the RPC asked for;
//   - other errors: exponential backoff from the poll interval up to MaxBackoff;
//   - a countdown running or a reveal due: PollInterval;
//   - an idle table (no bet yet, nothing to reveal): IdleInterval.
func NextDelay(cfg Config, last *State, failures int, err error) time.Duration {
	if wait, ok := RateLimitWait(err); ok {
		return wait
	}
	if err != nil {
		d := cfg.PollInterval
		for i := 1; i < failures && d < cfg.MaxBackoff; i++ {
			d *= 2
		}
		return min(d, cfg.MaxBackoff)
	}
	if last == nil || last.Round == nil {
		return cfg.PollInterval // a round must be opened
	}
	if last.Blackjack != nil && last.Blackjack.Active > 0 {
		return cfg.PollInterval // hands in play: hits and stands need quick cards
	}
	switch r := last.Round; {
	case r.Phase == PhaseClosed, r.Phase == PhaseRevealed, r.Phase == PhaseExpired:
		return cfg.PollInterval
	case r.Phase == PhaseOpen && r.ClosesAt != 0:
		return cfg.PollInterval
	}
	return cfg.IdleInterval
}

// Tick reads the realm state once and performs at most one round action
// (plus bank funding if needed).
func (c *Croupier) Tick() error {
	c.checkBalance()

	s, err := c.chain.State()
	if err != nil {
		return err
	}
	c.last = &s

	if amount := NeedsFunding(s, c.cfg.MinFreeBank, c.cfg.TargetFreeBank); amount > 0 {
		res, err := c.chain.Call("FundBank", fmt.Sprint(amount))
		if err != nil {
			return fmt.Errorf("FundBank: %w", err)
		}
		c.log.Info("bank funded", "amount", amount, "height", res.Height, "gas", res.GasUsed, "fee", res.Fee)
	}

	domain := fairness.Domain(c.cfg.Realm, s.Epoch)

	// Blackjack first: a player is waiting for each of these cards.
	if s.Blackjack != nil {
		if err := c.tickBlackjack(domain, s.Blackjack); err != nil {
			return err
		}
	}

	canReveal := true
	if s.Round != nil && s.Round.Phase == PhaseClosed {
		canReveal = c.opens(domain, s.Round)
	}
	a := Decide(s, canReveal)
	if a.Warning != "" {
		c.log.Warn(a.Warning)
		c.alert.Alert(fmt.Sprintf("warn-%d", s.CurrentRound), a.Warning)
	}

	switch a.Kind {
	case Wait:
		return nil
	case Open:
		commit, err := c.commitHex(domain, a.RoundID)
		if err != nil {
			return err
		}
		res, err := c.chain.Call("OpenRound", commit)
		if err != nil {
			return fmt.Errorf("OpenRound %d: %w", a.RoundID, err)
		}
		c.log.Info("round opened", "round", a.RoundID, "height", res.Height, "gas", res.GasUsed, "fee", res.Fee)
	case Advance:
		prev := a.RoundID - 1
		seed, err := fairness.RoundSeed(c.master, domain, prev)
		if err != nil {
			return err
		}
		commit, err := c.commitHex(domain, a.RoundID)
		if err != nil {
			return err
		}
		res, err := c.chain.Call("Advance", hex.EncodeToString(seed), commit)
		if err != nil {
			return fmt.Errorf("Advance %d->%d: %w", prev, a.RoundID, err)
		}
		c.log.Info("round revealed and next opened",
			"revealed", prev, "bets", s.Round.BetCount, "opened", a.RoundID,
			"height", res.Height, "gas", res.GasUsed, "fee", res.Fee)
	}
	return nil
}

// tickBlackjack sends the blackjack calls PlanBlackjack decides.
func (c *Croupier) tickBlackjack(domain string, bj *BJState) error {
	calls, warnings, err := PlanBlackjack(c.master, domain, bj)
	if err != nil {
		return err
	}
	for _, w := range warnings {
		c.log.Warn(w)
		c.alert.Alert("bj-"+w, w)
	}
	for _, call := range calls {
		res, err := c.chain.Call(call.Func, call.Args...)
		if err != nil {
			return fmt.Errorf("%s (%s): %w", call.Func, call.Note, err)
		}
		c.log.Info("blackjack", "action", call.Note, "height", res.Height, "gas", res.GasUsed, "fee", res.Fee)
	}
	return nil
}

// opens reports whether the master secret produces the round's commitment.
// It can fail if the realm was redeployed or the secret was rotated.
func (c *Croupier) opens(domain string, r *Round) bool {
	seed, err := fairness.RoundSeed(c.master, domain, r.ID)
	if err != nil {
		return false
	}
	commit := fairness.Commit(seed)
	return hex.EncodeToString(commit[:]) == r.Commit
}

func (c *Croupier) commitHex(domain string, roundID uint64) (string, error) {
	seed, err := fairness.RoundSeed(c.master, domain, roundID)
	if err != nil {
		return "", err
	}
	commit := fairness.Commit(seed)
	return hex.EncodeToString(commit[:]), nil
}

func (c *Croupier) checkBalance() {
	if time.Since(c.lastBalanceCheck) < c.cfg.BalanceInterval {
		return
	}
	c.lastBalanceCheck = time.Now()
	bal, err := c.chain.HouseBalance()
	if err != nil {
		c.log.Warn("cannot read house balance", "err", err)
		return
	}
	c.log.Info("house balance", "ugnot", bal)
	if bal < c.cfg.LowGNOT {
		c.alert.Alert("low-gnot", fmt.Sprintf("house GNOT balance is low: %.2f GNOT", float64(bal)/1e6))
	}
}
