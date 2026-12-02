// American roulette rules, mirroring realm/tavern/wagers.gno.

export const POCKETS = 38;
export const DOUBLE_ZERO = 37; // internal value of "00"

/** Pockets clockwise from the top, American wheel. */
export const WHEEL_ORDER = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21,
  33, 16, 4, 23, 35, 14, 2,
];

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const isRed = (n: number) => RED.has(n);
export const isGreen = (n: number) => n === 0 || n === DOUBLE_ZERO;
export const numberName = (n: number) => (n === DOUBLE_ZERO ? "00" : String(n));
export type Colour = "red" | "black" | "green";
export const colourOf = (n: number): Colour => (isGreen(n) ? "green" : isRed(n) ? "red" : "black");

/**
 * A spot on the layout, in the realm's canonical form: "straight:17",
 * "straight:00", "split:17-20" (lower first, 00 last), "corner:16" (lowest
 * of the four), "red", "dozen:2"…
 */
export type Spot = string;

export const SPOT_LABELS: Record<string, string> = {
  red: "Red",
  black: "Black",
  even: "Even",
  odd: "Odd",
  low: "1–18",
  high: "19–36",
};

export function spotLabel(spot: Spot): string {
  const [kind, target] = spot.split(":");
  if (kind === "straight") return target;
  if (kind === "split") return `Split ${target.replace("-", "/")}`;
  if (kind === "corner") {
    const a = Number(target);
    return `Corner ${a}/${a + 1}/${a + 3}/${a + 4}`;
  }
  if (kind === "street") return `Street ${target}–${Number(target) + 2}`;
  if (kind === "line") return `Six line ${target}–${Number(target) + 5}`;
  if (kind === "dozen") return ["1st", "2nd", "3rd"][Number(target) - 1] + " 12";
  if (kind === "column") return `Column ${target}`;
  return SPOT_LABELS[kind] ?? spot;
}

const MULTIPLIER: Record<string, number> = { straight: 36, split: 18, corner: 9, street: 12, line: 6, dozen: 3, column: 3 };
const multiplier = (kind: string) => MULTIPLIER[kind] ?? 2;

const num = (t: string) => (t === "00" ? DOUBLE_ZERO : Number(t));

/** Canonical split spot for two pockets: lower internal value first. */
export function splitSpot(a: number, b: number): Spot {
  const [x, y] = a < b ? [a, b] : [b, a];
  return `split:${numberName(x)}-${numberName(y)}`;
}

function covers(spot: Spot, n: number): boolean {
  const [kind, t] = spot.split(":");
  if (kind === "straight") return num(t) === n;
  if (kind === "split") return t.split("-").map(num).includes(n);
  if (kind === "corner") {
    const a = Number(t);
    return n === a || n === a + 1 || n === a + 3 || n === a + 4;
  }
  if (kind === "street") return n >= Number(t) && n <= Number(t) + 2;
  if (kind === "line") return n >= Number(t) && n <= Number(t) + 5;
  if (n < 1 || n > 36) return false; // 0 and 00 beat every outside bet
  const target = Number(t);
  switch (kind) {
    case "red":
      return isRed(n);
    case "black":
      return !isRed(n);
    case "even":
      return n % 2 === 0;
    case "odd":
      return n % 2 === 1;
    case "low":
      return n <= 18;
    case "high":
      return n >= 19;
    case "dozen":
      return Math.floor((n - 1) / 12) + 1 === target;
    case "column":
      return ((n - 1) % 3) + 1 === target;
  }
  return false;
}

export type Layout = Record<Spot, number>; // spot -> chips

/** Chips returned when n comes out (stake included). */
export function payout(layout: Layout, n: number): number {
  return Object.entries(layout).reduce(
    (sum, [spot, amount]) => sum + (covers(spot, n) ? amount * multiplier(spot.split(":")[0]) : 0),
    0,
  );
}

export const maxPayout = (layout: Layout) => {
  let max = 0;
  for (let n = 0; n < POCKETS; n++) max = Math.max(max, payout(layout, n));
  return max;
};

export const stakeOf = (layout: Layout) => Object.values(layout).reduce((a, b) => a + b, 0);

/** The realm's wager string: "straight:17:10,red:20". */
export const toWagers = (layout: Layout) =>
  Object.entries(layout)
    .filter(([, a]) => a > 0)
    .map(([spot, a]) => `${spot}:${a}`)
    .join(",");

/** Parses a realm wager string back into a layout. */
export function fromWagers(wagers: string): Layout {
  const out: Layout = {};
  for (const part of wagers.split(",")) {
    const f = part.trim().split(":");
    if (f.length < 2) continue;
    const amount = Number(f[f.length - 1]);
    const spot = f.length === 3 ? `${f[0]}:${f[1]}` : f[0];
    out[spot] = (out[spot] ?? 0) + amount;
  }
  return out;
}

/** A stable colour for a player's ball, from their address. */
export function playerHue(addr: string): number {
  let h = 0;
  for (const c of addr) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
}
