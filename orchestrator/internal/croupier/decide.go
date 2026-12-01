package croupier

import "fmt"

// ActionKind is what the croupier must do next.
type ActionKind int

const (
	Wait    ActionKind = iota // nothing to do yet
	Open                      // OpenRound(commit(RoundID))
	Advance                   // Advance(seed(RoundID-1), commit(RoundID))
)

func (k ActionKind) String() string {
	switch k {
	case Open:
		return "open"
	case Advance:
		return "advance"
	}
	return "wait"
}

// Action is the next step. RoundID is the round that will be opened.
type Action struct {
	Kind    ActionKind
	RoundID uint64
	// Warning is set when the action follows an anomaly worth an alert
	// (an expired round, a commitment the master secret cannot open).
	Warning string
}

// Decide returns the next action from the realm state. It is pure: all
// side effects live in the Croupier. canReveal tells whether the master
// secret opens the current round's commitment.
func Decide(s State, canReveal bool) Action {
	r := s.Round
	if r == nil {
		return Action{Kind: Open, RoundID: s.CurrentRound + 1}
	}
	next := r.ID + 1
	switch r.Phase {
	case PhaseOpen:
		return Action{Kind: Wait}
	case PhaseClosed:
		if !canReveal {
			// We cannot reveal: wait for the timeout, players will be
			// paid their max payout, then open a new round.
			return Action{Kind: Wait, Warning: fmt.Sprintf(
				"round %d: master secret does not match the commitment; waiting for the timeout at block %d",
				r.ID, r.TimeoutAt)}
		}
		return Action{Kind: Advance, RoundID: next}
	case PhaseRevealed:
		return Action{Kind: Open, RoundID: next}
	case PhaseExpired:
		w := ""
		if r.BetCount > 0 {
			w = fmt.Sprintf("round %d expired without reveal: %d bets can claim their timeout payout", r.ID, r.BetCount)
		}
		return Action{Kind: Open, RoundID: next, Warning: w}
	}
	return Action{Kind: Wait, Warning: "unknown round phase " + r.Phase}
}

// NeedsFunding returns how many chips to add so that the free bank
// (bank - reserved) is at least minFree, topping it up to target.
func NeedsFunding(s State, minFree, target int64) int64 {
	free := s.Bank - s.Reserved
	if free >= minFree {
		return 0
	}
	return target - free
}
