package croupier

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strconv"
	"strings"

	"tavern21/orchestrator/fairness"
)

// BJPoolTarget is how many committed chains the croupier keeps waiting, so
// a player never has to wait for one to start a hand.
const BJPoolTarget = 8

// BJState mirrors the realm's BlackjackJSON().
type BJState struct {
	Pool        int    `json:"pool"`
	Active      int    `json:"active"`
	NextChainID uint64 `json:"nextChainId"`
	Params      struct {
		ChainLength int `json:"chainLength"`
		MaxPool     int `json:"maxPool"`
	} `json:"params"`
	Pending []BJHand `json:"pending"`
}

// BJHand mirrors handJSON() in the realm.
type BJHand struct {
	ID          uint64   `json:"id"`
	Player      string   `json:"player"`
	ClientSeed  string   `json:"clientSeed"`
	Doubled     bool     `json:"doubled"`
	ChainID     uint64   `json:"chainId"`
	Anchor      string   `json:"anchor"`
	Links       []string `json:"links"`
	PlayerCards []int    `json:"playerCards"`
	DealerCards []int    `json:"dealerCards"`
	Phase       string   `json:"phase"`
}

// Call is a realm call the croupier must send.
type Call struct {
	Func string
	Args []string
	Note string // for the log
}

// PlanBlackjack decides what to send for the blackjack table: the cards of
// every hand waiting for the house (first, they keep a player waiting), then
// fresh chains to keep the pool at BJPoolTarget. It is pure: the croupier
// sends the calls. Hands whose anchor the master secret does not produce are
// skipped with a warning (they will time out in the player's favour).
func PlanBlackjack(master []byte, domain string, bj *BJState) ([]Call, []string, error) {
	var calls []Call
	var warnings []string
	length := bj.Params.ChainLength
	if length <= 0 {
		return nil, nil, fmt.Errorf("blackjack: chain length missing")
	}

	for _, h := range bj.Pending {
		chain, err := chainFor(master, domain, h.ChainID, length)
		if err != nil {
			return nil, nil, err
		}
		if hex.EncodeToString(chain[0]) != strings.ToLower(h.Anchor) {
			warnings = append(warnings, fmt.Sprintf("hand %d: master secret does not match chain %d; it will time out", h.ID, h.ChainID))
			continue
		}
		next := len(h.Links) + 1 // index of the next link to reveal
		n, err := cardsNeeded(h, chain, next, h.ID)
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("hand %d: %v", h.ID, err))
			continue
		}
		if next+n-1 > length {
			warnings = append(warnings, fmt.Sprintf("hand %d: chain %d exhausted", h.ID, h.ChainID))
			continue
		}
		links := make([]string, n)
		for i := 0; i < n; i++ {
			links[i] = hex.EncodeToString(chain[next+i])
		}
		calls = append(calls, Call{
			Func: "RevealCards",
			Args: []string{strconv.FormatUint(h.ID, 10), strings.Join(links, ",")},
			Note: fmt.Sprintf("hand %d %s: %d cards", h.ID, h.Phase, n),
		})
	}

	if missing := BJPoolTarget - bj.Pool; missing > 0 {
		if room := bj.Params.MaxPool - bj.Pool; missing > room {
			missing = room
		}
		anchors := make([]string, 0, missing)
		for i := 0; i < missing; i++ {
			chain, err := chainFor(master, domain, bj.NextChainID+uint64(i), length)
			if err != nil {
				return nil, nil, err
			}
			anchors = append(anchors, hex.EncodeToString(chain[0]))
		}
		if len(anchors) > 0 {
			calls = append(calls, Call{
				Func: "CommitChains",
				Args: []string{strings.Join(anchors, ",")},
				Note: fmt.Sprintf("commit chains %d..%d", bj.NextChainID, bj.NextChainID+uint64(len(anchors))-1),
			})
		}
	}
	return calls, warnings, nil
}

// cardsNeeded mirrors RevealCards in the realm: 3 to deal, 1 for a hit, and
// for the dealer one card if the player has a natural, else as many as the
// dealer draws (the croupier can compute them: it knows the links).
func cardsNeeded(h BJHand, chain [][]byte, next int, handID uint64) (int, error) {
	switch h.Phase {
	case "deal":
		return 3, nil
	case "hit":
		return 1, nil
	case "dealer":
		if isNatural(h.PlayerCards) {
			return 1, nil
		}
		dealer := append([]int{}, h.DealerCards...)
		n := 0
		for DealerDraws(dealer) {
			if next+n >= len(chain) {
				return 0, fmt.Errorf("chain exhausted")
			}
			c, err := fairness.Derive(chain[next+n], handID, h.Player, h.ClientSeed, 52)
			if err != nil {
				return 0, err
			}
			dealer = append(dealer, int(c))
			n++
		}
		return n, nil
	}
	return 0, fmt.Errorf("phase %q does not wait for the house", h.Phase)
}

func chainFor(master []byte, domain string, chainID uint64, length int) ([][]byte, error) {
	top, err := fairness.ChainSeed(master, domain, chainID)
	if err != nil {
		return nil, err
	}
	return fairness.BuildChain(top, length), nil
}

// HandValue mirrors the realm: best total and whether an ace counts as 11.
func HandValue(cards []int) (int, bool) {
	total, aces := 0, 0
	for _, c := range cards {
		switch r := c % 13; {
		case r == 0:
			aces++
			total++
		case r >= 9:
			total += 10
		default:
			total += r + 1
		}
	}
	if aces > 0 && total+10 <= 21 {
		return total + 10, true
	}
	return total, false
}

// DealerDraws mirrors the realm: the dealer draws below 17 and stands on all 17s.
func DealerDraws(cards []int) bool {
	total, _ := HandValue(cards)
	return total < 17
}

func isNatural(cards []int) bool {
	total, _ := HandValue(cards)
	return len(cards) == 2 && total == 21
}

// verifyLink reports whether sha256(link) == prev (used by tests).
func verifyLink(link, prev []byte) bool {
	h := sha256.Sum256(link)
	return hex.EncodeToString(h[:]) == hex.EncodeToString(prev)
}
