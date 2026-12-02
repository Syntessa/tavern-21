import { useCallback, useEffect, useState } from "react";
import { callRealm, connect as adenaConnect, currentAccount } from "../lib/adena";
import { getGnot, getPlayer } from "../lib/rpc";
import type { PlayerState } from "../lib/types";
import { usePolling } from "./usePolling";

const PLAYER_POLL_MS = 10_000; // chips and bets; refreshed at once after each transaction
const GNOT_POLL_MS = 60_000; // gas balance changes rarely

export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [gnot, setGnot] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);

  const pollPlayer = useCallback(async () => {
    if (address) setPlayer(await getPlayer(address));
  }, [address]);
  const pollGnot = useCallback(async () => {
    if (address) setGnot(await getGnot(address));
  }, [address]);

  usePolling(pollPlayer, PLAYER_POLL_MS, !!address);
  usePolling(pollGnot, GNOT_POLL_MS, !!address);

  /** Immediate refresh, after a transaction. */
  const refresh = useCallback(async () => {
    await Promise.all([pollPlayer(), pollGnot()]).catch(() => {});
  }, [pollPlayer, pollGnot]);

  // Reconnect silently when Adena already approved this site.
  useEffect(() => {
    currentAccount().then((a) => a && setAddress(a));
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const a = await adenaConnect();
      setAddress(a);
      return a;
    } finally {
      setConnecting(false);
    }
  }, []);

  const call = useCallback(
    async (func: string, args: string[]) => {
      if (!address) throw new Error("Connect Adena first");
      const res = await callRealm(address, func, args);
      refresh();
      return res;
    },
    [address, refresh],
  );

  return { address, player, gnot, connecting, connect, call, refresh };
}
