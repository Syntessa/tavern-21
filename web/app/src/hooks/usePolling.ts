import { useEffect, useRef, useState } from "react";
import { RateLimitError } from "../lib/rpc";

const MIN_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 60_000;

/** Whether the page is visible (polling stops for background tabs). */
export function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return visible;
}

/**
 * Runs `task` now and then again `delayMs` after each run finishes (never
 * overlapping), only while `enabled` and the page is visible.
 *
 * - `delayMs` may change between runs (adaptive intervals).
 * - On errors it backs off 5 s → 10 s → … → 60 s.
 * - When the RPC rate-limits us it waits exactly as long as it asked.
 */
export function usePolling(task: () => Promise<void>, delayMs: number, enabled = true) {
  const visible = usePageVisible();
  const taskRef = useRef(task);
  const delayRef = useRef(delayMs);
  taskRef.current = task;
  delayRef.current = delayMs;

  useEffect(() => {
    if (!enabled || !visible) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let backoff = 0;

    const run = async () => {
      let wait = delayRef.current;
      try {
        await taskRef.current();
        backoff = 0;
      } catch (e) {
        if (e instanceof RateLimitError) {
          wait = Math.max(e.until - Date.now(), MIN_BACKOFF_MS);
        } else {
          backoff = backoff ? Math.min(backoff * 2, MAX_BACKOFF_MS) : MIN_BACKOFF_MS;
          wait = Math.max(wait, backoff);
        }
      }
      if (!stopped) timer = setTimeout(run, wait);
    };
    run();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled, visible]);
}
