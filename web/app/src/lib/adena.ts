// Minimal wrapper over the injected Adena wallet (window.adena).
import { NETWORK, REALM } from "./config";

interface AdenaResponse<T = unknown> {
  code: number;
  status: "success" | "failure";
  type: string;
  message?: string;
  data: T;
}

interface Adena {
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<{ address: string; coins: string; chainId: string }>>;
  SwitchNetwork(chainId: string): Promise<AdenaResponse>;
  AddNetwork(n: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaResponse>;
  DoContract(tx: {
    messages: { type: string; value: Record<string, unknown> }[];
    memo?: string;
  }): Promise<AdenaResponse<{ hash?: string; height?: string; log?: string; error?: unknown }>>;
}

declare global {
  interface Window {
    adena?: Adena;
  }
}

export class WalletError extends Error {}

/** Adena injects itself after page load: wait for it a little. */
export async function getAdena(timeoutMs = 1500): Promise<Adena | undefined> {
  const start = Date.now();
  while (!window.adena && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 100));
  }
  return window.adena;
}

async function ensureNetwork(adena: Adena) {
  let r = await adena.SwitchNetwork(NETWORK.chainId);
  if (r.status !== "success" && r.type === "UNADDED_NETWORK") {
    await adena.AddNetwork({ chainId: NETWORK.chainId, chainName: NETWORK.chainName, rpcUrl: NETWORK.rpc });
    r = await adena.SwitchNetwork(NETWORK.chainId);
  }
  if (r.status !== "success" && r.type !== "REDUNDANT_CHANGE_REQUEST") {
    throw new WalletError(`Could not switch Adena to ${NETWORK.chainName}`);
  }
}

/** Connects Adena and returns the player's address. */
export async function connect(): Promise<string> {
  const adena = await getAdena();
  if (!adena) throw new WalletError("Adena is not installed");
  const est = await adena.AddEstablish("Tavern21");
  if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") {
    throw new WalletError("Connection rejected in Adena");
  }
  await ensureNetwork(adena);
  const acc = await adena.GetAccount();
  if (acc.status !== "success") throw new WalletError("Could not read the Adena account");
  return acc.data.address;
}

/** Address of an already-approved connection, without prompting. */
export async function currentAccount(): Promise<string | undefined> {
  const adena = await getAdena(800);
  if (!adena) return undefined;
  try {
    const acc = await adena.GetAccount();
    return acc.status === "success" ? acc.data.address : undefined;
  } catch {
    return undefined;
  }
}

/** Signs and broadcasts a call to the tavern realm. */
export async function callRealm(caller: string, func: string, args: string[]) {
  const adena = await getAdena();
  if (!adena) throw new WalletError("Adena is not installed");
  await ensureNetwork(adena);
  const r = await adena.DoContract({
    messages: [{ type: "/vm.m_call", value: { caller, send: "", pkg_path: REALM, func, args } }],
    memo: "",
  });
  if (r.status !== "success") {
    if (r.type === "TRANSACTION_REJECTED") throw new WalletError("Transaction cancelled");
    throw new WalletError(cleanLog(r.data?.log) ?? r.message ?? r.type);
  }
  return r.data;
}

/** Extracts the realm's panic message from a chain log. */
function cleanLog(log?: string): string | undefined {
  if (!log) return undefined;
  const m = log.match(/panic: ([^\n]+)/) ?? log.match(/msg:\d+,success:false,log:(.+)/);
  return (m ? m[1] : log).slice(0, 160);
}
