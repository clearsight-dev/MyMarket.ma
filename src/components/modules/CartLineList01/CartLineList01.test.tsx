import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, isHiddenFromAccessibility, screen, userEvent, within } from "@testing-library/react-native";
import { ScrollView, Text } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, insideAnotherControl, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import type { CartPageLine } from "@tiledev/sdk-shopify";
import { cartLine, cartLines, everyLine, fixtures, lines, reservedForMinutes } from "./fixtures";
import CartLineList01 from "./index";

const { colors } = THEME;
const MINUTE = 60_000;

/** What a screen reader says for each line: the row read as one element. */
const DRESS = "Blush Wrap Dress, Size S, $29.00, Quantity 2";
const MUG = "Holiday Mug, Size 12 oz, $18.00, Quantity 1, Pre-order · $0.00 today, Pay $18.00 when it ships";
const PRIZE = "Pearl Drop Earrings, Gold, Giveaway win, FREE, was $32.99, Quantity 1";
const BOW_CLIPS = "Velvet Bow Clip, $12.00, Quantity 3";
const CANDLE = /^Fox Run Stick-Um Candle Adhesive, 0\.5-Ounce, \$6\.99, Quantity 1, Reserved till /;

/** A time as the row shows it: the phone's way, cut to the minute. */
function minuteOf(at: Date | number) {
  const minute = new Date(at);
  minute.setSeconds(0, 0);
  return minute.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Every host element of a type under `root` (the whole screen by default). */
function allOfType(type: string, root: HostElement = screen.container): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(root);
  return found;
}

/** A line's link: its words, the element a screen reader reads. */
const link = (name: string | RegExp) => screen.getByRole("button", { name });
/** The whole row of a line: photo, words and controls. */
const rowOf = (name: string | RegExp) => {
  const row = link(name).parent?.parent;
  if (!row) throw new Error(`no row for ${String(name)}`);
  return row;
};
const photoOf = (name: string | RegExp) => allOfType("Image", rowOf(name))[0];
const scroller = () => allOfType("RCTScrollView")[0];

