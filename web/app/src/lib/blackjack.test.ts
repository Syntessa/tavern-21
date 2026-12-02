import { describe, expect, it } from "vitest";
import { cardName, handValue, isNatural } from "./blackjack";

describe("twenty-one rules (mirror of blackjack.gno)", () => {
  it("values hands like the realm", () => {
    expect(handValue([0, 12])).toEqual({ total: 21, soft: true });
    expect(handValue([0, 5])).toEqual({ total: 17, soft: true });
    expect(handValue([0, 5, 9])).toEqual({ total: 17, soft: false });
    expect(handValue([0, 0, 8])).toEqual({ total: 21, soft: true });
    expect(handValue([9, 5, 11])).toEqual({ total: 26, soft: false });
    expect(isNatural([0, 12])).toBe(true);
    expect(isNatural([0, 4, 4])).toBe(false);
  });
  it("names cards", () => {
    expect(cardName(0)).toBe("A♠");
    expect(cardName(9 + 13)).toBe("10♥");
    expect(cardName(12 + 39)).toBe("K♣");
  });
});
