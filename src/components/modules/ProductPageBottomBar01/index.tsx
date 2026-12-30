import { Ionicons } from "@expo/vector-icons";
import { formatMoney, sizedImageUrl, type Money, type PurchaseMode } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SheetModal, SheetPanel, ToastHost, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductPageBottomBar01Props {
  llPath?: string;
  /**
   * `oneButton` (the default): one button under the price, as production. `twoButtons`: once the cart
   * holds the size, View Cart beside a quantity stepper; sold out, a disabled "Out of Stock" across the
   * row; pre-order, Pre-order Now until the cart holds the size's pre-order line, then View Cart beside
   * the stepper. No "Success!" sheet there: the screen doesn't open it, as the bar itself shows the add.
   */
  layout?: TEnum<"oneButton" | "twoButtons">;
  /**
   * What the bar offers for the chosen size: sdk-shopify's `PurchaseMode` (`useProductPage().purchase.mode`).
   * `buy`: price + Add to Cart. `allInCart`: the shopper's cart already holds every unit, so the price
   * stays and the button opens the cart. `soldOut`: the chosen combination can't be bought, so the price
   * stays and the button says Sold out, disabled: a sold-out size simply can't be added (docs/D2C.md).
   * sdk-shopify's two other modes that can't be bought, `heldInOtherCarts` (a reservation service's) and
   * `blocked` (the product page's `isBlocked`), aren't this app's and draw as `soldOut`.
   * `preorder`: the size is sold out but the store takes pre-orders for it (a selling plan), so the price
   * stays and the button is Pre-order Now (`onPreorder`), with no stock limit on + either.
   */
  mode?: PurchaseMode;
  /** How many of the size the cart holds (pre-order: on its plan): the `allInCart` note, and the stepper's number. */
  inCartCount?: number;
  /** A change from the stepper is in flight: a spinner in place of the number, and no second tap. */
  updating?: boolean;
  /**
   * The chosen size's price: sdk-shopify's `Money` (`useProductPage().selection.price.price`), formatted
   * here with `formatMoney` ("$58.00"). The "Success!" sheet shows it too. One that can't be read shows nothing.
   */
  price?: Money | null;
  /** What it cost before the sale, struck through beside it (`selection.price.compareAtPrice`); none for no sale. */
  compareAtPrice?: Money | null;
  /** The chosen combination, e.g. "Ivory / L". */
  selectionLabel?: string;
  /** Add to Cart is waiting for the product's variants (the page opened from its preview). */
  pending?: boolean;
  /** An add is in flight. */
  adding?: boolean;
  /** No variant matches the selection. */
  soldOut?: boolean;
  /** The screen shows no bar right now: the bar draws nothing. A sheet it opened stays until the screen closes it. */
  hidden?: boolean;
  /**
   * Bottom safe-area inset (the home indicator, or Android's navigation bar); the screen passes it, as
   * the sheets, Modals, have none of their own. The bar's room under its buttons goes on top of it.
   * Default: 0.
   */
  bottomInset?: number;
  onAddToCart?: () => void;
  /** Pre-order Now: one of the sold-out size on its pre-order plan. */
  onPreorder?: () => void;
  onViewCart?: () => void;
  /** The stepper's +: one more of the size (refused past the stock, as Add to Cart; a pre-order has no limit). */
  onIncrease?: () => void;
  /** The stepper's −: one fewer; at 1, out of the cart. */
  onDecrease?: () => void;
  /** More Details: the screen opens the product's own page (`showMoreDetails`). */
  onMoreDetails?: () => void;

  /**
   * Notify Me, in place of Sold out on a size that is out of stock: the screen puts it on the shopper's list and
   * reports it, signing them in first when needed. None: the button says Sold out.
   */
  onNotifyMe?: () => void;
  /** The shopper already asked for this size: the button says so and is off. */
  notifyRequested?: boolean;
  /** Signed out: a tap first opens a short sheet that says why to log in; its button calls `onNotifyMe`. */
  notifyNeedsSignIn?: boolean;

  /** The "Success!" sheet after an add landed. */
  sheetVisible?: boolean;
  /** The line just added: its product's title. Its price is the bar's (`price`). */
  sheetTitle?: string;
  /**
   * The line's photo as Shopify gives it (the chosen variant's, else the product's first:
   * `selection.variant?.image?.url ?? media.firstImageUrl`). The tile asks Shopify for the thumbnail's
   * size (`sizedImageUrl`, 288 px).
   */
  sheetImageUrl?: string | null;
  /** Checkout is opening: spinner on that button, and both actions wait. */
  checkingOut?: boolean;
  onCloseSheet?: () => void;
  onCheckout?: () => void;

  addToCartLabel?: TText;
  /** The button for a sold-out size the store takes pre-orders for. Emptied, it keeps its default. */
  preorderLabel?: TText;
  soldOutLabel?: TText;
  /** Notify Me on a size that is out of stock. Off: the button says Sold out. Default: on. */
  showNotifyMe?: TBoolean;
  /** Its words, and those once asked. Emptied, each keeps its default. */
  notifyMeLabel?: TText;
  notifyRequestedLabel?: TText;
  /** The sheet a signed-out shopper sees first. */
  notifySignInTitle?: TText;
  notifySignInText?: TText;
  notifySignInLabel?: TText;
  selectionPrefix?: TText;
  viewCartLabel?: TText;
  /** Above View Cart when the cart holds the one unit there was. */
  inCartNote?: TText;
  /** The same for several: `{count}` becomes how many. */
  inCartNoteMany?: TText;
  /** Two buttons: the disabled button across the row when the size is sold out. */
  outOfStockLabel?: TText;
  /** For screen readers: the stepper's buttons, and its number (`{count}` becomes how many). */
  increaseLabel?: TText;
  decreaseLabel?: TText;
  quantityLabel?: TText;
  showCartIcon?: TBoolean;
  /** The line between the price and the button. Off, the button sits closer under the price (the variant page). */
  showPriceDivider?: TBoolean;
  /** The row with the chosen size and its price. Off: no row, and the button sits at the bar's own top (`spacing.paddingTop`). Default: on. */
  showPrice?: TBoolean;
  /** One button, the cart holding every unit: the note above View Cart. Default: on. */
  showInCartNote?: TBoolean;
  /**
   * Whether an add opens the "Success!" sheet. The screen reads it: it opens the sheet (`sheetVisible`) only
   * while this is on. Default: on.
   */
  successSheet?: TBoolean;
  /**
   * One button: a More Details button beside it (Add to Cart, View Cart, Pre-order Now or Sold out), the
   * two sharing the row; a tap calls `onMoreDetails`. Only when the screen gives it one, never in the
   * two-button layout. Default: off.
   */
  showMoreDetails?: TBoolean;
  /** Its words. Emptied, it keeps its default. */
  moreDetailsLabel?: TText;
  cartIcon?: TText;
  sheetHeading?: TText;
  checkoutLabel?: TText;
  continueLabel?: TText;
  closeLabel?: TText;

  /**
   * The buttons' ring (outline), and View Cart's and More Details' unless they set their own. Default:
   * the theme's primary. It colours nothing else: a fill and the words on it are fields of their own (§6.2
   * rule 17).
   */
  accentColor?: TColor;
  /**
   * The buttons' fill. Default: the theme's primary, so Add to Cart is a filled button (ENG-690,
   * 2026-10-19; until then the page's colour inside an accent ring). An outlined bar sets this to the
   * page's colour (white, #FFFFFF) and `buttonTextColor` to the ring's.
   */
  buttonColor?: TColor;
  /**
   * The words, icons and spinner on the buttons, and the stepper's number; the stepper's − and + while
   * they're off, dimmed. Default: the theme's onPrimary, for the default fill.
   */
  buttonTextColor?: TColor;
  /** The bar's fill. Default: the theme's background. */
  backgroundColor?: TColor;
  /** The line along the bar's top, and the line under the price. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** "Your Selection: M" beside the price. Default: the theme's onBackground. */
  selectionColor?: TColor;
  /** The price before the sale, struck through beside the price. Default: grey, #707070. */
  compareAtPriceColor?: TColor;
  /** The note above View Cart when the cart holds every unit. Default: grey, #707070. */
  inCartNoteColor?: TColor;
  priceTypography?: TTypography;
  labelTypography?: TTypography;
  /** Button corner radius, 0–26. */
  buttonRadius?: TNumber;
  /** The icons on the buttons (cart, − and +), 14–28. Default 20. */
  buttonIconSize?: TNumber;
  /** Padding and margin of the row holding the selection and the price. Default: 16 on every side. */
  priceRowSpacing?: TSpacing;
  /** View Cart's fill, in both layouts. Default: the bar's button fill. */
  viewCartButtonColor?: TColor;
  /** View Cart's words and icon. Default: the bar's button words. */
  viewCartTextColor?: TColor;
  /** View Cart's ring. Default: the bar's button colour. */
  viewCartBorderColor?: TColor;
  /** The − 2 + box's fill, as the product cards' box. Default: the bar's button fill. */
  quantityBoxColor?: TColor;
  /** The − 2 + box's number, − and +. Default: the bar's button words. */
  quantityBoxTextColor?: TColor;
  /** More Details' fill. Default: the bar's button fill, so the two buttons look the same. */
  moreDetailsButtonColor?: TColor;
  /** More Details' words. Default: the bar's button words. */
  moreDetailsTextColor?: TColor;
  /** More Details' ring. Default: the bar's button ring (`accentColor`). */
  moreDetailsBorderColor?: TColor;
  /** The line along the bar's top, in the divider colour: `1` (1pt, the default), `hairline` (one pixel) or `0` (none). */
  topBorderWidth?: TEnum<"1" | "hairline" | "0">;
  /**
   * Padding and margin of the whole bar. The bottom padding is the room under the buttons on top of
   * the safe area (`bottomInset`), so they sit clear of the home indicator or Android's navigation bar,
   * not level with it (ENG-572, 2026-10-19). Default: 12 on top of it, and at least 16 in all on a
   * phone with no home bar. Until then it was the larger of the two, so on a phone with one the
   * buttons sat right on it.
   */
  spacing?: TSpacing;
  /** Two buttons: the disabled "Out of Stock" button. Default: soft grey, #F1F1F1. */
  disabledButtonColor?: TColor;
  /** Its words. Default: grey, #707070. */
  disabledTextColor?: TColor;
  /**
   * One button, a size that can't be bought or a combination the store doesn't sell ("Sold out"): its fill
   * and ring. Default: the two-button bar's disabled grey (soft grey, #F1F1F1), ringed in grey (#D4D4D4),
   * never the bar's own fill, so it never looks like a button that works.
   */
  oneButtonDisabledColor?: TColor;
  /** Its words and icon. Default: grey, #707070. */
  oneButtonDisabledTextColor?: TColor;
  /** The "Success!" sheet's fill. Default: white, #FFFFFF. */
  sheetBackgroundColor?: TColor;
  /** The "Success!" sheet's heading, and the added line's title and price. Default: the theme's onBackground. */
  sheetTextColor?: TColor;
  /** The wash behind the "Success!" sheet. Default: black at 20%, rgba(0,0,0,0.2). */
  sheetBackdropColor?: TColor;
  /** Proceed to Checkout's fill, and Continue Shopping's ring and words. Default: the theme's primary. */
  sheetAccentColor?: TColor;
  /** Proceed to Checkout's words and spinner, on the accent's fill. Default: the theme's onPrimary. */
  sheetButtonTextColor?: TColor;
  sheetHeadingTypography?: TTypography;
  /** Sheet corner radius, 0–24. */
  sheetRadius?: TNumber;
  /** Sheet photo corner radius, 0–16. */
  thumbRadius?: TNumber;
}