describe("CartLineList01", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("draws each line as production's row: photo, title, size, price, stepper and bin", async () => {
    await renderTile(<CartLineList01 {...fixtures.oneLine} />);
    expect(rowOf(DRESS)).toHaveStyle({
      flexDirection: "row",
      gap: 12,
      paddingTop: 16,
      paddingRight: 16,
      paddingBottom: 16,
      paddingLeft: 16,
      borderBottomWidth: 1,
      borderBottomColor: "#E2E2E2",
    });
    expect(photoOf(DRESS)).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/blush-wrap.jpg?width=288" });
    expect(photoOf(DRESS).parent).toHaveStyle({ width: 96, height: 96, borderRadius: 8, backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ fontSize: 12.25, lineHeight: 17.5, color: colors.onBackground.light });
    expect(screen.getByText("Blush Wrap Dress")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("Size S")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(screen.getByText("$29.00")).toHaveStyle({ fontSize: 12.25, fontWeight: "700", color: colors.onBackground.light });
    expect(screen.getByText("2")).toHaveStyle({ fontSize: 14 });
    const minus = screen.getByRole("button", { name: "Decrease quantity of Blush Wrap Dress" });
    const plus = screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" });
    for (const stepper of [minus, plus]) {
      expect(stepper).toHaveStyle({ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: "#D4D4D4" });
    }
    expect(screen.getByTestId("icon:remove")).toHaveProp("size", 16);
    expect(screen.getByTestId("icon:add")).toHaveProp("size", 16);
    expect(screen.getByRole("button", { name: "Remove Blush Wrap Dress" })).toHaveStyle({ marginLeft: "auto" });
    expect(screen.getByTestId("icon:trash-outline")).toHaveProp("size", 18);
    expect(screen.getByTestId("icon:trash-outline")).toHaveProp("color", "#707070");
  });

  test("leaves the size out for Shopify's Default Title and for a line with none, and asks for a photo the SDK sized as it is", async () => {
    await renderTile(<CartLineList01 {...fixtures.lines} />);
    expect(screen.queryByText(/Default Title/)).not.toBeOnTheScreen();
    expect(link(CANDLE)).toHaveTextContent(/^Fox Run Stick-Um Candle Adhesive, 0\.5-Ounce\$6\.99Reserved till/);
    expect(link(BOW_CLIPS)).toHaveTextContent("Velvet Bow Clip$12.00");
    expect(photoOf(CANDLE)).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/stick-um_660x.jpg" });
    // No photo: the grey square, without an image.
    expect(photoOf(MUG)).toBeUndefined();
  });

  test("a screen reader reads each line as one element, skips the photo (the same link), and reaches each control beside it", async () => {
    await renderTile(<CartLineList01 {...fixtures.lines} />);
    for (const name of [DRESS, MUG, PRIZE, BOW_CLIPS]) expect(link(name)).toBeOnTheScreen();
    expect(link(CANDLE)).toBeOnTheScreen();
    expect(isHiddenFromAccessibility(photoOf(DRESS))).toBe(true);
    for (const name of ["Decrease quantity of Blush Wrap Dress", "Increase quantity of Blush Wrap Dress", "Remove Blush Wrap Dress"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(insideAnotherControl(link(DRESS))).toBe(false);
    expect(screen.getByLabelText("Quantity 2")).toHaveTextContent("2");
  });

  test("a tap on a line's words or photo asks the screen to open it", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.lines} onOpenProduct={onOpenProduct} />);
    await user.press(link(DRESS));
    await fireEvent.press(photoOf(PRIZE));
    expect(onOpenProduct).toHaveBeenNthCalledWith(1, "blush-wrap-dress");
    expect(onOpenProduct).toHaveBeenNthCalledWith(2, "pearl-drop-earrings");
  });

  test("−, + and the bin each tell the screen which line", async () => {
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const onRemove = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.lines} onIncrease={onIncrease} onDecrease={onDecrease} onRemove={onRemove} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" }));
    await user.press(screen.getByRole("button", { name: "Decrease quantity of Holiday Mug" }));
    await user.press(screen.getByRole("button", { name: "Remove Velvet Bow Clip" }));
    expect(onIncrease).toHaveBeenCalledWith("line-1");
    expect(onDecrease).toHaveBeenCalledWith("line-3");
    expect(onRemove).toHaveBeenCalledWith("line-5");
    expect(onIncrease).toHaveBeenCalledTimes(1);
    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpenProduct).not.toHaveBeenCalled();
  });

  test("at quantity 1, − still asks the screen (which takes the line out)", async () => {
    const onDecrease = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.quantityOne} onDecrease={onDecrease} />);
    const minus = screen.getByRole("button", { name: "Decrease quantity of Blush Wrap Dress" });
    expect(minus).toBeEnabled();
    await user.press(minus);
    expect(onDecrease).toHaveBeenCalledWith("line-1");
  });

  test("once the cart holds every unit, + is off and dimmed; − and the bin still work", async () => {
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.lines} onIncrease={onIncrease} onDecrease={onDecrease} />);
    const plus = screen.getByRole("button", { name: "Increase quantity of Velvet Bow Clip" });
    expect(plus).toBeDisabled();
    expect(plus).toHaveStyle({ opacity: 0.4 });
    await user.press(plus);
    expect(onIncrease).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Decrease quantity of Velvet Bow Clip" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Remove Velvet Bow Clip" })).toBeEnabled();
    await user.press(screen.getByRole("button", { name: "Decrease quantity of Velvet Bow Clip" }));
    expect(onDecrease).toHaveBeenCalledWith("line-5");
  });

  test("while a line changes, its controls are off with a named spinner for its quantity; its link and the other lines still work", async () => {
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const onRemove = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <CartLineList01 {...fixtures.dressUpdating} onIncrease={onIncrease} onDecrease={onDecrease} onRemove={onRemove} onOpenProduct={onOpenProduct} />,
    );
    const spinner = screen.getByRole("progressbar", { name: "Updating Blush Wrap Dress" });
    expect(spinner).toHaveProp("color", colors.primary.light);
    expect(spinners()).toHaveLength(1);
    expect(screen.queryByLabelText("Quantity 2")).not.toBeOnTheScreen();
    for (const name of ["Decrease quantity of Blush Wrap Dress", "Increase quantity of Blush Wrap Dress", "Remove Blush Wrap Dress"]) {
      const control = screen.getByRole("button", { name });
      expect(control).toBeDisabled();
      await user.press(control);
    }
    expect(onIncrease).not.toHaveBeenCalled();
    expect(onDecrease).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
    await user.press(link(DRESS));
    expect(onOpenProduct).toHaveBeenCalledWith("blush-wrap-dress");
    await user.press(screen.getByRole("button", { name: "Remove Velvet Bow Clip" }));
    expect(onRemove).toHaveBeenCalledWith("line-5");
  });

  test("a pre-order's pill says what checkout takes now and its note what is charged when it ships, read with the line", async () => {
    await renderTile(<CartLineList01 {...fixtures.lines} />);
    const pill = screen.getByText("Pre-order · $0.00 today");
    expect(pill).toHaveStyle({ fontSize: 9.625, fontWeight: "700", letterSpacing: 0.3, color: colors.primary.light });
    expect(pill.parent).toHaveStyle({ backgroundColor: "#E2E2E2", borderRadius: 9999, alignSelf: "flex-start" });
    expect(pill.parent).toContainElement(screen.getByTestId("icon:time-outline"));
    expect(screen.getByTestId("icon:time-outline")).toHaveProp("color", colors.primary.light);
    expect(screen.getByText("Pay $18.00 when it ships")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(link(MUG)).toContainElement(pill);
    // Only the pre-order has one.
    expect(screen.getAllByText(/^Pre-order · /)).toHaveLength(1);
    expect(screen.getAllByText(/when it ships$/)).toHaveLength(1);
  });

  test("a pre-order keeps its unit price; the note is for the whole line", async () => {
    await renderTile(<CartLineList01 {...fixtures.preOrderTwo} />);
    expect(screen.getByText("$18.00")).toBeOnTheScreen();
    expect(screen.getByText("Pay $36.00 when it ships")).toBeOnTheScreen();
    expect(link("Holiday Mug, Size 12 oz, $18.00, Quantity 2, Pre-order · $0.00 today, Pay $36.00 when it ships")).toBeOnTheScreen();
  });

  test("a cart that doesn't say the amounts: the pill without one, no note, and never a bare {amount}", async () => {
    await renderTile(<CartLineList01 {...fixtures.preOrderAmountsUnknown} />);
    expect(screen.getByText("Pre-order")).toBeOnTheScreen();
    expect(screen.getByText("Pre-order").parent).toContainElement(screen.getByTestId("icon:time-outline"));
    expect(screen.queryByText(/when it ships|Pre-order ·|\{amount\}/)).not.toBeOnTheScreen();
    expect(link("Holiday Mug, Size 12 oz, $18.00, Quantity 1, Pre-order")).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.preOrderAmountsUnknownRelabelled} />);
    expect(screen.getByText("Coming soon")).toBeOnTheScreen();
  });

  test("a PM's pre-order words without {amount} are shown as they are, amounts or not", async () => {
    await renderTile(<CartLineList01 {...fixtures.preOrderWordsWithoutAmount} />);
    expect(screen.getByText("Pre-order")).toBeOnTheScreen();
    expect(screen.getByText("Ships when it arrives")).toBeOnTheScreen();
    expect(link("Holiday Mug, Size 12 oz, $18.00, Quantity 1, Pre-order, Ships when it arrives")).toBeOnTheScreen();
  });

  test("a reserved line says until when, cut to the minute in the phone's own way, in the theme's primary", async () => {
    const toLocaleTimeString = jest.spyOn(Date.prototype, "toLocaleTimeString");
    const end = new Date(Date.now() + 2 * 60 * MINUTE);
    end.setMinutes(30, 53, 0);
    await renderTile(<CartLineList01 lines={cartLines([{ ...lines.candleAdhesive, reservedUntil: end.toISOString() }])} />);
    const reserved = screen.getByText(`Reserved till ${minuteOf(end)}`);
    expect(reserved).toHaveStyle({ fontSize: 10.5, fontWeight: "600", color: colors.primary.light });
    // 9:30:53 is never rounded up to 9:31.
    expect(screen.queryByText(`Reserved till ${minuteOf(end.getTime() + 7_000)}`)).not.toBeOnTheScreen();
    expect(toLocaleTimeString).toHaveBeenCalledWith(undefined, { hour: "numeric", minute: "2-digit" });
    expect(link(`Fox Run Stick-Um Candle Adhesive, 0.5-Ounce, $6.99, Quantity 1, Reserved till ${minuteOf(end)}`)).toBeOnTheScreen();
  });

  test("a reservation that has already ended says so, in the muted colour", async () => {
    await renderTile(<CartLineList01 {...fixtures.reservationEnded} />);
    expect(screen.getByText("Reservation expired")).toHaveStyle({ color: "#707070" });
    expect(link("Fox Run Stick-Um Candle Adhesive, 0.5-Ounce, $6.99, Quantity 1, Reservation expired")).toBeOnTheScreen();
    expect(screen.queryByText(/Reserved till/)).not.toBeOnTheScreen();
  });

  test("a reservation date that can't be read draws no reservation line, and the rest of the row", async () => {
    await renderTile(<CartLineList01 {...fixtures.reservationUnreadable} />);
    expect(link("Fox Run Stick-Um Candle Adhesive, 0.5-Ounce, $6.99, Quantity 1")).toBeOnTheScreen();
    expect(screen.queryByText(/Reserved till|Reservation expired/)).not.toBeOnTheScreen();
  });

  test("a service line (an app's own, e.g. a protection fee) has no −, + or bin and no reservation", async () => {
    const fee = cartLine({ ...lines.candleAdhesive, id: "fee", title: "Shipping Protection", service: true });
    await renderTile(<CartLineList01 lines={[fee, cartLine(lines.dress)]} />);
    for (const control of ["Decrease quantity of", "Increase quantity of", "Remove"]) {
      expect(screen.queryByRole("button", { name: `${control} Shipping Protection` })).not.toBeOnTheScreen();
    }
    expect(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.queryByText(/^Reserved till/)).not.toBeOnTheScreen();
  });

  test("a line without a product opens nothing; an entry that isn't a cart line is left out", async () => {
    const user = userEvent.setup();
    const onOpenProduct = jest.fn();
    // Without a product the row is named by the variant's own title.
    const orphan = cartLine({ ...lines.dress, id: "orphan", title: "Gift wrap", variantTitle: "Gift wrap" });
    (orphan.line as { product: unknown }).product = null;
    const broken = { id: "broken" } as unknown as CartPageLine;
    await renderTile(<CartLineList01 lines={[orphan, broken]} onOpenProduct={onOpenProduct} />);
    const rows = screen.getAllByRole("button", { name: /^Gift wrap/ });
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) await user.press(row);
    expect(onOpenProduct).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
  });

  test("a giveaway prize is its own card: Price:, its struck full price, FREE; no −, + or bin, and no reservation", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.lines} onOpenProduct={onOpenProduct} />);
    const card = link(PRIZE);
    expect(card).toHaveTextContent("Pearl Drop EarringsGoldPrice:$32.99FREE");
    expect(card).toHaveStyle({ backgroundColor: "#F7F3F1", borderColor: "#D9BBAF", borderWidth: 1, borderRadius: 8 });
    expect(screen.getByText("Pearl Drop Earrings")).toHaveStyle({ fontWeight: "700" });
    expect(screen.getByText("FREE")).toHaveStyle({ fontSize: 12.25, fontWeight: "700" });
    expect(screen.getByText("$32.99")).toHaveStyle({ textDecorationLine: "line-through", color: "#B6B3B2" });
    await user.press(card);
    expect(onOpenProduct).toHaveBeenCalledWith("pearl-drop-earrings");
    for (const control of ["Decrease quantity of", "Increase quantity of", "Remove"]) {
      expect(screen.queryByRole("button", { name: `${control} Pearl Drop Earrings` })).not.toBeOnTheScreen();
    }
    // The candle's reservation is the only one on screen.
    expect(screen.getAllByText(/Reserved till/)).toHaveLength(1);
  });

  test("a prize the store hasn't made free shows what it costs, never FREE; two won show how many", async () => {
    const notFree = { ...everyLine[3], price: "$32.99", costsNothing: false, fullPrice: null, quantity: 2 };
    await renderTile(<CartLineList01 lines={cartLines([notFree])} />);
    expect(screen.getByText("Price:")).toBeOnTheScreen();
    expect(screen.queryByText("FREE")).not.toBeOnTheScreen();
    expect(screen.getByText("$32.99")).not.toHaveStyle({ textDecorationLine: "line-through" });
    expect(screen.getByText("Quantity 2")).toBeOnTheScreen();
    expect(link("Pearl Drop Earrings, Gold, Giveaway win, $32.99, Quantity 2")).toBeOnTheScreen();
  });

  test("a prize card takes its colours from the Live Layer", async () => {
    await renderTile(<CartLineList01 {...fixtures.prizeRestyled} />);
    expect(link(PRIZE)).toHaveStyle({ backgroundColor: "#F1F1F1", borderColor: colors.primary.light });
    expect(screen.getByText("$32.99")).toHaveStyle({ color: "#707070" });
  });

  test("draws the tiles in its children under the last line", async () => {
    await renderTile(
      <CartLineList01 {...fixtures.lines}>
        <Text>Order Note</Text>
      </CartLineList01>,
    );
    const texts = allOfType("Text");
    const note = screen.getByText("Order Note");
    const lastLineTitle = screen.getByText("Velvet Bow Clip");
    expect(texts.indexOf(note)).toBeGreaterThan(texts.indexOf(lastLineTitle));
    expect(texts.at(-1)).toBe(note);
  });

  test("renders nothing when hidden, children included, even while loading", async () => {
    await renderTile(
      <CartLineList01 {...fixtures.hidden}>
        <Text>Order Note</Text>
      </CartLineList01>,
    );
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CartLineList01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("on the cart's first load, a named spinner in the middle and no lines", async () => {
    await renderTile(<CartLineList01 {...fixtures.loading} />);
    const spinner = screen.getByRole("progressbar", { name: "Loading your cart" });
    expect(spinner.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center" });
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("loading again with lines on screen keeps them, without a spinner", async () => {
    await renderTile(<CartLineList01 {...fixtures.reloadingWithLines} />);
    expect(spinners()).toHaveLength(0);
    expect(link(DRESS)).toBeOnTheScreen();
  });

  test("with no lines and nothing loading, draws no rows or spinner (the screen shows the empty cart)", async () => {
    await renderTile(<CartLineList01 {...fixtures.empty} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("leaves the screen's bottom inset under the list", async () => {
    await renderTile(<CartLineList01 {...fixtures.oneLine} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 0 }));
    await renderTile(<CartLineList01 {...fixtures.withBottomInset} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 34 }));
  });

  test("lets the order note's keyboard take a first tap, and lifts the note above the keyboard on iOS", async () => {
    await renderTile(<CartLineList01 {...fixtures.oneLine} />);
    expect(scroller().props.keyboardShouldPersistTaps).toBe("handled");
    expect(scroller().props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  test("the PM's words replace every word, on screen and to screen readers", async () => {
    await renderTile(<CartLineList01 {...fixtures.relabelled} />);
    expect(screen.getByText("S size")).toBeOnTheScreen();
    expect(screen.getByText("Held for $0.00")).toBeOnTheScreen();
    expect(screen.getByText("$18.00 when it lands")).toBeOnTheScreen();
    expect(screen.getByText(/^Held until /)).toBeOnTheScreen();
    expect(screen.getByText("On us")).toBeOnTheScreen();
    expect(screen.getByText("Cost:")).toBeOnTheScreen();
    expect(link("Pearl Drop Earrings, Gold, You won this, On us, $32.99 before, 1 in the bag")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "One more Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "One less Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Take out Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.getByLabelText("2 in the bag")).toBeOnTheScreen();
    expect(link("Blush Wrap Dress, S size, $29.00, 2 in the bag")).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.relabelledUpdating} />);
    expect(screen.getByRole("progressbar", { name: "Changing Blush Wrap Dress" })).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.relabelledEnded} />);
    expect(screen.getByText("Hold ended")).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching your bag" })).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back: no blank price, and every control keeps its name", async () => {
    await renderTile(<CartLineList01 {...fixtures.wordsCleared} />);
    for (const name of [DRESS, MUG, PRIZE, BOW_CLIPS]) expect(link(name)).toBeOnTheScreen();
    expect(link(CANDLE)).toBeOnTheScreen();
    expect(screen.getByText("FREE")).toBeOnTheScreen();
    expect(screen.getByText("Price:")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Decrease quantity of Blush Wrap Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove Blush Wrap Dress" })).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.wordsClearedEnded} />);
    expect(screen.getByText("Reservation expired")).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.wordsClearedAmountsUnknown} />);
    expect(screen.getByText("Pre-order")).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.wordsClearedUpdating} />);
    expect(screen.getByRole("progressbar", { name: "Updating Blush Wrap Dress" })).toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading your cart" })).toBeOnTheScreen();
  });

  test("the PM can hide the bin and the dividers", async () => {
    await renderTile(<CartLineList01 {...fixtures.pmHidesRemoveAndDividers} />);
    expect(screen.queryByRole("button", { name: /^Remove / })).not.toBeOnTheScreen();
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomWidth: 0 });
    expect(rowOf(BOW_CLIPS)).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("the PM can size and round the photos, colour every part and space the rows", async () => {
    await renderTile(<CartLineList01 {...fixtures.pmLook} />);
    expect(photoOf(DRESS).parent).toHaveStyle({ width: 80, height: 80, borderRadius: 40 });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: "#111111", fontSize: 14 });
    expect(screen.getByText("Size S")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("Pay $18.00 when it ships")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("$29.00")).toHaveStyle({ color: "#333333", fontSize: 14 });
    expect(screen.getByText(/^Reserved till /)).toHaveStyle({ color: "#444444" });
    expect(screen.getByText("Pre-order · $0.00 today")).toHaveStyle({ color: "#555555" });
    expect(screen.getByText("Pre-order · $0.00 today").parent).toHaveStyle({ backgroundColor: "#666666" });
    expect(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" })).toHaveStyle({ borderColor: "#777777" });
    expect(screen.getByText("2")).toHaveStyle({ color: "#888888" });
    expect(screen.getAllByTestId("icon:trash-outline")[0]).toHaveProp("color", "#999999");
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomColor: "#AAAAAA", paddingTop: 8, paddingBottom: 8, paddingLeft: 16, marginLeft: 4 });
    await renderTile(<CartLineList01 {...fixtures.pmSpinnerColor} />);
    expect(screen.getByRole("progressbar", { name: "Updating Blush Wrap Dress" })).toHaveProp("color", "#BBBBBB");
  });

  test("a bad publish still draws every line, with its own sizes and spacing for what it got wrong", async () => {
    await renderTile(<CartLineList01 {...fixtures.badLiveLayerValues} />);
    expect(photoOf(DRESS).parent).toHaveStyle({ width: 96, height: 96, borderRadius: 48 });
    expect(screen.getByText("Size S")).toBeOnTheScreen();
    expect(rowOf(DRESS)).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 0 }));
    expect(screen.getByRole("button", { name: "Remove Blush Wrap Dress" })).toBeOnTheScreen();
    for (const name of [MUG, PRIZE, BOW_CLIPS]) expect(link(name)).toBeOnTheScreen();
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<CartLineList01 {...fixtures.lines} />);
    expect(allOfType("Text").length).toBeGreaterThan(10);
    for (const drawn of allOfType("Text")) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<CartLineList01 {...fixtures.lines} />);
      for (const drawn of allOfType("Text")) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});

