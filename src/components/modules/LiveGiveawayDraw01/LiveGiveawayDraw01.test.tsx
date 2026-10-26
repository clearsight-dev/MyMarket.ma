import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, processColor } from "react-native";
import { liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { draw, fixtures } from "./fixtures";
import LiveGiveawayDraw01, { namesToRoll, type LiveGiveawayDraw01Props } from "./index";

/** The window the names roll through. */
const window = () => screen.getByTestId("giveaway-draw-window");
/** The names on the strip, in order. */
const strip = () => ((window().children[0] as HostElement).children as HostElement[]).map((row) => ((row.children[0] as HostElement).children[0] as string));
/** The confetti: hidden from screen readers, so found among the hidden elements. */
const confetti = () => screen.queryByTestId("giveaway-confetti", { includeHiddenElements: true });
/** Lets the draw's clock run on (the roll, the hold, the fade). */
async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}
/**
 * Lets the roll run until the winner lands (at most a 60-row roll's 6.1 s: 3.3 fast, 2.8 slow; the test
 * renderer may run the native-thread legs at once), a twentieth of a second at a time.
 */
async function untilLanded(words = "won the giveaway") {
  for (let waited = 0; waited < 7000 && !screen.queryByText(words); waited += 50) await wait(50);
}
/** The card's gradient, as the screen draws it. */
const gradientColors = () => (window().parent as HostElement).props.colors as number[];

/**
 * The tile as the screen places it: mounted with nothing drawn (on the real clock, so the first frame
 * passes), then the draw handed over on a clock the test alone moves, so a busy machine can't run the
 * hold or the confetti ahead of what the test checks.
 */
async function renderDraw(props: LiveGiveawayDraw01Props) {
  const onDone = jest.fn();
  jest.useRealTimers();
  const view = await renderTile(<LiveGiveawayDraw01 onDone={onDone} {...props} draw={null} />);
  jest.useFakeTimers();
  const rerender = async (next: LiveGiveawayDraw01Props) => {
    await act(async () => {
      await view.rerender(<LiveGiveawayDraw01 onDone={onDone} {...next} />);
    });
  };
  await rerender(props);
  return { onDone, rerender };
}

