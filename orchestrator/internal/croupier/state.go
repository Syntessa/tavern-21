package croupier

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// State mirrors the realm's StateJSON().
type State struct {
	Height       int64  `json:"height"`
	House        string `json:"house"`
	Epoch        int64  `json:"epoch"` // block height the realm was deployed at
	Bank         int64  `json:"bank"`
	Reserved     int64  `json:"reserved"`
	CurrentRound uint64 `json:"currentRound"`
	LastRevealed uint64 `json:"lastRevealed"`
	Params       Params `json:"params"`
	Round        *Round `json:"round"`

	// Blackjack is the blackjack table, when read through CroupierJSON().
	Blackjack *BJState `json:"-"`
}

type Params struct {
	BettingBlocks   int64 `json:"bettingBlocks"`
	RevealTimeout   int64 `json:"revealTimeout"`
	MaxBetsPerRound int   `json:"maxBetsPerRound"`
}

type Round struct {
	ID        uint64  `json:"id"`
	Phase     string  `json:"phase"` // open | closed | revealed | expired
	Commit    string  `json:"commit"`
	OpenedAt  int64   `json:"openedAt"`
	ClosesAt  int64   `json:"closesAt"`
	TimeoutAt int64   `json:"timeoutAt"`
	Seed      *string `json:"seed"`
	BetCount  int     `json:"betCount"`
}

// Round phases, as reported by the realm.
const (
	PhaseOpen     = "open"
	PhaseClosed   = "closed"
	PhaseRevealed = "revealed"
	PhaseExpired  = "expired"
)

// ParseState parses the raw vm/qeval output of StateJSON(), which looks
// like `("<go-quoted json>" string)`.
func ParseState(qevalOut string) (State, error) {
	js, err := UnquoteQEvalString(qevalOut)
	if err != nil {
		return State{}, err
	}
	var s State
	if err := json.Unmarshal([]byte(js), &s); err != nil {
		return State{}, fmt.Errorf("parse StateJSON: %w", err)
	}
	return s, nil
}

// ParseCroupier parses the raw vm/qeval output of CroupierJSON():
// {"table": StateJSON, "blackjack": BlackjackJSON}.
func ParseCroupier(qevalOut string) (State, error) {
	js, err := UnquoteQEvalString(qevalOut)
	if err != nil {
		return State{}, err
	}
	var both struct {
		Table     State   `json:"table"`
		Blackjack BJState `json:"blackjack"`
	}
	if err := json.Unmarshal([]byte(js), &both); err != nil {
		return State{}, fmt.Errorf("parse CroupierJSON: %w", err)
	}
	s := both.Table
	s.Blackjack = &both.Blackjack
	return s, nil
}

// UnquoteQEvalString extracts a string result from vm/qeval output.
func UnquoteQEvalString(out string) (string, error) {
	quoted, ok := strings.CutPrefix(strings.TrimSpace(out), "(")
	if ok {
		quoted, ok = strings.CutSuffix(quoted, " string)")
	}
	if !ok {
		return "", fmt.Errorf("unexpected qeval output: %.200s", out)
	}
	return strconv.Unquote(quoted)
}
