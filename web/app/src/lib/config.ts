export interface Network {
  id: "onyx" | "local";
  chainId: string;
  chainName: string;
  rpc: string;
  gnoweb: string;
}

export const NETWORKS: Record<Network["id"], Network> = {
  onyx: {
    id: "onyx",
    chainId: "onyx-1",
    chainName: "Gno.land Onyx testnet",
    rpc: "https://rpc.onyx.testnets.gno.land:443",
    gnoweb: "https://onyx.testnets.gno.land",
  },
  local: {
    id: "local",
    chainId: "dev",
    chainName: "gnodev (local)",
    rpc: "http://127.0.0.1:26657",
    gnoweb: "http://127.0.0.1:8888",
  },
};

const netId = (import.meta.env.VITE_NETWORK ?? "onyx") as Network["id"];
export const NETWORK: Network = NETWORKS[netId] ?? NETWORKS.onyx;

/** Package path of the tavern realm. */
export const REALM: string =
  import.meta.env.VITE_REALM ?? "gno.land/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern/v1";

/** Average block time on Onyx, used to turn blocks into a countdown. */
export const BLOCK_SECONDS = 3.6;


export const FAUCET_URL = "https://faucet.gno.land";

export const gnowebLink = (path = "") =>
  `${NETWORK.gnoweb}${REALM.replace(/^gno\.land/, "")}${path ? ":" + path : ""}`;
