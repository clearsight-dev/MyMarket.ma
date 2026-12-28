import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SettingsHeader01 from "./index";
import meta from "./meta.json";

/** The bar itself: the safe-area view the tile draws around its row. */
const bar = () => drawnByTile()[0];

describe("SettingsHeader01", () => {
  test("shows the title as a heading, a back button, and the cart with its count", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(screen.getByRole("header", { name: "My Account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-back")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveTextContent("2");
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
  });

  test("back and the cart each call the screen", async () => {
    const onBack = jest.fn();
    const onPressCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} onBack={onBack} onPressCart={onPressCart} />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onPressCart).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Cart, 2" }));
    expect(onPressCart).toHaveBeenCalledTimes(1);
  });

  test("pads for the status bar at the top, and only the top", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(bar()).toHaveProp("edges", { top: "additive", bottom: "off", left: "off", right: "off" });
  });

  test("with an empty cart, the cart has no badge and says just Cart", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.emptyCart} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("past 99, the badge says 99+ and the screen reader hears the full count", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.fullCart} />);
    expect(screen.getByRole("button", { name: "Cart, 150" })).toHaveTextContent("99+");
  });

  test("the cart button draws the cart icon unless the PM picks another", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    await renderTile(<SettingsHeader01 {...fixtures.ownCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:bag-handle-outline"));
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
  });

  test("a cart icon Ionicons doesn't have, or one cleared, draws the cart icon", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.badCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    expect(screen.queryByTestId("icon:shopping-trolley")).not.toBeOnTheScreen();
    await renderTile(<SettingsHeader01 {...fixtures.cartIconCleared} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
  });

  test("the PM can hide the cart, and back stays", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.cartHidden} />);
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
  });

  test("draws the bottom divider only when the PM turns it on", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(bar()).toHaveStyle({ borderBottomWidth: 0 });
    await renderTile(<SettingsHeader01 {...fixtures.withDivider} />);
    expect(bar()).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
  });

  test("the screen reader hears the PM's own labels for back and the cart", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.pmScreenReaderLabels} />);
    expect(screen.getByRole("button", { name: "Back to the shop" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Shopping bag, 3" })).toBeOnTheScreen();
  });

  test("a label the PM cleared falls back to the default, so neither button is unlabelled", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.labelsCleared} />);
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
    await renderTile(<SettingsHeader01 {...fixtures.labelsClearedEmptyCart} />);
    expect(screen.getByRole("button", { name: "Cart" })).toBeOnTheScreen();
  });

  test("without a title, back and the cart still show, and no empty heading is drawn", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.noTitle} />);
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    const row = screen.getByRole("button", { name: "Go back" }).parent;
    expect(row?.children).toHaveLength(2); // back and the cart, nothing else
  });

  test("the title is centred on the whole bar, clear of both buttons", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    const title = screen.getByRole("header", { name: "My Account" });
    expect(title).toHaveStyle({ textAlign: "center" });
    expect(title.parent).toHaveStyle({ position: "absolute", left: 60, right: 60, top: 0, bottom: 0 });
  });

  test("the PM can put the title on the left, beside back, running to the edge when there's no cart", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.titleOnLeft} />);
    const title = screen.getByRole("header", { name: "Your Cart (3)" });
    expect(title).toHaveStyle({ textAlign: "left", fontSize: 15.75, fontWeight: "600" });
    expect(title.parent).toHaveStyle({ position: "absolute", left: 52, right: 12, top: 0, bottom: 0 });
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
  });

  test("a title on the left stops short of the cart when the cart shows", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.titleOnLeftWithCart} />);
    const title = screen.getByRole("header", { name: "Order #1042" });
    expect(title).toHaveStyle({ textAlign: "left" });
    expect(title.parent).toHaveStyle({ left: 52, right: 60 });
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
  });

  test("centre is the default, and an alignment that doesn't exist centres the title too", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.titleCentred} />);
    expect(screen.getByRole("header", { name: "My Account" })).toHaveStyle({ textAlign: "center" });
    expect(screen.getByRole("header", { name: "My Account" }).parent).toHaveStyle({ left: 60, right: 60 });
    await renderTile(<SettingsHeader01 {...fixtures.badTitleAlign} />);
    expect(screen.getByRole("header", { name: "My Account" })).toHaveStyle({ textAlign: "center" });
    expect(screen.getByRole("header", { name: "My Account" }).parent).toHaveStyle({ left: 60, right: 60 });
  });

  test("the arrow is the default back icon, and the screen reader hears Go back", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.cartHidden} />);
    expect(screen.getByRole("button", { name: "Go back" })).toContainElement(screen.getByTestId("icon:chevron-back"));
    expect(screen.queryByTestId("icon:close")).not.toBeOnTheScreen();
  });

  test("Checkout's header: a cross that closes, the title from the left, and production's Secure badge", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SettingsHeader01 {...fixtures.checkout} onBack={onBack} />);
    const close = screen.getByRole("button", { name: "Close checkout" });
    expect(close).toContainElement(screen.getByTestId("icon:close"));
    expect(screen.getByTestId("icon:close")).toHaveProp("size", 24);
    expect(screen.queryByTestId("icon:chevron-back")).not.toBeOnTheScreen();
    await user.press(close);
    expect(onBack).toHaveBeenCalledTimes(1);

    const badge = screen.getByLabelText("Secure");
    expect(badge).toHaveProp("accessible", true);
    expect(badge).toHaveStyle({ flexDirection: "row", gap: 6, paddingRight: 8 });
    expect(badge).toContainElement(screen.getByTestId("icon:lock-closed"));
    expect(screen.getByTestId("icon:lock-closed")).toHaveProp("size", 14);
    expect(screen.getByTestId("icon:lock-closed")).toHaveProp("color", "#707070");
    expect(screen.getByText("Secure")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
  });

  test("a title on the left stops short of the badge, however wide the PM's words make it", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.checkout} />);
    const titleBox = () => screen.getByRole("header", { name: "Checkout" }).parent;
    await fireEvent(screen.getByLabelText("Secure"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 64, height: 20 } } });
    expect(titleBox()).toHaveStyle({ left: 52, right: 84 });
    await fireEvent(screen.getByLabelText("Secure"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 110, height: 20 } } });
    expect(titleBox()).toHaveStyle({ left: 52, right: 130 });
  });

  test("a centred title keeps the same room on both sides, enough for a badge wider than a button", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.checkoutCentred} />);
    const titleBox = () => screen.getByRole("header", { name: "Checkout" }).parent;
    expect(titleBox()).toHaveStyle({ left: 60, right: 60 });
    await fireEvent(screen.getByLabelText("Secure"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 64, height: 20 } } });
    expect(titleBox()).toHaveStyle({ left: 84, right: 84 });
  });

  test("the badge never shows beside the cart button: the cart keeps the right side", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.secureBadgeWithCart} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Secure")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:lock-closed")).not.toBeOnTheScreen();
  });

  test("no badge unless the PM turns it on", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.closeWithoutLabel} />);
    expect(screen.queryByLabelText("Secure")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:lock-closed")).not.toBeOnTheScreen();
  });

  test("the PM's own words, icon and colour for the badge", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.pmSecureBadge} />);
    expect(screen.getByLabelText("Safe & encrypted")).toContainElement(screen.getByTestId("icon:shield-checkmark-outline"));
    expect(screen.getByTestId("icon:shield-checkmark-outline")).toHaveProp("color", "#2E7D32");
    expect(screen.getByText("Safe & encrypted")).toHaveStyle({ color: "#2E7D32" });
    expect(screen.queryByTestId("icon:lock-closed")).not.toBeOnTheScreen();
  });

  test("the cross without a label of its own is called Close, not Go back", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.closeWithoutLabel} />);
    expect(screen.getByRole("button", { name: "Close" })).toContainElement(screen.getByTestId("icon:close"));
  });

  test("cleared badge words, icon and close label fall back to Secure, the padlock and Close", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.secureBadgeCleared} />);
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Secure")).toContainElement(screen.getByTestId("icon:lock-closed"));
    expect(screen.getByText("Secure")).toBeOnTheScreen();
  });

  test("a bad publish: an unknown back icon is the arrow, a word for the switch keeps the badge off", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.badSecureBadge} />);
    expect(screen.getByRole("button", { name: "Go back" })).toContainElement(screen.getByTestId("icon:chevron-back"));
    expect(screen.queryByTestId("icon:arrow-left")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:padlock")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Checkout" })).toBeOnTheScreen();
  });

  test("a bad publish with the badge on: a number for its words reads Secure, an unknown icon is the padlock", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.badSecureBadgeTurnedOn} />);
    expect(screen.getByLabelText("Secure")).toContainElement(screen.getByTestId("icon:lock-closed"));
    expect(screen.getByText("Secure")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:padlock")).not.toBeOnTheScreen();
  });

  test("a word or a number below zero for the count shows no badge; a fraction shows whole items", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.badCartCount} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
    await renderTile(<SettingsHeader01 {...fixtures.badCartCountBelowZero} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
    await renderTile(<SettingsHeader01 {...fixtures.badCartCountFraction} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveTextContent("2");
  });
});

