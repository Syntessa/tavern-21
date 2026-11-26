package tavern

import (
	"chain"
	"chain/runtime"
	"strconv"

	"gno.land/p/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/fairness"
	"gno.land/p/nt/avl/v0"
)

// Round lifecycle (heights are block heights):
//
//	OpenRound/Advance at h0  ->  bets while height < ClosesAt (= h0 + BettingBlocks)
//	->  Reveal/Advance while ClosesAt <= height <= ClosesAt + RevealTimeout
//	->  otherwise each player may ClaimTimeout and gets the bet's MaxPayout.
//
// Every player gets an independent number:
//
//	n = fairness.Derive(seed, roundID, player, clientSeed, 37)
//
// so no bet (not even one placed by the house) can change another
// player's number. See the fairness package for the full argument.

const (
	BettingBlocks    int64 = 12  // ~45 s at ~3.6 s per block
	RevealTimeout    int64 = 100 // ~6 min after the close
	MaxBetsPerRound        = 30
	MaxClientSeedLen       = 64
	MaxStoredRounds        = 100 // older settled rounds are pruned
	MaxPlayerHistory       = 20
)

type BetStatus int

const (
	BetPending BetStatus = iota
	BetSettled
	BetTimedOut
)

func (s BetStatus) String() string {
	switch s {
	case BetSettled:
		return "settled"
	case BetTimedOut:
		return "timedout"
	}
	return "pending"
}

type Bet struct {
	Player     address
	ClientSeed string
	Wagers     []Wager
	Stake      int64
	MaxPayout  int64
	Result     int // 0..36 once settled, -1 before
	Payout     int64
	Status     BetStatus
}

type Round struct {
	ID       uint64
	Commit   [32]byte
	OpenedAt int64
	ClosesAt int64
	Seed     []byte // nil until revealed
	Bets     []*Bet
}

// Revealed reports whether the house seed was revealed and bets settled.
func (r *Round) Revealed() bool { return r.Seed != nil }

// Phase returns "open", "closed" (waiting for reveal), "revealed" or
// "expired" (reveal window passed, players can claim timeouts).
func (r *Round) Phase(height int64) string {
	switch {
	case r.Revealed():
		return "revealed"
	case height < r.ClosesAt:
		return "open"
	case height <= r.ClosesAt+RevealTimeout:
		return "closed"
	}
	return "expired"
}

func (r *Round) betOf(player address) *Bet {
	for _, b := range r.Bets {
		if b.Player == player {
			return b
		}
	}
	return nil
}

var (
	rounds       = avl.NewTree() // roundKey(id) -> *Round
	currentRound uint64          // 0 = no round yet
	lastRevealed uint64

	// Statistics over every settled bet.
	numberCounts = make([]int64, 37)
	totalSpins   int64
	totalStaked  int64
	totalPaid    int64
)

// OpenRound opens the next round with the house commitment (hex of
// sha256(seed)). House only. The previous round must be revealed or expired.
func OpenRound(cur realm, commitHex string) uint64 {
	assertHouse(cur)
	return openRound(commitHex)
}

// Reveal reveals the seed of a closed round and settles all its bets.
// House only.
func Reveal(cur realm, roundID uint64, seedHex string) {
	assertHouse(cur)
	revealRound(roundID, seedHex)
}

// Advance reveals the current round and opens the next one in a single
// transaction: the orchestrator's normal heartbeat. House only.
func Advance(cur realm, seedHex string, nextCommitHex string) uint64 {
	assertHouse(cur)
	revealRound(currentRound, seedHex)
	return openRound(nextCommitHex)
}

// PlaceBet places the caller's bet in the open round. One bet per player
// and round; a bet may hold several wagers, e.g. "straight:17:100,red:50".
// clientSeed is chosen by the player (1..64 printable ASCII characters).
func PlaceBet(cur realm, roundID uint64, clientSeed string, wagers string) {
	caller := callerOf(cur)
	r := mustRound(roundID)
	h := runtime.ChainHeight()
	if roundID != currentRound || r.Phase(h) != "open" {
		panic("round " + strconv.FormatUint(roundID, 10) + " is not open for bets")
	}
	if len(r.Bets) >= MaxBetsPerRound {
		panic("round is full")
	}
	if r.betOf(caller) != nil {
		panic("already bet in this round")
	}
	validateClientSeed(clientSeed)
	ws, stake := ParseWagers(wagers)
	maxPayout := MaxPayout(ws)

	p := getPlayer(caller)
	if p == nil || p.Balance < stake {
		panic("insufficient chips: use Faucet")
	}
	if bank+stake < reserved+maxPayout {
		panic("the bank cannot cover this bet right now")
	}

	p.Balance -= stake
	bank += stake
	reserved += maxPayout
	r.Bets = append(r.Bets, &Bet{
		Player:     caller,
		ClientSeed: clientSeed,
		Wagers:     ws,
		Stake:      stake,
		MaxPayout:  maxPayout,
		Result:     -1,
	})
	p.Rounds = append(p.Rounds, roundID)
	if len(p.Rounds) > MaxPlayerHistory {
		p.Rounds = p.Rounds[len(p.Rounds)-MaxPlayerHistory:]
	}
	totalStaked += stake
	chain.Emit("BetPlaced",
		"round", strconv.FormatUint(roundID, 10),
		"player", caller.String(),
		"stake", strconv.FormatInt(stake, 10))
}

