import type { TLink } from "@tiledev/types";
import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import MenuLink01 from "./index";

const { colors } = THEME;

/** The row's own style, every layer flattened into one. */
const styleOf = (row: HostElement) => StyleSheet.flatten(row.props.style);

describe("MenuLink01", () => {
  test("shows its label as a link, with an icon, an arrow and a divider, and a tap opens its page", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.policyPage} onPress={onPress} />);
    const link = screen.getByRole("link", { name: "App Policy" });
    expect(screen.getByText("App Policy")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-forward")).toBeOnTheScreen();
    expect(link).toHaveStyle({ borderBottomWidth: 1 });
    await user.press(link);
    expect(onPress).toHaveBeenCalledWith("https://www.example.com/policies/privacy-policy");
  });

  test("opens the link without the spaces a PM typed around it", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.linkWithSpacesAround} onPress={onPress} />);
    await user.press(screen.getByRole("link", { name: "Shipping" }));
    expect(onPress).toHaveBeenCalledWith("https://www.example.com/policies/shipping-policy");
  });

  test("opens email and phone links, each with the PM's icon", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.emailLink} onPress={onPress} />);
    expect(screen.getByTestId("icon:mail-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Email Us" }));
    expect(onPress).toHaveBeenLastCalledWith("mailto:hello@example.com");

    await renderTile(<MenuLink01 {...fixtures.phoneLink} onPress={onPress} />);
    expect(screen.getByTestId("icon:call-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Call the Shop" }));
    expect(onPress).toHaveBeenLastCalledWith("tel:+1 (555) 010-0199");
  });

  test("the PM can hide the icon, the arrow and the divider", async () => {
    await renderTile(<MenuLink01 {...fixtures.noDecoration} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.queryByTestId("icon:document-text-outline")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });

  test("by default the row is divided: a light grey line under it only, no fill, square corners, words and icons in the theme's onBackground", async () => {
    await renderTile(<MenuLink01 {...fixtures.policyPage} />);
    const link = screen.getByRole("link", { name: "App Policy" });
    expect(link).toHaveStyle({ borderBottomWidth: 1, borderBottomColor: "#E2E2E2", borderRadius: 0 });
    expect(styleOf(link).borderWidth).toBeUndefined();
    expect(styleOf(link).backgroundColor).toBeUndefined();
    expect(screen.getByText("App Policy")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:document-text-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", colors.onBackground.light);
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<MenuLink01 {...fixtures.ownColours} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderBottomColor: "rgba(0,0,0,0.3)", backgroundColor: colors.background.light });
    expect(screen.getByText("App Policy")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:document-text-outline")).toHaveProp("color", "#6C5444");
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<MenuLink01 {...fixtures.badColours} />);
    const link = screen.getByRole("link", { name: "App Policy" });
    expect(link).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(styleOf(link).backgroundColor).toBeUndefined();
    expect(screen.getByText("App Policy")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:document-text-outline")).toHaveProp("color", colors.onBackground.light);
  });

  test("outlined: a 1pt border all round in the divider colour, the PM's fill and corners; the switch takes the border off", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.outlinedRow} onPress={onPress} />);
    const link = screen.getByRole("link", { name: "App Policy" });
    expect(link).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", backgroundColor: "#F1F1F1", borderRadius: 8 });
    expect(styleOf(link).borderBottomWidth).toBeUndefined();
    await user.press(link);
    expect(onPress).toHaveBeenCalledWith("https://www.example.com/policies/privacy-policy");

    await renderTile(<MenuLink01 {...fixtures.outlinedRowWithoutLines} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderWidth: 0 });
  });

  test("a bad publish of the row's look: an unknown style is divided, a word keeps square corners, and corners past 16 are held to 16", async () => {
    await renderTile(<MenuLink01 {...fixtures.badRowLook} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderBottomWidth: 1, borderRadius: 0 });
    await renderTile(<MenuLink01 {...fixtures.badRowCornersTooLarge} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderWidth: 1, borderRadius: 16 });
  });

  test("renders nothing without a label", async () => {
    await renderTile(<MenuLink01 {...fixtures.noLabel} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing without a link", async () => {
    await renderTile(<MenuLink01 {...fixtures.noLink} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing for a link it can't safely open: a script, a page without https://, or not text at all", async () => {
    await renderTile(<MenuLink01 {...fixtures.unsafeLink} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<MenuLink01 {...fixtures.linkWithoutScheme} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<MenuLink01 {...fixtures.linkNotText} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish still draws the link, with the default icon and its own spacing for sides it got wrong", async () => {
    await renderTile(<MenuLink01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveStyle({ paddingTop: 18, paddingLeft: 16, marginBottom: 6 });
  });
});

describe("MenuLink01's link (2026-10-27): one destination, through the callback for its kind", () => {
  const openers = () => ({ onPress: jest.fn(), onOpenCollection: jest.fn(), onOpenProduct: jest.fn(), onOpenScreen: jest.fn() });

  test.each([
    ["a page", { type: "page", url: "https://www.example.com/pages/contact" }, "onPress", "https://www.example.com/pages/contact"],
    ["an email (mailto:), as url could", { type: "page", url: "mailto:hello@example.com" }, "onPress", "mailto:hello@example.com"],
    ["a collection", { type: "collection", handle: "sale" }, "onOpenCollection", "sale"],
    ["a product", { type: "product", handle: "gift-card" }, "onOpenProduct", "gift-card"],
    ["a screen", { type: "screen", screen: "OrderHistory" }, "onOpenScreen", "OrderHistory"],
  ] as [string, TLink, "onPress" | "onOpenCollection" | "onOpenProduct" | "onOpenScreen", string][])("%s opens through its own callback, and no other", async (_, link, callback, destination) => {
    const open = openers();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 label="Go" link={link} {...open} />);
    await user.press(screen.getByRole("link", { name: "Go" }));
    for (const [name, mock] of Object.entries(open)) {
      if (name === callback) expect(mock).toHaveBeenCalledWith(destination);
      else expect(mock).not.toHaveBeenCalled();
    }
  });

  test("the link wins over url (the screen's own page); Nothing (null) or nowhere to go hides the row", async () => {
    const open = openers();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 label="Go" url="https://www.example.com/policies/refund" link={{ type: "screen", screen: "Cart" }} {...open} />);
    await user.press(screen.getByRole("link", { name: "Go" }));
    expect(open.onOpenScreen).toHaveBeenCalledWith("Cart");
    expect(open.onPress).not.toHaveBeenCalled();
    await renderTile(<MenuLink01 label="Go" url="https://www.example.com/policies/refund" link={null as never} {...open} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    await renderTile(<MenuLink01 label="Go" link={{ type: "page", url: "ftp://example.com" }} {...open} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });
});
