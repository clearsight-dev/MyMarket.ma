import { describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Image, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import StoreHeader01 from "./index";

type HostElement = typeof screen.container;

const storeName = "Example Store";

/** A host element's colour, from its flattened style. */
const colourOf = (element: HostElement) => StyleSheet.flatten(element.props.style)?.color;

/** The badge's fill: the view around the badge's count. */
const badgeFillOf = (count: string) => StyleSheet.flatten(screen.getByText(count).parent?.props.style)?.backgroundColor;

/** Measures every logo as 800×200 (a shape of 4) while `run` renders. */
async function withLogoMeasuredAsFourWide(run: (getSize: ReturnType<typeof jest.spyOn>) => Promise<void>) {
  const getSize = jest.spyOn(Image, "getSize").mockImplementation((_uri, onSize) => {
    onSize?.(800, 200);
    return Promise.resolve({ width: 800, height: 200 });
  });
  try {
    await run(getSize);
  } finally {
    getSize.mockRestore();
  }
}

/** The logo: the only image the header draws. */
function logoImage(): HostElement {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  expect(found).toHaveLength(1);
  return found[0];
}

describe("StoreHeader01, the middle", () => {
  test("shows the brand logo, and not the store name, when there is a logo", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logo} />);
    expect(logoImage()).toHaveProp("source", { uri: fixtures.logo.logo });
    expect(screen.queryByText(storeName)).not.toBeOnTheScreen();
  });

  test("draws the logo 35 tall and as wide as its shape", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logo} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
  });

  test("measures the logo's shape when the screen doesn't give it", async () => {
    await withLogoMeasuredAsFourWide(async (getSize) => {
      await renderTile(<StoreHeader01 {...fixtures.logoShapeNotGiven} />);
      expect(getSize).toHaveBeenCalledWith(fixtures.logoShapeNotGiven.logo, expect.any(Function), expect.any(Function));
      expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
    });
  });

  test("sizes the theme's logo by its width", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logoSizedByWidth} />);
    expect(logoImage()).toHaveStyle({ height: 30, width: 120 });
  });

  test("draws the logo as tall as the PM or the screen asks, past the cap, which holds only a logo sized by its width", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logoTaller} />);
    expect(logoImage()).toHaveStyle({ height: 38, width: 152 });
    await renderTile(<StoreHeader01 {...fixtures.logoTallerAndSizedByWidth} />);
    expect(logoImage()).toHaveStyle({ height: 30, width: 120 });
  });

  test("never draws the logo taller than the cap, 35 unless the screen raises it", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logoTooTall} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 70 });
    await renderTile(<StoreHeader01 {...fixtures.logoTooTallWithHigherCap} />);
    expect(logoImage()).toHaveStyle({ height: 48, width: 96 });
  });

  test("without a logo, shows the store name in its place", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeName} />);
    expect(screen.getByText(storeName)).toBeOnTheScreen();
  });

  test("the store name keeps the badges' colour (the theme's primary) unless the PM sets its own", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeNameAndCount} />);
    const themePrimary = badgeFillOf("2");
    expect(themePrimary).toEqual(expect.any(String));
    expect(colourOf(screen.getByText(storeName))).toBe(themePrimary);

    await renderTile(<StoreHeader01 {...fixtures.storeNameRecoloured} />);
    expect(colourOf(screen.getByText(storeName))).toBe("#1B5E20");
    expect(badgeFillOf("2")).toBe("#C2185B");
  });

  test("the PM's badge colour recolours the badges, not the store name", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeNameAndCount} />);
    const themePrimary = badgeFillOf("2");
    await renderTile(<StoreHeader01 {...fixtures.badgeRecoloured} />);
    expect(badgeFillOf("2")).toBe("#C2185B");
    expect(colourOf(screen.getByText(storeName))).toBe(themePrimary);
  });
});