const DEFAULTS = {
  addToCartLabel: "Add to Cart",
  preorderLabel: "Pre-order Now",
  soldOutLabel: "Sold out",
  notifyMeLabel: "Notify Me",
  notifyRequestedLabel: "We'll notify you",
  notifySignInTitle: "Log in to get notified",
  notifySignInText: "Log in or create an account and we'll tell you when this product is back in stock.",
  notifySignInLabel: "Log in",
  selectionPrefix: "Your Selection:",
  viewCartLabel: "View Cart",
  inCartNote: "You have the last one in your cart.",
  inCartNoteMany: "You have the last {count} in your cart.",
  outOfStockLabel: "Out of Stock",
  increaseLabel: "Add one more",
  decreaseLabel: "Remove one",
  quantityLabel: "{count} in your cart",
  cartIcon: "cart-outline",
  sheetHeading: "Success!",
  checkoutLabel: "Proceed to Checkout",
  continueLabel: "Continue Shopping",
  closeLabel: "Close",
  moreDetailsLabel: "More Details",
};

/** The sheet's way down, and a little more. */
const SHEET_GONE_MS = 450;

const THUMB = 96;
/** The sheet's photo as the tile asks Shopify for it: up to 96 pt wide at 3×. */
const THUMB_PIXELS = THUMB * 3;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

