import { useEffect, useState } from "react";
import { gnowebLink } from "../lib/config";
import { derive, verifyCommit } from "../lib/fairness";
import { POCKETS, numberName } from "../lib/roulette";
import type { Round } from "../lib/types";

interface Props {
  current: Round | null; // its commitment is sealed
  revealed: Round | null; // latest revealed round, verified here
  focusPlayer: string | null; // whose number to recompute (the player, else the first bet)
}

interface Check {
  commitOk: boolean;
  player: string;
  clientSeed: string;
  computed: number;
  onChain: number;
}

const groups = (hex: string) => hex.match(/.{1,8}/g) ?? [];

/**
 * The house's commitment for the open round, and an independent check of
 * the latest revealed round, computed in this browser with WebCrypto.
 */
export function SealPanel({ current, revealed, focusPlayer }: Props) {
  const [check, setCheck] = useState<Check | null>(null);

  useEffect(() => {
    let alive = true;
    setCheck(null);
    if (!revealed?.seed || !revealed.bets?.length) return;
    const bet = revealed.bets.find((b) => b.player === focusPlayer) ?? revealed.bets[0];
    (async () => {
      const commitOk = await verifyCommit(revealed.seed!, revealed.commit);
      const computed = await derive(revealed.seed!, revealed.id, bet.player, bet.clientSeed, POCKETS);
      if (alive) setCheck({ commitOk, player: bet.player, clientSeed: bet.clientSeed, computed, onChain: bet.result });
    })();
    return () => {
      alive = false;
    };
  }, [revealed, focusPlayer]);

  const ok = check && check.commitOk && check.computed === check.onChain;

  return (
    <section id="seal" className="seal panel-deco" aria-labelledby="seal-title">
      <span id="seal-title" className="eyebrow">
        THE SEAL
      </span>
      <div className={`seal-diamond ${current ? "" : "is-empty"}`} aria-hidden="true">
        <span>{current ? toRoman(current.id) : "—"}</span>
      </div>
      {current ? (
        <>
          <p className="seal-copy">
            The house sealed this commitment before anyone placed a bet. When the round closes it reveals its seed,
            and your browser checks that it matches.
          </p>
          <div className="seal-hash" aria-label={`Commitment ${current.commit}`}>
            {groups(current.commit).map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </div>
        </>
      ) : (
        <p className="seal-copy">Waiting for the house to open the next round.</p>
      )}

      {revealed && (
        <div className={`seal-verify ${ok ? "is-ok" : ""}`}>
          <span className="eyebrow">ROUND {revealed.id} · VERIFIED HERE</span>
          {!check ? (
            <p className="seal-step">{revealed.bets?.length ? "Checking…" : "No bets in this round."}</p>
          ) : (
            <ol className="seal-steps">
              <li>
                <Mark ok={check.commitOk} /> sha256(seed) matches the sealed commitment
              </li>
              <li>
                <Mark ok={check.computed === check.onChain} /> number for {check.player.slice(0, 6)}… recomputed:{" "}
                <strong>{numberName(check.computed)}</strong>
              </li>
            </ol>
          )}
          <a className="seal-link" href={gnowebLink(`round/${revealed.id}`)} target="_blank" rel="noreferrer">
            Open the round on gnoweb ↗
          </a>
        </div>
      )}
    </section>
  );
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`mark ${ok ? "is-ok" : "is-bad"}`} aria-label={ok ? "verified" : "mismatch"}>
      {ok ? "✓" : "✗"}
    </span>
  );
}

function toRoman(n: number): string {
  if (n <= 0 || n >= 4000) return String(n);
  const map: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
