// Browser implementation of gno.land/p/<house>/fairness, with WebCrypto.
// It must derive exactly what the realm derives: checked against the shared
// vectors in testdata/fairness_vectors.json (see fairness.test.ts).

export const hexToBytes = (hex: string): Uint8Array => {
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2) throw new Error("invalid hex");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

export const bytesToHex = (b: Uint8Array): string =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
}

/** sha256(seed) == commit, with a 32-byte seed. */
export async function verifyCommit(seedHex: string, commitHex: string): Promise<boolean> {
  const seed = hexToBytes(seedHex);
  if (seed.length !== 32) return false;
  return bytesToHex(await sha256(seed)) === commitHex.toLowerCase();
}

/** sha256(seed || be64(roundID) || len(player) || player || clientSeed). */
export async function deriveHash(
  seedHex: string,
  roundId: bigint | number,
  player: string,
  clientSeed: string,
): Promise<Uint8Array> {
  const seed = hexToBytes(seedHex);
  if (seed.length !== 32) throw new Error("seed must be 32 bytes");
  const enc = new TextEncoder();
  const p = enc.encode(player);
  const c = enc.encode(clientSeed);
  if (p.length > 255) throw new Error("player too long");
  const buf = new Uint8Array(32 + 8 + 1 + p.length + c.length);
  buf.set(seed, 0);
  new DataView(buf.buffer).setBigUint64(32, BigInt(roundId), false);
  buf[40] = p.length;
  buf.set(p, 41);
  buf.set(c, 41 + p.length);
  return sha256(buf);
}

/** The outcome in [0, modulus): first 8 bytes of the hash, big-endian, mod modulus. */
export async function derive(
  seedHex: string,
  roundId: bigint | number,
  player: string,
  clientSeed: string,
  modulus: number,
): Promise<number> {
  const h = await deriveHash(seedHex, roundId, player, clientSeed);
  const v = new DataView(h.buffer).getBigUint64(0, false);
  return Number(v % BigInt(modulus));
}

/** A random client seed: 16 hex characters from the browser's CSPRNG. */
export function randomClientSeed(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}

/** Same rule as the realm: 1..64 printable ASCII characters, no spaces. */
export const isValidClientSeed = (s: string) => /^[\x21-\x7e]{1,64}$/.test(s);