const PRICE_ROW_SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };
// The bar's bottom is worked out from the safe area (below), so no side has a default here.
const BAR_SPACING: TSpacing = {};
/** The room under the buttons on top of the safe area, unless the PM sets the bar's bottom (ENG-572). */
const ROOM_ABOVE_SAFE_AREA = 12;
/** The least room under the buttons in all, for a phone with no home bar: the bar's room there before ENG-572. */
const LEAST_ROOM_UNDER_BUTTONS = 16;
const TOP_BORDER_WIDTHS: Record<string, number> = { "1": 1, hairline: StyleSheet.hairlineWidth, "0": 0 };
/**
 * Every button's words on one line, shrunk until they fit, down to 70% of their size, then cut with "…"
 * (ENG-944, decided 2026-10-22, Head of Engineering: "Shrink to fit"). A long label in a half-width
 * button (View Cart beside the stepper) keeps its words rather than being clipped. The web can't shrink
 * words, so there it is cut.
 */
const LABEL_SHRINKS_TO_FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/**
 * The product page's bottom bar and what follows from it, in one tile: price + Add to Cart; price +
 * View Cart when the shopper already has every unit; price + a disabled "Sold out" when the chosen size
 * can't be bought (a sold-out size simply can't be added, docs/D2C.md); and the "Success!" sheet once an
 * add lands, with Proceed to Checkout and Continue Shopping. The sheet stays up with a spinner while
 * checkout opens, rather than dismissing onto an unchanged screen. A sold-out size the store takes
 * pre-orders for keeps the price, with Pre-order Now in place of Add to Cart.
 *
 * `layout: "twoButtons"` is the other bar: Add to Cart (or Pre-order Now) until the cart holds the size,
 * then View Cart beside a − n + stepper (+ off once the cart holds every unit, never for a pre-order);
 * sold out, a disabled "Out of Stock" across the row. The screen decides the mode and does the adding;
 * this draws, formatting the SDK's money and sizing the photo itself.
 *
 * With one button, a More Details button can share its row (`showMoreDetails`, off by default): the
 * variant page's way to the product's own page.
 */
