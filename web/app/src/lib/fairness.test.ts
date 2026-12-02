import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bytesToHex, deriveHash, derive, verifyCommit, isValidClientSeed } from "./fairness";

interface Vector {
  seed: string;
  commit: string;
  roundId: number;
  player: string;
  clientSeed: string;
  hash: string;
  roulette: number;
  card: number;
}

// The same vectors the Gno package and the Go croupier are tested against.
const vectors: Vector[] = JSON.parse(
  readFileSync(new URL("../../../../testdata/fairness_vectors.json", import.meta.url), "utf8"),
);

describe("fairness (shared vectors)", () => {
  it("has vectors", () => expect(vectors.length).toBeGreaterThan(0));

  for (const [i, v] of vectors.entries()) {
    it(`vector ${i}: round ${v.roundId}, seed ${JSON.stringify(v.clientSeed)}`, async () => {
      expect(await verifyCommit(v.seed, v.commit)).toBe(true);
      // roundId may exceed 2^53: re-read it exactly from the JSON text.
      const round = exactRound(i);
      expect(bytesToHex(await deriveHash(v.seed, round, v.player, v.clientSeed))).toBe(v.hash);
      expect(await derive(v.seed, round, v.player, v.clientSeed, 37)).toBe(v.roulette);
      expect(await derive(v.seed, round, v.player, v.clientSeed, 52)).toBe(v.card);
    });
  }
});

describe("fairness (rules)", () => {
  it("rejects a wrong seed", async () => {
    expect(await verifyCommit("00".repeat(32), vectors[0].commit)).toBe(false);
    expect(await verifyCommit("00", vectors[0].commit)).toBe(false);
  });
  it("validates client seeds like the realm", () => {
    expect(isValidClientSeed("abc-123")).toBe(true);
    expect(isValidClientSeed("")).toBe(false);
    expect(isValidClientSeed("with space")).toBe(false);
    expect(isValidClientSeed("caña")).toBe(false);
    expect(isValidClientSeed("x".repeat(65))).toBe(false);
  });
});

// JSON.parse loses precision above 2^53 (the vectors include 2^64-1), so the
// round IDs are read from the raw text.
const raw = readFileSync(new URL("../../../../testdata/fairness_vectors.json", import.meta.url), "utf8");
const rounds = [...raw.matchAll(/"roundId":\s*(\d+)/g)].map((m) => BigInt(m[1]));
function exactRound(i: number): bigint {
  return rounds[i];
}