describe("CartLineList01, left on screen while a reservation runs out", () => {
  /** The timers armed for a reservation: longer than any the list or the tests use for drawing. */
  const reservationTimers = (calls: ReadonlyArray<ReadonlyArray<unknown>>) =>
    calls.flatMap((call, place) => (typeof call[1] === "number" && call[1] > 10_000 ? [place] : []));

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("turns to Reservation expired at the moment it ends, in the row and to screen readers", async () => {
    // The clock runs as usual (so the list still lays out) and the test moves it on.
    jest.useFakeTimers({ advanceTimers: true });
    const end = Date.now() + 5 * MINUTE;
    await renderTile(<CartLineList01 lines={cartLines([{ ...lines.candleAdhesive, reservedUntil: new Date(end).toISOString() }, lines.dress])} />);
    expect(screen.getByText(`Reserved till ${minuteOf(end)}`)).toHaveStyle({ color: colors.primary.light });
    await act(async () => {
      jest.advanceTimersByTime(end - Date.now() - 1_000);
    });
    expect(screen.getByText(`Reserved till ${minuteOf(end)}`)).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    await waitForFrame();
    expect(screen.getByText("Reservation expired")).toHaveStyle({ color: "#707070" });
    expect(screen.queryByText(/Reserved till/)).not.toBeOnTheScreen();
    expect(link("Fox Run Stick-Um Candle Adhesive, 0.5-Ounce, $6.99, Quantity 1, Reservation expired")).toHaveProp("accessibilityLiveRegion", "polite");
    expect(link(DRESS)).toBeOnTheScreen();
  });

  test("one timer for the whole list, for the next reservation to end; then one for the one after", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const setTimeoutSpy = jest.spyOn(globalThis, "setTimeout");
    const items = [
      { ...lines.candleAdhesive, id: "first", reservedUntil: reservedForMinutes(5) },
      { ...lines.candleAdhesive, id: "second", reservedUntil: reservedForMinutes(10) },
      // A giveaway never runs a timer.
      { ...lines.prizeEarrings, reservedUntil: reservedForMinutes(2) },
    ];
    await renderTile(<CartLineList01 lines={cartLines(items)} />);
    const armed = reservationTimers(setTimeoutSpy.mock.calls);
    expect(armed).toHaveLength(1);
    expect(setTimeoutSpy.mock.calls[armed[0]][1]).toBeGreaterThan(4 * MINUTE);
    expect(setTimeoutSpy.mock.calls[armed[0]][1]).toBeLessThanOrEqual(5 * MINUTE);
    await act(async () => {
      jest.advanceTimersByTime(5 * MINUTE);
    });
    await waitForFrame();
    expect(screen.getAllByText("Reservation expired")).toHaveLength(1);
    const armedAfter = reservationTimers(setTimeoutSpy.mock.calls);
    expect(armedAfter).toHaveLength(2);
    expect(setTimeoutSpy.mock.calls[armedAfter[1]][1]).toBeLessThanOrEqual(5 * MINUTE);
  });

  test("starts no timer with no reservation to end, and stops its timer when it leaves the screen", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const setTimeoutSpy = jest.spyOn(globalThis, "setTimeout");
    const clearTimeoutSpy = jest.spyOn(globalThis, "clearTimeout");
    await renderTile(<CartLineList01 {...fixtures.oneLine} />);
    await renderTile(<CartLineList01 {...fixtures.reservationEnded} />);
    await renderTile(<CartLineList01 lines={cartLines([{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(5) }])} hidden />);
    expect(reservationTimers(setTimeoutSpy.mock.calls)).toHaveLength(0);
    const { unmount } = await renderTile(<CartLineList01 lines={cartLines([{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(5) }])} />);
    const [armed] = reservationTimers(setTimeoutSpy.mock.calls);
    const timer = setTimeoutSpy.mock.results[armed].value;
    await unmount();
    expect(clearTimeoutSpy).toHaveBeenCalledWith(timer);
  });
});