describe("SettingsHeader01's colours", () => {
  const { colors } = THEME;

  test("by default: the theme's background, the title and every icon in its onBackground, a grey ring round the cart, the badges in primary", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.withDivider} />);
    expect(bar()).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    await renderTile(<SettingsHeader01 {...fixtures.searchFavoritesCart} />);
    expect(bar()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByRole("header", { name: "Tops" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onBackground.light);
    for (const icon of ["search-outline", "heart-outline", "cart-outline"]) expect(screen.getByTestId(`icon:${icon}`)).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("5")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.themeColours} />);
    expect(bar()).toHaveStyle({ backgroundColor: colors.primary.light, borderBottomColor: colors.accent.light });
    expect(screen.getByRole("header", { name: "Tops" })).toHaveStyle({ color: colors.onPrimary.light });
    for (const icon of ["search-outline", "heart-outline", "cart-outline"]) expect(screen.getByTestId(`icon:${icon}`)).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveStyle({ borderColor: colors.onPrimary.light });
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("5")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.badColours} />);
    expect(bar()).toHaveStyle({ backgroundColor: colors.background.light, borderBottomColor: "#E2E2E2" });
    expect(screen.getByRole("header", { name: "Tops" })).toHaveStyle({ color: colors.onBackground.light });
    for (const icon of ["search-outline", "heart-outline", "cart-outline"]) expect(screen.getByTestId(`icon:${icon}`)).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("5")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<SettingsHeader01 {...fixtures.badSecureBadgeColour} />);
    expect(screen.getByText("Secure")).toHaveStyle({ color: "#707070" });
  });
});

