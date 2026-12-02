import { useCallback, useState } from "react";
import { getBlackjack, getPlayerHands } from "../lib/rpc";
import type { BlackjackTable, PlayerHands } from "../lib/types";
import { usePolling } from "./usePolling";

const HOUSE_TURN_MS = 2500; // the dealer is revealing: show cards as soon as they land
const PLAYER_TURN_MS = 10_000; // nothing changes until the player acts
const IDLE_MS = 15_000;
const TABLE_MS = 30_000; // pool and limits

/** The player's hands and the blackjack table, polled at the pace the hand needs. */
export function useBlackjack(address: string | null, enabled: boolean) {
  const [hands, setHands] = useState<PlayerHands | null>(null);
  const [table, setTable] = useState<BlackjackTable | null>(null);

  const pollHands = useCallback(async () => {
    if (address) setHands(await getPlayerHands(address));
  }, [address]);
  const pollTable = useCallback(async () => setTable(await getBlackjack()), []);

  const phase = hands?.active?.phase;
  const houseTurn = phase === "deal" || phase === "hit" || phase === "dealer";
  usePolling(pollHands, houseTurn ? HOUSE_TURN_MS : phase === "player" ? PLAYER_TURN_MS : IDLE_MS, enabled && !!address);
  usePolling(pollTable, TABLE_MS, enabled);

  const refresh = useCallback(() => pollHands().catch(() => {}), [pollHands]);
  return { hands, table, refresh };
}