// Decided 2026-10-09, Head of Engineering: "Scroll to the new line at the bottom". The cart shows lines
// oldest first, so the new line is the last and the list scrolls to its end.
describe("CartLineList01, a line just added from the cart", () => {
  const scrollsToEnd = () => jest.spyOn(ScrollView.prototype as unknown as { scrollToEnd: (options?: { animated?: boolean }) => void }, "scrollToEnd");
  const settle = async () => {
    await act(async () => waitForFrame());
    await act(async () => waitForFrame());
  };

  test("scrolls to the end once, animated; again only for another new line", async () => {
    const scrollToEnd = scrollsToEnd();
    const items = everyLine;
    const newest = items[items.length - 1];
    await renderTile(<CartLineList01 {...fixtures.lines} />);
    await settle();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await screen.rerender(<CartLineList01 {...fixtures.lines} scrollToLineId={newest.id} />);
    await settle();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });
    // The same line again (a re-render, a new read of the cart): no second scroll.
    await screen.rerender(<CartLineList01 lines={cartLines([...items])} scrollToLineId={newest.id} />);
    await settle();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    const another = { ...newest, id: "gid://shopify/CartLine/just-added" };
    await screen.rerender(<CartLineList01 lines={cartLines([...items, another])} scrollToLineId={another.id} />);
    await settle();
    expect(scrollToEnd).toHaveBeenCalledTimes(2);
    scrollToEnd.mockRestore();
  });

  test("waits for a line that isn't in the list yet", async () => {
    const scrollToEnd = scrollsToEnd();
    const coming = { ...everyLine[0], id: "gid://shopify/CartLine/on-its-way" };
    await renderTile(<CartLineList01 {...fixtures.lines} scrollToLineId={coming.id} />);
    await settle();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await screen.rerender(<CartLineList01 lines={cartLines([...everyLine, coming])} scrollToLineId={coming.id} />);
    await settle();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    scrollToEnd.mockRestore();
  });
});

