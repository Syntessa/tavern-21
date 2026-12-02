import { NETWORK } from "../lib/config";

interface Props {
  height: number | null;
  address: string | null;
  balance: number | null;
  connecting: boolean;
  onConnect: () => void;
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const fmt = (n: number) => n.toLocaleString("en-US");

export function Header({ height, address, balance, connecting, onConnect }: Props) {
  return (
    <header className="header">
      <nav aria-label="Main" className="header-nav">
        <a href="#table" aria-current="page">
          Roulette
        </a>
        <span className="header-soon" title="Coming soon">
          Twenty-One
        </span>
        <a href="#seal">The Seal</a>
      </nav>
      <div className="brand">
        <span className="brand-rule" aria-hidden="true" />
        <h1 className="brand-name">TAVERN&#8239;21</h1>
        <span className="brand-tag">THE PRIVATE SALON · GNO.LAND</span>
      </div>
      <div className="header-side">
        <span className="header-net">
          <span className="dot" aria-hidden="true" />
          {NETWORK.chainId.toUpperCase()} · {height ? `BLOCK ${fmt(height)}` : "CONNECTING…"}
        </span>
        {address ? (
          <span className="header-wallet" title={address}>
            <span>{short(address)}</span>
            <strong>{balance === null ? "…" : `${fmt(balance)} TAV`}</strong>
          </span>
        ) : (
          <button type="button" className="btn-outline" onClick={onConnect} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect Adena"}
          </button>
        )}
      </div>
    </header>
  );
}