describe("StoreHeader01, a logo whose shape isn't known yet (DEL-3561)", () => {
  /** Holds every measure back until `finish` is called, as a device does for a moment. */
  function withMeasureDeferred(run: (getSize: ReturnType<typeof jest.spyOn>, finish: (width: number, height: number) => Promise<unknown>) => Promise<void>) {
    const pending: ((width: number, height: number) => void)[] = [];
    const getSize = jest.spyOn(Image, "getSize").mockImplementation((_uri, onSize) => {
      pending.push((width, height) => onSize?.(width, height));
      return Promise.resolve({ width: 0, height: 0 });
    });
    const finish = (width: number, height: number) => act(async () => pending.splice(0).forEach((done) => done(width, height)));
    return run(getSize, finish).finally(() => getSize.mockRestore());
  }

  test("sized by its width, it draws the box it will fill (the width by the cap), not a square, then its own size", async () => {
    await withMeasureDeferred(async (_getSize, finish) => {
      await renderTile(<StoreHeader01 {...fixtures.logoUnmeasuredSizedByWidth} />);
      expect(logoImage()).toHaveStyle({ height: 35, width: 160 });
      expect(logoImage()).toHaveProp("resizeMode", "contain");
      await finish(800, 140);
      expect(logoImage()).toHaveStyle({ height: 160 / (800 / 140), width: 160 });
    });
  });

  test("sized by its height, it is hidden until measured, then drawn at the measured shape", async () => {
    await withMeasureDeferred(async (_getSize, finish) => {
      await renderTile(<StoreHeader01 {...fixtures.logoUnmeasuredSizedByHeight} />);
      expect(logoImage()).toHaveStyle({ height: 35, width: 35, opacity: 0 });
      await finish(800, 200);
      expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
      expect(StyleSheet.flatten(logoImage().props.style).opacity).toBeUndefined();
    });
  });

  test("sized by its height, a logo that can't be measured is drawn square rather than left hidden", async () => {
    const getSize = jest.spyOn(Image, "getSize").mockImplementation((_uri, _onSize, onError) => {
      onError?.(new Error("no image"));
      return Promise.resolve({ width: 0, height: 0 });
    });
    try {
      await renderTile(<StoreHeader01 {...fixtures.logoUnmeasuredSizedByHeight} logo="https://cdn.shopify.com/s/files/1/store-broken.png" />);
      expect(logoImage()).toHaveStyle({ height: 35, width: 35 });
      expect(StyleSheet.flatten(logoImage().props.style).opacity).toBeUndefined();
    } finally {
      getSize.mockRestore();
    }
  });

  test("a given shape skips the measure and draws at once at its final size", async () => {
    await withMeasureDeferred(async (getSize) => {
      await renderTile(<StoreHeader01 {...fixtures.logoSizedByWidth} />);
      expect(getSize).not.toHaveBeenCalled();
      expect(logoImage()).toHaveStyle({ height: 30, width: 120 });
    });
  });

  test("a shape measured once is kept: the next header with that logo draws it at once, without measuring", async () => {
    await withLogoMeasuredAsFourWide(async (getSize) => {
      const first = await renderTile(<StoreHeader01 {...fixtures.logoMeasuredBefore} />);
      expect(getSize).toHaveBeenCalledTimes(1);
      expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
      first.unmount();
    });
    await withMeasureDeferred(async (getSize) => {
      await renderTile(<StoreHeader01 {...fixtures.logoMeasuredBefore} />);
      expect(getSize).not.toHaveBeenCalled();
      expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
    });
  });
});

describe("StoreHeader01, the heading screen readers hear", () => {
  test("the logo is a heading named after the store", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logo} />);
    const heading = screen.getByRole("header", { name: storeName });
    expect(heading).toContainElement(logoImage());
  });

  test("without a logo, the store name is the heading", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeName} />);
    expect(screen.getByRole("header", { name: storeName })).toHaveTextContent(storeName);
  });

  test("a logo whose store name was cleared is still heard, by the logo's label", async () => {
    await renderTile(<StoreHeader01 {...fixtures.logoWithoutStoreName} />);
    expect(screen.getByRole("header", { name: "Store logo" })).toContainElement(logoImage());
    await renderTile(<StoreHeader01 {...fixtures.logoWithoutStoreNameRelabelled} />);
    expect(screen.getByRole("header", { name: "Example Store wordmark" })).toBeOnTheScreen();
    await renderTile(<StoreHeader01 {...fixtures.logoWithoutStoreNameLabelCleared} />);
    expect(screen.getByRole("header", { name: "Store logo" })).toBeOnTheScreen();
  });

  test("with neither a logo nor a name, there is no empty heading", async () => {
    await renderTile(<StoreHeader01 {...fixtures.nothingInTheMiddle} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart" })).toBeOnTheScreen();
  });
});

