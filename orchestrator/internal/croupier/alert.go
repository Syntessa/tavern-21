package croupier

import "log/slog"

// Alerter reports problems that need a human. key groups repeated alerts
// of the same problem.
type Alerter interface {
	Alert(key, msg string)
}

type NopAlerter struct{}

func (NopAlerter) Alert(string, string) {}

// LogAlerter writes alerts to the log at WARN level, tagged ALERT, so they
// can be found with `docker compose logs croupier | grep ALERT`.
type LogAlerter struct{ Log *slog.Logger }

func (l LogAlerter) Alert(key, msg string) { l.Log.Warn("ALERT", "key", key, "msg", msg) }
