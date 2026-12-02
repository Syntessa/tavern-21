import { colourOf, numberName } from "../lib/roulette";

export const CHIP_VALUES = [1, 5, 25, 100, 500];

interface RackProps {
  selected: number;
  onSelect: (v: number) => void;
  balance: number | null;
  canFaucet: boolean;
  faucetNote: string | null;
  onFaucet: () => void;
  onUndo: () => void;
  onClear: () => void;
  hasChips: boolean;
}

export function ChipRack(p: RackProps) {
  return (
    <div className="rack">
      <span className="eyebrow">CHIPS · {p.balance === null ? "—" : `${p.balance.toLocaleString("en-US")} TAV`}</span>
      <div className="rack-chips" role="radiogroup" aria-label="Chip value">
        {CHIP_VALUES.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={p.selected === v}
            className={`rack-chip chip-${v} ${p.selected === v ? "is-selected" : ""}`}
            onClick={() => p.onSelect(v)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="rack-actions">
        <button type="button" className="btn-text" onClick={p.onUndo} disabled={!p.hasChips}>
          Undo
        </button>
        <button type="button" className="btn-text" onClick={p.onClear} disabled={!p.hasChips}>
          Clear
        </button>
        <button type="button" className="btn-text" onClick={p.onFaucet} disabled={!p.canFaucet} title={p.faucetNote ?? undefined}>
          Get 1,000 TAV
        </button>
      </div>
      {p.faucetNote && <span className="field-help">{p.faucetNote}</span>}
    </div>
  );
}

export function LastSpins({ spins }: { spins: { key: string; n: number; mine: boolean }[] }) {
  return (
    <div className="spins">
      <span className="eyebrow">LAST SPINS</span>
      <ol className="spins-list">
        {spins.length === 0 && <li className="spins-empty">No spins yet</li>}
        {spins.map((s) => (
          <li key={s.key} className={`spin is-${colourOf(s.n)} ${s.mine ? "is-mine" : ""}`} title={s.mine ? "Your spin" : undefined}>
            {numberName(s.n)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export interface Toast {
  id: number;
  kind: "ok" | "err" | "info";
  text: string;
}

export function Toasts({ toasts, onClose }: { toasts: Toast[]; onClose: (id: number) => void }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast is-${t.kind}`}>
          <span>{t.text}</span>
          <button type="button" className="btn-icon" aria-label="Dismiss" onClick={() => onClose(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
