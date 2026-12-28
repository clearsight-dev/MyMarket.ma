import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import OrderLineItems01 from "./index";

/** What a screen reader says for each line of the default order. */
const DRESS = "Blush Wrap Dress, S / Blush, Quantity 2, $29.00/ea, $58.00";
const GIFT_CARD = "Gift Card, Quantity 1, $25.00";
const EARRINGS = "Pearl Drop Earrings, Quantity 12, $4.00/ea, $48.00";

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

const line = (name: string) => screen.getByLabelText(name);
const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the tile drew nothing");
  return drawn;
};
/** The photo's frame in a line: its size, holding the rounded photo and the badge. */
const photoFrame = (name: string) => {
  const frame = line(name).children[0];
  if (!frame || typeof frame === "string") throw new Error(`line "${name}" has no photo`);
  return frame;
};
const badge = (name: string) => {
  const found = photoFrame(name).children[1];
  if (!found || typeof found === "string") throw new Error(`line "${name}" has no badge`);
  return found;
};

describe("OrderLineItems01", () => {
  test("shows each line's photo, title, variant, price of one and total, in production's sizes", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    expect(screen.getByText("S / Blush")).toHaveStyle({ color: "#707070", fontSize: 12.25, marginTop: 2 });
    expect(screen.getByText("$29.00/ea")).toHaveStyle({ color: "#707070", fontSize: 12.25, marginTop: 2 });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    expect(line(DRESS)).toHaveStyle({ flexDirection: "row", gap: 14 });
  });

  test("each line is one element to a screen reader, and the lines keep the order given", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    for (const name of [DRESS, GIFT_CARD, EARRINGS]) expect(line(name)).toHaveProp("accessible", true);
    expect(card().children.map((child) => (typeof child === "string" ? child : child.props.accessibilityLabel))).toEqual([DRESS, GIFT_CARD, EARRINGS]);
  });

  test("a 64-point photo rounded at 12, asked of the store at three times its size", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(photoFrame(DRESS)).toHaveStyle({ width: 64, height: 64 });
    const [dressPhoto] = allOfType("Image", line(DRESS));
    expect(dressPhoto).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/blush-wrap.jpg?width=192" });
    expect(dressPhoto.parent).toHaveStyle({ borderRadius: 12, overflow: "hidden", backgroundColor: "#F1F1F1" });
    // Already sized by the SDK: used as it is.
    expect(allOfType("Image", line(EARRINGS))[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg" });
  });

  test("a line without a photo shows the placeholder icon", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(allOfType("Image", line(GIFT_CARD))).toHaveLength(0);
    expect(screen.getByTestId("icon:image-outline")).toHaveProp("color", "#B8B8B8");
    expect(screen.getAllByTestId("icon:image-outline")).toHaveLength(1);
  });

  test("how many sits on the photo's corner, ringed in the card's colour, as in production", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(badge(DRESS)).toHaveStyle({
      position: "absolute",
      right: -6,
      top: -6,
      height: 22,
      minWidth: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: "#FFFFFF",
      backgroundColor: THEME.colors.onBackground.light,
    });
    expect(badge(DRESS)).toHaveTextContent("2");
    expect(badge(EARRINGS)).toHaveTextContent("12");
    expect(screen.getByText("2")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 10.5, fontWeight: "600" });
    // The frame around the photo doesn't clip the badge; only the photo is clipped.
    expect(photoFrame(DRESS)).not.toHaveStyle({ overflow: "hidden" });
  });

  test("leaves out Shopify's placeholder variant, a missing variant and a missing price of one", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(screen.queryByText("Default Title")).not.toBeOnTheScreen();
    expect(allOfType("Text", line(GIFT_CARD)).map((element) => element.children.join(""))).toEqual(["1", "Gift Card", "$25.00"]);
    expect(allOfType("Text", line(EARRINGS)).map((element) => element.children.join(""))).toEqual(["12", "Pearl Drop Earrings", "$4.00/ea", "$48.00"]);
  });

  test("sits in production's card: white, 16 inside, rounded on top for the totals below", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.lines} />);
    expect(card()).toHaveStyle({
      backgroundColor: "#FFFFFF",
      paddingTop: 16,
      paddingBottom: 16,
      paddingLeft: 16,
      paddingRight: 16,
      marginLeft: 16,
      marginRight: 16,
      gap: 16,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
    });
    expect(card()).not.toHaveStyle({ marginBottom: 12 });
  });

  test("the PM can round every corner and leave space under it, for an order page without totals", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.allCornersRound} />);
    expect(card()).toHaveStyle({ borderTopLeftRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, marginBottom: 12 });
    await renderTile(<OrderLineItems01 {...fixtures.lines} roundedCorners="none" />);
    expect(card()).toHaveStyle({ borderTopLeftRadius: 0, borderBottomRightRadius: 0 });
  });

  test("the PM's words replace the price of one and what screen readers hear for how many", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.relabelled} />);
    expect(screen.getByText("$29.00 each")).toBeOnTheScreen();
    expect(line("Blush Wrap Dress, S / Blush, 2 bought, $29.00 each, $58.00")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.wordsCleared} />);
    for (const name of [DRESS, GIFT_CARD, EARRINGS]) expect(line(name)).toBeOnTheScreen();
  });

  test("the PM can hide the variant and the price of one", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.pmHidesDetails} />);
    expect(screen.queryByText("S / Blush")).not.toBeOnTheScreen();
    expect(screen.queryByText("$29.00/ea")).not.toBeOnTheScreen();
    expect(line("Blush Wrap Dress, Quantity 2, $58.00")).toBeOnTheScreen();
  });

  test("the PM can colour the card and words, and size and round the photos", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.pmLook} />);
    expect(card()).toHaveStyle({ backgroundColor: "#101010", borderTopLeftRadius: 0, borderBottomLeftRadius: 8 });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: "#111111", fontSize: 16 });
    expect(screen.getByText("S / Blush")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: "#333333" });
    expect(photoFrame(DRESS)).toHaveStyle({ width: 80, height: 80 });
    expect(allOfType("Image", line(DRESS))[0].parent).toHaveStyle({ borderRadius: 40 });
    expect(badge(DRESS)).toHaveStyle({ backgroundColor: "#444444", borderColor: "#101010" });
    expect(screen.getByText("2")).toHaveStyle({ color: "#555555" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.themeColours} />);
    expect(card()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("S / Blush")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(badge(DRESS)).toHaveStyle({ backgroundColor: THEME.colors.accent.light, borderColor: THEME.colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: THEME.colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("Blush Wrap Dress")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("S / Blush")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(badge(DRESS)).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderColor: "#FFFFFF" });
    expect(screen.getByText("2")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("renders nothing while hidden, or for an order with no lines", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<OrderLineItems01 {...fixtures.empty} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("draws a single line in the same card", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.oneLine} />);
    expect(card().children).toHaveLength(1);
    expect(line(DRESS)).toBeOnTheScreen();
  });

  test("the money is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.bigTotal} />);
    expect(line("Blush Wrap Dress, S / Blush, Quantity 50, $29.00/ea, $1,450.00")).toBeOnTheScreen();
  });

  test("a line Shopify sent without its total leaves the total out", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.withoutTotal} />);
    expect(allOfType("Text", line("Blush Wrap Dress, S / Blush, Quantity 2, $29.00/ea")).map((element) => element.children.join(""))).toEqual([
      "2",
      "Blush Wrap Dress",
      "S / Blush",
      "$29.00/ea",
    ]);
  });

  test("the same variant on two lines draws both, in the order given", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.sameVariantTwice} />);
    expect(card().children.map((child) => (typeof child === "string" ? child : child.props.accessibilityLabel))).toEqual([
      DRESS,
      "Blush Wrap Dress, S / Blush, Quantity 1, $29.00/ea, $29.00",
    ]);
  });

  test("money that isn't money is left out rather than drawn as junk, and a line that isn't one is skipped", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.badLines} />);
    expect(card().children.map((child) => (typeof child === "string" ? child : child.props.accessibilityLabel))).toEqual([
      "Blush Wrap Dress, S / Blush, Quantity 2",
      GIFT_CARD,
    ]);
    expect(screen.queryByText(/lots|NaN|\/ea/)).not.toBeOnTheScreen();
  });

  test("a bad publish still draws every line, with its own sizes, corners, words and spacing for what it got wrong", async () => {
    await renderTile(<OrderLineItems01 {...fixtures.badLiveLayerValues} />);
    expect(line(DRESS)).toBeOnTheScreen();
    expect(photoFrame(DRESS)).toHaveStyle({ width: 64, height: 64 });
    expect(allOfType("Image", line(DRESS))[0].parent).toHaveStyle({ borderRadius: 48 });
    expect(card()).toHaveStyle({ borderTopLeftRadius: 16, borderBottomLeftRadius: 0, paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
  });
});
