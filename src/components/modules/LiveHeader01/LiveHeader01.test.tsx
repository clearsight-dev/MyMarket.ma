import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { EIGHT_MINUTES, fixtures, holdEndsIn, MINUTE, startedAgo, THREE_HOURS, TWELVE_HOURS, TWELVE_MINUTES, TWO_HOURS } from "./fixtures";
import LiveHeader01 from "./index";

const button = (name: string) => screen.getByRole("button", { name });
/** The tile's own view: its spacing, around the row and the hold timer under it. */
const header = () => drawnByTile()[0] as HostElement;
/** The tile's row: back, the pills and the buttons. */
const row = () => header().children[0] as HostElement;
/** The row's pieces, in order. */
const pieces = () => row().children.filter((child): child is HostElement => typeof child !== "string");
/** The cart count's badge: the view holding the count's text. */
const badgeOf = (cart: HostElement) => within(cart).getByText(/^\d+\+?$/).parent as HostElement;
/** The view a piece of words sits in. */
const pillOf = (words: string) => screen.getByText(words).parent as HostElement;
/** Any clock in the pill ("00:12:23"). */
const ANY_CLOCK = /^\d\d:\d\d:\d\d$/;
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
/** An element's own style, flattened. */
const styleOf = (element: HostElement) => Object.assign({}, ...[element.props.style].flat(Infinity).filter(Boolean));