describe("LiveGiveawayDraw01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("the names roll over a dark wash, then stop on the winner: CONGRATS, won the giveaway, confetti; then it goes", async () => {
    const { onDone } = await renderDraw(fixtures.drawn);
    const wash = drawnByTile()[0] as HostElement;
    expect(wash).toHaveProp("pointerEvents", "none");
    expect(wash).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}bf` });
    expect(screen.getByText("SELECTING WINNER")).toBeOnTheScreen();
    // At least 60 rows, every entrant among them, ending on the winner.
    expect(strip().length).toBeGreaterThanOrEqual(60);
    expect(strip().at(-1)).toBe("Mei Lin");
    for (const name of draw.entrantNames) expect(strip()).toContain(name);
    expect(screen.queryByText("won the giveaway")).not.toBeOnTheScreen();

    await untilLanded();
    expect(screen.getByText("CONGRATS")).toBeOnTheScreen();
    expect(screen.getByText("won the giveaway")).toBeOnTheScreen();
    expect(window()).toHaveProp("accessibilityLabel", "CONGRATS, Mei Lin, won the giveaway");
    expect(confetti()).toBeNull();
    await wait(1500);
    expect(confetti()?.children).toHaveLength(40);
    expect(onDone).not.toHaveBeenCalled();

    await wait(6000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("it fades away without flashing back: nothing is put back to full strength before it goes (ENG-969)", async () => {
    const { onDone } = await renderDraw(fixtures.drawn);
    await untilLanded();
    await wait(1500);
    const setValue = jest.spyOn(Animated.Value.prototype, "setValue");
    await wait(6000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(drawnByTile()).toHaveLength(0);
    expect(setValue.mock.calls.filter(([value]) => value === 1)).toEqual([]);
  });

  test("the look: the card from the brand colour, the names in white at 25 bold, the words over it at 18", async () => {
    await renderDraw(fixtures.drawn);
    expect(screen.getByText("SELECTING WINNER")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 18, fontWeight: "700", textShadowRadius: 4 });
    const firstName = screen.getAllByText(/./).find((element) => element.props.numberOfLines === 1) as HostElement;
    expect(firstName).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 25, fontWeight: "700" });
    expect(window()).toHaveStyle({ height: 46, overflow: "hidden" });
    const gradient = window().parent as HostElement;
    // Light, the brand colour, dark, dark, light: a sheen across the card.
    const [light, brand, dark, dark2, light2] = gradientColors();
    expect(brand).toBe(processColor(THEME.colors.primary.light));
    expect(light2).toBe(light);
    expect(dark2).toBe(dark);
    // The sheen's light end differs from its dark one; with a black brand colour the dark end is the brand itself.
    expect(light).not.toBe(dark);
    expect(gradient.parent).toHaveStyle({ minWidth: 280, maxWidth: 320, borderRadius: 20 });
  });

  test("the shopper who won reads YOU WON! over their name", async () => {
    await renderDraw(fixtures.won);
    await untilLanded();
    expect(screen.getByText("YOU WON!")).toBeOnTheScreen();
    expect(screen.queryByText("CONGRATS")).not.toBeOnTheScreen();
    expect(window()).toHaveProp("accessibilityLabel", "YOU WON!, Mei Lin, won the giveaway");
  });

  test("the result is read out once it lands", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    await renderDraw(fixtures.drawn);
    await untilLanded();
    expect(announce).toHaveBeenCalledWith("CONGRATS, Mei Lin, won the giveaway");
  });

  test("nobody else to roll past (no names in time, or only the winner's): the winner lands at once", async () => {
    await renderDraw(fixtures.noRoster);
    expect(strip()).toEqual(["Mei Lin"]);
    await wait(100);
    expect(screen.getByText("CONGRATS")).toBeOnTheScreen();
    await renderDraw(fixtures.onlyTheWinner);
    expect(strip()).toEqual(["Mei Lin"]);
  });

  test("a crowded giveaway rolls at most 200 names, ending on the winner", async () => {
    await renderDraw(fixtures.crowded);
    expect(strip()).toHaveLength(200);
    expect(strip().at(-1)).toBe("Entrant 7");
  });

  test("with reduce motion on nothing rolls or falls: the winner shows at once, and goes after the hold", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    // The phone's setting is read before the draw arrives.
    const { onDone, rerender } = await renderDraw(fixtures.nothing);
    await rerender(fixtures.drawn);
    expect(strip()).toEqual(["Mei Lin"]);
    await wait(100);
    expect(screen.getByText("CONGRATS")).toBeOnTheScreen();
    await wait(2000);
    expect(confetti()).toBeNull();
    await wait(4000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test("the same draw handed over again doesn't restart it; a new draw after a null plays from the start", async () => {
    const { onDone, rerender } = await renderDraw(fixtures.drawn);
    await wait(3000);
    const before = strip();
    await rerender({ draw: { ...draw, entrantNames: [...draw.entrantNames] } });
    expect(strip()).toEqual(before);
    await untilLanded();
    await wait(8000);
    expect(onDone).toHaveBeenCalledTimes(1);
    await rerender(fixtures.nothing);
    await rerender({ draw: { winnerName: "Ana Ruiz", entrantNames: draw.entrantNames } });
    expect(screen.getByText("SELECTING WINNER")).toBeOnTheScreen();
    expect(strip().at(-1)).toBe("Ana Ruiz");
  });

  test("nothing drawn, or hidden by the screen (the show isn't on air): nothing renders", async () => {
    await renderDraw(fixtures.nothing);
    expect(drawnByTile()).toHaveLength(0);
    await renderDraw(fixtures.hidden);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("confetti can be turned off, or fewer; never more than 40", async () => {
    await renderDraw(fixtures.noConfetti);
    await untilLanded();
    await wait(1500);
    expect(confetti()).toBeNull();
    await renderDraw(fixtures.relabelled);
    await untilLanded("takes it home");
    await wait(1500);
    expect(confetti()?.children).toHaveLength(10);
    await renderDraw(fixtures.badLiveLayerValues);
    await untilLanded();
    await wait(1500);
    expect(confetti()?.children).toHaveLength(40);
    await renderDraw(fixtures.confettiAsWords);
    await untilLanded();
    await wait(1500);
    expect(confetti()?.children).toHaveLength(40);
  });

  test("takes its words from the Live Layer", async () => {
    await renderDraw(fixtures.relabelled);
    expect(screen.getByText("Picking…")).toBeOnTheScreen();
    await untilLanded("takes it home");
    expect(screen.getByText("Well done")).toBeOnTheScreen();
    expect(screen.getByText("takes it home")).toBeOnTheScreen();
    await renderDraw(fixtures.relabelledWinner);
    await untilLanded();
    expect(screen.getByText("That's you!")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default", async () => {
    await renderDraw(fixtures.wordsCleared);
    expect(screen.getByText("SELECTING WINNER")).toBeOnTheScreen();
    await untilLanded();
    expect(screen.getByText("CONGRATS")).toBeOnTheScreen();
    expect(screen.getByText("won the giveaway")).toBeOnTheScreen();
    await renderDraw({ ...fixtures.wordsCleared, isWinner: true });
    await untilLanded();
    expect(screen.getByText("YOU WON!")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderDraw(fixtures.restyled);
    expect(screen.getByText("SELECTING WINNER")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(gradientColors()[1]).toBe(processColor("#1C1714"));
    const firstName = screen.getAllByText(/./).find((element) => element.props.numberOfLines === 1) as HostElement;
    expect(firstName).toHaveStyle({ color: "#FFF8E1" });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderDraw(fixtures.badLiveLayerValues);
    expect(screen.getByText("SELECTING WINNER")).toBeOnTheScreen();
    expect(gradientColors()[1]).toBe(processColor(THEME.colors.primary.light));
    const firstName = screen.getAllByText(/./).find((element) => element.props.numberOfLines === 1) as HostElement;
    expect(firstName).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderDraw(fixtures.badColours);
    expect(screen.getByText("SELECTING WINNER")).toHaveStyle({ color: THEME.colors.background.light });
    expect(gradientColors()[1]).toBe(processColor(THEME.colors.primary.light));
    const firstName = screen.getAllByText(/./).find((element) => element.props.numberOfLines === 1) as HostElement;
    expect(firstName).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("taps: a tick as the names roll past, then a success as it lands on the shopper", async () => {
    const tick = jest.spyOn(liveHaptics, "tick").mockImplementation(() => undefined);
    const success = jest.spyOn(liveHaptics, "success").mockImplementation(() => undefined);
    await renderDraw(fixtures.won);
    await wait(1000);
    // The fast leg passes a row every 75 ms: about a dozen ticks in the first second.
    expect(tick.mock.calls.length).toBeGreaterThan(5);
    await untilLanded();
    expect(success).toHaveBeenCalledTimes(1);
  });

  test("someone else's draw ticks as it rolls, with no success at the end", async () => {
    const tick = jest.spyOn(liveHaptics, "tick").mockImplementation(() => undefined);
    const success = jest.spyOn(liveHaptics, "success").mockImplementation(() => undefined);
    await renderDraw(fixtures.drawn);
    await untilLanded();
    // The test renderer may finish the roll's native legs at once; the ticks keep their own timing.
    await wait(1000);
    expect(tick).toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
  });

  test("no taps when the Live Layer turns the phone's taps off", async () => {
    const tick = jest.spyOn(liveHaptics, "tick").mockImplementation(() => undefined);
    const success = jest.spyOn(liveHaptics, "success").mockImplementation(() => undefined);
    await renderDraw(fixtures.wonNoHaptics);
    await untilLanded();
    await wait(1000);
    expect(tick).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
  });
});

describe("namesToRoll", () => {
  test("everyone who entered, shuffled, padded to 60 rows, ending on the winner and never on the winner just before", () => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const rows = namesToRoll(draw.entrantNames, "Mei Lin");
      expect(rows).toHaveLength(60);
      expect(rows.at(-1)).toBe("Mei Lin");
      expect(rows.at(-2)).not.toBe("Mei Lin");
      for (const name of draw.entrantNames) expect(rows).toContain(name);
    }
  });

  test("a long roster is cut to 200 rows; blank names are left out", () => {
    expect(namesToRoll(Array.from({ length: 900 }, (_, index) => `Entrant ${index}`), "Entrant 3")).toHaveLength(200);
    expect(namesToRoll(["", "  ", "Ana Ruiz", "Mei Lin"], "Mei Lin")).not.toContain("");
  });
});
