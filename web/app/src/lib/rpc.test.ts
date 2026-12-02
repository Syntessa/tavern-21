import { describe, expect, it } from "vitest";
import { retryAfterSeconds } from "./rpc";

describe("rate limit detection", () => {
  it("reads the wait from the Gno RPC message", () => {
    expect(retryAfterSeconds("Per-IP rate limit exceeded; retry after 600 seconds.")).toBe(600);
  });
  it("falls back to a default wait", () => {
    expect(retryAfterSeconds("rate limit exceeded")).toBe(60);
  });
  it("ignores other errors", () => {
    expect(retryAfterSeconds("invalid package")).toBeNull();
  });
});