// A tab's header (the D2C base's Account tab, 2026-10-26): nowhere to go back to, so no back button.
describe("SettingsHeader01 on a tab", () => {
  test("without onBack there is no back button; the title stays centred and the cart on the right", async () => {
    const { onBack: _goesBack, ...asATab } = fixtures.myAccount;
    await renderTile(<SettingsHeader01 {...asATab} />);
    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "My Account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Cart/ })).toBeOnTheScreen();
  });
});

describe("SettingsHeader01, the wishlist button", () => {
  test("is off unless the PM turns it on", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(screen.queryByRole("button", { name: /^Wishlist/ })).not.toBeOnTheScreen();
  });

  test("sits before the cart with the saved count, and a tap calls the screen", async () => {
    const onPressFavorites = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SettingsHeader01 {...fixtures.withFavorites} onPressFavorites={onPressFavorites} />);
    const favorites = screen.getByRole("button", { name: "Wishlist, 5" });
    expect(screen.getByTestId("icon:heart-outline")).toHaveProp("size", 24);
    expect(screen.getByText("5")).toBeOnTheScreen();
    expect(favorites).toHaveStyle({ marginLeft: "auto", marginRight: 4 });
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
    await user.press(favorites);
    expect(onPressFavorites).toHaveBeenCalledTimes(1);
  });

  test("with nothing saved it has no badge and says just Wishlist", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.favoritesNothingSaved} />);
    expect(screen.getByRole("button", { name: "Wishlist" })).toBeOnTheScreen();
    expect(screen.queryByText("0")).not.toBeOnTheScreen();
  });

  test("without the cart it keeps the right edge, and past 99 says 99+", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.favoritesWithoutCart} />);
    expect(screen.getByRole("button", { name: "Wishlist, 120" })).toHaveStyle({ marginLeft: "auto" });
    expect(screen.getByRole("button", { name: "Wishlist, 120" })).not.toHaveStyle({ marginRight: 4 });
    expect(screen.getByText("99+")).toBeOnTheScreen();
  });

  test("the PM can pick its icon and its screen-reader label", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.favoritesRestyled} />);
    expect(screen.getByTestId("icon:bookmark-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Saved items, 1" })).toBeOnTheScreen();
  });

  test("a bad publish keeps the heart, the default label and no badge", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.favoritesBadValues} />);
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Wishlist" })).toBeOnTheScreen();
  });
});

