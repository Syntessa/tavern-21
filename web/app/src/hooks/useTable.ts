import { useCallback, useRef, useState } from "react";
import { getRound, getState } from "../lib/rpc";
import type { Round, TableState } from "../lib/types";
import { usePolling } from "./usePolling";

const HISTORY_ROUNDS = 8;
const POLL_MS = 3000;
/** Re-read the current round's bets at least this often, even if nothing seems to change. */
const ROUND_REFRESH_MS = 30_000;

/**
 * Polls the table. StateJSON (one request) is read every 3 s; the current
 * round's bets are only re-read when the state says the round changed (new
 * round, new bet, new phase); revealed rounds are read once and cached.
 */
export function useTable(enabled = true) {
  const [state, setState] = useState<TableState | null>(null);
  const [current, setCurrent] = useState<Round | null>(null);
  const [revealed, setRevealed] = useState<Round[]>([]);
  const [error, setError] = useState<string | null>(null);
  const cache = useRef(new Map<number, Round>());
  const epoch = useRef<number | null>(null);
  const roundSig = useRef("");
  const roundAt = useRef(0);
  const currentRef = useRef<Round | null>(null);

  const refresh = useCallback(async (force = false) => {
    try {
      const s = await getState();
      if (epoch.current !== null && epoch.current !== s.epoch) cache.current.clear(); // realm redeployed
      epoch.current = s.epoch;

      // The round summary in StateJSON tells whether its bets changed.
      const r = s.round;
      const sig = r ? `${s.epoch}:${r.id}:${r.betCount}:${r.phase}:${r.closesAt}` : `${s.epoch}:none`;
      let cur = currentRef.current;
      if (force || sig !== roundSig.current || Date.now() - roundAt.current > ROUND_REFRESH_MS) {
        cur = s.currentRound ? await getRound(s.currentRound) : null;
        roundSig.current = sig;
        roundAt.current = Date.now();
        currentRef.current = cur;
      } else if (cur && r) {
        cur = { ...cur, phase: r.phase }; // phase moves with height, without new bets
      }

      const ids: number[] = [];
      for (let id = s.lastRevealed; id > 0 && ids.length < HISTORY_ROUNDS; id--) ids.push(id);
      const missing = ids.filter((id) => !cache.current.has(id));
      const fetched = await Promise.all(missing.map((id) => getRound(id)));
      fetched.forEach((rr) => rr && rr.phase === "revealed" && cache.current.set(rr.id, rr));

      setState(s);
      setCurrent(cur);
      setRevealed(ids.map((id) => cache.current.get(id)).filter((x): x is Round => !!x));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e; // let the poller back off
    }
  }, []);

  usePolling(refresh, POLL_MS, enabled);

  const refreshNow = useCallback(() => refresh(true).catch(() => {}), [refresh]);
  return { state, current, revealed, error, refresh: refreshNow };
}
