import { useCallback, useRef, useState } from "react";
import { BLOCK_SECONDS } from "../lib/config";
import { getBlockTime, getLatestBlock } from "../lib/rpc";
import { usePolling } from "./usePolling";

/** Fast while a countdown is running, slow otherwise (only the header uses it). */
const ACTIVE_POLL_MS = 3000;
const IDLE_POLL_MS = 15_000;
const AVG_WINDOW = 100; // blocks used to measure the average block time
const AVG_REFRESH_MS = 10 * 60 * 1000;
const LAG_SAMPLES = 20;
const LIVE_WINDOW = 15; // recent block intervals kept
const MIN_LIVE_SAMPLES = 4;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export interface ChainClock {
  height: number;
  /** Estimated local time (ms) at which `height` becomes visible to us. */
  timeOf: (height: number) => number;
  avgBlockMs: number;
}

/**
 * Tracks the chain's pace from real block timestamps, so countdowns are
 * expressed in wall-clock time instead of "blocks × a constant".
 *
 * - The block time is the median of the last intervals seen live, so one
 *   unusually fast or slow block does not move it; until a few have been
 *   seen, the average of the last 100 blocks is used.
 * - The offset between chain time and local time (clock skew plus the delay
 *   before a block is visible through the RPC) is the median of the recent
 *   ones, so a single slow or fast poll does not push the estimate around.
 */
export function useChainClock(active: boolean): ChainClock | null {
  const [anchor, setAnchor] = useState<{ height: number; chainTime: number } | null>(null);
  const [avgBlockMs, setAvg] = useState(BLOCK_SECONDS * 1000);
  const live = useRef<{ intervals: number[]; prev: { height: number; time: number } | null }>({
    intervals: [],
    prev: null,
  });
  const lags = useRef<number[]>([]);
  const [offset, setOffset] = useState(0);
  const avgAt = useRef(0);
  const last = useRef(0);

  const tick = useCallback(async () => {
    {
      const b = await getLatestBlock();
      if (b.height <= last.current) return;
      // How late we see a block is only measurable when exactly one new block
      // came since the last poll: after a slow (idle) poll the block may have
      // been sitting there for many seconds.
      const fresh = last.current > 0 && b.height === last.current + 1;
      last.current = b.height;
      if (fresh || lags.current.length === 0) {
        const lag = Date.now() - b.time;
        lags.current = [...lags.current.slice(-(LAG_SAMPLES - 1)), lag];
        setOffset(median(lags.current));
      }
      setAnchor({ height: b.height, chainTime: b.time });

      const l = live.current;
      if (l.prev && b.time > l.prev.time) {
        const interval = (b.time - l.prev.time) / (b.height - l.prev.height);
        l.intervals = [...l.intervals.slice(-(LIVE_WINDOW - 1)), interval];
        if (l.intervals.length >= MIN_LIVE_SAMPLES) setAvg(median(l.intervals));
      }
      l.prev = { height: b.height, time: b.time };

      const window = Math.min(AVG_WINDOW, b.height - 1);
      if (live.current.intervals.length < MIN_LIVE_SAMPLES && Date.now() - avgAt.current > AVG_REFRESH_MS && window >= 10) {
        avgAt.current = Date.now();
        const old = await getBlockTime(b.height - window);
        const avg = (b.time - old) / window;
        if (avg > 500 && avg < 30_000) setAvg(avg);
      }
    }
  }, []);

  usePolling(tick, active ? ACTIVE_POLL_MS : IDLE_POLL_MS);

  if (!anchor) return null;
  return {
    height: anchor.height,
    avgBlockMs,
    timeOf: (h: number) => anchor.chainTime + offset + (h - anchor.height) * avgBlockMs,
  };
}