describe("LiveHeader01", () => {
  test("on air: back, the LIVE pill with the clock, how many are watching, sound, picture-in-picture and the cart", async () => {
    await renderTile(<LiveHeader01 {...fixtures.playing} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.getByText("00:12:23")).toBeOnTheScreen();
    expect(screen.getByLabelText("Live for 00:12:23")).toBeOnTheScreen();
    expect(screen.getByText("48")).toBeOnTheScreen();
    expect(screen.getByLabelText("48 watching")).toBeOnTheScreen();
    expect(screen.getAllByRole("button").map((control) => control.props.accessibilityLabel)).toEqual([
      "Minimise live stream",
      "Mute stream",
      "Shrink to mini player",
      "Cart",
    ]);
    expect(screen.getByTestId("icon:arrow-back")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:volume-high")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
  });

  test("the look: a plain back arrow, LIVE red and the clock light in one pill, see-through round buttons, a light cart", async () => {
    await renderTile(<LiveHeader01 {...fixtures.withCart} startedAt={startedAgo(TWELVE_MINUTES)} />);
    const ink = THEME.colors.onBackground.light;
    const light = THEME.colors.background.light;
    // Freckled Poppy's look over the video (ENG-969): see-through black with white on it, LIVE red.
    const seeThrough = "#00000073";
    const white = "#FFFFFF";
    // Back is the arrow alone: no circle.
    expect(styleOf(button("Minimise live stream")).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("icon:arrow-back")).toHaveProp("color", white);
    expect(screen.getByTestId("icon:arrow-back")).toHaveProp("size", 26);
    // One pill: the LIVE half inside the clock's.
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: "#F0323C" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: white, fontSize: 13, fontWeight: "700" });
    expect(pillOf("00:12:23")).toHaveStyle({ backgroundColor: light });
    expect(pillOf("LIVE").parent).toBe(pillOf("00:12:23"));
    expect(screen.getByText("00:12:23")).toHaveStyle({ color: ink, fontSize: 13, fontWeight: "500" });
    expect(pillOf("48")).toHaveStyle({ backgroundColor: seeThrough });
    expect(screen.getByText("48")).toHaveStyle({ color: white });
    expect(button("Mute stream")).toHaveStyle({ width: 30, height: 30, backgroundColor: seeThrough });
    expect(screen.getByTestId("icon:volume-high")).toHaveProp("color", white);
    expect(button("Shrink to mini player")).toHaveStyle({ width: 30, height: 30, backgroundColor: seeThrough });
    expect(button("Cart, 3")).toHaveStyle({ width: 36, height: 36, backgroundColor: light, marginLeft: "auto" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", ink);
    expect(badgeOf(button("Cart, 3"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("3")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(header()).toHaveStyle({ paddingTop: 2, paddingLeft: 12, paddingRight: 12 });
    expect(row()).toHaveStyle({ gap: 8 });
  });

  test("every button calls the screen", async () => {
    const onBack = jest.fn();
    const onToggleMute = jest.fn();
    const onPip = jest.fn();
    const onCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveHeader01 {...fixtures.playing} onBack={onBack} onToggleMute={onToggleMute} onPip={onPip} onCart={onCart} />);
    await user.press(button("Minimise live stream"));
    await user.press(button("Mute stream"));
    await user.press(button("Shrink to mini player"));
    await user.press(button("Cart"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
    expect(onPip).toHaveBeenCalledTimes(1);
    expect(onCart).toHaveBeenCalledTimes(1);
  });

  test("muted: the button offers the sound back, with the muted speaker", async () => {
    await renderTile(<LiveHeader01 {...fixtures.muted} />);
    expect(button("Unmute stream")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:volume-mute")).toBeOnTheScreen();
  });

  test("joining: back closes the show, there is nothing to shrink, and no viewer count yet", async () => {
    await renderTile(<LiveHeader01 {...fixtures.connecting} />);
    expect(button("Close live stream")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Shrink to mini player" })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/watching/)).not.toBeOnTheScreen();
    expect(screen.getByText("00:00:00")).toBeOnTheScreen();
  });

  test("ended: no LIVE pill, clock or viewer count, nothing to silence or shrink; back closes and the cart stays", async () => {
    await renderTile(<LiveHeader01 {...fixtures.ended} />);
    expect(screen.queryByText("LIVE")).not.toBeOnTheScreen();
    expect(screen.queryByText(ANY_CLOCK)).not.toBeOnTheScreen();
    expect(screen.queryByText("48")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button").map((control) => control.props.accessibilityLabel)).toEqual(["Close live stream", "Cart, 2"]);
    expect(pieces()).toHaveLength(2);
  });

  test("the clock counts hours, and a big audience is shortened", async () => {
    await renderTile(<LiveHeader01 {...fixtures.longShow} startedAt={startedAgo(TWO_HOURS)} />);
    expect(screen.getByText("02:05:09")).toBeOnTheScreen();
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByLabelText("1240 watching")).toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.hugeAudience} />);
    expect(screen.getByText("1.5M")).toBeOnTheScreen();
  });

  test("the cart's count is on its badge, and read with the button; over 99 it says 99+", async () => {
    await renderTile(<LiveHeader01 {...fixtures.withCart} />);
    expect(button("Cart, 3")).toHaveTextContent("3");
    await renderTile(<LiveHeader01 {...fixtures.fullCart} />);
    expect(button("Cart, 150")).toHaveTextContent("99+");
  });

  test("each piece can be turned off; back always stays", async () => {
    await renderTile(<LiveHeader01 {...fixtures.extrasHidden} />);
    expect(screen.queryByText("LIVE")).not.toBeOnTheScreen();
    expect(screen.queryByText(ANY_CLOCK)).not.toBeOnTheScreen();
    expect(screen.queryByText("48")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button").map((control) => control.props.accessibilityLabel)).toEqual(["Close live stream"]);
  });

  test("the clock alone is the light pill; LIVE alone is the red one", async () => {
    await renderTile(<LiveHeader01 {...fixtures.clockOnly} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(screen.queryByText("LIVE")).not.toBeOnTheScreen();
    expect(pillOf("00:12:23")).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    await renderTile(<LiveHeader01 {...fixtures.liveOnly} />);
    expect(screen.queryByText(ANY_CLOCK)).not.toBeOnTheScreen();
    expect(pillOf("LIVE").parent).toHaveStyle({ backgroundColor: "#F0323C" });
  });

  test("renders nothing when the screen hides it", async () => {
    await renderTile(<LiveHeader01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and icons from the Live Layer", async () => {
    await renderTile(<LiveHeader01 {...fixtures.relabelled} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(screen.getByText("ON AIR")).toBeOnTheScreen();
    expect(screen.getByText("1.2K")).toBeOnTheScreen();
    expect(screen.getByLabelText("1240 people watching")).toBeOnTheScreen();
    expect(screen.getByLabelText("On air for 00:12:23")).toBeOnTheScreen();
    expect(button("Keep watching small")).toBeOnTheScreen();
    expect(button("Sound off")).toBeOnTheScreen();
    expect(button("Mini player")).toBeOnTheScreen();
    expect(button("Bag, 2")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-down")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:albums-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:bag-outline")).toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.relabelled} backShrinks={false} muted />);
    expect(button("Leave the show")).toBeOnTheScreen();
    expect(button("Sound on")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every button keeps a name", async () => {
    await renderTile(<LiveHeader01 {...fixtures.wordsCleared} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByLabelText("1240 watching")).toBeOnTheScreen();
    expect(screen.getByLabelText("Live for 00:12:23")).toBeOnTheScreen();
    expect(button("Minimise live stream")).toBeOnTheScreen();
    expect(button("Mute stream")).toBeOnTheScreen();
    expect(button("Shrink to mini player")).toBeOnTheScreen();
    expect(button("Cart, 2")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:arrow-back")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.wordsCleared} backShrinks={false} muted />);
    expect(button("Close live stream")).toBeOnTheScreen();
    expect(button("Unmute stream")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveHeader01 {...fixtures.restyled} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(button("Mute stream")).toHaveStyle({ width: 36, height: 36, backgroundColor: THEME.colors.primary.light });
    expect(screen.getByTestId("icon:arrow-back")).toHaveProp("color", "#FFF8E1");
    expect(screen.getByTestId("icon:volume-high")).toHaveProp("color", "#FFF8E1");
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: "#B3261E" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFF8E1" });
    expect(pillOf("00:12:23")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("00:12:23")).toHaveStyle({ color: "#2E7D32" });
    expect(pillOf("48")).toHaveStyle({ backgroundColor: "#00000099" });
    expect(screen.getByText("48")).toHaveStyle({ color: "#FFF8E1" });
    expect(button("Cart, 4")).toHaveStyle({ width: 44, height: 44, backgroundColor: THEME.colors.primary.light });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", "#FFF8E1");
    expect(badgeOf(button("Cart, 4"))).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("4")).toHaveStyle({ color: THEME.colors.background.light });
    expect(header()).toHaveStyle({ paddingTop: 16, paddingLeft: 20, paddingRight: 12 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveHeader01 {...fixtures.badLiveLayerValues} startedAt={startedAgo(TWELVE_MINUTES)} />);
    expect(button("Mute stream")).toHaveStyle({ width: 30, height: 30, backgroundColor: "#00000073" });
    expect(button("Cart, 5")).toHaveStyle({ width: 36, height: 36 });
    expect(screen.getByTestId("icon:arrow-back")).toBeOnTheScreen();
    // Not a switch's value: the button stays.
    expect(button("Shrink to mini player")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFFFFF" });
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: "#F0323C" });
    expect(pillOf("00:12:23")).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(badgeOf(button("Cart, 5"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(header()).toHaveStyle({ paddingTop: 2, paddingLeft: 12, marginBottom: 6 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    const ink = THEME.colors.onBackground.light;
    const light = THEME.colors.background.light;
    const seeThrough = "#00000073";
    const white = "#FFFFFF";
    await renderTile(<LiveHeader01 {...fixtures.badColours} startedAt={startedAgo(TWELVE_MINUTES)} holdEndTimes={[Date.now() + 8 * 60_000]} />);
    expect(button("Mute stream")).toHaveStyle({ backgroundColor: seeThrough });
    expect(screen.getByTestId("icon:arrow-back")).toHaveProp("color", white);
    expect(screen.getByTestId("icon:volume-high")).toHaveProp("color", white);
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: "#F0323C" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: white });
    expect(pillOf("00:12:23")).toHaveStyle({ backgroundColor: light });
    expect(screen.getByText("00:12:23")).toHaveStyle({ color: ink });
    expect(pillOf("48")).toHaveStyle({ backgroundColor: seeThrough });
    expect(screen.getByText("48")).toHaveStyle({ color: white });
    expect(button("Cart, 5")).toHaveStyle({ backgroundColor: light });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", ink);
    expect(badgeOf(button("Cart, 5"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("5")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByLabelText(/^Cart reservation ends in /)).toHaveStyle({ backgroundColor: ink });
    expect(screen.getByText(/^\d+:\d\d$/)).toHaveStyle({ color: light });
  });

  test("the clock is the header's own: it counts up from when the show started, a second at a time", async () => {
    await renderTile(<LiveHeader01 {...fixtures.playing} startedAt={startedAgo(TWELVE_MINUTES - 400)} />);
    expect(screen.getByText("00:12:22")).toBeOnTheScreen();
    await wait(1_000);
    expect(screen.getByText("00:12:23")).toBeOnTheScreen();
    expect(screen.getByLabelText("Live for 00:12:23")).toBeOnTheScreen();
  });

  test("counts and times that aren't numbers: a clock at zero, no viewer pill, no badge", async () => {
    await renderTile(<LiveHeader01 {...fixtures.badCounts} />);
    expect(screen.getByText("00:00:00")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/watching/)).not.toBeOnTheScreen();
    expect(button("Cart")).toHaveTextContent("");
  });

  test("button sizes out of range are held to the largest and the smallest", async () => {
    await renderTile(<LiveHeader01 {...fixtures.buttonTooBig} />);
    expect(button("Mute stream")).toHaveStyle({ width: 40, height: 40 });
    expect(button("Cart")).toHaveStyle({ width: 48, height: 48 });
    await renderTile(<LiveHeader01 {...fixtures.buttonTooSmall} />);
    expect(button("Mute stream")).toHaveStyle({ width: 26, height: 26 });
    expect(button("Cart, 1")).toHaveStyle({ width: 30, height: 30 });
  });
});

describe("LiveHeader01, one row with LIVE always whole", () => {
  test("the reference screenshot: one row, in its order (the two-row header is gone)", async () => {
    await renderTile(<LiveHeader01 {...fixtures.onTheIPhone} startedAt={startedAgo(THREE_HOURS)} />);
    const [back, status, sound, pip, cart] = pieces();
    expect(pieces()).toHaveLength(5);
    expect(row()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    expect(back.props.accessibilityLabel).toBe("Minimise live stream");
    expect(within(status).getByText("LIVE")).toBeOnTheScreen();
    expect(within(status).getByText("03:21:28")).toBeOnTheScreen();
    expect(within(status).getByLabelText("16 watching")).toBeOnTheScreen();
    expect(within(status).queryAllByRole("button")).toHaveLength(0);
    expect(sound.props.accessibilityLabel).toBe("Mute stream");
    expect(pip.props.accessibilityLabel).toBe("Shrink to mini player");
    expect(cart.props.accessibilityLabel).toBe("Cart, 1");
  });

  // ENG-969 (2026-10-23, Head of Engineering: "Never wrap, use text auto scaling here on Live and Time count"):
  // the viewer count dropping under the LIVE pill read as the header breaking.
  test("never wraps: the viewer count stays beside LIVE, whole; LIVE and the clock get smaller to fit, on one line", async () => {
    await renderTile(<LiveHeader01 {...fixtures.onTheIPhone} startedAt={startedAgo(THREE_HOURS)} />);
    const [, status] = pieces();
    expect(status).toHaveStyle({ flexDirection: "row", flexShrink: 1 });
    expect(styleOf(status).flexWrap).toBeUndefined();
    expect(pillOf("03:21:28")).toHaveStyle({ maxWidth: "100%" });
    for (const words of ["03:21:28", "LIVE"]) {
      expect(screen.getByText(words)).toHaveProp("numberOfLines", 1);
      expect(screen.getByText(words)).toHaveProp("adjustsFontSizeToFit", true);
      expect(screen.getByText(words)).toHaveProp("minimumFontScale", 0.6);
    }
    expect(screen.getByText("03:21:28")).toHaveStyle({ flexShrink: 1 });
    expect(pillOf("16")).toHaveStyle({ flexShrink: 0 });
    expect(screen.getByText("16")).not.toHaveProp("adjustsFontSizeToFit", true);
    // Every button keeps its size.
    for (const control of screen.getAllByRole("button")) expect(styleOf(control).flexShrink ?? 0).toBe(0);
  });

  test("the widest it gets keeps every word whole: a long LIVE word, hours on the clock, a huge audience, a full cart", async () => {
    await renderTile(<LiveHeader01 {...fixtures.widest} startedAt={startedAgo(TWELVE_HOURS)} />);
    const [, status] = pieces();
    expect(within(status).getByText("LIVE AUCTION")).toBeOnTheScreen();
    expect(within(status).getByText("12:34:56")).toBeOnTheScreen();
    expect(within(status).getByText("1.5M")).toBeOnTheScreen();
    expect(button("Cart, 150")).toHaveTextContent("99+");
  });

  test("every button is 44 points to a finger, inside the row, and two never claim the same spot", async () => {
    for (const props of [fixtures.onTheIPhone, fixtures.buttonTooSmall, fixtures.pillsOff, fixtures.ended, fixtures.widest]) {
      await renderTile(<LiveHeader01 {...props} />);
      const buttons = screen.getAllByRole("button");
      const rowHeight = styleOf(row()).minHeight as number;
      const gap = styleOf(row()).gap as number;
      buttons.forEach((control, index) => {
        const { width, height } = styleOf(control);
        const reach = control.props.hitSlop as { top: number; bottom: number; left: number; right: number };
        expect(width + reach.left + reach.right).toBeGreaterThanOrEqual(44);
        expect(height + reach.top + reach.bottom).toBeGreaterThanOrEqual(44);
        // Inside the row (44 tall, or as tall as its largest button): a reach past the parent's edge takes no touches.
        expect(height + reach.top + reach.bottom).toBeLessThanOrEqual(Math.max(rowHeight, height));
        // Side by side (sound and picture-in-picture, or back beside sound), two reaches fit in the gap.
        // The cart is pushed right by its own margin: the free space before it takes the reach toward it.
        const next = buttons[index + 1];
        if (next && styleOf(next).marginLeft !== "auto" && pieces().indexOf(next) === pieces().indexOf(control) + 1) {
          const nextReach = next.props.hitSlop as { left: number };
          expect(reach.right + nextReach.left).toBeLessThanOrEqual(gap + ((styleOf(control).marginRight as number | undefined) ?? 0));
        }
      });
    }
  });

  test("ended, or every pill switched off: no pills, the buttons in one row", async () => {
    await renderTile(<LiveHeader01 {...fixtures.ended} />);
    expect(pieces().map((piece) => piece.props.accessibilityLabel)).toEqual(["Close live stream", "Cart, 2"]);
    await renderTile(<LiveHeader01 {...fixtures.pillsOff} />);
    expect(pieces().map((piece) => piece.props.accessibilityLabel)).toEqual(["Minimise live stream", "Mute stream", "Shrink to mini player", "Cart, 1"]);
  });

  test("a bad publish or cleared words still say LIVE", async () => {
    await renderTile(<LiveHeader01 {...fixtures.badLiveLayerValues} />);
    expect(within(pieces()[1]).getByText("LIVE")).toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.wordsCleared} />);
    expect(within(pieces()[1]).getByText("LIVE")).toBeOnTheScreen();
  });
});

describe("LiveHeader01, words beside back, an auction's LIVE words, square pills, the pills at the right", () => {
  /** The dot before the LIVE word, when it shows. */
  const dotBeforeLive = () => pillOf("LIVE AUCTION").children.length > 1;

  test("off by default: the arrow alone, the dot, round pills, beside back; LIVE on an auction show without its own words", async () => {
    await renderTile(<LiveHeader01 {...fixtures.playing} startedAt={startedAgo(TWELVE_MINUTES)} isAuction />);
    expect(button("Minimise live stream")).toHaveStyle({ width: 26, height: 26 });
    expect(within(button("Minimise live stream")).queryByText(/./)).toBeNull();
    expect(pillOf("LIVE").children).toHaveLength(2);
    expect(pillOf("LIVE")).toHaveStyle({ borderRadius: 9999 });
    expect(pillOf("00:12:23")).toHaveStyle({ borderRadius: 9999 });
    expect(pillOf("48")).toHaveStyle({ borderRadius: 9999 });
    const [, status] = pieces();
    expect(within(status).getByText("LIVE")).toBeOnTheScreen();
    expect(styleOf(status).marginLeft).toBeUndefined();
    expect(status).toHaveStyle({ flexDirection: "row" });
  });

  test("an auction show with the PM's words: \"Back\" beside the arrow, LIVE AUCTION with no dot, square pills at the right end", async () => {
    await renderTile(<LiveHeader01 {...fixtures.backWordsAndPillsRight} />);
    const back = button("Minimise live stream");
    expect(back).toHaveStyle({ width: "auto", height: 26, flexDirection: "row" });
    expect(within(back).getByText("Back")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 15 });
    expect(screen.getByText("LIVE AUCTION")).toBeOnTheScreen();
    expect(dotBeforeLive()).toBe(false);
    expect(pillOf("LIVE AUCTION")).toHaveStyle({ borderRadius: 4 });
    expect(pillOf("48")).toHaveStyle({ borderRadius: 4 });
    // At the right end, mirrored: LIVE outermost.
    const [, status] = pieces();
    expect(status).toHaveStyle({ marginLeft: "auto", flexDirection: "row-reverse" });
    expect(screen.queryByText(ANY_CLOCK)).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  test("the pills stay beside back while any button at the right end is switched on", async () => {
    await renderTile(<LiveHeader01 {...fixtures.pillsRightWithTheCart} />);
    const [, status, cart] = pieces();
    expect(styleOf(status).marginLeft).toBeUndefined();
    expect(status).toHaveStyle({ flexDirection: "row" });
    expect(cart.props.accessibilityLabel).toBe("Cart");
  });

  test("the auction words only on an auction show; empty, an auction show says LIVE", async () => {
    await renderTile(<LiveHeader01 {...fixtures.auctionWordsOrdinaryShow} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.queryByText("LIVE AUCTION")).not.toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.auctionShowWithoutItsWords} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
  });

  test("a bad publish still renders: corners kept to 16 or round, beside back, the dot, the arrow alone", async () => {
    await renderTile(<LiveHeader01 {...fixtures.badPillValues} />);
    expect(pillOf("LIVE")).toHaveStyle({ borderRadius: 16 });
    expect(pillOf("LIVE").children).toHaveLength(2);
    expect(styleOf(pieces()[1]).marginLeft).toBeUndefined();
    expect(button("Close live stream")).toHaveStyle({ width: 26 });
    await renderTile(<LiveHeader01 {...fixtures.pillCornersNotANumber} />);
    expect(pillOf("48")).toHaveStyle({ borderRadius: 9999 });
  });
});

describe("LiveHeader01, the cart hold's timer under the cart button (ENG-691)", () => {
  /** The hold timer's pill, found by its screen-reader words. */
  const holdTimer = () => screen.queryByLabelText(/^Cart reservation ends in /);
  /** Any time left as the pill shows it ("8:48"). */
  const ANY_TIME_LEFT = /^\d+:\d\d$/;
  /** Moves the phone's clock on (fake timers), as the seconds pass. */
  const passes = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("no timer without a hold, or with the soonest more than 10 minutes away", async () => {
    await renderTile(<LiveHeader01 {...fixtures.withCart} />);
    expect(holdTimer()).toBeNull();
    expect(header().children).toHaveLength(1);
    await renderTile(<LiveHeader01 {...fixtures.withCart} holdEndTimes={[]} />);
    expect(holdTimer()).toBeNull();
    await renderTile(<LiveHeader01 {...fixtures.holdTimerNotYet} holdEndTimes={[holdEndsIn(10 * MINUTE + 5_000)]} />);
    expect(holdTimer()).toBeNull();
    expect(screen.queryByText(ANY_TIME_LEFT)).not.toBeOnTheScreen();
  });

  test("in the soonest hold's last 10 minutes: m:ss in a pill under the cart button, read with its words", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimer} holdEndTimes={[holdEndsIn(EIGHT_MINUTES)]} />);
    expect(screen.getByText("8:48")).toBeOnTheScreen();
    expect(screen.getByLabelText("Cart reservation ends in 8:48")).toBeOnTheScreen();
    // Under the row, which is as it was: right-aligned under the cart, at least as wide as it.
    const [buttons, timer] = header().children as HostElement[];
    expect(buttons).toBe(row());
    expect(pieces()).toHaveLength(5);
    expect(timer).toBe(holdTimer());
    expect(timer).toHaveStyle({ alignSelf: "flex-end", minWidth: 36, backgroundColor: THEME.colors.onBackground.light, borderRadius: 9999 });
    expect(screen.getByText("8:48")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] });
    // Not a button: the cart beside it is the one control.
    expect(screen.getAllByRole("button").map((control) => control.props.accessibilityLabel)).toEqual([
      "Minimise live stream",
      "Mute stream",
      "Shrink to mini player",
      "Cart, 1",
    ]);
  });

  test("with two holds, the soonest's time", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimerTwoHolds} holdEndTimes={[holdEndsIn(25 * MINUTE), holdEndsIn(4 * MINUTE + 12_000)]} />);
    expect(screen.getByText("4:12")).toBeOnTheScreen();
    expect(screen.getAllByText(ANY_TIME_LEFT)).toHaveLength(1);
  });

  test("appears at 10:00 and counts down a second at a time", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<LiveHeader01 {...fixtures.holdTimer} holdEndTimes={[holdEndsIn(10 * MINUTE + 1_500)]} />);
    expect(holdTimer()).toBeNull();
    await passes(2_000);
    expect(screen.getByText("10:00")).toBeOnTheScreen();
    await passes(1_000);
    expect(screen.getByText("9:59")).toBeOnTheScreen();
    expect(screen.getByLabelText("Cart reservation ends in 9:59")).toBeOnTheScreen();
    await passes(1_000);
    expect(screen.getByText("9:58")).toBeOnTheScreen();
  });

  test("gone at 0, never showing 0:00; a later hold that close then takes its place", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<LiveHeader01 {...fixtures.holdTimer} holdEndTimes={[holdEndsIn(2_500)]} />);
    expect(screen.getByText("0:03")).toBeOnTheScreen();
    await passes(2_000);
    expect(screen.getByText("0:01")).toBeOnTheScreen();
    await passes(1_000);
    expect(holdTimer()).toBeNull();
    expect(screen.queryByText("0:00")).not.toBeOnTheScreen();
    expect(header().children).toHaveLength(1);

    await renderTile(<LiveHeader01 {...fixtures.holdTimer} holdEndTimes={[holdEndsIn(5 * MINUTE + 2_500), holdEndsIn(2_500)]} />);
    expect(screen.getByText("0:03")).toBeOnTheScreen();
    await passes(3_000);
    expect(screen.getByText("5:00")).toBeOnTheScreen();
  });

  test("the PM's switch hides it, and it goes with the cart button", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimerSwitchedOff} holdEndTimes={[holdEndsIn(EIGHT_MINUTES)]} />);
    expect(holdTimer()).toBeNull();
    expect(button("Cart, 1")).toBeOnTheScreen();
    await renderTile(<LiveHeader01 {...fixtures.holdTimerWithoutTheCart} holdEndTimes={[holdEndsIn(EIGHT_MINUTES)]} />);
    expect(holdTimer()).toBeNull();
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
  });

  test("stays once the show has ended: the hold is the cart's, not the show's", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimerShowEnded} holdEndTimes={[holdEndsIn(EIGHT_MINUTES)]} />);
    expect(screen.queryByText("LIVE")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Cart reservation ends in 8:48")).toBeOnTheScreen();
  });

  test("takes its minutes, look and words from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimerRestyled} holdEndTimes={[holdEndsIn(15 * MINUTE)]} />);
    expect(screen.getByText("15:00")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 14 });
    expect(screen.getByLabelText("Your items are kept for 15:00")).toHaveStyle({ backgroundColor: "#B3261E", borderRadius: 4, minWidth: 44 });
  });

  test("a bad publish still shows it with the defaults: words for the minutes keep 10, a negative number is held to 1", async () => {
    await renderTile(<LiveHeader01 {...fixtures.holdTimerBadValues} holdEndTimes={[Number.NaN, "soon" as unknown as number, holdEndsIn(EIGHT_MINUTES)]} />);
    // Ends that aren't times are left out; the switch that isn't one leaves it on.
    expect(screen.getByLabelText("Cart reservation ends in 8:48")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("8:48")).toHaveStyle({ color: THEME.colors.background.light });
    await renderTile(<LiveHeader01 {...fixtures.holdTimerBadValues} holdEndTimes={[holdEndsIn(10 * MINUTE + 5_000)]} />);
    expect(holdTimer()).toBeNull();

    await renderTile(<LiveHeader01 {...fixtures.holdTimerNegativeMinutes} holdEndTimes={[holdEndsIn(5 * MINUTE)]} />);
    expect(holdTimer()).toBeNull();
    await renderTile(<LiveHeader01 {...fixtures.holdTimerNegativeMinutes} holdEndTimes={[holdEndsIn(40_000)]} />);
    expect(screen.getByText("0:40")).toBeOnTheScreen();

    await renderTile(<LiveHeader01 {...fixtures.holdTimerEndsNotAList} />);
    expect(holdTimer()).toBeNull();
  });
});
