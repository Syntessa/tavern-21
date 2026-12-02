// Read-only access to the chain: JSON-RPC, no wallet, no gas.
//
// The public RPC limits requests per IP. Every request goes through rpc(),
// which counts them and, once the node says "rate limit exceeded", stops
// sending anything until the time it asked for has passed: no poller can
// extend the ban by retrying.
import { NETWORK, REALM } from "./config";
import type { BlackjackTable, PlayerHands, PlayerState, Round, Stats, TableState } from "./types";

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const unb64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** The node asked us to slow down; nothing is sent until `until`. */
export class RateLimitError extends Error {
  constructor(public until: number) {
    super(`The Gno RPC asked us to slow down. Reconnecting at ${new Date(until).toLocaleTimeString()}.`);
  }
}

const DEFAULT_RETRY_S = 60;
let blockedUntil = 0;

/** Requests actually sent, for diagnostics (window.__tavernRpc). */
export const rpcStats = { sent: 0, since: Date.now() };
(globalThis as Record<string, unknown>).__tavernRpc = rpcStats;

/** Seconds to wait, from a message like "retry after 600 seconds". */
export function retryAfterSeconds(message: string): number | null {
  if (!/rate limit/i.test(message)) return null;
  const m = message.match(/retry after (\d+)/i);
  return m ? Number(m[1]) : DEFAULT_RETRY_S;
}

export const rateLimitedUntil = () => blockedUntil;

async function rpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
  if (Date.now() < blockedUntil) throw new RateLimitError(blockedUntil);
  rpcStats.sent++;
  const res = await fetch(NETWORK.rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  let body: { result?: T; error?: { message?: string } } | null = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  const msg = body?.error?.message ?? "";
  const retry = retryAfterSeconds(msg) ?? (res.status === 429 ? DEFAULT_RETRY_S : null);
  if (retry !== null) {
    blockedUntil = Date.now() + retry * 1000;
    throw new RateLimitError(blockedUntil);
  }
  if (!res.ok) throw new Error(`RPC ${res.status}`);
  if (body?.error) throw new Error(msg || "RPC error");
  return body?.result as T;
}

async function abciQuery(path: string, data: string): Promise<string> {
  const r = await rpc<{ response?: { ResponseBase?: { Error: unknown; Data?: string; Log?: string } } }>(
    "abci_query",
    { path, data: b64(data) },
  );
  const base = r?.response?.ResponseBase;
  if (!base) throw new Error("Unexpected RPC response");
  if (base.Error) throw new Error(base.Log || "Query failed");
  return base.Data ? unb64(base.Data) : "";
}

/**
 * vm/qeval prints a string result as `("<go-quoted>" string)`. The realm's
 * JSON views only contain ASCII, so the Go-quoted literal is valid JSON.
 */
export function parseStringResult(out: string): string {
  const m = out.trim().match(/^\((".*") string\)$/s);
  if (!m) throw new Error(`Unexpected qeval output: ${out.slice(0, 120)}`);
  return JSON.parse(m[1]) as string;
}

async function qevalJSON<T>(expr: string): Promise<T> {
  const out = await abciQuery("vm/qeval", `${REALM}.${expr}`);
  return JSON.parse(parseStringResult(out)) as T;
}

export const getState = () => qevalJSON<TableState>("StateJSON()");
export const getRound = (id: number) => qevalJSON<Round | null>(`RoundJSON(${id})`);
export const getPlayer = (addr: string) => qevalJSON<PlayerState>(`PlayerJSON("${addr}")`);
export const getStats = () => qevalJSON<Stats>("StatsJSON()");
export const getBlackjack = () => qevalJSON<BlackjackTable>("BlackjackJSON()");
export const getPlayerHands = (addr: string) => qevalJSON<PlayerHands>(`PlayerHandsJSON("${addr}")`);

/** GNOT balance of an address, in ugnot. */
export async function getGnot(addr: string): Promise<number> {
  const out = await abciQuery(`bank/balances/${addr}`, "");
  const m = out.match(/(\d+)ugnot/);
  return m ? Number(m[1]) : 0;
}

/** Latest block height and its timestamp (ms since epoch, chain time). */
export async function getLatestBlock(): Promise<{ height: number; time: number }> {
  const r = await rpc<{ sync_info: { latest_block_height: string; latest_block_time: string } }>("status", {});
  return { height: Number(r.sync_info.latest_block_height), time: Date.parse(r.sync_info.latest_block_time) };
}

/** Timestamp (ms since epoch, chain time) of a given block. */
export async function getBlockTime(height: number): Promise<number> {
  const r = await rpc<{ block: { header: { time: string } } }>("block", { height: String(height) });
  return Date.parse(r.block.header.time);
}
