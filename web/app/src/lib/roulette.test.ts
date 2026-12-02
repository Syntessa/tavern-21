import { describe, expect, it } from "vitest";
import { DOUBLE_ZERO, POCKETS, WHEEL_ORDER, fromWagers, maxPayout, payout, splitSpot, toWagers } from "./roulette";

describe("roulette (mirrors wagers.gno)", () => {
  it("wheel has every pocket once", () => {
    expect(new Set(WHEEL_ORDER).size).toBe(POCKETS);
    expect(WHEEL_ORDER).toContain(DOUBLE_ZERO);
  });
  it("pays like the realm", () => {
    const l = { "straight:17": 10, red: 10 };
    expect(payout(l, 17)).toBe(360); // 17 is black
    expect(payout(l, 1)).toBe(20);
    expect(payout(l, 0)).toBe(0);
    expect(payout(l, DOUBLE_ZERO)).toBe(0);
    expect(maxPayout({ "straight:18": 10, red: 10, "dozen:2": 10 })).toBe(410);
    expect(payout({ "straight:00": 10 }, DOUBLE_ZERO)).toBe(360);
  });
  it("house edge is 2/38 on a straight bet", () => {
    let total = 0;
    for (let n = 0; n < POCKETS; n++) total += payout({ "straight:7": 1 }, n);
    expect(total).toBe(36);
  });
  it("pays splits and corners like the realm", () => {
    expect(payout({ "split:17-20": 10 }, 20)).toBe(180);
    expect(payout({ "corner:16": 10 }, 19)).toBe(90);
    expect(payout({ "corner:16": 10 }, 18)).toBe(0);
    expect(payout({ "split:0-00": 10 }, DOUBLE_ZERO)).toBe(180);
    expect(payout({ "street:13": 10 }, 15)).toBe(120);
    expect(payout({ "street:13": 10 }, 16)).toBe(0);
    expect(payout({ "line:13": 10 }, 18)).toBe(60);
    expect(payout({ "line:13": 10 }, 19)).toBe(0);
    for (const spot of ["split:17-20", "split:1-2", "split:3-00", "corner:1", "corner:32", "street:1", "street:34", "line:1", "line:31"]) {
      let total = 0;
      for (let n = 0; n < POCKETS; n++) total += payout({ [spot]: 1 }, n);
      expect(total).toBe(36);
    }
    expect(splitSpot(DOUBLE_ZERO, 3)).toBe("split:3-00");
    expect(splitSpot(20, 17)).toBe("split:17-20");
  });
  it("round-trips wager strings", () => {
    const s = "straight:00:5,straight:17:10,split:3-00:5,corner:16:10,red:20,dozen:2:25";
    expect(toWagers(fromWagers(s))).toBe(s);
  });
});
