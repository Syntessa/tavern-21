import { useEffect, useMemo, useRef } from "react";
import { WHEEL_ORDER, colourOf, numberName } from "../lib/roulette";

export interface Ball {
  key: string; // player address
  n: number; // pocket number (37 = 00)
  hue: number;
  mine: boolean;
}

interface Props {
  spinning: boolean; // round closed: waiting for the reveal
  balls: Ball[]; // the latest revealed round
  animateKey: string | null; // changes when a fresh reveal should be played
  onLanded?: () => void;
}

const SIZE = 470;
const C = SIZE / 2;
const R_OUT = 213; // pocket ring outer radius
const R_IN = 135; // pocket ring inner radius
const SEG = 360 / WHEEL_ORDER.length;
const BALL_REST = -152; // translateY of a ball sitting in its pocket
const BALL_TRACK = -205; // translateY on the outer track

const FILL = { red: "#8a1d22", black: "#121316", green: "#0e5a4b" } as const;

function polar(r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function wedge(i: number) {
  const a0 = i * SEG - SEG / 2;
  const a1 = a0 + SEG;
  const [x0, y0] = polar(R_OUT, a0);
  const [x1, y1] = polar(R_OUT, a1);
  const [x2, y2] = polar(R_IN, a1);
  const [x3, y3] = polar(R_IN, a0);
  return `M${x0} ${y0} A${R_OUT} ${R_OUT} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${R_IN} ${R_IN} 0 0 0 ${x3} ${y3} Z`;
}

const angleOf = (n: number) => WHEEL_ORDER.indexOf(n) * SEG;

export function Wheel({ spinning, balls, animateKey, onLanded }: Props) {
  const ballRefs = useRef(new Map<string, HTMLSpanElement>());
  const played = useRef<string | null>(null);

  const pockets = useMemo(
    () => WHEEL_ORDER.map((n, i) => ({ n, i, d: wedge(i), fill: FILL[colourOf(n)], label: numberName(n) })),
    [],
  );

  // Choreography: each ball runs around the outer track, slows down and
  // drops into its own pocket. The result is already known on-chain, so this
  // is a scripted animation, not physics.
  useEffect(() => {
    if (!animateKey || played.current === animateKey) return;
    played.current = animateKey;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let landed = 0;
    balls.forEach((b, idx) => {
      const el = ballRefs.current.get(b.key);
      if (!el) return;
      const end = angleOf(b.n) + 360 * (4 + idx);
      const anim = el.animate(
        reduce
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { transform: `rotate(${-40 * idx}deg) translateY(${BALL_TRACK}px)` },
              { transform: `rotate(${end - 50}deg) translateY(${BALL_TRACK + 4}px)`, offset: 0.78 },
              { transform: `rotate(${end - 8}deg) translateY(${BALL_REST - 12}px)`, offset: 0.92 },
              { transform: `rotate(${end}deg) translateY(${BALL_REST}px)` },
            ],
        { duration: reduce ? 300 : 5200 + idx * 350, easing: "cubic-bezier(.15,.55,.25,1)", fill: "none" },
      );
      anim.onfinish = () => {
        landed++;
        if (landed === balls.length) onLanded?.();
      };
    });
  }, [animateKey, balls, onLanded]);

  return (
    <div className="wheel-stage">
      <div className="wheel-sunburst" aria-hidden="true" />
      <div
        className={`wheel ${spinning ? "is-spinning" : ""}`}
        role="img"
        aria-label={
          balls.length
            ? `Roulette wheel. Last results: ${balls.map((b) => numberName(b.n)).join(", ")}`
            : "Roulette wheel"
        }
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="wheel-rotor" aria-hidden="true">
          <circle cx={C} cy={C} r={C - 2} fill="#0c0d0f" stroke="var(--gold)" strokeWidth="2" />
          <circle cx={C} cy={C} r={R_OUT + 8} fill="none" stroke="rgba(227,204,147,.35)" strokeWidth="1" />
          {pockets.map((p) => (
            <path key={p.n} d={p.d} fill={p.fill} stroke="var(--gold)" strokeWidth="0.8" />
          ))}
          {pockets.map((p) => {
            const [x, y] = polar((R_OUT + R_IN) / 2 + 20, p.i * SEG);
            return (
              <text
                key={`t${p.n}`}
                x={x}
                y={y}
                transform={`rotate(${p.i * SEG} ${x} ${y})`}
                className="wheel-number"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {p.label}
              </text>
            );
          })}
          <circle cx={C} cy={C} r={R_IN - 1} fill="#0c0d0f" stroke="var(--gold)" strokeWidth="1" />
          <circle cx={C} cy={C} r={R_IN - 12} fill="none" stroke="rgba(227,204,147,.45)" strokeWidth="1" />
          {Array.from({ length: 16 }, (_, i) => {
            const [x0, y0] = polar(40, i * 22.5);
            const [x1, y1] = polar(R_IN - 18, i * 22.5);
            return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgba(227,204,147,.55)" strokeWidth="1" />;
          })}
          <rect
            x={C - 35}
            y={C - 35}
            width="70"
            height="70"
            transform={`rotate(45 ${C} ${C})`}
            fill="url(#turret)"
            stroke="#0c0d0f"
            strokeWidth="6"
          />
          <defs>
            <linearGradient id="turret" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6e6bb" />
              <stop offset="1" stopColor="#9c8550" />
            </linearGradient>
          </defs>
        </svg>
        {spinning && <span className="ball ball-orbit" aria-hidden="true" />}
        {!spinning &&
          balls.map((b) => (
            <span
              key={b.key}
              ref={(el) => {
                if (el) ballRefs.current.set(b.key, el);
                else ballRefs.current.delete(b.key);
              }}
              className={`ball ${b.mine ? "is-mine" : ""}`}
              style={
                {
                  "--ball-hue": b.hue,
                  transform: `rotate(${angleOf(b.n)}deg) translateY(${BALL_REST}px)`,
                } as React.CSSProperties
              }
              aria-hidden="true"
            />
          ))}
      </div>
    </div>
  );
}
