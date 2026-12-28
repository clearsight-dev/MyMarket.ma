import { describe, expect, test } from "@jest/globals";
import { deliveryNumber, inLanguage } from "./deliveryTracking";

describe("delivery tracking", () => {
  test("the map opens in the app's language", () => {
    expect(inLanguage("https://track.example.com/a?lang=en&x=1", "FR")).toBe("https://track.example.com/a?lang=fr&x=1");
    expect(inLanguage("https://track.example.com/a", "AR")).toBe("https://track.example.com/a?lang=ar");
    expect(inLanguage("https://track.example.com/a?x=1", "FR")).toBe("https://track.example.com/a?x=1&lang=fr");
  });

  test("an order's name without its #", () => {
    expect(deliveryNumber("#21274")).toBe("21274");
    expect(deliveryNumber(undefined)).toBe("");
  });
});