export default function ProductPageBottomBar01({
  layout = "oneButton",
  mode = "buy",
  inCartCount = 0,
  updating = false,
  price,
  compareAtPrice,
  selectionLabel,
  pending = false,
  adding = false,
  soldOut = false,
  hidden = false,
  bottomInset = 0,
  onAddToCart,
  onPreorder,
  onViewCart,
  onIncrease,
  onDecrease,
  onMoreDetails,
  onNotifyMe,
  notifyRequested = false,
  notifyNeedsSignIn = false,
  sheetVisible = false,
  sheetTitle,
  sheetImageUrl,
  checkingOut = false,
  onCloseSheet,
  onCheckout,
  addToCartLabel = DEFAULTS.addToCartLabel,
  preorderLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  showNotifyMe = true,
  notifyMeLabel,
  notifyRequestedLabel,
  notifySignInTitle,
  notifySignInText,
  notifySignInLabel,
  selectionPrefix = DEFAULTS.selectionPrefix,
  viewCartLabel = DEFAULTS.viewCartLabel,
  inCartNote = DEFAULTS.inCartNote,
  inCartNoteMany = DEFAULTS.inCartNoteMany,
  outOfStockLabel = DEFAULTS.outOfStockLabel,
  increaseLabel = DEFAULTS.increaseLabel,
  decreaseLabel = DEFAULTS.decreaseLabel,
  quantityLabel = DEFAULTS.quantityLabel,
  showCartIcon = true,
  showPriceDivider = true,
  showPrice = true,
  showInCartNote = true,
  showMoreDetails = false,
  moreDetailsLabel,
  cartIcon = DEFAULTS.cartIcon,
  sheetHeading = DEFAULTS.sheetHeading,
  checkoutLabel = DEFAULTS.checkoutLabel,
  continueLabel = DEFAULTS.continueLabel,
  closeLabel = DEFAULTS.closeLabel,
  accentColor,
  buttonColor,
  buttonTextColor,
  backgroundColor,
  borderColor,
  priceColor,
  selectionColor,
  compareAtPriceColor,
  inCartNoteColor,
  priceTypography,
  labelTypography,
  buttonRadius,
  buttonIconSize,
  priceRowSpacing,
  viewCartButtonColor,
  viewCartTextColor,
  viewCartBorderColor,
  quantityBoxColor,
  quantityBoxTextColor,
  moreDetailsButtonColor,
  moreDetailsTextColor,
  moreDetailsBorderColor,
  topBorderWidth,
  spacing,
  disabledButtonColor,
  disabledTextColor,
  oneButtonDisabledColor,
  oneButtonDisabledTextColor,
  sheetBackgroundColor,
  sheetTextColor,
  sheetBackdropColor,
  sheetAccentColor,
  sheetButtonTextColor,
  sheetHeadingTypography,
  sheetRadius,
  thumbRadius,
}: ProductPageBottomBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const priceText = moneyText(price);
  const compareAtPriceText = moneyText(compareAtPrice);
  const colors = {
    // The buttons' ring.
    primary: getThemeValue(accentColor, "colors.primary"),
    // Filled by default (ENG-690, 2026-10-19): the brand colour, and the words that read on it. Each its
    // own field, never the ring's (§6.2 rule 17); an outlined bar sets both.
    buttonFill: getThemeValue(buttonColor, "colors.primary"),
    buttonContent: getThemeValue(buttonTextColor, "colors.onPrimary"),
    border: getThemeValue(borderColor, "#E2E2E2"),
  };
  // View Cart's own look; unset (or no colour), it is the bar's other buttons'.
  const viewCart = {
    fill: getThemeValue(viewCartButtonColor, colors.buttonFill),
    border: getThemeValue(viewCartBorderColor, colors.primary),
    content: getThemeValue(viewCartTextColor, colors.buttonContent),
  };
  // The − 2 + box's own look, ringed in its own fill; unset, it is the bar's other buttons'.
  const quantityBox = {
    fill: getThemeValue(quantityBoxColor, colors.buttonFill),
    border: getThemeValue(quantityBoxColor, colors.primary),
    content: getThemeValue(quantityBoxTextColor, colors.buttonContent),
  };
  // One button's "Sold out" look; unset, the two-button bar's disabled grey ringed in grey, with grey
  // words: plainly off, whatever the bar's fill. The PM's colour is its fill and its ring.
  const soldOutButton = {
    fill: getThemeValue(oneButtonDisabledColor, "#F1F1F1"),
    ring: getThemeValue(oneButtonDisabledColor, "#D4D4D4"),
    content: getThemeValue(oneButtonDisabledTextColor, "#707070"),
  };
  const radius = clamp(buttonRadius, 0, 26, 26);
  const iconSize = clamp(buttonIconSize, 14, 28, 20);
  const label = text("body", { size: 14, weight: "600" }, labelTypography);

  // The sheet mounts the first time it opens, so it costs the page's first frame nothing.
  const [sheetMounted, setSheetMounted] = useState(sheetVisible);
  useEffect(() => {
    if (sheetVisible) setSheetMounted(true);
  }, [sheetVisible]);

  const [notifySheetOpen, setNotifySheetOpen] = useState(false);

  const barSpacing = spacingStyle(spacing, BAR_SPACING);
  const safeAreaBelow = Math.max(0, Number(bottomInset) || 0);
  // The room under the buttons goes on top of the safe area (ENG-572, 2026-10-19): the PM's bottom if
  // set, else 12, and at least 16 in all on a phone with no home bar. An inset of 34 (an iPhone's home
  // indicator) gives 46; 48 (Android's three buttons) gives 60.
  const container = {
    ...barSpacing,
    backgroundColor: getThemeValue(backgroundColor, "colors.background"),
    borderTopColor: colors.border,
    borderTopWidth: TOP_BORDER_WIDTHS[String(topBorderWidth)] ?? 1,
    paddingBottom:
      barSpacing.paddingBottom !== undefined
        ? safeAreaBelow + barSpacing.paddingBottom
        : Math.max(safeAreaBelow + ROOM_ABOVE_SAFE_AREA, LEAST_ROOM_UNDER_BUTTONS),
  };

  // A bad publish (neither true nor false) keeps the price, as it keeps the line.
  const priceShown = showPrice !== false;
  // The button's own padding above stays only while a line separates it from the price. Without the
  // price, the bar's own top (`spacing.paddingTop`) is all the room above it.
  const lineUnderPrice = showPriceDivider !== false;
  const buttonsUnderPrice = [styles.ctaWrap, !(priceShown && lineUnderPrice) && styles.ctaUnderPrice];
  const priceRow = priceShown ? (
    <View
      style={[
        styles.priceRow,
        spacingStyle(priceRowSpacing, PRICE_ROW_SPACING),
        lineUnderPrice && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        style={[styles.selection, { color: getThemeValue(selectionColor, "colors.onBackground") }, text("body", { size: 14 })]}
        numberOfLines={1}
      >
        {selectionLabel ? `${selectionPrefix} ${selectionLabel}` : ""}
      </Text>
      <View style={styles.priceGroup}>
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(priceColor, "colors.onBackground") }, text("heading", { size: 21, weight: "700" }, priceTypography)]}>
          {priceText}
        </Text>
        {!!compareAtPriceText && (
          <Text allowFontScaling={fontScaling} style={[styles.strike, { color: getThemeValue(compareAtPriceColor, "#707070") }, text("body", { size: 14 })]}>{compareAtPriceText}</Text>
        )}
      </View>
    </View>
  ) : null;

  // More Details beside the one button, sharing its row: only when the screen can open the page, and
  // never in the two-button layout, which has two already. Only a PM's "on" shows it.
  const moreDetailsShown = showMoreDetails === true && layout !== "twoButtons" && typeof onMoreDetails === "function";
  const moreDetailsWords = typeof moreDetailsLabel === "string" && moreDetailsLabel.trim() ? moreDetailsLabel : DEFAULTS.moreDetailsLabel;
  const moreDetailsContent = getThemeValue(moreDetailsTextColor, colors.buttonContent);
  const moreDetailsButton = moreDetailsShown ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={moreDetailsWords}
      onPress={onMoreDetails}
      style={({ pressed }) => [
        styles.cta,
        styles.half,
        {
          borderRadius: radius,
          backgroundColor: getThemeValue(moreDetailsButtonColor, colors.buttonFill),
          borderColor: getThemeValue(moreDetailsBorderColor, colors.primary),
        },
        pressed && styles.pressed,
      ]}
    >
      <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: moreDetailsContent }, label]} {...LABEL_SHRINKS_TO_FIT}>
        {moreDetailsWords}
      </Text>
    </Pressable>
  ) : null;

  let bottomBar;
  // The bar's button adds the size: Add to Cart, or Pre-order Now for a pre-order.
  const buttonAdds = mode === "buy" || mode === "preorder";
  // The size can't be bought: sold out. sdk-shopify's two other modes that can't be bought, `heldInOtherCarts`
  // (a reservation service's) and `blocked` (the product page's `isBlocked`), aren't this app's: they draw the same.
  const unavailable = mode === "soldOut" || mode === "heldInOtherCarts" || mode === "blocked";
  // Out of stock, not a combination the store doesn't sell: the shopper can ask to be told when it's back.
  const canNotify = mode === "soldOut" && !soldOut && showNotifyMe !== false && typeof onNotifyMe === "function";
  // Two buttons once the cart holds the size, and a disabled "Out of Stock" across the row when it can't be
  // bought; Add to Cart (or Pre-order Now) alone until the cart holds the size.
  const showTwoButtons = layout === "twoButtons" && !canNotify && (!buttonAdds || inCartCount > 0);
  if (showTwoButtons && unavailable) {
    bottomBar = (
      <View style={container}>
        {priceRow}
        <View style={buttonsUnderPrice}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={outOfStockLabel}
            accessibilityState={{ disabled: true }}
            style={[styles.cta, { borderRadius: radius, backgroundColor: getThemeValue(disabledButtonColor, "#F1F1F1"), borderColor: "#D4D4D4" }]}
          >
            <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: getThemeValue(disabledTextColor, "#707070") }, label]} {...LABEL_SHRINKS_TO_FIT}>
              {outOfStockLabel}
            </Text>
          </View>
        </View>
      </View>
    );
  } else if (showTwoButtons) {
    const busy = adding || updating;
    // + is off once the cart holds every unit (`allInCart`), and while a change is in flight. A pre-order
    // has no stock to run out of, as in the cart.
    const canIncrease = buttonAdds && !busy;
    bottomBar = (
      <View style={container}>
        {priceRow}
        <View style={[buttonsUnderPrice, styles.twoButtons]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={viewCartLabel}
            onPress={onViewCart}
            style={({ pressed }) => [
              styles.cta,
              styles.half,
              { borderRadius: radius, backgroundColor: viewCart.fill, borderColor: viewCart.border },
              pressed && styles.pressed,
            ]}
          >
            {showCartIcon && <Ionicons name={cartIcon as IconName} size={iconSize} color={viewCart.content} />}
            <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: viewCart.content }, label]} {...LABEL_SHRINKS_TO_FIT}>
              {viewCartLabel}
            </Text>
          </Pressable>
          <View style={[styles.cta, styles.half, styles.stepper, { borderRadius: radius, backgroundColor: quantityBox.fill, borderColor: quantityBox.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={decreaseLabel}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onDecrease}
              style={({ pressed }) => [styles.stepperButton, busy && styles.stepperButtonOff, pressed && styles.pressed]}
            >
              <Ionicons name="remove" size={iconSize} color={quantityBox.content} />
            </Pressable>
            {/* The number sits on the stepper's fill, so it takes the buttons' words colour as resolved (the
                PM's, or the default's), never ink because a field was left unset: ink on the filled default can't be read. */}
            <View accessible accessibilityLabel={quantityLabel.split("{count}").join(String(inCartCount))} style={styles.stepperCount}>
              {busy ? (
                <ActivityIndicator color={quantityBox.content} />
              ) : (
                <Text
                  allowFontScaling={fontScaling}
                  style={[{ color: quantityBox.content }, text("body", { size: 16, weight: "700" })]}
                >
                  {inCartCount}
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={increaseLabel}
              accessibilityState={{ disabled: !canIncrease }}
              disabled={!canIncrease}
              onPress={onIncrease}
              style={({ pressed }) => [styles.stepperButton, !canIncrease && styles.stepperButtonOff, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={iconSize} color={quantityBox.content} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  } else {
    const inCart = mode === "allInCart";
    const preorder = mode === "preorder";
    // Sold out ("Sold out", disabled): a size that can't be bought, or a combination the store doesn't sell.
    const cannotAdd = !inCart && (canNotify ? notifyRequested : soldOut || unavailable);
    const inactive = !inCart && (cannotAdd || adding || pending);
    const buttonContentColor = inCart ? viewCart.content : cannotAdd ? soldOutButton.content : colors.buttonContent;
    const notifyLabel = notifyRequested ? notifyRequestedLabel || DEFAULTS.notifyRequestedLabel : notifyMeLabel || DEFAULTS.notifyMeLabel;
    const buttonLabel = inCart ? viewCartLabel : canNotify ? notifyLabel : cannotAdd ? soldOutLabel : preorder ? preorderLabel || DEFAULTS.preorderLabel : addToCartLabel;
    const note = inCartCount > 1 ? inCartNoteMany.split("{count}").join(String(inCartCount)) : inCartNote;
    const button = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        accessibilityState={{ disabled: inactive, busy: !inCart && (adding || pending) }}
        disabled={inactive}
        onPress={inCart ? onViewCart : canNotify ? (notifyNeedsSignIn ? () => setNotifySheetOpen(true) : onNotifyMe) : preorder ? onPreorder : onAddToCart}
        style={({ pressed }) => [
          styles.cta,
          // Beside More Details it takes half the row.
          moreDetailsShown && styles.half,
          inCart
            ? { borderRadius: radius, backgroundColor: viewCart.fill, borderColor: viewCart.border }
            : cannotAdd
              ? { borderRadius: radius, backgroundColor: soldOutButton.fill, borderColor: soldOutButton.ring }
              : { borderRadius: radius, backgroundColor: colors.buttonFill, borderColor: colors.primary },
          pending && !inCart && styles.pending,
          pressed && styles.pressed,
        ]}
      >
        {adding && !inCart ? (
          <ActivityIndicator color={colors.buttonContent} />
        ) : (
          <>
            {showCartIcon && <Ionicons name={canNotify ? "notifications-outline" : (cartIcon as IconName)} size={iconSize} color={buttonContentColor} />}
            <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: buttonContentColor }, label]} {...LABEL_SHRINKS_TO_FIT}>
              {buttonLabel}
            </Text>
          </>
        )}
      </Pressable>
    );
    bottomBar = (
      <View style={container}>
        {priceRow}
        <View style={buttonsUnderPrice}>
          {inCart && showInCartNote !== false ? (
            <Text allowFontScaling={fontScaling} style={[styles.note, { color: getThemeValue(inCartNoteColor, "#707070") }, text("body", { size: 14 })]}>{note}</Text>
          ) : null}
          {moreDetailsButton ? (
            <View style={styles.buttonRow}>
              {button}
              {moreDetailsButton}
            </View>
          ) : (
            button
          )}
        </View>
      </View>
    );
  }

  return (
    <>
      {/* A hidden bar keeps its sheets: one already open stays until the screen closes it. */}
      {hidden ? null : bottomBar}
      {canNotify && notifyNeedsSignIn ? (
        <SheetFrame
          visible={notifySheetOpen}
          heading={notifySignInTitle || DEFAULTS.notifySignInTitle}
          closeLabel={closeLabel}
          bottomInset={bottomInset}
          onClose={() => setNotifySheetOpen(false)}
          sheetColor={getThemeValue(sheetBackgroundColor, "#FFFFFF")}
          textColor={getThemeValue(sheetTextColor, "colors.onBackground")}
          backdropColor={getThemeValue(sheetBackdropColor, "rgba(0,0,0,0.2)")}
          radius={clamp(sheetRadius, 0, 24, 16)}
          headingTypography={sheetHeadingTypography}
        >
          <View style={styles.actions}>
            <Text allowFontScaling={fontScaling} style={[styles.note, { color: getThemeValue(sheetTextColor, "colors.onBackground") }, text("body", { size: 14, lineHeight: 21 })]}>
              {notifySignInText || DEFAULTS.notifySignInText}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={notifySignInLabel || DEFAULTS.notifySignInLabel}
              onPress={() => {
                setNotifySheetOpen(false);
                // Once the sheet has gone: iOS can't open Shopify's sign-in over a sheet that is closing.
                setTimeout(() => onNotifyMe?.(), SHEET_GONE_MS);
              }}
              style={({ pressed }) => [styles.action, { backgroundColor: getThemeValue(sheetAccentColor, "colors.primary"), borderRadius: radius }, pressed && styles.pressedStrong]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(sheetButtonTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
                {notifySignInLabel || DEFAULTS.notifySignInLabel}
              </Text>
            </Pressable>
          </View>
        </SheetFrame>
      ) : null}
      {sheetMounted ? (
        <SuccessSheet
          buttonRadius={radius}
          visible={sheetVisible}
          title={sheetTitle}
          price={priceText}
          // Anything but an address is no photo: the plain box.
          imageUrl={typeof sheetImageUrl === "string" ? sizedImageUrl(sheetImageUrl, THUMB_PIXELS) : null}
          checkingOut={checkingOut}
          bottomInset={bottomInset}
          onClose={onCloseSheet}
          onCheckout={onCheckout}
          heading={sheetHeading}
          checkoutLabel={checkoutLabel}
          continueLabel={continueLabel}
          closeLabel={closeLabel}
          backgroundColor={getThemeValue(sheetBackgroundColor, "#FFFFFF")}
          textColor={getThemeValue(sheetTextColor, "colors.onBackground")}
          backdropColor={getThemeValue(sheetBackdropColor, "rgba(0,0,0,0.2)")}
          accentColor={getThemeValue(sheetAccentColor, "colors.primary")}
          buttonTextColor={getThemeValue(sheetButtonTextColor, "colors.onPrimary")}
          headingTypography={sheetHeadingTypography}
          radius={sheetRadius}
          thumbRadius={thumbRadius}
        />
      ) : null}
    </>
  );
}

interface SuccessSheetProps {
  /** Its buttons' corners: the bar's own. */
  buttonRadius: number;
  visible: boolean;
  title?: string;
  /** The bar's price, formatted. */
  price: string;
  /** The photo at the thumbnail's size. */
  imageUrl: string | null;
  checkingOut: boolean;
  bottomInset: number;
  onClose?: () => void;
  onCheckout?: () => void;
  heading: string;
  checkoutLabel: string;
  continueLabel: string;
  closeLabel: string;
  /** The sheet's fill, resolved by the tile (as each colour here). */
  backgroundColor: string;
  /** The heading, and the line's title and price. */
  textColor: string;
  backdropColor: string;
  /** Proceed to Checkout's fill, and Continue Shopping's ring and words. */
  accentColor: string;
  /** Proceed to Checkout's words and spinner. */
  buttonTextColor: string;
  headingTypography?: TTypography;
  radius?: TNumber;
  thumbRadius?: TNumber;
}

/** "Success!", the line just added, then Proceed to Checkout and Continue Shopping. */
function SuccessSheet({
  buttonRadius,
  visible,
  title,
  price,
  imageUrl,
  checkingOut,
  bottomInset,
  onClose,
  onCheckout,
  heading,
  checkoutLabel,
  continueLabel,
  closeLabel,
  backgroundColor,
  textColor,
  backdropColor,
  accentColor,
  buttonTextColor,
  headingTypography,
  radius: radiusField,
  thumbRadius,
}: SuccessSheetProps) {
  const { text, fontScaling } = useTheme();
  const sheet = backgroundColor;
  const colors = {
    primary: accentColor,
    text: textColor,
    border: "#E2E2E2",
    lightBackground: "#F1F1F1",
  };
  const onAccent = buttonTextColor;
  const radius = clamp(radiusField, 0, 24, 16);
  const thumb = { width: THUMB, height: THUMB, borderRadius: clamp(thumbRadius, 0, 16, 8), backgroundColor: colors.lightBackground };
  const action = text("body", { size: 14, weight: "600" });

  return (
    <SheetFrame
      visible={visible}
      heading={heading}
      closeLabel={closeLabel}
      bottomInset={bottomInset}
      onClose={onClose}
      sheetColor={sheet}
      textColor={colors.text}
      backdropColor={backdropColor}
      radius={radius}
      headingTypography={headingTypography}
    >
      <View style={[styles.line, { borderBottomColor: colors.border }]}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={thumb} resizeMode="cover" transition={0} />
        ) : (
          <View style={thumb} />
        )}
        <View style={styles.lineBody}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.text }, text("body", { size: 14, lineHeight: 21 })]}>
            {title}
          </Text>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14, weight: "700" })]}>{price}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={checkoutLabel}
          accessibilityState={{ disabled: checkingOut, busy: checkingOut }}
          disabled={checkingOut}
          onPress={onCheckout}
          style={({ pressed }) => [styles.action, { backgroundColor: colors.primary, borderRadius: buttonRadius }, pressed && styles.pressedStrong]}
        >
          {checkingOut ? <ActivityIndicator color={onAccent} /> : <Text allowFontScaling={fontScaling} style={[{ color: onAccent }, action]}>{checkoutLabel}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={continueLabel}
          accessibilityState={{ disabled: checkingOut }}
          disabled={checkingOut}
          onPress={onClose}
          style={({ pressed }) => [
            styles.action,
            { borderRadius: buttonRadius },
            styles.outlined,
            { backgroundColor: sheet, borderColor: colors.primary },
            checkingOut && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: colors.primary }, action]}>{continueLabel}</Text>
        </Pressable>
      </View>
    </SheetFrame>
  );
}

