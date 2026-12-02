import { FAUCET_URL } from "../lib/config";
import { isValidClientSeed, randomClientSeed } from "../lib/fairness";
import type { Round } from "../lib/types";

interface Props {
  round: Round | null;
  /** Milliseconds left until the closing block, once the first bet started the countdown. */
  remainingMs: number | null;
  /** The closing block is already out, even if the table poll has not caught up. */
  noMoreBets: boolean;
  seed: string;
  onSeed: (s: string) => void;
  stake: number;
  maxPayout: number;
  canBet: boolean;
  blocker: string | null; // why betting is not possible right now
  busy: boolean;
  onBet: () => void;
  needsGnot: boolean;
  connected: boolean;
}

type Clock = { text: string; closing: boolean };

function clockFor(round: Round | null, left: number | null, noMoreBets: boolean): Clock {
  if (!round) return { text: "—", closing: false };
  if (round.phase === "closed" || noMoreBets) return { text: "No more bets", closing: true };
  if (round.phase !== "open") return { text: "—", closing: false };
  if (!round.closesAt || left === null) return { text: "Open", closing: false };
  if (left <= 0) return { text: "Closing…", closing: true };
  const s = Math.ceil(left / 1000);
  return { text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, closing: false };
}

const PHASE_COPY: Record<string, string> = {
  open: "Place your bets. The countdown starts with the first bet.",
  closed: "No more bets. The house is revealing its seed…",
  revealed: "The ball has landed. A new round opens in a moment.",
  expired: "The house missed the reveal: every bet can claim its maximum payout.",
};

export function RoundPanel(p: Props) {
  const { round } = p;
  const clock = clockFor(round, p.remainingMs, p.noMoreBets);
  const seedOk = isValidClientSeed(p.seed);
  return (
    <section className="round" aria-labelledby="round-title">
      <span id="round-title" className="eyebrow">
        ROUND · {round ? round.id : "—"}
      </span>
      <span className={`round-clock ${clock.closing ? "is-closed" : ""}`} aria-live="off">
        {clock.text}
      </span>
      <p className="round-copy">
        {round ? PHASE_COPY[round.phase] : "Connecting to the table…"}
        {round && round.betCount > 0 && round.phase === "open" && (
          <> {round.betCount === 1 ? "One bet" : `${round.betCount} bets`} on the table.</>
        )}
      </p>

      <div className="field">
        <label htmlFor="client-seed" className="eyebrow">
          YOUR SEED
        </label>
        <div className="field-row">
          <input
            id="client-seed"
            value={p.seed}
            onChange={(e) => p.onSeed(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!seedOk}
            aria-describedby="seed-help"
          />
          <button type="button" className="btn-icon" onClick={() => p.onSeed(randomClientSeed())} aria-label="New random seed">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <circle cx="9" cy="9" r="1.2" fill="currentColor" />
              <circle cx="15" cy="15" r="1.2" fill="currentColor" />
              <circle cx="15" cy="9" r="1.2" fill="currentColor" />
              <circle cx="9" cy="15" r="1.2" fill="currentColor" />
            </svg>
          </button>
        </div>
        <span id="seed-help" className="field-help">
          {seedOk ? "Mixed with the house seed: nobody, not even the house, knows your number in advance." : "1–64 characters, no spaces."}
        </span>
      </div>

      <div className="round-summary">
        <span>
          Stake <strong>{p.stake} TAV</strong>
        </span>
        <span>
          Best case <strong>{p.maxPayout} TAV</strong>
        </span>
      </div>

      {p.connected ? (
        <button type="button" className="btn-gold" disabled={!p.canBet || p.busy || !seedOk} onClick={p.onBet}>
          {p.busy ? "Signing…" : p.stake ? `Bet ${p.stake} TAV` : "Place your chips"}
        </button>
      ) : (
        <button type="button" className="btn-gold" onClick={p.onBet}>
          Connect Adena to play
        </button>
      )}
      {p.blocker && <p className="round-blocker">{p.blocker}</p>}
      {p.needsGnot && (
        <p className="round-blocker">
          You need testnet GNOT to pay for gas.{" "}
          <a href={FAUCET_URL} target="_blank" rel="noreferrer">
            Get some from the Gno faucet ↗
          </a>
        </p>
      )}
    </section>
  );
}