// ClaimTimeout pays the caller the MaxPayout of their bet when the house
// did not reveal the round within RevealTimeout blocks after the close.
func ClaimTimeout(cur realm, roundID uint64) int64 {
	caller := callerOf(cur)
	r := mustRound(roundID)
	if r.Phase(runtime.ChainHeight()) != "expired" {
		panic("round is not expired")
	}
	b := r.betOf(caller)
	if b == nil || b.Status != BetPending {
		panic("no pending bet in this round")
	}
	b.Status = BetTimedOut
	b.Payout = b.MaxPayout
	bank -= b.MaxPayout
	reserved -= b.MaxPayout
	getOrCreatePlayer(caller).Balance += b.MaxPayout
	totalPaid += b.MaxPayout
	chain.Emit("TimeoutClaimed",
		"round", strconv.FormatUint(roundID, 10),
		"player", caller.String(),
		"payout", strconv.FormatInt(b.MaxPayout, 10))
	return b.MaxPayout
}

func openRound(commitHex string) uint64 {
	commit, err := fairness.ParseHex32(commitHex)
	if err != nil {
		panic("invalid commit: " + err.Error())
	}
	h := runtime.ChainHeight()
	if currentRound != 0 {
		prev := mustRound(currentRound)
		if ph := prev.Phase(h); ph != "revealed" && ph != "expired" {
			panic("round " + strconv.FormatUint(currentRound, 10) + " is still " + ph)
		}
	}
	id := currentRound + 1
	rounds.Set(roundKey(id), &Round{
		ID:       id,
		Commit:   commit,
		OpenedAt: h,
		ClosesAt: h + BettingBlocks,
	})
	currentRound = id
	pruneRounds()
	chain.Emit("RoundOpened",
		"round", strconv.FormatUint(id, 10),
		"commit", commitHex,
		"closesAt", strconv.FormatInt(h+BettingBlocks, 10))
	return id
}

func revealRound(roundID uint64, seedHex string) {
	r := mustRound(roundID)
	switch ph := r.Phase(runtime.ChainHeight()); ph {
	case "closed":
	case "open":
		panic("round is still open")
	default:
		panic("round is " + ph)
	}
	seed, err := fairness.ParseHex32(seedHex)
	if err != nil {
		panic("invalid seed: " + err.Error())
	}
	if !fairness.VerifyCommit(seed[:], r.Commit) {
		panic("seed does not match the commitment")
	}
	r.Seed = seed[:]
	for _, b := range r.Bets {
		n := int(fairness.Derive(r.Seed, r.ID, b.Player.String(), b.ClientSeed, 37))
		pay := Payout(b.Wagers, n)
		b.Result = n
		b.Payout = pay
		b.Status = BetSettled
		bank -= pay
		reserved -= b.MaxPayout
		getOrCreatePlayer(b.Player).Balance += pay
		numberCounts[n]++
		totalSpins++
		totalPaid += pay
	}
	lastRevealed = roundID
	chain.Emit("RoundRevealed",
		"round", strconv.FormatUint(roundID, 10),
		"seed", seedHex,
		"bets", strconv.Itoa(len(r.Bets)))
}

// pruneRounds drops the oldest stored round while there are more than
// MaxStoredRounds and the oldest one has nothing pending. Freeing storage
// returns its deposit.
func pruneRounds() {
	for rounds.Size() > MaxStoredRounds {
		key, v := rounds.GetByIndex(0)
		r := v.(*Round)
		for _, b := range r.Bets {
			if b.Status == BetPending {
				return
			}
		}
		rounds.Remove(key)
	}
}

func getRound(id uint64) *Round {
	v := rounds.Get(roundKey(id))
	if v == nil {
		return nil
	}
	return v.(*Round)
}

func mustRound(id uint64) *Round {
	r := getRound(id)
	if r == nil {
		panic("unknown round " + strconv.FormatUint(id, 10))
	}
	return r
}

// roundKey zero-pads the ID so that the tree keeps rounds in order.
func roundKey(id uint64) string {
	s := strconv.FormatUint(id, 10)
	for len(s) < 20 {
		s = "0" + s
	}
	return s
}

func validateClientSeed(s string) {
	if len(s) == 0 || len(s) > MaxClientSeedLen {
		panic("client seed must be 1.." + strconv.Itoa(MaxClientSeedLen) + " characters")
	}
	for i := 0; i < len(s); i++ {
		if s[i] < 0x21 || s[i] > 0x7e {
			panic("client seed must be printable ASCII without spaces")
		}
	}
}
