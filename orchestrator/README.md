# Croupier (house orchestrator)

Keeps the roulette table turning. It reads the realm state every 5 s while the
table waits for a first bet, every 2 s while a countdown runs or a reveal is due
(`StateJSON`; it backs off on errors and obeys the RPC rate limit), and:

| Round phase | Action |
|---|---|
| no round yet / revealed / expired | `OpenRound(commit)` |
| open (waiting for the first bet, or bets accepted) | wait |
| closed (waiting for reveal) | `Advance(seed, nextCommit)`: reveal and open the next round in one tx |

A round only starts its countdown at the first bet, so an idle table costs
nothing: no round closes and the croupier sends no transaction.

It also tops up the chip bank (`FundBank`) and logs an `ALERT` line when the
house runs low on GNOT, a round expires, or something keeps failing
(`docker compose logs croupier | grep ALERT`).

The seed of round `r` is `HMAC-SHA256(master, "tavern-round" ‖ be64(r))`, so the
croupier only keeps one secret and can be restarted at any time: it picks up
from the chain state. If the master secret cannot open a round's commitment
(rotated secret, redeployed realm), it does not reveal: it waits for the
timeout (players get their max payout) and opens a new round.

Each transaction is simulated first and sent with gas wanted = used + 25%:
the fee is a flat amount paid in full, so it is sized to what the call needs.

## Secrets

| Secret | Where | Never |
|---|---|---|
| House key | gnokey keybase (`~/.config/gno`) | in the repo |
| Key password | `TAVERN_HOUSE_PASSWORD` env var or terminal prompt | in flags |
| Master secret | `~/.config/tavern/master.secret`, mode 600, **backed up offline** | in the repo |

Do not use `gnokey` on the same keybase directory while the croupier runs: the
keybase allows one process at a time (the croupier retries, but a tx is lost).

## Local (gnodev)

```bash
go run ./cmd/croupier init-secret
```

```bash
cd ../realm && gnodev local -empty-blocks -add-account g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje=1000000000000ugnot
```

```bash
go run ./cmd/croupier run -network local
```

## VPS

1. Install Docker. Copy the repo, the gnokey keybase of the house
   (`~/.config/gno`) and `~/.config/tavern/master.secret` (mode 600).
2. `cp deploy/croupier.env.example deploy/croupier.env`, fill it in, `chmod 600 deploy/croupier.env`.
3. `cd deploy && docker compose up -d --build`
4. `docker compose logs -f croupier`
