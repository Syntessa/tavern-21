import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "./components/Board";
import { ChipRack, LastSpins, type Toast, Toasts } from "./components/Bottom";
import { BlackjackTable } from "./components/BlackjackTable";
import { type Game, Header } from "./components/Header";
import { RoundPanel } from "./components/RoundPanel";
import { SealPanel } from "./components/SealPanel";
import { type Ball, Wheel } from "./components/Wheel";
import { useBlackjack } from "./hooks/useBlackjack";
import { useChainClock } from "./hooks/useChainClock";
import { useCountdown } from "./hooks/useCountdown";
import { useNow } from "./hooks/useNow";
import { useTable } from "./hooks/useTable";
import { useWallet } from "./hooks/useWallet";
import { BLOCK_SECONDS } from "./lib/config";
import { randomClientSeed } from "./lib/fairness";
import {
  type Layout,
  type Spot,
  colourOf,
  fromWagers,
  maxPayout,
  numberName,
  playerHue,
  stakeOf,
  toWagers,
} from "./lib/roulette";

export default function App() {
  const [game, setGameState] = useState<Game>(() => (window.location.hash === "#twenty-one" ? "twentyone" : "roulette"));
  const setGame = (g: Game) => {
    setGameState(g);
    window.history.replaceState(null, "", g === "twentyone" ? "#twenty-one" : "#roulette");
  };
  const table = useTable(game === "roulette");
  const wallet = useWallet();
  // ?as=<address> shows a player's hands read-only (demos, recordings): it never signs.
  const viewAs = useMemo(() => new URLSearchParams(window.location.search).get("as"), []);
  const bj = useBlackjack(wallet.address ?? viewAs, game === "twentyone");
  const now = useNow();

  const [layout, setLayout] = useState<Layout>({});
  const [placed, setPlaced] = useState<{ spot: Spot; amount: number }[]>([]);
  const [chip, setChip] = useState(25);
  const [seed, setSeed] = useState(randomClientSeed);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "err" ? 9000 : 5000);
  }, []);

  const { state, current, revealed } = table;
  // Block clock: every 3 s while a countdown runs or a reveal is awaited, every 15 s otherwise.
  const clock = useChainClock(!!current && (current.phase === "closed" || (current.phase === "open" && !!current.closesAt)));
  const params = state?.params;
  const address = wallet.address;
  const balance = wallet.player?.balance ?? null;

  // The player's bet already on the table in the open round, if any.
  const myCurrentBet = current?.bets?.find((b) => b.player === address) ?? null;
  const locked = myCurrentBet ? fromWagers(myCurrentBet.wagers) : null;

  // Closing time of the open round, estimated from real block timestamps,
  // shown as a countdown that only goes down (see useCountdown).
  // The block clock may see the closing block before the table poll does.
  const closedByHeight = current?.phase === "open" && !!current.closesAt && !!clock && clock.height >= current.closesAt;
  const counting = current?.phase === "open" && !!current.closesAt && !!clock && !closedByHeight;
  const remaining = useCountdown(
    counting ? `${state?.epoch}:${current!.id}` : null,
    counting ? clock!.timeOf(current!.closesAt) : null,
    now,
  );

  const stake = stakeOf(layout);
  const best = maxPayout(locked ?? layout);
  const roundOpen = current?.phase === "open";

  let blocker: string | null = null;
  if (!address) blocker = null;
  else if (myCurrentBet) blocker = "Your bet is in. Good luck.";
  else if (current && !roundOpen) blocker = null;
  else if (balance !== null && stake > balance) blocker = "Not enough chips: get 1,000 TAV from the rack.";
  const canBet = !!address && roundOpen && !myCurrentBet && stake > 0 && (balance === null || stake <= balance);

  const addChip = (spot: Spot) => {
    if (!params) return;
    if (!layout[spot] && Object.keys(layout).length >= params.maxWagers) {
      toast("info", `At most ${params.maxWagers} different spots per bet.`);
      return;
    }
    if (stake + chip > params.maxStake) {
      toast("info", `The table limit is ${params.maxStake} TAV per bet.`);
      return;
    }
    setLayout((l) => ({ ...l, [spot]: (l[spot] ?? 0) + chip }));
    setPlaced((p) => [...p, { spot, amount: chip }]);
  };

  const removeChip = (spot: Spot) => {
    setLayout((l) => {
      if (!l[spot]) return l;
      const next = { ...l, [spot]: Math.max(0, l[spot] - chip) };
      if (next[spot] === 0) delete next[spot];
      return next;
    });
  };

  const undo = () => {
    const last = placed[placed.length - 1];
    if (!last) return;
    setPlaced((p) => p.slice(0, -1));
    setLayout((l) => {
      const next = { ...l, [last.spot]: (l[last.spot] ?? 0) - last.amount };
      if (next[last.spot] <= 0) delete next[last.spot];
      return next;
    });
  };

  const clear = () => {
    setLayout({});
    setPlaced([]);
  };

  const connect = async () => {
    try {
      await wallet.connect();
    } catch (e) {
      toast("err", e instanceof Error ? e.message : String(e));
    }
  };

  const bet = async () => {
    if (!current) return;
    setBusy(true);
    try {
      await wallet.call("PlaceBet", [String(current.id), seed, toWagers(layout)]);
      toast("ok", `Bet placed on round ${current.id}. ${stake} TAV on the table.`);
      clear();
      setSeed(randomClientSeed());
      table.refresh();
    } catch (e) {
      toast("err", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const nextFaucet = wallet.player?.nextFaucetAt ?? 0;
  const canFaucet = !!address && !!state && (nextFaucet === 0 || state.height >= nextFaucet) && !busy;
  const faucetNote =
    address && state && nextFaucet > state.height
      ? `Next refill in ~${Math.ceil(((nextFaucet - state.height) * BLOCK_SECONDS) / 60)} min`
      : null;

  /** Signs a realm call; returns whether it went through. */
  const bjAction = async (func: string, args: string[], success: string) => {
    setBusy(true);
    try {
      await wallet.call(func, args);
      toast("ok", success);
      await bj.refresh();
      return true;
    } catch (e) {
      toast("err", e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const faucet = async () => {
    setBusy(true);
    try {
      await wallet.call("Faucet", []);
      toast("ok", "1,000 TAV added to your chips.");
    } catch (e) {
      toast("err", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // The latest revealed round is shown on the wheel. A reveal that happens
  // while the page is open is played as an animation; the first one loaded
  // is shown at rest.
  const featured = revealed[0] ?? null;
  // ?replay plays the latest spin on load (handy for demos and recordings).
  const replay = useMemo(() => new URLSearchParams(window.location.search).has("replay"), []);
  const firstFeatured = useRef<number | null | undefined>(undefined);
  if (firstFeatured.current === undefined && state && (!replay || featured)) {
    firstFeatured.current = replay ? -1 : featured?.id ?? null;
  }
  const animateKey = featured && featured.id !== firstFeatured.current ? `r${featured.id}` : null;

  const balls: Ball[] = useMemo(
    () =>
      (featured?.bets ?? [])
        .filter((b) => b.result >= 0)
        .map((b) => ({ key: b.player, n: b.result, hue: playerHue(b.player), mine: b.player === address })),
    [featured, address],
  );

  const [landedKey, setLandedKey] = useState<string | null>(null);
  const onLanded = useCallback(() => setLandedKey(animateKey), [animateKey]);
  const myFeaturedBet = featured?.bets?.find((b) => b.player === address) ?? null;
  const showResult = !!myFeaturedBet && !!animateKey && landedKey === animateKey;

  useEffect(() => {
    if (!showResult || !myFeaturedBet) return;
    const n = myFeaturedBet.result;
    const won = myFeaturedBet.payout > 0;
    toast(won ? "ok" : "info", `${numberName(n)} ${colourOf(n)} — ${won ? `you win ${myFeaturedBet.payout} TAV` : "no luck this time"}`);
  }, [showResult]);

  const spins = revealed
    .flatMap((r) => (r.bets ?? []).filter((b) => b.result >= 0).map((b) => ({ key: `${r.id}-${b.player}`, n: b.result, mine: b.player === address })))
    .slice(0, 14);

  const spinning = current?.phase === "closed" || closedByHeight;

  return (
    <div className="page">
      <div className="container">
        <Header
          game={game}
          onGame={setGame}
          height={Math.max(clock?.height ?? 0, state?.height ?? 0) || null}
          address={address}
          balance={wallet.player?.balance ?? null}
          connecting={wallet.connecting}
          onConnect={connect}
        />

        {game === "roulette" && table.error && (
          <p className="banner-error" role="status">
            {table.error.startsWith("The Gno RPC asked us to slow down")
              ? table.error
              : `Cannot reach the table right now (${table.error}). Retrying…`}
          </p>
        )}

        {game === "twentyone" ? (
          <>
            <BlackjackTable
              address={address}
              balance={wallet.player?.balance ?? null}
              height={Math.max(clock?.height ?? 0, bj.table?.height ?? 0) || null}
              hands={bj.hands}
              table={bj.table}
              busy={busy}
              onConnect={connect}
              onAction={bjAction}
            />
            <section className="bottom">
              <div className="rack">
                <span className="eyebrow">CHIPS · {wallet.player ? `${wallet.player.balance.toLocaleString("en-US")} TAV` : "—"}</span>
                <div className="rack-actions">
                  <button type="button" className="btn-text" onClick={faucet} disabled={!canFaucet} title={faucetNote ?? undefined}>
                    Get 1,000 TAV
                  </button>
                </div>
                {faucetNote && <span className="field-help">{faucetNote}</span>}
              </div>
              <BlackjackHistory hands={bj.hands?.recent ?? []} />
            </section>
            <footer className="footer">
              <p>Chips have no monetary value · every card is verifiable in your browser · no hole card, dealer stands on all 17s</p>
            </footer>
          </>
        ) : (
          <>
        <main id="table" className="salon">
          <SealPanel current={current} revealed={featured} focusPlayer={address} />

          <div className="salon-wheel">
            <Wheel spinning={spinning} balls={balls} animateKey={animateKey} onLanded={onLanded} />
            {showResult && myFeaturedBet && (
              <div className={`result is-${colourOf(myFeaturedBet.result)}`} role="status">
                <span className="result-number">{numberName(myFeaturedBet.result)}</span>
                <span className="result-text">
                  {myFeaturedBet.payout > 0 ? `+${myFeaturedBet.payout} TAV` : "The house wins"}
                </span>
              </div>
            )}
          </div>

          <RoundPanel
            round={current}
            remainingMs={remaining}
            noMoreBets={closedByHeight}
            seed={seed}
            onSeed={setSeed}
            stake={locked ? stakeOf(locked) : stake}
            maxPayout={best}
            canBet={canBet}
            blocker={blocker}
            busy={busy}
            onBet={address ? bet : connect}
            needsGnot={!!address && wallet.gnot === 0}
            connected={!!address}
          />
        </main>

        <Board
          layout={layout}
          locked={locked}
          disabled={!!locked || (!!current && !roundOpen)}
          onAdd={addChip}
          onRemove={removeChip}
        />

        <section className="bottom">
          <ChipRack
            selected={chip}
            onSelect={setChip}
            balance={wallet.player?.balance ?? null}
            canFaucet={canFaucet}
            faucetNote={faucetNote}
            onFaucet={faucet}
            onUndo={undo}
            onClear={clear}
            hasChips={stake > 0}
          />
          <LastSpins spins={spins} />
        </section>

        <footer className="footer">
          <p>Chips have no monetary value · every spin is verifiable in your browser · American roulette, house edge 5.26%</p>
        </footer>
          </>
        )}
      </div>
      <Toasts toasts={toasts} onClose={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}

function BlackjackHistory({ hands }: { hands: import("./lib/types").Hand[] }) {
  const done = hands.filter((h) => h.phase === "settled" || h.phase === "timedout");
  return (
    <div className="spins">
      <span className="eyebrow">LAST HANDS</span>
      <ol className="spins-list">
        {done.length === 0 && <li className="spins-empty">No hands yet</li>}
        {done.slice(0, 10).map((h) => (
          <li key={h.id} className={`spin ${h.payout > h.bet ? "is-green" : h.payout === h.bet ? "is-black" : "is-red"}`} title={`Hand ${h.id}: ${h.outcome}`}>
            {h.playerTotal}
          </li>
        ))}
      </ol>
    </div>
  );
}
