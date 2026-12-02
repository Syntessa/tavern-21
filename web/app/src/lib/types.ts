// Mirrors of the realm's JSON views (queries.gno).

export type Phase = "open" | "closed" | "revealed" | "expired";
export type BetStatus = "pending" | "settled" | "timedout";

export interface Params {
  bettingBlocks: number;
  revealTimeout: number;
  minWager: number;
  maxStake: number;
  maxWagers: number;
  maxBetsPerRound: number;
  faucetAmount: number;
  faucetCooldown: number;
}

export interface Bet {
  player: string;
  clientSeed: string;
  wagers: string;
  stake: number;
  maxPayout: number;
  result: number; // -1 until settled; 37 = 00
  payout: number;
  status: BetStatus;
}

export interface Round {
  id: number;
  phase: Phase;
  commit: string;
  openedAt: number;
  closesAt: number; // 0 until the first bet
  timeoutAt: number;
  seed: string | null;
  betCount: number;
  bets?: Bet[];
}

export interface TableState {
  height: number;
  house: string;
  epoch: number;
  bank: number;
  reserved: number;
  currentRound: number;
  lastRevealed: number;
  params: Params;
  round: Round | null;
}

export interface PlayerState {
  address: string;
  balance: number;
  nextFaucetAt: number;
  bets: { round: number; phase: Phase; bet: Bet }[];
}

export interface Stats {
  spins: number;
  staked: number;
  paid: number;
  counts: number[];
}

// Blackjack (Twenty-One) views.

export type HandPhase = "deal" | "player" | "hit" | "dealer" | "settled" | "timedout";

export interface Hand {
  id: number;
  player: string;
  clientSeed: string;
  bet: number;
  doubled: boolean;
  chainId: number;
  anchor: string;
  links: string[];
  playerCards: number[];
  dealerCards: number[];
  playerTotal: number;
  playerSoft: boolean;
  dealerTotal: number;
  phase: HandPhase;
  since: number;
  outcome: string;
  payout: number;
  maxPayout: number;
}

export interface BlackjackTable {
  height: number;
  epoch: number;
  pool: number;
  active: number;
  nextChainId: number;
  params: { minBet: number; maxBet: number; chainLength: number; revealTimeout: number; playerTimeout: number };
}

export interface PlayerHands {
  active: Hand | null;
  recent: Hand[];
}