describe("StoreHeader01, the buttons", () => {
  test("account, notifications, search and cart each do their job", async () => {
    const onPressAccount = jest.fn();
    const onPressNotifications = jest.fn();
    const onPressSearch = jest.fn();
    const onPressCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <StoreHeader01
        {...fixtures.nothingWaiting}
        onPressAccount={onPressAccount}
        onPressNotifications={onPressNotifications}
        onPressSearch={onPressSearch}
        onPressCart={onPressCart}
      />,
    );
    await user.press(screen.getByRole("button", { name: "Account" }));
    expect(onPressAccount).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Notifications" }));
    expect(onPressNotifications).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Search" }));
    expect(onPressSearch).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Cart" }));
    expect(onPressCart).toHaveBeenCalledTimes(1);
  });

  test("with nothing unread and an empty cart, there are no badges", async () => {
    await renderTile(<StoreHeader01 {...fixtures.nothingWaiting} />);
    expect(screen.getByRole("button", { name: "Notifications" })).toHaveTextContent("");
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("badges show the unread and cart counts, and screen readers hear them", async () => {
    await renderTile(<StoreHeader01 {...fixtures.counts} />);
    expect(screen.getByRole("button", { name: "Notifications, 3" })).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "Account" })).toHaveTextContent("");
  });

  test("a count over 99 shows as 99+, while screen readers hear the number", async () => {
    await renderTile(<StoreHeader01 {...fixtures.bigCounts} />);
    expect(screen.getByRole("button", { name: "Notifications, 100" })).toHaveTextContent("99+");
    expect(screen.getByRole("button", { name: "Cart, 120" })).toHaveTextContent("99+");
  });

  test("the PM can hide account, notifications and search, but the cart always stays", async () => {
    await renderTile(<StoreHeader01 {...fixtures.cartOnly} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Cart, 1" })).toBeOnTheScreen();
  });

  test("the cart button draws the cart icon unless the PM picks another", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeNameAndCount} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    await renderTile(<StoreHeader01 {...fixtures.ownCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:bag-handle-outline"));
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
  });

  test("the PM can rename each button for screen readers", async () => {
    await renderTile(<StoreHeader01 {...fixtures.renamedButtons} />);
    expect(screen.getByRole("button", { name: "My account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Messages" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Find a gift" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Shopping bag, 2" })).toBeOnTheScreen();
  });
});

describe("StoreHeader01, the outlines", () => {
  test("rings the account and cart buttons, and draws the divider below", async () => {
    await renderTile(<StoreHeader01 {...fixtures.nothingWaiting} />);
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderWidth: 1, borderRadius: 20 });
    expect(screen.getByRole("button", { name: "Cart" })).toHaveStyle({ borderWidth: 1, borderRadius: 20 });
    expect(screen.getByRole("button", { name: "Search" })).not.toHaveStyle({ borderWidth: 1 });
    expect(drawnByTile()[0]).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
  });

  test("the PM can turn the rings and the divider off", async () => {
    await renderTile(<StoreHeader01 {...fixtures.noRingsNoDivider} />);
    expect(screen.getByRole("button", { name: "Account" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByRole("button", { name: "Cart" })).not.toHaveStyle({ borderWidth: 1 });
    expect(drawnByTile()[0]).toHaveStyle({ borderBottomWidth: 0 });
  });
});