describe("SettingsHeader01, the search button", () => {
  test("is off unless the PM turns it on, and a word for the switch keeps it off", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
    expect(screen.queryByRole("button", { name: "Search" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:search-outline")).not.toBeOnTheScreen();
    await renderTile(<SettingsHeader01 {...fixtures.searchSwitchAsWord} />);
    expect(screen.queryByRole("button", { name: "Search" })).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Tops" }).parent).toHaveStyle({ left: 60, right: 60 });
  });

  test("alone on the right it keeps the right edge, and a tap calls the screen", async () => {
    const onPressSearch = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SettingsHeader01 {...fixtures.searchOnly} onPressSearch={onPressSearch} />);
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toContainElement(screen.getByTestId("icon:search-outline"));
    expect(screen.getByTestId("icon:search-outline")).toHaveProp("size", 24);
    expect(screen.getByTestId("icon:search-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(search).toHaveStyle({ marginLeft: "auto" });
    expect(search).not.toHaveStyle({ marginRight: 4 });
    expect(screen.getByRole("header", { name: "Tops" }).parent).toHaveStyle({ left: 60, right: 60 });
    await user.press(search);
    expect(onPressSearch).toHaveBeenCalledTimes(1);
  });

  test("comes first on the right: search, favourites, then the cart, and the centred title keeps clear of all three", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.searchFavoritesCart} />);
    const row = screen.getByRole("button", { name: "Go back" }).parent;
    const buttons = row?.children.filter((child) => typeof child !== "string" && child.props.accessibilityRole === "button");
    expect(buttons?.map((child) => typeof child !== "string" && child.props.accessibilityLabel)).toEqual([
      "Go back",
      "Search",
      "Wishlist, 5",
      "Cart, 2",
    ]);
    expect(screen.getByRole("button", { name: "Search" })).toHaveStyle({ marginLeft: "auto", marginRight: 4 });
    // Only the first button on the right is pushed there.
    expect(screen.getByRole("button", { name: "Wishlist, 5" })).not.toHaveStyle({ marginLeft: "auto" });
    expect(screen.getByRole("button", { name: "Wishlist, 5" })).toHaveStyle({ marginRight: 4 });
    // 12 at the edge, three buttons of 40 with 4 between them, and 8 to the title.
    expect(screen.getByRole("header", { name: "Tops" }).parent).toHaveStyle({ left: 148, right: 148 });
  });

  test("a title on the left stops short of the search button", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.searchTitleOnLeft} />);
    expect(screen.getByRole("header", { name: "Tops" }).parent).toHaveStyle({ left: 52, right: 104 });
  });

  test("the PM can pick its icon and its screen-reader label", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.searchRestyled} />);
    expect(screen.getByRole("button", { name: "Find products" })).toContainElement(screen.getByTestId("icon:search"));
    expect(screen.queryByTestId("icon:search-outline")).not.toBeOnTheScreen();
  });

  test("a bad publish with it on: an unknown icon is the magnifier, a cleared label says Search", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.searchBadValues} />);
    expect(screen.getByRole("button", { name: "Search" })).toContainElement(screen.getByTestId("icon:search-outline"));
    expect(screen.queryByTestId("icon:magnifier")).not.toBeOnTheScreen();
  });
});

test("read right to left, back points right", async () => {
  const rtl = jest.replaceProperty(I18nManager, "isRTL", true);
  await renderTile(<SettingsHeader01 {...fixtures.myAccount} />);
  expect(screen.getByTestId("icon:chevron-forward")).toBeOnTheScreen();
  expect(screen.queryByTestId("icon:chevron-back")).not.toBeOnTheScreen();
  rtl.restore();
});

// Story 20 (fleet-lift-2 ruling 27): `showBack`. Found by a label the test sets, never the default's words.
describe("SettingsHeader01, showBack", () => {
  const BACK = "BACK-SENTINEL";

  test("unset, the back button shows and calls the screen", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} backLabel={BACK} onBack={onBack} />);
    await user.press(screen.getByRole("button", { name: BACK }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("false hides the back button; the cart is still there", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} backLabel={BACK} showBack={false} />);
    expect(screen.queryByRole("button", { name: BACK })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(BACK)).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  test("only a real false hides it: a word from a bad publish keeps it", async () => {
    await renderTile(<SettingsHeader01 {...fixtures.myAccount} backLabel={BACK} showBack={"false" as unknown as boolean} />);
    expect(screen.getByRole("button", { name: BACK })).toBeOnTheScreen();
  });

  test("the field is in the Live Layer panel", () => {
    const fields = Object.values(meta.liveLayer as Record<string, Record<string, unknown>>).flatMap((group) =>
      Object.values(group).filter(Array.isArray).flat(),
    );
    expect(fields).toContainEqual(expect.objectContaining({ prop: "showBack", type: "boolean" }));
  });
});
