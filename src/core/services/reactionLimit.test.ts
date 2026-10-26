import { describe, expect, test } from "@jest/globals";
import { DEFAULT_REACTION_LIMIT_WORDS, REACTION_LIMIT, reactionLimitWords } from "./reactionLimit";

describe("the reaction limit (decided 2026-10-22; the app's option since live-selling 0.16.0)", () => {
  test("15 a viewer", () => {
    expect(REACTION_LIMIT).toBe(15);
  });

  test("the toast says the PM's words when published, else the default; blank or not words is the default", () => {
    expect(reactionLimitWords("Slow down a little!")).toBe("Slow down a little!");
    expect(reactionLimitWords(undefined)).toBe(DEFAULT_REACTION_LIMIT_WORDS);
    expect(reactionLimitWords("   ")).toBe("Please wait before reacting again.");
    expect(reactionLimitWords(42)).toBe(DEFAULT_REACTION_LIMIT_WORDS);
  });
});