describe("StoreHeader01's colours", () => {
  const { colors } = THEME;
  /** The unread dot: the 8-wide view on the notifications button. */
  const unreadDot = () => {
    const bell = screen.getByRole("button", { name: "Notifications, 3" });
    return bell.children.find((child) => typeof child !== "string" && StyleSheet.flatten(child.props.style)?.width === 8) as HostElement;
  };

  test("by default: white under a light grey line, icons in the theme's onBackground with grey rings, the name and badges in primary", async () => {
    await renderTile(<StoreHeader01 {...fixtures.counts} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#FFFFFF", borderBottomColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:person-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(colourOf(screen.getByText(storeName))).toBe(colors.primary.light);
    expect(badgeFillOf("2")).toBe(colors.primary.light);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<StoreHeader01 {...fixtures.themeColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.primary.light, borderBottomColor: colors.accent.light });
    expect(screen.getByTestId("icon:person-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderColor: colors.onPrimary.light });
    expect(colourOf(screen.getByText(storeName))).toBe(colors.onPrimary.light);
    expect(badgeFillOf("2")).toBe(colors.accent.light);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#FFFFFF", borderBottomColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:person-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(colourOf(screen.getByText(storeName))).toBe(colors.primary.light);
    expect(badgeFillOf("2")).toBe(colors.primary.light);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<StoreHeader01 {...fixtures.badDotColour} />);
    expect(StyleSheet.flatten(unreadDot().props.style)).toMatchObject({ backgroundColor: colors.accent.light });
  });

  test("hidden, the status bar's room keeps the header's own white when its colour is bad", async () => {
    await renderTile(<StoreHeader01 {...fixtures.hidden} backgroundColor="grey-ish" />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#FFFFFF" });
  });
});

describe("StoreHeader01, a bad publish", () => {
  test("keeps the logo cap between 24 and 48, and shows no badge for counts that aren't counts", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLiveLayerValues} />);
    expect(logoImage()).toHaveStyle({ height: 48, width: 192 });
    expect(screen.getByRole("button", { name: "Notifications" })).toHaveTextContent("");
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("a cap in words falls back to 35", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoCap} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
  });

  test("keeps a logo height between 24 and 48, and one in words or cleared is 35", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoHeightTooTall} />);
    expect(logoImage()).toHaveStyle({ height: 48, width: 192 });
    await renderTile(<StoreHeader01 {...fixtures.badLogoHeightTooShort} />);
    expect(logoImage()).toHaveStyle({ height: 24, width: 96 });
    await renderTile(<StoreHeader01 {...fixtures.badLogoHeightInWords} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
    await renderTile(<StoreHeader01 {...fixtures.logoHeightCleared} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
  });

  test("a logo size in words, or 0, sizes the logo by its height, as no size does", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoWidthInWords} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
    await renderTile(<StoreHeader01 {...fixtures.logoWidthOfZero} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
  });

  test("a logo size below zero draws the logo at the smallest size the Theme panel allows, 40 wide", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoWidthBelowZero} />);
    expect(logoImage()).toHaveStyle({ height: 10, width: 40 });
  });

  test("a logo shape of 0 or below draws the narrowest logo (a quarter as wide as tall), never one 0 wide", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoShapeOfZero} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 8.75 });
    await renderTile(<StoreHeader01 {...fixtures.badLogoShapeBelowZero} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 8.75 });
  });

  test("a logo shape in words is measured from the image, as when none is given", async () => {
    await withLogoMeasuredAsFourWide(async (getSize) => {
      await renderTile(<StoreHeader01 {...fixtures.badLogoShapeInWords} />);
      expect(getSize).toHaveBeenCalledWith(fixtures.badLogoShapeInWords.logo, expect.any(Function), expect.any(Function));
      expect(logoImage()).toHaveStyle({ height: 35, width: 140 });
    });
  });

  test("a logo shape far too wide is held to ten times wider than tall", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badLogoShapeTooWide} />);
    expect(logoImage()).toHaveStyle({ height: 35, width: 350 });
  });

  test("a cart icon Ionicons doesn't have, or one cleared, draws the cart icon", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    expect(screen.queryByTestId("icon:shopping-trolley")).not.toBeOnTheScreen();
    await renderTile(<StoreHeader01 {...fixtures.cartIconCleared} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
  });

  test("counts that aren't whole show whole items, rounded down", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badCountFractions} />);
    expect(screen.getByRole("button", { name: "Notifications, 2" })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "Cart, 1" })).toHaveTextContent("1");
    await renderTile(<StoreHeader01 {...fixtures.badCountsBelowOne} />);
    expect(screen.getByRole("button", { name: "Notifications" })).toHaveTextContent("");
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("a button whose screen-reader label a PM cleared keeps its default name", async () => {
    await renderTile(<StoreHeader01 {...fixtures.labelsCleared} />);
    expect(screen.getByRole("button", { name: "Account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Notifications, 3" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Search" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2" })).toBeOnTheScreen();
  });
});

