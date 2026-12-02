package croupier

import (
	"encoding/hex"
	"strings"
	"testing"

	"tavern21/orchestrator/fairness"
)

const bjDomain = "gno.land/r/test/tavern@7"

func bjState() *BJState {
	s := &BJState{Pool: BJPoolTarget, NextChainID: 20}
	s.Params.ChainLength = 24
	s.Params.MaxPool = 64
	return s
}

func anchorOf(t *testing.T, m []byte, chainID uint64) (string, [][]byte) {
	t.Helper()
	chain, err := chainFor(m, bjDomain, chainID, 24)
	if err != nil {
		t.Fatal(err)
	}
	return hex.EncodeToString(chain[0]), chain
}

// links decodes a RevealCards argument and checks each link against the
// previous one, starting from prev.
func checkLinks(t *testing.T, csv string, prev []byte) [][]byte {
	t.Helper()
	var out [][]byte
	for _, h := range strings.Split(csv, ",") {
		b, err := hex.DecodeString(h)
		if err != nil || !verifyLink(b, prev) {
			t.Fatalf("link %s does not follow the chain", h)
		}
		out = append(out, b)
		prev = b
	}
	return out
}

func TestPlanDeal(t *testing.T) {
	m := master('a')
	anchor, chain := anchorOf(t, m, 3)
	s := bjState()
	s.Pending = []BJHand{{ID: 9, Player: "g1p", ClientSeed: "s", ChainID: 3, Anchor: anchor, Phase: "deal"}}
	calls, warns, err := PlanBlackjack(m, bjDomain, s)
	if err != nil || len(warns) != 0 || len(calls) != 1 {
		t.Fatalf("calls %v warns %v err %v", calls, warns, err)
	}
	if calls[0].Func != "RevealCards" || calls[0].Args[0] != "9" {
		t.Fatalf("call %+v", calls[0])
	}
	links := checkLinks(t, calls[0].Args[1], chain[0])
	if len(links) != 3 {
		t.Fatalf("deal reveals %d links, want 3", len(links))
	}
}

func TestPlanHitContinuesTheChain(t *testing.T) {
	m := master('a')
	anchor, chain := anchorOf(t, m, 3)
	s := bjState()
	revealed := []string{hex.EncodeToString(chain[1]), hex.EncodeToString(chain[2]), hex.EncodeToString(chain[3])}
	s.Pending = []BJHand{{ID: 9, ChainID: 3, Anchor: anchor, Links: revealed, Phase: "hit", PlayerCards: []int{1, 2}}}
	calls, _, _ := PlanBlackjack(m, bjDomain, s)
	links := checkLinks(t, calls[0].Args[1], chain[3])
	if len(links) != 1 || hex.EncodeToString(links[0]) != hex.EncodeToString(chain[4]) {
		t.Fatal("a hit reveals exactly the next link")
	}
}

func TestPlanDealerDrawsLikeTheRealm(t *testing.T) {
	m := master('a')
	anchor, chain := anchorOf(t, m, 5)
	for _, dealerStart := range [][]int{{0}, {5}, {9}, {4}} { // A, 6, 10, 5 up
		s := bjState()
		links := []string{hex.EncodeToString(chain[1]), hex.EncodeToString(chain[2]), hex.EncodeToString(chain[3])}
		h := BJHand{ID: 4, Player: "g1p", ClientSeed: "x", ChainID: 5, Anchor: anchor, Links: links,
			Phase: "dealer", PlayerCards: []int{9, 7}, DealerCards: dealerStart}
		s.Pending = []BJHand{h}
		calls, _, err := PlanBlackjack(m, bjDomain, s)
		if err != nil {
			t.Fatal(err)
		}
		revealed := checkLinks(t, calls[0].Args[1], chain[3])
		dealer := append([]int{}, dealerStart...)
		for i, l := range revealed {
			if !DealerDraws(dealer) {
				t.Fatalf("revealed card %d after the dealer stood", i)
			}
			c, _ := fairness.Derive(l, 4, "g1p", "x", 52)
			dealer = append(dealer, int(c))
		}
		if DealerDraws(dealer) {
			t.Fatalf("dealer %v still has to draw", dealer)
		}
	}
}

