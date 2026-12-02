import { useEffect, useState } from "react";
import { OUTCOME_COPY, type HandCheck, handValue, isRedSuit, rankOf, suitOf, verifyHand } from "../lib/blackjack";
import { gnowebLink } from "../lib/config";
import { isValidClientSeed, randomClientSeed } from "../lib/fairness";
import type { BlackjackTable as Table, Hand, PlayerHands } from "../lib/types";
import { CHIP_VALUES } from "./Bottom";

interface Props {
  address: string | null;
  balance: number | null;
  height: number | null;
  hands: PlayerHands | null;
  table: Table | null;
  busy: boolean;
  onConnect: () => void;
  onAction: (func: string, args: string[], success: string) => Promise<boolean>;
}

function Card({ c, index }: { c: number | null; index: number }) {
  if (c === null) {
    return <span className="pcard is-back" style={{ animationDelay: `${index * 0.12}s` }} aria-label="Card not dealt yet" />;
  }
  return (
    <span
      className={`pcard ${isRedSuit(c) ? "is-red" : ""}`}
      style={{ animationDelay: `${index * 0.12}s` }}
      aria-label={`${rankOf(c)} of ${["spades", "hearts", "diamonds", "clubs"][Math.floor(c / 13)]}`}
    >
      <span className="pcard-corner">
        {rankOf(c)}
        <br />
        {suitOf(c)}
      </span>
      <span className="pcard-pip" aria-hidden="true">
        {suitOf(c)}
      </span>
      <span className="pcard-corner is-bottom" aria-hidden="true">
        {rankOf(c)}
        <br />
        {suitOf(c)}
      </span>
    </span>
  );
}

const WAITING: Record<string, string> = {
  deal: "The dealer is dealing…",
  hit: "Drawing your card…",
  dealer: "The dealer plays…",
};