interface SheetFrameProps {
  visible: boolean;
  heading: string;
  closeLabel: string;
  bottomInset: number;
  onClose?: () => void;
  /** The sheet's, its heading's and the backdrop's colours, resolved. */
  sheetColor: string;
  textColor: string;
  backdropColor: string;
  radius: number;
  headingTypography?: TTypography;
  children: ReactNode;
}

/** The bar's sheets alike: up from the bottom over a dimmed backdrop, a heading with a close button, then what each shows. */
function SheetFrame({
  visible,
  heading,
  closeLabel,
  bottomInset,
  onClose,
  sheetColor,
  textColor,
  backdropColor,
  radius,
  headingTypography,
  children,
}: SheetFrameProps) {
  const { text, fontScaling } = useTheme();
  // The heading's line, and the close button's circle and icon: no field sets them.
  const colors = {
    text: textColor,
    secondaryText: "#707070",
    border: "#E2E2E2",
    lightBackground: "#F1F1F1",
  };

  return (
    <SheetModal
      visible={visible}
      onRequestClose={onClose}
      // Android otherwise hides the status bar when the sheet opens and doesn't always restore it.
      statusBarTranslucent
    >
      <View style={styles.sheetRoot}>
        {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
            inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its buttons. It is
            no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="bar-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }]}
        />
        <SheetPanel
          accessibilityViewIsModal
          style={{
            backgroundColor: sheetColor,
            borderTopLeftRadius: radius,
            borderTopRightRadius: radius,
            paddingBottom: Math.max(bottomInset, 16),
          }}
        >
          {/* The heading is centred on the sheet; the close button sits over the right edge. */}
          <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "600" }, headingTypography)]}>
              {heading}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={18} color={colors.secondaryText} />
            </Pressable>
          </View>
          {children}
        </SheetPanel>
      </View>
      {/* Its own host: a Modal draws above the app-root toast. */}
      <ToastHost />
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  // Its padding is the PM's spacing (`priceRowSpacing`), 16 on every side by default.
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  selection: { flex: 1 },
  priceGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  strike: { textDecorationLine: "line-through" },
  ctaWrap: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  ctaUnderPrice: { paddingTop: 0 },
  note: { textAlign: "center" },
  cta: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1 },
  // A button's words take the room its icon leaves, so they shrink to fit it rather than run past the edge.
  buttonLabel: { flexShrink: 1, textAlign: "center" },
  twoButtons: { flexDirection: "row" },
  half: { flex: 1, paddingHorizontal: 12 },
  // The one button and More Details, side by side.
  buttonRow: { flexDirection: "row", gap: 12 },
  stepper: { justifyContent: "space-between", paddingHorizontal: 0, overflow: "hidden" },
  stepperButton: { width: 52, height: "100%", alignItems: "center", justifyContent: "center" },
  stepperCount: { flex: 1, alignItems: "center", justifyContent: "center" },
  pending: { opacity: 0.6 },
  // The stepper's − or + while it's off: in the words' colour, faint, so it reads as off on any fill.
  stepperButtonOff: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheetHeader: { alignItems: "center", justifyContent: "center", padding: 16, borderBottomWidth: 1 },
  close: {
    position: "absolute",
    right: 16,
    // Centred by the header (justifyContent: "center"). It was `top: "50%"` with a negative margin, which on
    // a phone resolved against the header's inner height and put the button above the sheet (fixed 2026-10-08).
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9999,
  },
  line: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderBottomWidth: 1 },
  lineBody: { flex: 1, gap: 6 },
  actions: { gap: 12, padding: 16 },
  action: { height: 52, alignItems: "center", justifyContent: "center" },
  outlined: { borderWidth: 1 },
  disabled: { opacity: 0.5 },
});

/** A `Money` as the shopper reads it ("$58.00"); nothing for none, or one whose amount isn't a number. */
function moneyText(money: Money | null | undefined): string {
  return money && typeof money === "object" && typeof money.amount === "string" && money.amount.trim() !== "" && Number.isFinite(Number(money.amount))
    ? formatMoney(money)
    : "";
}
