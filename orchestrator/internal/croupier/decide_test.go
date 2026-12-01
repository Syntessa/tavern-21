package croupier

import (
	"strings"
	"testing"
)

func TestDecide(t *testing.T) {
	round := func(id uint64, phase string, bets int) *Round {
		return &Round{ID: id, Phase: phase, BetCount: bets, TimeoutAt: 999}
	}
	cases := []struct {
		name      string
		state     State
		canReveal bool
		want      ActionKind
		wantID    uint64
		warn      bool
	}{
		{"first round", State{}, true, Open, 1, false},
		{"open: wait", State{CurrentRound: 3, Round: round(3, PhaseOpen, 2)}, true, Wait, 0, false},
		{"closed: advance", State{CurrentRound: 3, Round: round(3, PhaseClosed, 2)}, true, Advance, 4, false},
		{"closed, wrong secret: wait", State{CurrentRound: 3, Round: round(3, PhaseClosed, 2)}, false, Wait, 0, true},
		{"revealed by hand: open", State{CurrentRound: 3, Round: round(3, PhaseRevealed, 0)}, true, Open, 4, false},
		{"expired with bets: open + warn", State{CurrentRound: 3, Round: round(3, PhaseExpired, 1)}, false, Open, 4, true},
		{"expired empty: open quietly", State{CurrentRound: 3, Round: round(3, PhaseExpired, 0)}, true, Open, 4, false},
		{"unknown phase", State{CurrentRound: 3, Round: round(3, "weird", 0)}, true, Wait, 0, true},
	}
	for _, c := range cases {
		got := Decide(c.state, c.canReveal)
		if got.Kind != c.want || got.RoundID != c.wantID || (got.Warning != "") != c.warn {
			t.Errorf("%s: got %+v, want kind=%v id=%d warn=%v", c.name, got, c.want, c.wantID, c.warn)
		}
	}
}

func TestNeedsFunding(t *testing.T) {
	if n := NeedsFunding(State{Bank: 50_000, Reserved: 1_000}, 20_000, 100_000); n != 0 {
		t.Fatalf("enough free bank, got %d", n)
	}
	if n := NeedsFunding(State{Bank: 15_000, Reserved: 5_000}, 20_000, 100_000); n != 90_000 {
		t.Fatalf("got %d, want 90000", n)
	}
}

func TestParseState(t *testing.T) {
	out := `("{\"height\":12,\"house\":\"g1h\",\"bank\":100,\"reserved\":20,\"currentRound\":2,\"lastRevealed\":1,` +
		`\"params\":{\"bettingBlocks\":12,\"revealTimeout\":100,\"maxBetsPerRound\":30},` +
		`\"round\":{\"id\":2,\"phase\":\"open\",\"commit\":\"ab\",\"openedAt\":5,\"closesAt\":17,\"timeoutAt\":117,\"seed\":null,\"betCount\":1}}" string)`
	s, err := ParseState(out)
	if err != nil {
		t.Fatal(err)
	}
	if s.Height != 12 || s.Round == nil || s.Round.Phase != PhaseOpen || s.Round.Seed != nil || s.Params.BettingBlocks != 12 {
		t.Fatalf("bad parse: %+v %+v", s, s.Round)
	}
	s2, err := ParseState(`("{\"height\":1,\"currentRound\":0,\"round\":null}" string)`)
	if err != nil || s2.Round != nil {
		t.Fatalf("null round: %+v %v", s2, err)
	}
	if _, err := ParseState("garbage"); err == nil || !strings.Contains(err.Error(), "unexpected") {
		t.Fatalf("expected error, got %v", err)
	}
}