describe("CartLineList01, cards and line options", () => {
  /** The dress's line read with its total (two at $29.00) and its size beside the title. */
  const DRESS_TOTAL = "Blush Wrap Dress, S, $58.00, Quantity 2";

  test("cards: each line on a raised card, the spacing box round the stack and 12 between cards; no dividers", async () => {
    await renderTile(<CartLineList01 {...fixtures.cards} />);
    expect(rowOf(DRESS)).toHaveStyle({
      flexDirection: "row",
      gap: 12,
      backgroundColor: "#FFFFFF",
      borderRadius: 4,
      paddingTop: 16,
      paddingRight: 16,
      paddingBottom: 16,
      paddingLeft: 16,
    });
    expect(rowOf(DRESS)).not.toHaveStyle({ borderBottomWidth: 1 });
    // The box's top above the first card, its bottom under the last, its sides beside each; 12 between.
    expect(rowOf(DRESS).parent).toHaveStyle({ paddingTop: 8, paddingRight: 8, paddingLeft: 8, paddingBottom: 0 });
    expect(rowOf(BOW_CLIPS).parent).toHaveStyle({ paddingTop: 12, paddingBottom: 8 });
    // A prize keeps its own card, in a card's place.
    expect(link(PRIZE)).toHaveStyle({ backgroundColor: "#F7F3F1", borderColor: "#D9BBAF" });
    expect(link(PRIZE).parent).toHaveStyle({ paddingTop: 12, paddingBottom: 0, paddingLeft: 8 });
  });

  test("cards in the PM's colour, corners, padding and gap", async () => {
    await renderTile(<CartLineList01 {...fixtures.cardsRestyled} />);
    expect(rowOf(DRESS)).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 10, paddingTop: 12, paddingLeft: 12 });
    expect(rowOf(DRESS).parent).toHaveStyle({ paddingTop: 16, paddingLeft: 16 });
    expect(rowOf(BOW_CLIPS).parent).toHaveStyle({ paddingTop: 20, paddingBottom: 16 });
  });

  test("a tall photo shown whole on the PM's colour, the size beside the title, and the line's total", async () => {
    await renderTile(<CartLineList01 {...fixtures.boutiqueLine} />);
    expect(photoOf(DRESS_TOTAL).parent).toHaveStyle({ width: 90, height: 126, backgroundColor: "#FFFFFF" });
    expect(photoOf(DRESS_TOTAL)).toHaveProp("resizeMode", "contain");
    const size = screen.getByText("S");
    expect(size).toHaveStyle({ textAlign: "right", maxWidth: "45%", flexShrink: 0, color: "#707070" });
    expect(size).toHaveProp("numberOfLines", 1);
    expect(size.parent).toHaveStyle({ flexDirection: "row" });
    expect(size.parent).toContainElement(screen.getByText("Blush Wrap Dress"));
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.queryByText("$29.00")).not.toBeOnTheScreen();
  });

  test("the box stepper: − n + in one outlined box, each still its own named button", async () => {
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartLineList01 {...fixtures.boutiqueLine} onIncrease={onIncrease} onDecrease={onDecrease} />);
    const minus = screen.getByRole("button", { name: "Decrease quantity of Blush Wrap Dress" });
    const plus = screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" });
    expect(minus).toHaveTextContent("−");
    expect(plus).toHaveTextContent("+");
    expect(minus.parent).toHaveStyle({ flexDirection: "row", borderWidth: 1, borderRadius: 8, borderColor: "#D4D4D4" });
    expect(minus.parent).toContainElement(plus);
    expect(minus).toHaveStyle({ paddingHorizontal: 14, paddingVertical: 6 });
    expect(minus).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getAllByText("−")[0]).toHaveStyle({ fontSize: 18, lineHeight: 24, color: colors.onBackground.light });
    expect(screen.getByText("2")).toHaveStyle({ fontSize: 12, lineHeight: 24, fontWeight: "600" });
    expect(screen.getByText("2").parent).toHaveStyle({ minWidth: 34 });
    expect(screen.queryByTestId("icon:remove")).not.toBeOnTheScreen();
    await user.press(minus);
    await user.press(plus);
    expect(onDecrease).toHaveBeenCalledWith("line-1");
    expect(onIncrease).toHaveBeenCalledWith("line-1");
    // The sold-out line holds every unit: its + is off, as with round buttons.
    expect(screen.getByRole("button", { name: "Increase quantity of Velvet Bow Clip" })).toBeDisabled();
    await renderTile(<CartLineList01 {...fixtures.boutiqueLineUpdating} />);
    const spinner = screen.getByRole("progressbar", { name: "Updating Blush Wrap Dress" });
    expect(spinner.parent?.parent).toHaveStyle({ borderWidth: 1, borderRadius: 8 });
  });

  test("a sold-out line says so under the price, in the PM's colour, read with the line", async () => {
    await renderTile(<CartLineList01 {...fixtures.boutiqueLine} />);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: colors.accent.light, fontSize: 10.5, fontWeight: "600" });
    expect(link("Velvet Bow Clip, $36.00, Sold out, Quantity 3")).toContainElement(soldOut);
    expect(screen.getAllByText("Sold out")).toHaveLength(1);
    await renderTile(<CartLineList01 {...fixtures.soldOutWordsCleared} />);
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#B3261E" });
  });

  test("off by default: rows with dividers, square photos cropped on soft grey, the size under the title, one unit's price, round buttons, no sold-out words", async () => {
    await renderTile(<CartLineList01 {...fixtures.soldOutLine} />);
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomWidth: 1, paddingTop: 16 });
    expect(rowOf(DRESS)).not.toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(photoOf(DRESS).parent).toHaveStyle({ width: 96, height: 96, backgroundColor: "#F1F1F1" });
    expect(photoOf(DRESS)).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Size S").parent).not.toHaveStyle({ flexDirection: "row" });
    expect(screen.getByText("$12.00")).toBeOnTheScreen();
    expect(screen.queryByText("$36.00")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:remove")).toHaveLength(2);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(link(BOW_CLIPS)).toBeOnTheScreen();
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<CartLineList01 {...fixtures.themeColours} />);
    expect(photoOf(DRESS).parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Size S")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText("$29.00")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText(/^Reserved till /)).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText("Pre-order · $0.00 today")).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByText("Pre-order · $0.00 today").parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" })).toHaveStyle({ borderColor: colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getAllByTestId("icon:trash-outline")[0]).toHaveProp("color", colors.accent.light);
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomColor: colors.onBackground.light });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: colors.primary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<CartLineList01 {...fixtures.badColours} />);
    expect(photoOf(DRESS).parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Size S")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$29.00")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(/^Reserved till /)).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Pre-order · $0.00 today")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Pre-order · $0.00 today").parent).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(link(PRIZE)).toHaveStyle({ backgroundColor: "#F7F3F1", borderColor: "#D9BBAF" });
    expect(screen.getByText("$32.99")).toHaveStyle({ color: "#B6B3B2" });
    expect(within(link(PRIZE)).getByTestId("icon:gift-outline")).toHaveProp("color", "#E0BEB0");
    expect(screen.getByRole("button", { name: "Increase quantity of Blush Wrap Dress" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getAllByTestId("icon:trash-outline")[0]).toHaveProp("color", "#707070");
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#B3261E" });
    await renderTile(<CartLineList01 {...fixtures.badCardAndSpinnerColours} />);
    expect(rowOf(DRESS)).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByRole("progressbar", { name: "Updating Blush Wrap Dress" })).toHaveProp("color", colors.primary.light);
  });

  test("a bad publish: unknown choices are the defaults; card numbers out of range are held, words and negatives their defaults", async () => {
    await renderTile(<CartLineList01 {...fixtures.badLineOptions} />);
    expect(rowOf(DRESS)).toHaveStyle({ borderBottomWidth: 1 });
    expect(photoOf(DRESS).parent).toHaveStyle({ width: 96, height: 96 });
    expect(photoOf(DRESS)).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Size S")).toBeOnTheScreen();
    expect(screen.getByText("$29.00")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:remove")).toHaveLength(2);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    await renderTile(<CartLineList01 {...fixtures.badCardValues} />);
    expect(rowOf(DRESS)).toHaveStyle({ borderRadius: 16, paddingTop: 16, paddingLeft: 16 });
    expect(rowOf(BOW_CLIPS).parent).toHaveStyle({ paddingTop: 12 });
  });
});
