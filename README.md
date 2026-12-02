# Tavern21

> **Tech demo:** All chips (**TAV**) are free faucet tokens with no monetary value and cannot be redeemed.

**Tavern21** (*The Private Salon*) is a provably fair, fully on-chain gaming dApp built on **Gno.land** for the **Gnome Tavern Hackathon**. It implements **American Roulette** and **Twenty-One (European No-Hole-Card Blackjack)** inside a Gno realm backed by a reusable cryptographic `fairness` package, an automated Go croupier orchestrator, an Art Deco web frontend (Adena wallet + direct RPC), and a native `gnoweb` `Render` interface.

## Live Deployment (Gno.land Onyx Testnet · `onyx-1`)

| Component | Link / Path |
|---|---|
| **Live Web App** | https://tavern21.xyz |
| **Tavern Realm (`gnoweb`)** | https://onyx.testnets.gno.land/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern/v1 |
| **Fairness Package (`gnoweb`)** | https://onyx.testnets.gno.land/p/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/fairness |
| **Network / RPC** | Onyx Testnet (`onyx-1`) · `https://rpc.onyx.testnets.gno.land:443` |
| **Testnet Faucet (for gas)** | https://faucet.gno.land |

---

## What It Does

### 1. American Roulette (38 Pockets: `0`, `00`, `1–36`)
- **Full wager set:**
  - *Inside bets:* Straight (`35:1`), Split (`17:1`, including `0`/`00` splits), Street (`11:1`), Corner (`8:1`), Six Line (`5:1`).
  - *Outside bets:* Red/Black, Even/Odd, Low/High (`1:1`); Dozens & Columns (`2:1`).
- **Zero-cost idle table:** Round countdowns (`12` blocks, ~45 s) only begin once the first bet is placed, so an idle table consumes no gas.
- **Single-tx heartbeat:** The house reveals the current round and opens the next commitment atomically via `Advance(seed, nextCommit)`.

### 2. Twenty-One (Blackjack)
- **Rules:** European No-Hole-Card, infinite deck, Hit / Stand / Double, natural Blackjack pays `3:2`, dealer draws to 16 and stands on all 17s.
- **Sequential card reveals:** Cards are revealed one step at a time (initial 3-card deal, then Hit / Double / Dealer draw) from a pre-committed SHA-256 hash chain pool (`CommitChains`).

---

## Provably Fair Design

Blockchains are deterministic and have no built-in hidden state or randomness. **Tavern21** ships a stateless, reusable package (`gno.land/p/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/fairness`) that any Gno game or raffle can import, demonstrating two fairness schemes:

### Roulette — Per-Player Commit-Reveal
1. Before a round opens, the house chooses a secret 32-byte seed `S` and publishes `C = sha256(S)` on-chain.
2. Each player submits their own `clientSeed` (`1..64` printable ASCII chars) alongside their wagers.
3. After the betting window closes, the house reveals `S`. The realm verifies `sha256(S) == C` and derives each player's pocket independently:
   ```text
   input  = S (32 bytes) ‖ uint64_be(roundID) ‖ len(player) (1 byte) ‖ player (UTF-8) ‖ clientSeed (UTF-8)
   pocket = uint64_be(sha256(input)[0:8]) mod 38     // 37 represents "00"
   ```
4. Because each outcome depends only on `S` and that player's own address and seed, **nobody (not even the house) can alter another player's result by placing extra bets**.

### Twenty-One — Pre-Committed Hash Chains
1. Before hands start, the house pre-commits a pool of 24-link SHA-256 chains (`s_0 = sha256^24(s_24)`).
2. `StartHand` pops one anchor `s_0` from the pool and binds it to the player's hand and `clientSeed`.
3. Each dealt card `k` reveals `s_k`; the realm checks `sha256(s_k) == s_{k-1}` and derives:
   ```text
   card = uint64_be(sha256(s_k ‖ uint64_be(handID) ‖ len(player) ‖ player ‖ clientSeed)[0:8]) mod 52
   ```
   Players cannot predict future links (`s_{k+1}` cannot be computed from `s_k`), and the house cannot alter upcoming cards or deviate from fixed dealer rules.

### Solvency & Timeout Guarantees
- **Bank reserve invariant:** The realm keeps `bank >= reserved` at all times, reserving the maximum possible payout of every active bet and hand.
- **House timeout protection:** If the house fails to reveal within `100` blocks (~6 min), players can claim timeout (`ClaimTimeout` in Roulette, `ClaimBJTimeout` in Twenty-One) and automatically receive their **maximum possible payout**—eliminating any incentive to withhold losing reveals.
- **Player timeout:** Stalled Blackjack hands can be settled via `ForceStand` after `200` blocks.

---

## Architecture

