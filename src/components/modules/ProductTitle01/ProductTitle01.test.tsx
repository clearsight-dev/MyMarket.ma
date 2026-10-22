import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ProductTitle01 from "./index";

describe("ProductTitle01", () => {
  test("shows the product's name as the page's heading, and the share button shares it", async () => {
    const onShare = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductTitle01 {...fixtures.plain} onShare={onShare} />);
    expect(screen.getByRole("header", { name: "Ivory Lace Midi Dress" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Share" }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("shows neither the auction badge nor the low-stock line on an ordinary product", async () => {
    await renderTile(<ProductTitle01 {...fixtures.plain} />);
    expect(screen.queryByText("This item is being auctioned")).not.toBeOnTheScreen();
    expect(screen.queryByText("Hurry! Only a few pieces left.")).not.toBeOnTheScreen();
  });

  test("badges a product that is being auctioned", async () => {
    await renderTile(<ProductTitle01 {...fixtures.auctioned} />);
    expect(screen.getByText("This item is being auctioned")).toBeOnTheScreen();
  });

  test("says hurry when only a few pieces are left", async () => {
    await renderTile(<ProductTitle01 {...fixtures.lowStock} />);
    expect(screen.getByText("Hurry! Only a few pieces left.")).toBeOnTheScreen();
  });

  test("shows the auction badge and the low-stock line together", async () => {
    await renderTile(<ProductTitle01 {...fixtures.auctionedAndLowStock} />);
    expect(screen.getByText("This item is being auctioned")).toBeOnTheScreen();
    expect(screen.getByText("Hurry! Only a few pieces left.")).toBeOnTheScreen();
  });

  test("the PM can hide the low-stock line", async () => {
    await renderTile(<ProductTitle01 {...fixtures.lowStockHidden} />);
    expect(screen.getByText("Sage Linen Wrap Top")).toBeOnTheScreen();
    expect(screen.queryByText("Hurry! Only a few pieces left.")).not.toBeOnTheScreen();
  });

  test("the PM can hide the share button", async () => {
    await renderTile(<ProductTitle01 {...fixtures.shareHidden} onShare={jest.fn()} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("has no share button when the screen gives it nothing to share", async () => {
    await renderTile(<ProductTitle01 {...fixtures.plain} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("shows the PM's own wording for the badge, the low-stock line and the share button", async () => {
    await renderTile(<ProductTitle01 {...fixtures.ownWording} onShare={jest.fn()} />);
    expect(screen.getByText("Live auction now")).toBeOnTheScreen();
    expect(screen.getByText("Only 2 left!")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Share this brooch" })).toBeOnTheScreen();
  });

  test("keeps the share button while the product's name is still loading", async () => {
    await renderTile(<ProductTitle01 {...fixtures.nameNotLoadedYet} onShare={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Share" })).toBeOnTheScreen();
    // No empty heading for a screen reader to land on.
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("keeps its own spacing for sides a bad publish got wrong, and takes the good ones", async () => {
    await renderTile(<ProductTitle01 {...fixtures.badSpacing} />);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ paddingTop: 20, paddingLeft: 16, marginBottom: 8 });
    expect(screen.getByText("Ivory Lace Midi Dress")).toBeOnTheScreen();
  });

  test("a cleared share label falls back to the tile's own", async () => {
    await renderTile(<ProductTitle01 {...fixtures.clearedLabels} onShare={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Share" })).toBeOnTheScreen();
  });
});

/** The photos the tile drew: a screen reader passes over the one beside the title, so not by role. */
function photos(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

describe("ProductTitle01, as the variant page's header", () => {
  test("shows the chosen variant's photo beside the title, as a portrait card", async () => {
    await renderTile(<ProductTitle01 {...fixtures.sheetHeader} />);
    expect(photos()).toHaveLength(1);
    expect(photos()[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress-ivory_288x.jpg" });
    expect(photos()[0]).toHaveStyle({ width: 96, height: 128, borderRadius: 12 });
    expect(screen.getByRole("header", { name: "Ivory Lace Midi Dress" })).toBeOnTheScreen();
  });

  test("has no photo without one from the screen (the product page), or when the PM hides it", async () => {
    await renderTile(<ProductTitle01 {...fixtures.plain} />);
    expect(photos()).toHaveLength(0);
    await renderTile(<ProductTitle01 {...fixtures.photoHidden} />);
    expect(photos()).toHaveLength(0);
  });

  test("the star favourites the product, and says it is one once it is", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductTitle01 {...fixtures.sheetHeader} onToggleFavorite={onToggleFavorite} />);
    const star = screen.getByRole("button", { name: "Add to favorites" });
    expect(star).not.toBeSelected();
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    await user.press(star);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);

    await renderTile(<ProductTitle01 {...fixtures.sheetHeaderFavorite} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeSelected();
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
  });

  test("has no star with nothing for it to do (the product page), or when the PM hides it", async () => {
    await renderTile(<ProductTitle01 {...fixtures.sheetHeader} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.favoriteHidden} onToggleFavorite={jest.fn()} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the star keeps one colour, filled or not", async () => {
    await renderTile(<ProductTitle01 {...fixtures.ownStar} onToggleFavorite={jest.fn()} />);
    expect(screen.getByTestId("icon:heart-outline")).toHaveProp("color", "#A94D62");
    await renderTile(<ProductTitle01 {...fixtures.ownStar} isFavorite onToggleFavorite={jest.fn()} />);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#A94D62");
  });

  test("uses the PM's own star: its words and icons", async () => {
    await renderTile(<ProductTitle01 {...fixtures.ownStar} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Save this dress" })).toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.ownStarSaved} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Unsave this dress" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
  });

  test("a cleared star label falls back to the tile's own", async () => {
    await renderTile(<ProductTitle01 {...fixtures.clearedLabels} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Add to favorites" })).toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.clearedSavedLabel} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeOnTheScreen();
  });

  test("takes the PM's photo shape and corners", async () => {
    await renderTile(<ProductTitle01 {...fixtures.squarePhoto} />);
    expect(photos()[0]).toHaveStyle({ width: 96, height: 96, borderRadius: 4 });
  });

  test("a bad publish keeps the tile's own photo and star", async () => {
    await renderTile(<ProductTitle01 {...fixtures.badPhotoAndStar} onToggleFavorite={jest.fn()} />);
    expect(photos()[0]).toHaveStyle({ width: 96, height: 128, borderRadius: 12 });
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.badPhotoAndStar} isFavorite onToggleFavorite={jest.fn()} />);
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
  });

  test("keeps the photo's corners inside their bounds", async () => {
    await renderTile(<ProductTitle01 {...fixtures.photoTooRound} />);
    expect(photos()[0]).toHaveStyle({ borderRadius: 24 });
  });
});

describe("ProductTitle01, the chosen variant and a smaller share button", () => {
  test("puts the chosen variant after the title, as part of the page's heading", async () => {
    await renderTile(<ProductTitle01 {...fixtures.selectedVariant} />);
    expect(screen.getByRole("header", { name: "Lauren Leopard Dress - Olive Small" })).toBeOnTheScreen();
  });

  test("shows the title alone until the PM turns it on, or when a bad publish sends words for the switch", async () => {
    await renderTile(<ProductTitle01 {...fixtures.selectedVariantOff} />);
    expect(screen.getByRole("header", { name: "Lauren Leopard Dress - Olive" })).toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.badVariantSwitch} />);
    expect(screen.getByRole("header", { name: "Lauren Leopard Dress - Olive" })).toBeOnTheScreen();
  });

  test("no heading of the variant alone while the name is loading, and the title alone with nothing to choose", async () => {
    await renderTile(<ProductTitle01 {...fixtures.selectedVariantNameNotLoadedYet} onShare={jest.fn()} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText("Small")).not.toBeOnTheScreen();
    await renderTile(<ProductTitle01 {...fixtures.selectedVariantEmpty} />);
    expect(screen.getByRole("header", { name: "Hand-Poured Candle" })).toBeOnTheScreen();
  });

  test("by default the share button is 44 with a 20 icon, ringed in the ink, as the icon is", async () => {
    await renderTile(<ProductTitle01 {...fixtures.plain} onShare={jest.fn()} />);
    const shareButton = screen.getByRole("button", { name: "Share" });
    expect(shareButton).toHaveStyle({ width: 44, height: 44, borderColor: THEME.colors.onBackground.light });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 20);
  });

  test("the ring doesn't follow the icon's colour: it has its own field (§6.2 rule 17)", async () => {
    await renderTile(<ProductTitle01 {...fixtures.plain} onShare={jest.fn()} shareIconColor="colors.accent" />);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.accent.light);
    expect(screen.getByRole("button", { name: "Share" })).toHaveStyle({ borderColor: THEME.colors.onBackground.light });
  });

  test("takes the PM's smaller button, icon and ring, and keeps a 44pt reach", async () => {
    const onShare = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductTitle01 {...fixtures.smallShare} onShare={onShare} />);
    const shareButton = screen.getByRole("button", { name: "Share" });
    expect(shareButton).toHaveStyle({ width: 38, height: 38, borderColor: "#E8E8E8" });
    expect(shareButton).toHaveProp("hitSlop", 3);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 18);
    await user.press(shareButton);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("a bad publish keeps the tile's sizes, and sizes past the sliders' ends stop at them", async () => {
    await renderTile(<ProductTitle01 {...fixtures.badShareSizes} onShare={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Share" })).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 20);
    await renderTile(<ProductTitle01 {...fixtures.shareSizesTooBig} onShare={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Share" })).toHaveStyle({ width: 56, height: 56 });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 28);
    await renderTile(<ProductTitle01 {...fixtures.shareSizesTooSmall} onShare={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Share" })).toHaveStyle({ width: 32, height: 32 });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 14);
  });
});

describe("ProductTitle01, turning the auction badge off", () => {
  test("off: no badge on a product being auctioned, and the title as before", async () => {
    await renderTile(<ProductTitle01 {...fixtures.auctionBadgeHidden} />);
    expect(screen.getByRole("header", { name: "Vintage Cameo Brooch" })).toBeOnTheScreen();
    expect(screen.queryByText("This item is being auctioned")).not.toBeOnTheScreen();
  });

  test("on by default: the badge on a product being auctioned", async () => {
    await renderTile(<ProductTitle01 {...fixtures.auctioned} />);
    expect(screen.getByText("This item is being auctioned")).toBeOnTheScreen();
  });

  test("a bad publish of words for the switch keeps the badge", async () => {
    await renderTile(<ProductTitle01 {...fixtures.badAuctionBadgeSwitch} />);
    expect(screen.getByText("This item is being auctioned")).toBeOnTheScreen();
  });
});

describe("ProductTitle01's colours", () => {
  const { colors } = THEME;
  /** Every part that takes a colour, the auction badge and the low-stock line on. */
  async function renderAll(props: (typeof fixtures)[keyof typeof fixtures]) {
    await renderTile(<ProductTitle01 {...props} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    return {
      title: screen.getByRole("header", { name: "Vintage Cameo Brooch" }),
      badge: screen.getByText("This item is being auctioned"),
      lowStock: screen.getByText("Hurry! Only a few pieces left."),
      share: screen.getByRole("button", { name: "Share" }),
      shareIcon: screen.getByTestId("icon:share-outline"),
      star: screen.getByTestId("icon:star-outline"),
      photo: photos()[0],
    };
  }

  test("by default: the name and share in the theme's onBackground, the badge in primary and onPrimary, the star primary, low stock red, the photo on soft grey", async () => {
    const drawn = await renderAll({ ...fixtures.auctionedAndLowStock, imageUrl: "https://cdn.shopify.com/s/files/1/dress-ivory_288x.jpg" });
    expect(drawn.title).toHaveStyle({ color: colors.onBackground.light });
    expect(drawn.badge).toHaveStyle({ color: colors.onPrimary.light });
    expect(drawn.badge.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(drawn.lowStock).toHaveStyle({ color: "#B3261E" });
    expect(drawn.share).toHaveStyle({ borderColor: colors.onBackground.light });
    expect(drawn.shareIcon).toHaveProp("color", colors.onBackground.light);
    expect(drawn.star).toHaveProp("color", colors.primary.light);
    expect(drawn.photo).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("the PM's colours can be the theme's six", async () => {
    const drawn = await renderAll(fixtures.themeColours);
    expect(drawn.title).toHaveStyle({ color: colors.primary.light });
    expect(drawn.badge).toHaveStyle({ color: colors.onBackground.light });
    expect(drawn.badge.parent).toHaveStyle({ backgroundColor: colors.background.light });
    expect(drawn.lowStock).toHaveStyle({ color: colors.accent.light });
    expect(drawn.share).toHaveStyle({ borderColor: colors.onAccent.light });
    expect(drawn.shareIcon).toHaveProp("color", colors.onPrimary.light);
    expect(drawn.star).toHaveProp("color", colors.onPrimary.light);
    expect(drawn.photo).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    const drawn = await renderAll(fixtures.badColours);
    expect(drawn.title).toHaveStyle({ color: colors.onBackground.light });
    expect(drawn.badge).toHaveStyle({ color: colors.onPrimary.light });
    expect(drawn.badge.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(drawn.lowStock).toHaveStyle({ color: "#B3261E" });
    expect(drawn.share).toHaveStyle({ borderColor: colors.onBackground.light });
    expect(drawn.shareIcon).toHaveProp("color", colors.onBackground.light);
    expect(drawn.star).toHaveProp("color", colors.primary.light);
    expect(drawn.photo).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });
});