export function BlackjackTable({ address, balance, height, hands, table, busy, onConnect, onAction }: Props) {
  const [bet, setBet] = useState(25);
  const [seed, setSeed] = useState(randomClientSeed);
  const [check, setCheck] = useState<HandCheck | null>(null);

  const active = hands?.active ?? null;
  const last = hands?.recent?.[0] ?? null;
  const shown: Hand | null = active ?? last;
  const maxBet = table?.params.maxBet ?? 200;
  const minBet = table?.params.minBet ?? 1;
  const houseTurn = !!active && (active.phase === "deal" || active.phase === "hit" || active.phase === "dealer");
  const canClaim =
    houseTurn && height !== null && table !== null && height > active!.since + table.params.revealTimeout;

  // Verify the shown hand in the browser whenever new cards land.
  useEffect(() => {
    let alive = true;
    setCheck(null);
    if (shown && shown.links.length > 0) verifyHand(shown).then((c) => alive && setCheck(c));
    return () => {
      alive = false;
    };
  }, [shown?.id, shown?.links.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const dealerCards: (number | null)[] = shown ? [...shown.dealerCards] : [];
  if (shown && shown.dealerCards.length === 1 && shown.phase !== "settled" && shown.phase !== "timedout") {
    dealerCards.push(null); // no hole card: the second one is dealt after the player stands
  }
  const playerCards: (number | null)[] = shown ? [...shown.playerCards] : [];
  if (active?.phase === "deal") {
    playerCards.push(null, null);
    dealerCards.push(null);
  }
  if (active?.phase === "hit") playerCards.push(null);

  const total = (cards: number[]) => {
    if (cards.length === 0) return "";
    const v = handValue(cards);
    return v.soft && v.total < 21 ? `${v.total - 10} / ${v.total}` : String(v.total);
  };

  const seedOk = isValidClientSeed(seed);
  const deal = async () => {
    if (await onAction("StartHand", [seed, String(bet)], `Hand dealt: ${bet} TAV on the table.`)) setSeed(randomClientSeed());
  };

  return (
    <section className="bj" aria-label="Twenty-One table">
      <div className="bj-felt">
        <div className="bj-row">
          <span className="eyebrow">DEALER {shown && shown.dealerCards.length ? `· ${total(shown.dealerCards)}` : ""}</span>
          <div className="bj-cards">
            {dealerCards.length === 0 && <span className="bj-empty">The shoe is ready</span>}
            {dealerCards.map((c, i) => (
              <Card key={`d${shown?.id}-${i}-${c}`} c={c} index={i} />
            ))}
          </div>
        </div>

        <p className="bj-arc" aria-hidden="true">
          BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON ALL 17s · NO HOLE CARD
        </p>

        <div className="bj-row">
          <div className="bj-cards">
            {playerCards.length === 0 && <span className="bj-empty">Place your bet</span>}
            {playerCards.map((c, i) => (
              <Card key={`p${shown?.id}-${i}-${c}`} c={c} index={i} />
            ))}
          </div>
          <span className="eyebrow">
            YOU {shown && shown.playerCards.length ? `· ${total(shown.playerCards)}` : ""}
            {shown ? ` · BET ${shown.bet}${shown.doubled ? " (DOUBLED)" : ""}` : ""}
          </span>
        </div>

        {shown && (shown.phase === "settled" || shown.phase === "timedout") && (
          <div className={`bj-result is-${shown.payout > shown.bet ? "win" : shown.payout === shown.bet ? "push" : "lose"}`} role="status">
            <span className="bj-result-title">{OUTCOME_COPY[shown.outcome] ?? shown.outcome}</span>
            <span className="bj-result-pay">{shown.payout > 0 ? `+${shown.payout} TAV` : `−${shown.bet} TAV`}</span>
          </div>
        )}
      </div>

      <aside className="bj-panel panel-deco">
        <span className="eyebrow">{active ? `HAND · ${active.id}` : "TWENTY-ONE"}</span>

        {!address ? (
          <>
            <p className="round-copy">Connect your wallet to sit at the table.</p>
            <button type="button" className="btn-gold" onClick={onConnect}>
              Connect Adena to play
            </button>
          </>
        ) : active?.phase === "player" ? (
          <>
            <p className="round-copy">Your move. {handValue(active.playerCards).total} against the dealer’s {handValue(active.dealerCards).total}.</p>
            <div className="bj-actions">
              <button type="button" className="btn-gold" disabled={busy} onClick={() => onAction("Hit", [String(active.id)], "Card requested.")}>
                Hit
              </button>
              <button type="button" className="btn-outline" disabled={busy} onClick={() => onAction("Stand", [String(active.id)], "You stand. The dealer plays.")}>
                Stand
              </button>
              {active.playerCards.length === 2 && (
                <button
                  type="button"
                  className="btn-outline"
                  disabled={busy || (balance !== null && balance < active.bet)}
                  onClick={() => onAction("Double", [String(active.id)], "Doubled: one more card.")}
                >
                  Double
                </button>
              )}
            </div>
          </>
        ) : houseTurn ? (
          <>
            <p className="round-clock is-closed">{WAITING[active!.phase]}</p>
            <p className="field-help">Each card is a link of a hash chain the house sealed before your hand.</p>
            {canClaim && (
              <button type="button" className="btn-gold" disabled={busy} onClick={() => onAction("ClaimBJTimeout", [String(active!.id)], "Maximum payout claimed.")}>
                Claim {active!.maxPayout} TAV (house timed out)
              </button>
            )}
          </>
        ) : (
          <>
            <div className="field">
              <span className="eyebrow">YOUR BET · {bet} TAV</span>
              <div className="bj-bet">
                {CHIP_VALUES.filter((v) => v <= maxBet).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`rack-chip chip-${v} ${bet === v ? "is-selected" : ""}`}
                    onClick={() => setBet(Math.min(maxBet, Math.max(minBet, v)))}
                    aria-pressed={bet === v}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="bj-seed" className="eyebrow">
                YOUR SEED
              </label>
              <div className="field-row">
                <input id="bj-seed" value={seed} onChange={(e) => setSeed(e.target.value)} spellCheck={false} aria-invalid={!seedOk} />
                <button type="button" className="btn-icon" onClick={() => setSeed(randomClientSeed())} aria-label="New random seed">
                  ↻
                </button>
              </div>
            </div>
            <button
              type="button"
              className="btn-gold"
              disabled={busy || !seedOk || (balance !== null && balance < bet) || table?.pool === 0}
              onClick={deal}
            >
              {busy ? "Signing…" : `Deal · ${bet} TAV`}
            </button>
            {table?.pool === 0 && <p className="field-help">The dealer is shuffling a new shoe. One moment.</p>}
            {balance !== null && balance < bet && <p className="field-help">Not enough chips: get 1,000 TAV from the roulette rack.</p>}
          </>
        )}

        {shown && shown.links.length > 0 && (
          <div className={`seal-verify ${check && check.linksOk && check.cardsOk ? "is-ok" : ""}`}>
            <span className="eyebrow">HAND {shown.id} · VERIFIED HERE</span>
            {!check ? (
              <p className="seal-step">Checking…</p>
            ) : (
              <ol className="seal-steps">
                <li>
                  <span className={`mark ${check.linksOk ? "is-ok" : "is-bad"}`}>{check.linksOk ? "✓" : "✗"}</span>
                  {shown.links.length} links follow the chain sealed before the hand
                </li>
                <li>
                  <span className={`mark ${check.cardsOk ? "is-ok" : "is-bad"}`}>{check.cardsOk ? "✓" : "✗"}</span>
                  every card comes from its link and your seed
                </li>
              </ol>
            )}
            <a className="seal-link" href={gnowebLink(`hand/${shown.id}`)} target="_blank" rel="noreferrer">
              Open the hand on gnoweb ↗
            </a>
          </div>
        )}
      </aside>
    </section>
  );
}
