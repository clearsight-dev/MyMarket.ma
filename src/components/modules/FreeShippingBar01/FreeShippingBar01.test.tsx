import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { formatMoney } from "@tiledev/sdk-shopify";
import { useState } from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { renderTile, waitForFrame } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import FreeShippingBar01, { FILL_MS, type FreeShippingBar01Props } from "./index";

// Lifted from Paisley Grace `9dd4aa8` (fleet-lift-2 story 26, ruling 29), word-free (hard rules 12, 14): a state is
// the progress bar's value; words are sentinels this test sets, never the tile's defaults; no colour, size or spacing.

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
/** Sentinel words, so a case can tell which state's words the tile drew. `{amount}` is the amount left. */
const SENTINELS = { show: true, copyUnder: "under {amount}", copyReached: "reached", copyWindow: "window" };
const under = (left: string) => screen.getByText(`under ${formatMoney(usd(left))}`);
const filled = () => screen.getByRole("progressbar");

/** The tile on a cart whose amount the test changes, as the Cart does when a line is added. */
let setAmount: (amount: string) => void = () => undefined;
function Host(props: Partial<FreeShippingBar01Props>) {
  const [amount, set] = useState("30.00");
  setAmount = set;
  return <FreeShippingBar01 show {...props} amount={usd(amount)} />;
}

async function changeAmount(amount: string) {
  await act(async () => setAmount(amount));
  await waitForFrame();
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("FreeShippingBar01", () => {
  test("under the threshold: the amount left, and a part-filled bar", async () => {
    await renderTile(<FreeShippingBar01 {...fixtures.under} {...SENTINELS} />);
    expect(under("45.00")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ min: 0, max: 100, now: 40 });
  });

  test("at the threshold: the reached words, and a full bar", async () => {
    await renderTile(<FreeShippingBar01 {...fixtures.reached} {...SENTINELS} />);
    expect(screen.getByText("reached")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 100 });
  });

  test("hidden draws nothing, and so does no amount", async () => {
    await renderTile(<FreeShippingBar01 {...fixtures.hidden} />);
    expect(screen.queryByTestId("free-shipping-bar")).toBeNull();
    await renderTile(<FreeShippingBar01 show amount={null} />);
    expect(screen.queryByTestId("free-shipping-bar")).toBeNull();
  });

  test("props: threshold 50 moves the boundary, so $60 is reached", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("60.00")} threshold={50} {...SENTINELS} />);
    expect(screen.getByText("reached")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 100 });
  });

  test("props: threshold 80 leaves $20.00 on a $60 amount", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("60.00")} threshold={80} {...SENTINELS} />);
    expect(under("20.00")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 75 });
  });

  test.each([
    ["0", 0],
    ["1001", 1001],
    ["a word", "abc" as unknown as number],
    ["NaN", NaN],
  ])("props: threshold %s acts as 75", async (_name, threshold) => {
    await renderTile(<FreeShippingBar01 amount={usd("60.00")} threshold={threshold} {...SENTINELS} />);
    expect(under("15.00")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 80 });
  });

  test("props: show false draws nothing", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} show={false} />);
    expect(screen.queryByTestId("free-shipping-bar")).toBeNull();
  });

  test("props: windowEnabled on, the Cart's inWindow draws the window state: its words and a full bar", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} windowEnabled inWindow {...SENTINELS} />);
    expect(screen.getByText("window")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 100 });
  });

  test("props: windowEnabled off or unset, inWindow is ignored", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} inWindow {...SENTINELS} />);
    expect(under("45.00")).toBeOnTheScreen();
    expect(screen.queryByText("window")).toBeNull();
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} windowEnabled={false} inWindow {...SENTINELS} />);
    expect(under("45.00")).toBeOnTheScreen();
    expect(filled()).toHaveAccessibilityValue({ now: 40 });
  });

  test("show unset or not a real true: nothing (opt-in, off by default)", async () => {
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    await renderTile(<FreeShippingBar01 amount={usd("30.00")} show={"true" as unknown as boolean} />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  test("a11y: a progress bar with its value", async () => {
    await renderTile(<FreeShippingBar01 show amount={usd("30.00")} />);
    expect(filled()).toHaveAccessibilityValue({ min: 0, max: 100, now: 40 });
    await renderTile(<FreeShippingBar01 show amount={usd("150.00")} />);
    expect(filled()).toHaveAccessibilityValue({ min: 0, max: 100, now: 100 });
  });

  test("a11y: when the amount changes, the fill animates for 300 ms", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const timing = jest.spyOn(Animated, "timing");
    await renderTile(<Host />);
    expect(timing).not.toHaveBeenCalled();
    await changeAmount("45.00");
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 60, duration: FILL_MS }));
    expect(filled()).toHaveAccessibilityValue({ now: 60 });
  });

  test("a11y: with reduce-motion on, the fill moves without animating", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const timing = jest.spyOn(Animated, "timing");
    await renderTile(<Host />);
    await changeAmount("45.00");
    expect(timing).not.toHaveBeenCalled();
    expect(filled()).toHaveAccessibilityValue({ now: 60 });
  });
});