| Path | Role |
|---|---|
| `realm/fairness/` | Stateless Gno package implementing `Commit`, `VerifyCommit`, `VerifyChainLink`, `DeriveHash`, and `Derive`. |
| `realm/tavern/` | Stateful Gno realm: TAV chip ledger & faucet (`chips.gno`), Roulette (`rounds.gno`, `wagers.gno`), Blackjack (`blackjack.gno`), JSON RPC queries (`queries.gno`), and `gnoweb` UI (`render.gno`). |
| `orchestrator/` | Go croupier daemon (`gnoclient`) with deterministic HMAC-SHA256 seed derivation from a single master secret, adaptive polling, gas simulation, automatic hash-chain pool replenishment, and `ALERT` logging. |
| `web/app/` | React + TypeScript + Vite static frontend. Reads chain state directly via JSON-RPC `abci_query` (`vm/qeval`), signs moves with **Adena**, and verifies every spin/card in-browser via WebCrypto (**The Seal**). |
| `testdata/` | Shared cryptographic test vectors (`fairness_vectors.json`) validated identically across Gno, Go, and TypeScript. |
| `scripts/` | Deployment helper (`deploy.sh`) for Onyx testnet and local `gnodev`. |

---

## How to Play

### Via the Web App (`https://tavern21.xyz`)
1. Install **[Adena Wallet](https://adena.app)** and switch to **Gno.land Onyx Testnet (`onyx-1`)**.
2. Get a small amount of testnet `GNOT` for gas from https://faucet.gno.land.
3. Connect your wallet on **https://tavern21.xyz** and click **Get 1,000 TAV** to claim free demo chips (cooldown: `1,000` blocks).
4. **Roulette:** Select chips, click any inside or outside spot on the felt (right-click to remove), optionally edit your client seed, and click **Place Bet**. After the block countdown ends, watch the wheel spin and inspect the SHA-256 verification in **The Seal**.
5. **Twenty-One:** Switch to the **Twenty-One** tab, place a bet (`1–200 TAV`), play **Hit**, **Stand**, or **Double**, and inspect every revealed hash-chain link.

### Directly via `gnoweb`
You can inspect rounds, hands, player history, stats, or submit transactions directly through GnoConnect links on `gnoweb`:
- Table & current round: `/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern/v1`
- Round verification: `:round/<id>`
- Blackjack hand verification: `:hand/<id>`
- Player balance & history: `:player/<address>`
- Number frequency statistics: `:stats`

---

## Local Development & Testing

### Prerequisites
- Go `>= 1.25.9`
- Gno toolchain (`gno`, `gnokey`, `gnodev`) built from tag `v1.8.0` (matching Onyx testnet)
- Node.js `>= 20` (or Bun) for `web/app`

### Run All Tests (Cross-Language Vector Verification Included)

```bash
# 1. Gno packages & realm tests + lint
cd realm && gno test -v ./... && gno lint ./...

# 2. Go orchestrator & fairness tests
cd orchestrator && go test -v ./...

# 3. Frontend TypeScript, fairness (WebCrypto), roulette & blackjack tests
cd web/app && npm install && npm test && npm run typecheck
```

### Run the Full Stack Locally

1. **Start local Gno node** (`-empty-blocks` keeps block height advancing for countdowns):
   ```bash
   cd realm && gnodev local -empty-blocks \
     -add-account g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje=1000000000000ugnot
   ```
2. **Initialize master secret and start the croupier:**
   ```bash
   cd orchestrator
   go run ./cmd/croupier init-secret
   go run ./cmd/croupier run -network local
   ```
3. **Start the web frontend pointed at local `gnodev`:**
   ```bash
   cd web/app
   VITE_NETWORK=local npm run dev
   ```

---

## Deploying to Onyx Testnet

```bash
# Deploy reusable fairness package (immutable)
scripts/deploy.sh realm/fairness

# Deploy tavern realm
scripts/deploy.sh realm/tavern
```

See [orchestrator/README.md](orchestrator/README.md) for running the croupier via Docker Compose or `systemd`, and [web/app/README.md](web/app/README.md) for building and publishing the static site.

---

## Known Limitations & Roadmap

- **Orchestrator liveness dependency:** While the house cannot cheat or bias outcomes (and timeout payouts penalize non-revelation), an automated croupier is still needed to reveal seeds and deal cards.
- **Roadmap:**
  - Immutable `v1` release and mainnet deployment (`gnoland-1`) with zero-value tournament chips and leaderboards.
  - Standalone documentation & examples so other Gno builders can import `fairness`.
  - Research into threshold beacon randomness (e.g., `drand` on BN254 via Gno's `crypto/bn254`) for beacon-assisted reveals.

---

## License

MIT — see [LICENSE](LICENSE).