/** The buttons' names in the order they're drawn, left to right. */
const buttonNames = () => screen.getAllByRole("button").map((button) => button.props.accessibilityLabel as string);

describe("StoreHeader01, menu and Favorites", () => {
  test("menu first: menu and search left; notifications, Favorites and account right; the cart left out", async () => {
    const onPressMenu = jest.fn();
    const onPressWishlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<StoreHeader01 {...fixtures.menuFirst} onPressMenu={onPressMenu} onPressWishlist={onPressWishlist} />);
    expect(buttonNames()).toEqual(["Menu", "Search", "Notifications, 4", "Favorites, 3", "Account"]);
    await user.press(screen.getByRole("button", { name: "Menu" }));
    await user.press(screen.getByRole("button", { name: "Favorites, 3" }));
    expect(onPressMenu).toHaveBeenCalledTimes(1);
    expect(onPressWishlist).toHaveBeenCalledTimes(1);
  });

  test("an unread dot instead of the count, in the accent", async () => {
    await renderTile(<StoreHeader01 {...fixtures.menuFirst} />);
    expect(screen.queryByText("4")).not.toBeOnTheScreen();
    const bell = screen.getByRole("button", { name: "Notifications, 4" });
    const dot = bell.children.find((child) => typeof child !== "string" && StyleSheet.flatten(child.props.style)?.width === 8) as HostElement;
    expect(StyleSheet.flatten(dot.props.style)).toMatchObject({ backgroundColor: THEME.colors.accent.light, borderRadius: 4 });
  });

  test("by default the Favorites button is the star, named Favorites: a star is Favorites, a heart the Waitlist (ENG-682)", async () => {
    await renderTile(<StoreHeader01 {...fixtures.menuFirst} />);
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:heart-outline")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Favorites, 3" })).toBeOnTheScreen();
  });

  test("the base layout gains a menu first and Favorites before the cart, with the PM's icon and words", async () => {
    await renderTile(<StoreHeader01 {...fixtures.wishlistAndMenu} />);
    expect(buttonNames()).toEqual(["Open menu", "Account", "Notifications", "Search", "Favorites, 2", "Cart"]);
    expect(screen.getByTestId("icon:bookmark-outline")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:star-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("2")).toBeOnTheScreen();
  });

  test("off by default: no menu, no Favorites, the cart shown", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeName} />);
    expect(buttonNames()).toEqual(["Account", "Notifications", "Search", "Cart"]);
  });

  test("a bad publish: an unknown layout is the base's, words aren't on, an unknown icon is the star, a cleared label its default", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badButtons} />);
    // "yes" isn't on and "no" isn't off: no menu, the cart kept; an unknown mark is the count.
    expect(buttonNames()).toEqual(["Account", "Notifications, 2", "Search", "Favorites", "Cart"]);
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    expect(screen.getByText("2")).toBeOnTheScreen();
  });
});

describe("StoreHeader01, the badge limit", () => {
  test("up to 999 in full when the PM chooses it, then 999+; screen readers hear the number", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badgeLimit999} />);
    expect(screen.getByRole("button", { name: "Notifications, 100" })).toHaveTextContent("100");
    expect(screen.getByRole("button", { name: "Cart, 999" })).toHaveTextContent("999");
    expect(screen.getByRole("button", { name: "Favorites, 1000" })).toHaveTextContent("999+");
  });

  test("a limit sent as a number works; one the tile doesn't know is 99", async () => {
    await renderTile(<StoreHeader01 {...fixtures.badgeLimitAsNumber} />);
    expect(screen.getByRole("button", { name: "Cart, 120" })).toHaveTextContent("120");
    await renderTile(<StoreHeader01 {...fixtures.badgeLimitUnknown} />);
    expect(screen.getByRole("button", { name: "Cart, 120" })).toHaveTextContent("99+");
  });
});

