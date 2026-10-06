import { describe, expect, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveFinalCountdown01 from "./index";

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
/** The digit, which a screen reader is kept away from (the bid bar's clock says the time). */
const digit = (shown: string) => screen.getByText(shown, { includeHiddenElements: true });
/** Whichever digit is up. */
const shownDigit = () => screen.getByText(/^\d+$/, { includeHiddenElements: true });

describe("LiveFinalCountdown01", () => {
  test("the last seconds: a large white digit in a ring, lifted above the centre, taking no touch and hidden from screen readers", async () => {
    await renderTile(<LiveFinalCountdown01 {...fixtures.lastSeconds} closesAt={Date.now() + 2_950} />);
    // 3, or 2 on a slow machine: the tile keeps the real clock.
    expect(shownDigit()).toHaveStyle({ color: THEME.colors.background.light, fontSize: 66, lineHeight: 66, fontWeight: "700" });
    const layer = drawnByTile()[0];
    expect(layer).toHaveProp("pointerEvents", "none");
    expect(layer).toHaveProp("accessibilityElementsHidden", true);
    expect(layer).toHaveStyle({ paddingBottom: 200 });
    // The ring: two half-rings, each in its half of the 120 dial, 6 wide.
    const right = screen.getByTestId("final-countdown-right-half", { includeHiddenElements: true });
    const left = screen.getByTestId("final-countdown-left-half", { includeHiddenElements: true });
    expect(right).toHaveStyle({ width: 120, height: 120, borderWidth: 6, borderTopColor: THEME.colors.background.light, borderRightColor: THEME.colors.background.light });
    expect(left).toHaveStyle({ borderBottomColor: THEME.colors.background.light, borderLeftColor: THEME.colors.background.light });
    expect(right.parent).toHaveStyle({ width: 60, overflow: "hidden" });
  });

  test("counts down on its own clock, a second at a time", async () => {
    await renderTile(<LiveFinalCountdown01 {...fixtures.lastSeconds} closesAt={Date.now() + 3_950} />);
    const first = Number(shownDigit().props.children);
    expect(first).toBeGreaterThanOrEqual(2);
    await wait(1_000);
    expect(digit(String(first - 1))).toBeOnTheScreen();
  });

  test("nothing with more than five seconds left, once the clock has run out, with no round, or hidden", async () => {
    await renderTile(<LiveFinalCountdown01 {...fixtures.aMinuteLeft} closesAt={Date.now() + 60_000} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveFinalCountdown01 {...fixtures.runOut} closesAt={Date.now() - 500} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveFinalCountdown01 {...fixtures.noRound} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveFinalCountdown01 {...fixtures.hidden} closesAt={Date.now() + 2_500} />);
    expect(drawnByTile()).toHaveLength(0);
    // Five is old Amore's: 5 shows, 6 doesn't.
    await renderTile(<LiveFinalCountdown01 closesAt={Date.now() + 4_950} />);
    expect(["5", "4"]).toContain(String(shownDigit().props.children));
    await renderTile(<LiveFinalCountdown01 closesAt={Date.now() + 6_950} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM chooses how many seconds count, and the colour", async () => {
    await renderTile(<LiveFinalCountdown01 {...fixtures.restyled} closesAt={Date.now() + 2_950} />);
    expect(shownDigit()).toHaveStyle({ color: "#F8DF7A" });
    await renderTile(<LiveFinalCountdown01 {...fixtures.restyled} closesAt={Date.now() + 4_950} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish still counts down: the default seconds and colour; out of range is held to 10", async () => {
    await renderTile(<LiveFinalCountdown01 {...fixtures.badLiveLayerValues} closesAt={Date.now() + 4_950} />);
    expect(shownDigit()).toHaveStyle({ color: THEME.colors.background.light });
    await renderTile(<LiveFinalCountdown01 {...fixtures.outOfRange} closesAt={Date.now() + 9_950} />);
    expect(["10", "9"]).toContain(String(shownDigit().props.children));
    await renderTile(<LiveFinalCountdown01 {...fixtures.outOfRange} closesAt={Date.now() + 11_950} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});
