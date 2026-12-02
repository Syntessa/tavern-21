// Twenty-One rules and card helpers, mirroring realm/tavern/blackjack.gno.
import { bytesToHex, derive, hexToBytes, sha256 } from "./fairness";
import type { Hand } from "./types";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS = ["♠", "♥", "♦", "♣"];

export const rankOf = (c: number) => RANKS[c % 13];
export const suitOf = (c: number) => SUITS[Math.floor(c / 13)];
export const isRedSuit = (c: number) => Math.floor(c / 13) === 1 || Math.floor(c / 13) === 2;
export const cardName = (c: number) => rankOf(c) + suitOf(c);

/** Best total and whether an ace counts as 11. */
export function handValue(cards: number[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    const r = c % 13;
    if (r === 0) {
      aces++;
      total += 1;
    } else total += r >= 9 ? 10 : r + 1;
  }
  if (aces > 0 && total + 10 <= 21) return { total: total + 10, soft: true };
  return { total, soft: false };
}

export const isNatural = (cards: number[]) => cards.length === 2 && handValue(cards).total === 21;

/** sha256(link) == prev. */
export async function verifyChainLink(linkHex: string, prevHex: string): Promise<boolean> {
  const link = hexToBytes(linkHex);
  if (link.length !== 32) return false;
  return bytesToHex(await sha256(link)) === prevHex.toLowerCase();
}

export interface HandCheck {
  linksOk: boolean; // every revealed link hashes to the previous one (anchor first)
  cardsOk: boolean; // every card is derived from its link
}

/**
 * Re-verifies a hand in the browser: the revealed links follow the chain
 * committed before the hand, and the cards come from them, dealt in order
 * player, dealer, player, then player hits, then dealer draws.
 */
export async function verifyHand(h: Hand): Promise<HandCheck> {
  let prev = h.anchor;
  let linksOk = true;
  const derived: number[] = [];
  for (const l of h.links) {
    if (!(await verifyChainLink(l, prev))) linksOk = false;
    derived.push(await derive(l, h.id, h.player, h.clientSeed, 52));
    prev = l;
  }
  // Rebuild the dealing order from the hand's cards.
  const p = h.playerCards;
  const d = h.dealerCards;
  const expected: number[] = [];
  if (p.length >= 2 && d.length >= 1) expected.push(p[0], d[0], p[1], ...p.slice(2), ...d.slice(1));
  const cardsOk = expected.length === derived.length && expected.every((c, i) => c === derived[i]);
  return { linksOk, cardsOk };
}

export const OUTCOME_COPY: Record<string, string> = {
  blackjack: "Blackjack! Paid 3 to 2",
  win: "You win",
  push: "Push: your bet is returned",
  lose: "The house wins",
  bust: "Bust",
  timeout: "The house missed its reveal: maximum payout",
};
