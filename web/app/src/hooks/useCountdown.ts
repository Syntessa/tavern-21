import { useRef } from "react";

const SNAP_MS = 8000; // estimates this far off are taken as they are
const MIN_RATE = 0.8;
const MAX_RATE = 1.25;

/**
 * A countdown that only ever goes down. The estimated time left moves
 * whenever a block arrives early or late; instead of jumping, the displayed
 * value runs a little faster or slower (0.8×–1.25×) until it meets the
 * estimate. Returns the milliseconds to show, or null when there is no
 * countdown.
 */
export function useCountdown(key: string | null, deadline: number | null, now: number): number | null {
  const s = useRef<{ key: string; shown: number; at: number } | null>(null);
  if (key === null || deadline === null) {
    s.current = null;
    return null;
  }
  const estimate = Math.max(0, deadline - now);
  const prev = s.current;
  if (!prev || prev.key !== key || Math.abs(prev.shown - estimate) > SNAP_MS) {
    s.current = { key, shown: estimate, at: now };
    return estimate;
  }
  const dt = Math.max(0, now - prev.at);
  const rate = Math.min(MAX_RATE, Math.max(MIN_RATE, 1 + (prev.shown - estimate) / SNAP_MS));
  const shown = Math.max(0, prev.shown - dt * rate);
  s.current = { key, shown, at: now };
  return shown;
}