func TestPlanDealerAfterNatural(t *testing.T) {
	m := master('a')
	anchor, _ := anchorOf(t, m, 5)
	s := bjState()
	s.Pending = []BJHand{{ID: 4, ChainID: 5, Anchor: anchor, Links: []string{"", "", ""}, Phase: "dealer",
		PlayerCards: []int{0, 12}, DealerCards: []int{3}}}
	calls, _, _ := PlanBlackjack(m, bjDomain, s)
	if n := len(strings.Split(calls[0].Args[1], ",")); n != 1 {
		t.Fatalf("after a natural the dealer gets 1 card, got %d", n)
	}
}

func TestPlanWrongSecretSkipsTheHand(t *testing.T) {
	anchor, _ := anchorOf(t, master('a'), 3)
	s := bjState()
	s.Pending = []BJHand{{ID: 9, ChainID: 3, Anchor: anchor, Phase: "deal"}}
	calls, warns, _ := PlanBlackjack(master('b'), bjDomain, s)
	if len(calls) != 0 || len(warns) != 1 {
		t.Fatalf("calls %v warns %v", calls, warns)
	}
}

func TestPlanTopsUpThePool(t *testing.T) {
	m := master('a')
	s := bjState()
	s.Pool = 3
	calls, _, _ := PlanBlackjack(m, bjDomain, s)
	if len(calls) != 1 || calls[0].Func != "CommitChains" {
		t.Fatalf("calls %+v", calls)
	}
	anchors := strings.Split(calls[0].Args[0], ",")
	if len(anchors) != BJPoolTarget-3 {
		t.Fatalf("committed %d chains, want %d", len(anchors), BJPoolTarget-3)
	}
	for i, a := range anchors {
		want, _ := anchorOf(t, m, s.NextChainID+uint64(i))
		if a != want {
			t.Fatalf("anchor %d is not chain %d", i, s.NextChainID+uint64(i))
		}
	}
	// A full pool needs nothing.
	s.Pool = BJPoolTarget
	if calls, _, _ := PlanBlackjack(m, bjDomain, s); len(calls) != 0 {
		t.Fatalf("full pool: %+v", calls)
	}
}

func TestBlackjackSeedsDifferAcrossDeployments(t *testing.T) {
	a, _ := chainFor(master('a'), "gno.land/r/x/tavern@1", 1, 24)
	b, _ := chainFor(master('a'), "gno.land/r/x/tavern@2", 1, 24)
	r, _ := fairness.RoundSeed(master('a'), "gno.land/r/x/tavern@1", 1)
	if hex.EncodeToString(a[24]) == hex.EncodeToString(b[24]) || hex.EncodeToString(a[24]) == hex.EncodeToString(r) {
		t.Fatal("chain seeds must be unique per deployment and distinct from round seeds")
	}
}

func TestHandValueMirrorsRealm(t *testing.T) {
	cases := []struct {
		cards []int
		total int
		soft  bool
	}{
		{[]int{0, 12}, 21, true},
		{[]int{0, 5}, 17, true},
		{[]int{0, 5, 9}, 17, false},
		{[]int{0, 0, 8}, 21, true},
		{[]int{9, 5, 11}, 26, false},
	}
	for i, c := range cases {
		if total, soft := HandValue(c.cards); total != c.total || soft != c.soft {
			t.Fatalf("case %d: %d/%v", i, total, soft)
		}
	}
	if DealerDraws([]int{0, 5}) || !DealerDraws([]int{9, 5}) {
		t.Fatal("stands on soft 17, draws on 16")
	}
}

func TestParseCroupier(t *testing.T) {
	out := `("{\"table\":{\"height\":5,\"epoch\":3,\"currentRound\":1,\"round\":null},\"blackjack\":{\"pool\":2,\"active\":1,\"nextChainId\":7,` +
		`\"params\":{\"chainLength\":24,\"maxPool\":64},\"pending\":[{\"id\":1,\"phase\":\"deal\",\"chainId\":3,\"links\":[]}]}}" string)`
	s, err := ParseCroupier(out)
	if err != nil {
		t.Fatal(err)
	}
	if s.Epoch != 3 || s.Blackjack == nil || s.Blackjack.Pool != 2 || len(s.Blackjack.Pending) != 1 || s.Blackjack.Params.ChainLength != 24 {
		t.Fatalf("%+v %+v", s, s.Blackjack)
	}
}
