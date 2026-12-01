package croupier

import (
	"encoding/hex"
	"fmt"
	"io"
	"log/slog"
	"strings"
	"testing"
	"time"

	"tavern21/orchestrator/fairness"
)

// fakeChain simulates the realm's round state machine closely enough to
// check what the croupier sends.
type fakeChain struct {
	state  State
	calls  []string
	commit map[uint64]string // round -> commit hex
	fail   error
}

func (f *fakeChain) State() (State, error) { return f.state, f.fail }
func (f *fakeChain) HouseBalance() (int64, error) {
	return 100_000_000, nil
}

func (f *fakeChain) Call(fn string, args ...string) (TxResult, error) {
	f.calls = append(f.calls, fn+"("+strings.Join(args, ",")+")")
	switch fn {
	case "FundBank":
		var n int64
		fmt.Sscan(args[0], &n)
		f.state.Bank += n
	case "OpenRound":
		f.open(args[0])
	case "Advance":
		seed, _ := hex.DecodeString(args[0])
		c := fairness.Commit(seed)
		if hex.EncodeToString(c[:]) != f.state.Round.Commit {
			return TxResult{}, fmt.Errorf("seed does not match")
		}
		f.open(args[1])
	}
	return TxResult{Height: f.state.Height}, nil
}

func (f *fakeChain) open(commit string) {
	f.state.CurrentRound++
	f.state.Round = &Round{ID: f.state.CurrentRound, Phase: PhaseOpen, Commit: commit}
	f.commit[f.state.CurrentRound] = commit
}

