import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { formatMoney } from "@tiledev/sdk-shopify";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, orderWithEveryRow, usd } from "./fixtures";
import OrderTotals01 from "./index";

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

const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the tile drew nothing");
  return drawn;
};
/** The block inside the card: the line above it, and the rows. */
const block = () => {
  const inside = card().children[0];
  if (!inside || typeof inside === "string") throw new Error("the card is empty");
  return inside;
};
/** What a screen reader says for each row, top to bottom. */
const spokenRows = () => block().children.map((row) => (typeof row === "string" ? row : row.props.accessibilityLabel));

describe("OrderTotals01", () => {
  test("every row in production's order, each read as one element, refunds and discounts as minus", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(spokenRows()).toEqual([
      "Subtotal · 3 items, $106.00",
      "Order discount, -$10.00, FALL10, VIP",
      "Shipping, $6.95",
      "Tax, $8.48",
      "Refunded, -$5.00",
      "Total, USD, $106.43",
    ]);
    for (const row of block().children) expect(row).toHaveProp("accessible", true);
  });

  test("in production's sizes: 14 for the rows, the total 17.5 bold with the currency small and muted", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    for (const words of ["Subtotal · 3 items", "$106.00", "Order discount", "-$10.00", "Shipping", "Tax", "Refunded", "-$5.00"]) {
      expect(screen.getByText(words)).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    }
    expect(screen.getByText("Total")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 17.5, fontWeight: "700" });
    expect(screen.getByText("$106.43")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 17.5, fontWeight: "700" });
    expect(screen.getByText("USD")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
    expect(screen.getByText("USD").parent).toHaveStyle({ flexDirection: "row", alignItems: "baseline", gap: 6 });
    expect(screen.getByLabelText("Shipping, $6.95")).toHaveStyle({ paddingVertical: 6 });
  });

  test("a line above the rows, in a lighter grey", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(block()).toHaveStyle({ borderTopWidth: 1, borderTopColor: "#ECECEC", paddingTop: 10 });
  });

  test("the discount's codes sit under it, each with a tag", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(screen.getByText("FALL10")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
    expect(screen.getByText("VIP")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:pricetag-outline")).toHaveLength(2);
    expect(screen.getAllByTestId("icon:pricetag-outline")[0]).toHaveProp("color", "#707070");
    expect(screen.getAllByTestId("icon:pricetag-outline")[0]).toHaveProp("size", 14);
  });

  test("an automatic discount has no code to show", async () => {
    await renderTile(<OrderTotals01 {...fixtures.automaticDiscount} />);
    expect(screen.getByLabelText("Order discount, -$10.00")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:pricetag-outline")).not.toBeOnTheScreen();
  });

  test("counts items in the singular and the plural", async () => {
    await renderTile(<OrderTotals01 {...fixtures.oneItemFreeShipping} />);
    expect(screen.getByText("Subtotal · 1 item")).toBeOnTheScreen();
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(screen.getByText("Subtotal · 3 items")).toBeOnTheScreen();
    await renderTile(<OrderTotals01 order={{ ...orderWithEveryRow, itemCount: 2 }} />);
    expect(screen.getByText("Subtotal · 2 items")).toBeOnTheScreen();
  });

  test("free shipping says Free, and a row without an amount is left out", async () => {
    await renderTile(<OrderTotals01 {...fixtures.oneItemFreeShipping} />);
    expect(spokenRows()).toEqual(["Subtotal · 1 item, $58.00", "Shipping, Free", "Total, USD, $58.00"]);
    expect(screen.queryByText("$0.00")).not.toBeOnTheScreen();
  });

  test("shows the discount once: no savings line unless the PM turns it on", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(screen.queryByText(/TOTAL SAVINGS/)).not.toBeOnTheScreen();
    expect(screen.getAllByText(/\$10\.00/)).toHaveLength(1);
  });

  test("turned on, the savings line repeats the discount under the total, in the accent colour", async () => {
    await renderTile(<OrderTotals01 {...fixtures.withSavings} />);
    const savings = screen.getByText("TOTAL SAVINGS $10.00");
    expect(savings).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 14, fontWeight: "600" });
    expect(screen.getByTestId("icon:pricetags-outline")).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByTestId("icon:pricetags-outline")).toHaveProp("size", 16);
    expect(spokenRows().at(-1)).toBe("TOTAL SAVINGS $10.00");
  });

  test("turned on with nothing saved, there's no savings line", async () => {
    await renderTile(<OrderTotals01 {...fixtures.savingsWithoutDiscount} />);
    expect(screen.queryByText(/TOTAL SAVINGS/)).not.toBeOnTheScreen();
    expect(screen.queryByText("Order discount")).not.toBeOnTheScreen();
  });

  test("carries on from the order's lines as the bottom of production's card", async () => {
    await renderTile(<OrderTotals01 {...fixtures.everyRow} />);
    expect(card()).toHaveStyle({
      backgroundColor: "#FFFFFF",
      paddingLeft: 16,
      paddingRight: 16,
      paddingBottom: 16,
      marginLeft: 16,
      marginRight: 16,
      marginBottom: 12,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
    });
    expect(card()).not.toHaveStyle({ paddingTop: 16 });
  });

  test("the PM can round every corner, for an order page without its lines", async () => {
    await renderTile(<OrderTotals01 {...fixtures.allCornersRound} />);
    expect(card()).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: 16 });
  });

  test("the PM's words replace every label", async () => {
    await renderTile(<OrderTotals01 {...fixtures.relabelled} />);
    expect(spokenRows()).toEqual([
      "Items (3), $106.00",
      "Promo, -$10.00, FALL10, VIP",
      "Delivery, $6.95",
      "Sales tax, $8.48",
      "Returned, -$5.00",
      "Paid, USD, $106.43",
      "You saved $10.00",
    ]);
    await renderTile(<OrderTotals01 {...fixtures.relabelled} order={{ ...orderWithEveryRow, itemCount: 1, totalShipping: usd("0.00") }} />);
    expect(screen.getByText("Item (1)")).toBeOnTheScreen();
    expect(screen.getByLabelText("Delivery, On us")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back", async () => {
    await renderTile(<OrderTotals01 {...fixtures.wordsCleared} />);
    expect(spokenRows()).toEqual([
      "Subtotal · 3 items, $106.00",
      "Order discount, -$10.00, FALL10, VIP",
      "Shipping, Free",
      "Tax, $8.48",
      "Refunded, -$5.00",
      "Total, USD, $106.43",
      "TOTAL SAVINGS $10.00",
    ]);
    await renderTile(<OrderTotals01 {...fixtures.wordsCleared} order={{ ...fixtures.wordsCleared.order, itemCount: 1 }} />);
    expect(screen.getByText("Subtotal · 1 item")).toBeOnTheScreen();
  });

  test("the PM can hide the discount codes and the line above", async () => {
    await renderTile(<OrderTotals01 {...fixtures.pmHidesParts} />);
    expect(screen.queryByText("FALL10")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Order discount, -$10.00")).toBeOnTheScreen();
    expect(block()).toHaveStyle({ borderTopWidth: 0 });
  });

  test("the PM can colour, size, round and space it", async () => {
    await renderTile(<OrderTotals01 {...fixtures.pmLook} />);
    expect(screen.getByText("Shipping")).toHaveStyle({ color: "#111111" });
    expect(screen.getByText("Total")).toHaveStyle({ color: "#111111", fontSize: 20 });
    expect(screen.getByText("$106.43")).toHaveStyle({ fontSize: 20 });
    expect(screen.getByText("USD")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("FALL10")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("TOTAL SAVINGS $10.00")).toHaveStyle({ color: "#333333" });
    expect(block()).toHaveStyle({ borderTopColor: "#444444" });
    expect(card()).toHaveStyle({ backgroundColor: "#101010", borderTopLeftRadius: 8, borderBottomLeftRadius: 0, paddingBottom: 24, marginBottom: 0 });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<OrderTotals01 {...fixtures.themeColours} />);
    expect(screen.getByText("Shipping")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("USD")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("TOTAL SAVINGS $10.00")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(block()).toHaveStyle({ borderTopColor: THEME.colors.onPrimary.light });
    expect(card()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<OrderTotals01 {...fixtures.badColours} />);
    expect(screen.getByText("Shipping")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("USD")).toHaveStyle({ color: "#707070" });
    expect(screen.getAllByTestId("icon:pricetag-outline")[0]).toHaveProp("color", "#707070");
    expect(screen.getByText("TOTAL SAVINGS $10.00")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(block()).toHaveStyle({ borderTopColor: "#ECECEC" });
    expect(card()).toHaveStyle({ backgroundColor: "#FFFFFF" });
  });

  test("renders nothing while hidden, or before there's any money to show", async () => {
    await renderTile(<OrderTotals01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<OrderTotals01 {...fixtures.nothingYet} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("an order without a currency code shows the total alone", async () => {
    // Without a code the SDK can't put a sign on it either (the shop's own way, once loaded, would).
    const total = { amount: "106.43", currencyCode: "" };
    await renderTile(<OrderTotals01 order={{ ...orderWithEveryRow, totalPrice: total }} />);
    expect(screen.getByLabelText(`Total, ${formatMoney(total)}`)).toBeOnTheScreen();
    expect(allOfType("Text", screen.getByLabelText(`Total, ${formatMoney(total)}`))).toHaveLength(2);
    expect(screen.queryByText("USD")).not.toBeOnTheScreen();
  });

  test("the code beside the total is the total's own currency", async () => {
    await renderTile(<OrderTotals01 {...fixtures.inCanadianDollars} />);
    expect(spokenRows().at(-1)).toBe("Total, CAD, $106.43");
    expect(screen.getByText("CAD")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
  });

  test("the money is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<OrderTotals01 order={{ ...orderWithEveryRow, subtotal: usd("1500"), totalPrice: usd("1496.43") }} />);
    expect(screen.getByLabelText("Subtotal · 3 items, $1,500.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("Total, USD, $1,496.43")).toBeOnTheScreen();
  });

  test("shipping Shopify didn't send has no row; shipping that cost nothing says Free", async () => {
    await renderTile(<OrderTotals01 {...fixtures.withoutShipping} />);
    expect(screen.queryByText("Shipping")).not.toBeOnTheScreen();
    await renderTile(<OrderTotals01 order={{ ...orderWithEveryRow, totalShipping: usd("0") }} />);
    expect(screen.getByLabelText("Shipping, Free")).toBeOnTheScreen();
  });

  test("money that isn't money leaves its row out rather than drawing junk, and codes that aren't a list are left out", async () => {
    await renderTile(<OrderTotals01 {...fixtures.badMoney} />);
    expect(spokenRows()).toEqual(["Subtotal · 3 items, $106.00", "Order discount, -$10.00", "Total, USD, $106.43"]);
    expect(screen.queryByText(/lots|NaN|undefined/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:pricetag-outline")).not.toBeOnTheScreen();
  });

  test("a bad publish still draws every row, with its own corners, words and spacing for what it got wrong", async () => {
    await renderTile(<OrderTotals01 {...fixtures.badLiveLayerValues} />);
    expect(spokenRows()).toEqual([
      "Subtotal · 0 items, $106.00",
      "Order discount, -$10.00, FALL10, VIP",
      "Shipping, $6.95",
      "Tax, $8.48",
      "Refunded, -$5.00",
      "Total, USD, $106.43",
    ]);
    expect(card()).toHaveStyle({ borderTopLeftRadius: 0, borderBottomLeftRadius: 16, paddingLeft: 16, marginBottom: 6 });
    expect(card()).not.toHaveStyle({ paddingTop: 16 });
  });
});
