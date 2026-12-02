import { DOUBLE_ZERO, colourOf, type Layout, type Spot, splitSpot, spotLabel } from "../lib/roulette";

interface Props {
  layout: Layout; // chips being placed (editable)
  locked: Layout | null; // the bet already sent for this round
  disabled: boolean;
  onAdd: (spot: Spot) => void;
  onRemove: (spot: Spot) => void;
}

const ROWS = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
];
const OUTSIDE: Spot[] = ["low", "even", "red", "black", "odd", "high"];

/** Number at column c (0..11), row r (0 = top). */
const at = (c: number, r: number) => 3 * c + 3 - r;

interface Hotspot {
  spot: Spot;
  x: number | null; // fraction of the 12 number columns; null = inside the zeros column
  y: number; // fraction of the 3 rows
  kind: "split" | "corner" | "street" | "line";
}

/**
 * Split and corner spots sit on the lines between numbers: a chip on an edge
 * covers the two numbers it touches, on an intersection the four around it.
 */
const HOTSPOTS: Hotspot[] = (() => {
  const out: Hotspot[] = [];
  for (let c = 0; c < 12; c++) {
    for (let r = 0; r < 3; r++) {
      const n = at(c, r);
      if (r < 2) out.push({ spot: splitSpot(n, n - 1), x: (c + 0.5) / 12, y: (r + 1) / 3, kind: "split" });
      if (c < 11) out.push({ spot: splitSpot(n, n + 3), x: (c + 1) / 12, y: (r + 0.5) / 3, kind: "split" });
      if (c < 11 && r < 2) out.push({ spot: `corner:${n - 1}`, x: (c + 1) / 12, y: (r + 1) / 3, kind: "corner" });
    }
    // Streets and six lines sit on the outer edge of the layout, under the
    // column (3 numbers) or between two columns (6 numbers).
    out.push({ spot: `street:${3 * c + 1}`, x: (c + 0.5) / 12, y: 1, kind: "street" });
    if (c < 11) out.push({ spot: `line:${3 * c + 1}`, x: (c + 1) / 12, y: 1, kind: "line" });
  }
  // American zeros: 00 on top (next to 3), 0 below (next to 1); both touch 2.
  out.push({ spot: splitSpot(3, DOUBLE_ZERO), x: 0, y: 0.5 / 3, kind: "split" });
  out.push({ spot: splitSpot(2, DOUBLE_ZERO), x: 0, y: 1.25 / 3, kind: "split" });
  out.push({ spot: splitSpot(0, 2), x: 0, y: 1.75 / 3, kind: "split" });
  out.push({ spot: splitSpot(0, 1), x: 0, y: 2.5 / 3, kind: "split" });
  out.push({ spot: splitSpot(0, DOUBLE_ZERO), x: null, y: 0.5, kind: "split" });
  return out;
})();

function Chip({ amount, locked, small }: { amount: number; locked: boolean; small?: boolean }) {
  return (
    <span className={`board-chip ${locked ? "is-locked" : ""} ${small ? "is-small" : ""}`} aria-hidden="true">
      {amount >= 1000 ? `${Math.round(amount / 100) / 10}k` : amount}
    </span>
  );
}

export function Board({ layout, locked, disabled, onAdd, onRemove }: Props) {
  const amountOf = (s: Spot) => (locked ? locked[s] ?? 0 : layout[s] ?? 0);
  const handlers = (s: Spot) => ({
    disabled,
    onClick: () => onAdd(s),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      onRemove(s);
    },
  });

  const spot = (s: Spot, className: string, label: React.ReactNode) => {
    const amount = amountOf(s);
    return (
      <button
        key={s}
        type="button"
        className={`board-spot ${className}`}
        aria-label={`${spotLabel(s)}${amount ? `, ${amount} chips` : ""}`}
        {...handlers(s)}
      >
        {label}
        {amount > 0 && <Chip amount={amount} locked={!!locked} />}
      </button>
    );
  };

  return (
    <section className="board" aria-label="Betting layout">
      <div className="board-grid">
        <div className="board-zeros">
          {spot("straight:00", "is-green", "00")}
          {spot("straight:0", "is-green", "0")}
        </div>
        <div className="board-numbers">
          {ROWS.map((row, r) => (
            <div key={r} className="board-row">
              {row.map((n) => spot(`straight:${n}`, `is-${colourOf(n)}`, n))}
              {spot(`column:${3 - r}`, "is-meta", "2:1")}
            </div>
          ))}
          {HOTSPOTS.map((h) => {
            const amount = amountOf(h.spot);
            return (
              <button
                key={h.spot}
                type="button"
                className={`board-hot is-${h.kind} ${amount ? "has-chip" : ""}`}
                style={{
                  left: h.x === null ? "-35px" : `calc((100% - 72px) * ${h.x})`,
                  top: `${h.y * 100}%`,
                }}
                aria-label={`${spotLabel(h.spot)}${amount ? `, ${amount} chips` : ""}`}
                title={spotLabel(h.spot)}
                {...handlers(h.spot)}
              >
                {amount > 0 && <Chip amount={amount} locked={!!locked} small />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="board-outside">
        {[1, 2, 3].map((d) => spot(`dozen:${d}`, "is-meta is-dozen", spotLabel(`dozen:${d}`).toUpperCase()))}
        {OUTSIDE.map((s) => spot(s, `is-meta ${s === "red" ? "is-red-text" : ""}`, spotLabel(s).toUpperCase()))}
      </div>
      <p className="board-hint">
        {locked
          ? "Your bet is on the table for this round."
          : "Click a number, an edge (split 17:1), a corner (8:1), or the bottom edge: under a column for a street (11:1), between two for a six line (5:1) · right-click removes a chip."}
      </p>
    </section>
  );
}