func newTest(t *testing.T, master []byte) (*Croupier, *fakeChain, *recAlerter) {
	t.Helper()
	fc := &fakeChain{state: State{Bank: 1_000_000, Epoch: 7}, commit: map[uint64]string{}}
	al := &recAlerter{}
	c, err := New(testConfig(), fc, master, al, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	return c, fc, al
}

const testRealm = "gno.land/r/test/tavern"

func testConfig() Config {
	cfg := DefaultConfig()
	cfg.Realm = testRealm
	return cfg
}

type recAlerter struct{ msgs []string }

func (r *recAlerter) Alert(_, msg string) { r.msgs = append(r.msgs, msg) }

func master(b byte) []byte { return []byte(strings.Repeat(string(rune(b)), 32)) }

func TestCroupierRoundCycle(t *testing.T) {
	c, fc, al := newTest(t, master('a'))

	// Tick 1: no round -> open round 1 with commit(seed(1)).
	if err := c.Tick(); err != nil {
		t.Fatal(err)
	}
	want, _ := c.commitHex(fairness.Domain(testRealm, 7), 1)
	if len(fc.calls) != 1 || fc.calls[0] != "OpenRound("+want+")" {
		t.Fatalf("calls %v", fc.calls)
	}

	// Tick 2: round open -> nothing.
	c.Tick()
	if len(fc.calls) != 1 {
		t.Fatalf("should wait while open, calls %v", fc.calls)
	}

	// Tick 3: round closed -> Advance(seed(1), commit(2)), accepted by the
	// fake only if the seed opens commit 1.
	fc.state.Round.Phase = PhaseClosed
	if err := c.Tick(); err != nil {
		t.Fatal(err)
	}
	if fc.state.CurrentRound != 2 || !strings.HasPrefix(fc.calls[1], "Advance(") {
		t.Fatalf("calls %v", fc.calls)
	}
	if len(al.msgs) != 0 {
		t.Fatalf("unexpected alerts %v", al.msgs)
	}
}

func TestCroupierRestartRecovers(t *testing.T) {
	// A first croupier opens round 1, then "crashes".
	c1, fc, _ := newTest(t, master('a'))
	c1.Tick()
	fc.state.Round.Phase = PhaseClosed

	// A new croupier with the same master secret reveals it.
	c2, err := New(testConfig(), fc, master('a'), NopAlerter{}, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	if err := c2.Tick(); err != nil {
		t.Fatal(err)
	}
	if fc.state.CurrentRound != 2 {
		t.Fatalf("restart did not advance: %v", fc.calls)
	}
}

func TestCroupierWrongSecretWaitsForTimeout(t *testing.T) {
	c1, fc, _ := newTest(t, master('a'))
	c1.Tick()
	fc.state.Round.Phase = PhaseClosed
	fc.state.Round.BetCount = 1

	c2, al := func() (*Croupier, *recAlerter) {
		al := &recAlerter{}
		c, _ := New(testConfig(), fc, master('b'), al, slog.New(slog.NewTextHandler(io.Discard, nil)))
		return c, al
	}()
	c2.Tick()
	if len(fc.calls) != 1 || len(al.msgs) != 1 {
		t.Fatalf("wrong secret must not reveal and must alert: calls=%v alerts=%v", fc.calls, al.msgs)
	}
	fc.state.Round.Phase = PhaseExpired
	c2.Tick()
	if fc.state.CurrentRound != 2 || !strings.HasPrefix(fc.calls[1], "OpenRound(") {
		t.Fatalf("after expiry it should open a new round: %v", fc.calls)
	}
}

func TestCroupierFundsBank(t *testing.T) {
	c, fc, _ := newTest(t, master('a'))
	fc.state.Bank = 0
	c.Tick()
	if !strings.HasPrefix(fc.calls[0], "FundBank(200000)") || fc.state.Bank != 200_000 {
		t.Fatalf("calls %v bank %d", fc.calls, fc.state.Bank)
	}
}

func TestCroupierRedeployUsesNewSeeds(t *testing.T) {
	c, fc, _ := newTest(t, master('a'))
	c.Tick()
	first := fc.calls[0]
	// Same realm redeployed at a later height: round IDs restart at 1.
	fc.state = State{Bank: 1_000_000, Epoch: 99}
	fc.calls = nil
	c.Tick()
	if fc.calls[0] == first {
		t.Fatal("a redeployment must not reuse the commitment (and seed) of round 1")
	}
}

func TestNextDelay(t *testing.T) {
	cfg := DefaultConfig()
	idle := &State{Round: &Round{Phase: PhaseOpen}}
	counting := &State{Round: &Round{Phase: PhaseOpen, ClosesAt: 100}}
	closed := &State{Round: &Round{Phase: PhaseClosed, ClosesAt: 100}}
	cases := []struct {
		name     string
		last     *State
		failures int
		err      error
		want     time.Duration
	}{
		{"idle table polls slowly", idle, 0, nil, cfg.IdleInterval},
		{"countdown polls fast", counting, 0, nil, cfg.PollInterval},
		{"reveal due polls fast", closed, 0, nil, cfg.PollInterval},
		{"no state yet polls fast", nil, 0, nil, cfg.PollInterval},
		{"first error", idle, 1, fmt.Errorf("rpc down"), cfg.PollInterval},
		{"third error backs off", idle, 3, fmt.Errorf("rpc down"), 4 * cfg.PollInterval},
		{"many errors cap", idle, 30, fmt.Errorf("rpc down"), cfg.MaxBackoff},
		{"rate limit waits what it asks", idle, 1, fmt.Errorf("query state: Per-IP rate limit exceeded; retry after 600 seconds."), 600 * time.Second},
		{"rate limit without a time", idle, 1, fmt.Errorf("rate limit exceeded"), time.Minute},
	}
	for _, c := range cases {
		if got := NextDelay(cfg, c.last, c.failures, c.err); got != c.want {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestCroupierStateErrorDoesNothing(t *testing.T) {
	c, fc, _ := newTest(t, master('a'))
	fc.fail = fmt.Errorf("rpc down")
	if err := c.Tick(); err == nil || len(fc.calls) != 0 {
		t.Fatalf("err=%v calls=%v", err, fc.calls)
	}
}