describe("StoreHeader01, hidden", () => {
  test("the PM can hide it: no buttons, logo or heading, only the status bar's room in its colour, and no logo measured", async () => {
    const getSize = jest.spyOn(Image, "getSize");
    try {
      await renderTile(<StoreHeader01 {...fixtures.hidden} logoAspectRatio={undefined} />);
      expect(screen.queryByRole("button")).not.toBeOnTheScreen();
      expect(screen.queryByRole("header")).not.toBeOnTheScreen();
      expect(screen.queryByText(storeName)).not.toBeOnTheScreen();
      const band = drawnByTile()[0] as HostElement;
      expect(band).toHaveStyle({ backgroundColor: "#101010" });
      expect(StyleSheet.flatten(band.props.style).borderBottomWidth).toBeUndefined();
      expect(band.children).toHaveLength(0);
      expect(getSize).not.toHaveBeenCalled();
    } finally {
      getSize.mockRestore();
    }
  });

  test("off by default, and words for the switch keep it", async () => {
    await renderTile(<StoreHeader01 {...fixtures.storeName} />);
    expect(buttonNames()).toEqual(["Account", "Notifications", "Search", "Cart"]);
    await renderTile(<StoreHeader01 {...fixtures.badHide} />);
    expect(buttonNames()).toEqual(["Account", "Notifications", "Search", "Cart, 2"]);
  });
});

// Story 21 (fleet-lift-2, source Ob): `accountUnreadDot`. With the bell hidden, unread notifications mark the account
// button instead. Found by a label the test sets, never the default's words; the dot by the button's tree, never its look.
describe("StoreHeader01, accountUnreadDot", () => {
  const ACCOUNT = "ACCOUNT-SENTINEL";

  /** Every element the account button draws, its own included. */
  const drawnUnder = (element: HostElement): number =>
    1 + element.children.reduce((sum, child) => sum + (typeof child === "string" ? 0 : drawnUnder(child)), 0);

  /** Renders the header with the test's account label and reports the account button's name and tree size. */
  async function accountButton(props: Partial<Parameters<typeof StoreHeader01>[0]>) {
    await renderTile(<StoreHeader01 {...fixtures.nothingWaiting} accountLabel={ACCOUNT} {...props} />);
    const button = screen.getByRole("button", { name: new RegExp(`^${ACCOUNT}`) });
    return { name: button.props.accessibilityLabel as string, drawn: drawnUnder(button) };
  }

  test("set, with the bell hidden and something unread, the account button carries the dot and is heard with the count", async () => {
    const plain = await accountButton({ showNotifications: false, accountUnreadDot: true, unreadCount: 0 });
    const marked = await accountButton({ showNotifications: false, accountUnreadDot: true, unreadCount: 3 });
    expect(marked.drawn).toBe(plain.drawn + 1);
    expect(marked.name).toBe(`${ACCOUNT}, 3`);
    expect(screen.queryByText("3")).not.toBeOnTheScreen();
  });

  test.each([
    ["unset", { showNotifications: false, unreadCount: 3 }],
    ["the bell shown", { accountUnreadDot: true, unreadCount: 3 }],
    ["nothing unread", { showNotifications: false, accountUnreadDot: true, unreadCount: 0 }],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ["a word from a bad publish", { showNotifications: false, accountUnreadDot: "true" as any, unreadCount: 3 }],
  ])("no dot with %s", async (_case, props) => {
    const plain = await accountButton({});
    const drawn = await accountButton(props);
    expect(drawn.drawn).toBe(plain.drawn);
    expect(drawn.name).toBe(ACCOUNT);
  });

  test("the field is in the Live Layer panel", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const meta = require("./meta.json");
    const fields = Object.values(meta.liveLayer as Record<string, Record<string, { prop: string }[]>>).flatMap((group) =>
      Object.values(group).filter(Array.isArray).flat(),
    );
    expect(fields).toContainEqual(expect.objectContaining({ prop: "accountUnreadDot", type: "boolean" }));
  });
});
