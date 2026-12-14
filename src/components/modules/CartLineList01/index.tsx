import { Ionicons } from "@expo/vector-icons";
import { FlashList, type FlashListRef, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney, type CartPageLine } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { lineTotalBeforeDiscount } from "./lineDiscounts";

type IconName = keyof typeof Ionicons.glyphMap;

/** One line as a row draws it: built by `viewOf` from sdk-shopify's `CartPageLine`, the money formatted. */
interface CartLineView {
  /** The line's id: the row's key, and what every callback names. */
  id: string;
  /** The product's handle, for `onOpenProduct`; null for a line without a product. */
  handle: string | null;
  /** A line an app adds itself (a protection fee): no `−`, `+` or bin. */
  service?: boolean;
  /** The product's title. */
  title: string;
  /** The size, e.g. "S". Left out when empty, or when it is Shopify's placeholder, "Default Title". */
  variantTitle?: string | null;
  imageUrl?: string | null;
  /**
   * One unit's price, already formatted: "$29.00". For a giveaway prize, what one unit costs now: the
   * store reprices a prize, usually to nothing (`costsNothing`).
   */
  price: string;
  /** What the line's units cost together, already formatted ("$58.00"); null when the cart didn't say. */
  lineTotal?: string | null;
  /** DEL-4090: the line's total before its own discounts (a quantity break), struck beside `lineTotal`; null when none came off. */
  lineWas?: string | null;
  /** The size can't be bought any more (Shopify's `availableForSale` is false). */
  soldOut?: boolean;
  quantity: number;
  /** Another unit can be added (false once the cart holds every unit in stock): `+` is off otherwise. */
  canIncrease: boolean;
  /** Bought as a pre-order: the pill and its note under the price. */
  preOrder?: boolean;
  /**
   * A pre-order: what checkout takes for the line now, already formatted ("$0.00"); it fills the pill's
   * `{amount}`. Left out when the cart didn't say: the pill then has its words without an amount.
   */
  preOrderDueNow?: string | null;
  /**
   * A pre-order: what is charged for the whole line later, when it ships, already formatted ("$58.00");
   * it fills the note's `{amount}`. Left out when the cart didn't say: the note is then left out too.
   */
  preOrderDueLater?: string | null;
  /**
   * When this line's reservation ends (Cart Hold), as an ISO 8601 date: "Reserved till 9:30 PM", then
   * "Reservation expired" from that moment. Left out for a line with no reservation.
   */
  reservedUntil?: string | null;
  /**
   * A prize won in a giveaway, drawn as its own card: the photo, the title, the size, "Price:" with its
   * price, and a gift. No `−`, `+` or bin (won, not bought), and no reservation line. Its
   * quantity shows only when it is more than one.
   */
  giveaway?: boolean;
  /** A prize the store has repriced to nothing: its price reads as the free word. */
  costsNothing?: boolean;
  /**
   * A prize's price before the store repriced it, already formatted ("$9.00"), struck through beside its
   * price. Left out when the two are the same.
   */
  fullPrice?: string | null;
  /** A change to this line is in flight: its controls are off, with a small spinner for the quantity. */
  busy?: boolean;
}

export interface CartLineList01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart). Nothing renders, children included. */
  hidden?: boolean;
  /**
   * The cart's lines, from sdk-shopify's `useCartPage().lines`, in the order to show them. The tile
   * formats the money (`formatMoney`) and reads each line's facts: its reservation (`holdExpiresAt`), a
   * giveaway prize (`prize`), a pre-order's amounts, a service line (no controls), `busy`, `canIncrease`.
   */
  lines?: TList<CartPageLine>;
  /** The cart's first load: a spinner in the middle until there are lines. */
  loading?: boolean;
  /** `+` on a line. */
  onIncrease?: (id: string) => void;
  /** `−` on a line. At quantity 1 this means taking it out of the cart: the screen decides. */
  onDecrease?: (id: string) => void;
  /** The bin on a line. */
  onRemove?: (id: string) => void;
  /** A line's photo or words: open its product (by handle). A line without a product opens nothing. */
  onOpenProduct?: (handle: string) => void;
  /** Room the list leaves under its last row: the screen's bottom inset, when nothing is pinned below. */
  bottomInset?: number;
  /**
   * A line the shopper just added from the cart: the list scrolls to it once (decided 2026-10-09,
   * Head of Engineering: "Scroll to the new line at the bottom"). It's the last line, so the list
   * scrolls to its end. A new id scrolls again; a line not there yet waits until it is.
   */
  scrollToLineId?: string | null;
  /**
   * Tiles that scroll under the last line (the order note). The list is the cart's scroller, so what
   * scrolls with it has to be inside it: the documented exception to "no tile inside a tile". Passed as
   * JSX children, which the dashboard's Layers tree reads.
   */
  children?: ReactNode;

  /** Under the title. `{size}` becomes the line's size. */
  sizeLabel?: TText;
  /** The pill on a pre-ordered line. `{amount}` becomes what checkout takes for it now ("$0.00"). */
  preOrderLabel?: TText;
  /** Under the pill. `{amount}` becomes what is charged for the line when it ships. */
  preOrderNote?: TText;
  /** The pill when the cart doesn't say the amounts (a cart read before the app asked for them). */
  preOrderLabelWithoutAmount?: TText;
  /** A reserved line (Cart Hold). `{time}` becomes when the reservation ends, e.g. "9:30 PM". */
  reservedLabel?: TText;
  /** In place of the reservation once it has ended. */
  reservationExpiredLabel?: TText;
  /** A giveaway prize's price, once the store has made it free. */
  freeLabel?: TText;
  /** Before a giveaway prize's price. */
  prizePriceLabel?: TText;
  /** For screen readers: `+`. `{title}` becomes the product. */
  increaseLabel?: TText;
  /** For screen readers: `−`. `{title}` becomes the product. */
  decreaseLabel?: TText;
  /** For screen readers: the bin. `{title}` becomes the product. */
  removeLabel?: TText;
  /** For screen readers: the number between `−` and `+`. `{count}` becomes how many. */
  quantityLabel?: TText;
  /** For screen readers: the spinner while a line changes. `{title}` becomes the product. */
  updatingLabel?: TText;
  /** For screen readers: the spinner while the cart first loads. */
  loadingLabel?: TText;
  /** For screen readers: what a giveaway prize is, read with its line. */
  prizeLabel?: TText;
  /** For screen readers: a prize's struck-through price. `{price}` becomes it. */
  fullPriceLabel?: TText;
  /** Under the price of a line that can't be bought any more, when `showSoldOut` is on. */
  soldOutLabel?: TText;

  /** The bin on each line (a giveaway never has one). */
  showRemoveButton?: TBoolean;
  /** The line under each row. */
  showDividers?: TBoolean;
  /**
   * How the lines are set apart: `divided` (the default), rows on the page with a line under each
   * (`showDividers`); or `cards`, each line on a card of its own, `cardGap` apart, with no lines.
   */
  lineStyle?: TEnum<"divided" | "cards">;
  /** Where the size sits: `below` the title (the default), or `besideTitle`, at the title's right on one line. */
  sizePlacement?: TEnum<"below" | "besideTitle">;
  /** The price a line shows: one `unit`'s (the default), or the `lineTotal`, what its units cost together. */
  priceShows?: TEnum<"unit" | "lineTotal">;
  /** `circles` (the default): round `−` and `+` buttons. `box`: `−` n `+` in one outlined box. */
  stepperStyle?: TEnum<"circles" | "box">;
  /** `soldOutLabel` under the price of a line that can't be bought any more. Default: off. */
  showSoldOut?: TBoolean;
  /** The photo's width, 64–120; its height follows its shape (`imageAspectRatio`). */
  imageSize?: TNumber;
  /** The photo's corner radius, 0–48. */
  imageRadius?: TNumber;
  /** The photo's shape, its width to its height: `1:1` (the default, square), `3:4` or `5:7`. */
  imageAspectRatio?: TAspectRatio;
  /** `cover` (the default) fills the shape, cropping the edges; `contain` shows the whole photo. */
  imageFit?: TEnum<"cover" | "contain">;
  /** Behind the photo, seen round one shown whole and while it loads. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** Cards only. Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** Cards only: the corner radius, 0–16 (default 4). */
  cardRadius?: TNumber;
  /** Cards only: the padding inside each card. Default: 16 all round. */
  cardSpacing?: TSpacing;
  /** Cards only: the space between two cards, 0–24 (default 12). */
  cardGap?: TNumber;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The size line, the pre-order note and an ended reservation. Default: grey, #707070. */
  sizeColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  priceTypography?: TTypography;
  /** "Reserved till …". Default: the theme's primary. */
  reservationColor?: TColor;
  /** The pre-order pill's words and icon (default: the theme's primary), and its fill (default: light grey, #E2E2E2). */
  preOrderColor?: TColor;
  preOrderBackgroundColor?: TColor;
  /** A giveaway prize's card fill. Default: a soft blush, #F7F3F1. */
  prizeCardColor?: TColor;
  /** A giveaway prize's card border. Default: rose, #D9BBAF. */
  prizeCardBorderColor?: TColor;
  /** A giveaway prize's gift. Default: a soft rose, #E0BEB0. */
  prizeIconColor?: TColor;
  /** A giveaway prize's struck-through full price. Default: a warm grey, #B6B3B2. */
  prizeFullPriceColor?: TColor;
  /** The ring of `−` and `+`. Default: grey, #D4D4D4. */
  stepperBorderColor?: TColor;
  /** The `−` and `+` icons and the quantity. Default: the theme's onBackground. */
  stepperIconColor?: TColor;
  /** Default: grey, #707070. */
  removeIconColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** The sold-out words. Default: red, #B3261E. */
  soldOutColor?: TColor;
  /** The spinners. Default: the theme's primary. */
  accentColor?: TColor;
  /**
   * Padding and margin of each row. Default: 16 inside, all round; the divider runs along the row's foot.
   * With cards, round the stack of cards: its sides beside every card, its top above the first card and
   * its bottom under the last.
   */
  spacing?: TSpacing;
}

/**
 * Production's words (CartLineRow01), except the pre-order's pill and note (what checkout takes now
 * and what is charged when it ships) and the giveaway prize's card (both decided 2026-10-05, Head of
 * Engineering). The pill's words are neutral, any store's (2026-10-19, ENG-928): a store with its own
 * pre-order plan publishes its own (old Amore's "Pre-Authorized at {amount}").
 */
const DEFAULTS = {
  sizeLabel: "Size {size}",
  preOrderLabel: "Pre-order · {amount} today",
  preOrderNote: "Pay {amount} when it ships",
  preOrderLabelWithoutAmount: "Pre-order",
  reservedLabel: "Reserved till {time}",
  reservationExpiredLabel: "Reservation expired",
  freeLabel: "FREE",
  prizePriceLabel: "Price:",
  increaseLabel: "Increase quantity of {title}",
  decreaseLabel: "Decrease quantity of {title}",
  removeLabel: "Remove {title}",
  quantityLabel: "Quantity {count}",
  updatingLabel: "Updating {title}",
  loadingLabel: "Loading your cart",
  prizeLabel: "Giveaway win",
  fullPriceLabel: "was {price}",
  soldOutLabel: "Sold out",
};

type Words = Record<keyof typeof DEFAULTS, string>;

/** Shopify's title for a product with no real options: never worth showing. */
const DEFAULT_VARIANT_TITLE = "Default Title";
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
/** The longest a timer can wait: a later date would overflow to "now" and end a live reservation. */
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };
const CARD_SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };
/** Each photo shape's width over its height. */
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The space round one card in the stack: the spacing box's sides beside every card, its top above the
 * first and its bottom under the last, and `gap` between two cards.
 */
function cardSlotStyle(rowSpacing: TSpacing, gap: number, isFirst: boolean, isLast: boolean): TSpacing {
  return {
    paddingLeft: rowSpacing.paddingLeft,
    paddingRight: rowSpacing.paddingRight,
    marginLeft: rowSpacing.marginLeft,
    marginRight: rowSpacing.marginRight,
    paddingTop: isFirst ? rowSpacing.paddingTop : gap,
    marginTop: isFirst ? rowSpacing.marginTop : 0,
    paddingBottom: isLast ? rowSpacing.paddingBottom : 0,
    marginBottom: isLast ? rowSpacing.marginBottom : 0,
  };
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** A template with `{name}` filled in. */
const fill = (template: string, name: string, value: string) => template.split(`{${name}}`).join(value);

/**
 * Words with `{amount}` filled in; null when they need an amount the cart didn't give, so a line never
 * shows a hole. Words without `{amount}` are used as they are.
 */
function withAmount(template: string, amount: string | null | undefined): string | null {
  if (!template.includes("{amount}")) return template;
  return typeof amount === "string" && amount ? fill(template, "amount", amount) : null;
}

/**
 * A pre-order's pill and note: "Pre-order · $0.00 today", "Pay $58.00 when it ships". Without the
 * amounts (a cart read before the app asked for them), the pill has its words without one and the note
 * is left out.
 */
function preOrderLines(item: CartLineView, words: Words): { pill: string; note: string } | null {
  if (item.preOrder !== true) return null;
  return {
    pill: withAmount(words.preOrderLabel, item.preOrderDueNow) ?? words.preOrderLabelWithoutAmount,
    note: withAmount(words.preOrderNote, item.preOrderDueLater) ?? "",
  };
}

/** An already-sized Shopify URL (`photo_660x.jpg`, from the SDK's imageTransform) is used as is. */
const SIZE_SUFFIX = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;
function sized(url: string, width: number) {
  if (SIZE_SUFFIX.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

/**
 * A line as its row draws it, from sdk-shopify's cart page: money formatted with the SDK's `formatMoney`,
 * the reservation as a date, a prize's free word and struck price, a pre-order's two amounts. A prize or a
 * service line has no reservation (the SDK says so too).
 */
function viewOf(cartLine: CartPageLine): CartLineView {
  const { line, prize, preOrder } = cartLine;
  return {
    id: cartLine.id,
    handle: line.product?.handle ?? null,
    title: line.product?.title ?? line.merchandise.title,
    variantTitle: line.merchandise.title,
    imageUrl: line.merchandise.image?.url ?? null,
    price: formatMoney(cartLine.unitPrice),
    lineTotal: line.cost?.totalAmount ? formatMoney(line.cost.totalAmount) : null,
    lineWas: (() => {
      const was = lineTotalBeforeDiscount(line);
      return was ? formatMoney(was) : null;
    })(),
    soldOut: line.merchandise.availableForSale === false,
    quantity: cartLine.quantity,
    canIncrease: cartLine.canIncrease,
    preOrder: !!preOrder,
    preOrderDueNow: preOrder?.dueNow ? formatMoney(preOrder.dueNow) : null,
    preOrderDueLater: preOrder?.dueLater ? formatMoney(preOrder.dueLater) : null,
    reservedUntil: cartLine.holdExpiresAt && !prize && !cartLine.isServiceLine ? new Date(cartLine.holdExpiresAt).toISOString() : null,
    giveaway: !!prize,
    costsNothing: !!prize?.costsNothing,
    fullPrice: prize?.fullPrice ? formatMoney(prize.fullPrice) : null,
    busy: cartLine.busy === true,
    service: cartLine.isServiceLine === true,
  };
}

/** Each line that can be drawn: a bad publish or a half-read cart can't break the list. */
function viewsOf(lines: TList<CartPageLine> | null | undefined): CartLineView[] {
  return (Array.isArray(lines) ? lines : []).flatMap((cartLine) =>
    cartLine?.line?.merchandise && cartLine.unitPrice ? [viewOf(cartLine)] : [],
  );
}

/** When a line's reservation ends, in milliseconds; null for no reservation (a giveaway never has one), or a date that can't be read. */
function reservationEnd(item: CartLineView): number | null {
  if (item.giveaway === true || typeof item.reservedUntil !== "string") return null;
  const endMs = Date.parse(item.reservedUntil);
  return Number.isFinite(endMs) ? endMs : null;
}

/**
 * When a reservation ends, as the phone shows a time ("9:30 PM", or "21:30" on a 24-hour phone). The
 * minutes are cut, never rounded: one ending at 9:30:53 reads 9:30, so the shopper is never promised
 * a minute that has already gone.
 */
function clockTime(endMs: number): string {
  const end = new Date(endMs);
  end.setSeconds(0, 0);
  return end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

interface RowLook {
  imageSize: number;
  /** The photo's height: its width over its shape. */
  imageHeight: number;
  imageRadius: number;
  imageFit: "cover" | "contain";
  showDividers: boolean;
  showRemoveButton: boolean;
  lineStyle: "divided" | "cards";
  cardRadius: number;
  cardSpacing: TSpacing;
  cardGap: number;
  sizePlacement: "below" | "besideTitle";
  priceShows: "unit" | "lineTotal";
  stepperStyle: "circles" | "box";
  showSoldOut: boolean;
  rowSpacing: TSpacing;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  colors: Record<
    | "title" | "size" | "price" | "reservation" | "preOrder" | "preOrderBackground" | "prizeCard" | "prizeCardBorder" | "prizeIcon" | "prizeFullPrice"
    | "stepperBorder" | "stepperIcon" | "removeIcon" | "divider" | "imageBackground" | "spinner" | "card" | "soldOut",
    string
  >;
}

interface RowProps {
  item: CartLineView;
  /** Where the line sits in the list: a card's space above and below depends on it. */
  isFirst: boolean;
  isLast: boolean;
  /** When the line's reservation ends; null when it has none. */
  reservationEndsAt: number | null;
  /** Its reservation has ended. */
  reservationEnded: boolean;
  look: RowLook;
  words: Words;
  onIncrease: (id: string) => void;
  onDecrease: (id: string) => void;
  onRemove: (id: string) => void;
  onPress: (id: string) => void;
}

interface StepperButtonProps {
  icon: IconName;
  /** What the box stepper draws in its place: "−" or "+". */
  glyph: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
  look: RowLook;
}

/** Production's round `−` / `+`; in the box stepper, its glyph alone, as the box is the ring. */
function StepperButton({ icon, glyph, label, disabled, onPress, look }: StepperButtonProps) {
  const { text, fontScaling } = useTheme();
  const boxed = look.stepperStyle === "box";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        boxed ? styles.boxButton : [styles.stepper, { borderColor: look.colors.stepperBorder }],
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {boxed ? (
        <Text allowFontScaling={fontScaling} style={[{ color: look.colors.stepperIcon }, text("body", { size: 18, lineHeight: 24 })]}>
          {glyph}
        </Text>
      ) : (
        <Ionicons name={icon} size={16} color={look.colors.stepperIcon} />
      )}
    </Pressable>
  );
}

interface LineFrameProps {
  look: RowLook;
  isFirst: boolean;
  isLast: boolean;
  children: ReactNode;
}

/**
 * A line's frame: divided, the row itself with its spacing and the line along its foot; as cards, a card
 * (its colour, corners and padding) in its place in the stack.
 */
function LineFrame({ look, isFirst, isLast, children }: LineFrameProps) {
  if (look.lineStyle === "cards") {
    return (
      <View style={cardSlotStyle(look.rowSpacing, look.cardGap, isFirst, isLast)}>
        <View style={[styles.row, look.cardSpacing, { backgroundColor: look.colors.card, borderRadius: look.cardRadius }]}>{children}</View>
      </View>
    );
  }
  return (
    <View style={[styles.row, look.rowSpacing, { borderBottomWidth: look.showDividers ? 1 : 0, borderBottomColor: look.colors.divider }]}>
      {children}
    </View>
  );
}

/** The size line's words, or nothing for a line without a real size. */
const sizeWords = (item: CartLineView, words: Words) =>
  item.variantTitle && item.variantTitle !== DEFAULT_VARIANT_TITLE ? fill(words.sizeLabel, "size", item.variantTitle) : "";

/**
 * Production's cart row: the photo, then the title, the size, the price, the pre-order pill and the
 * reservation, then `−` n `+` and the bin. The photo and the words both open the product; a screen
 * reader reads the words as one element (the photo is the same link, so it skips it), and reaches
 * each control on its own beside it, never inside it. A giveaway prize is a `PrizeRow` instead.
 */
const Row = memo(function Row({
  item,
  isFirst,
  isLast,
  reservationEndsAt,
  reservationEnded,
  look,
  words,
  onIncrease,
  onDecrease,
  onRemove,
  onPress,
}: RowProps) {
  const { text, fontScaling } = useTheme();
  const busy = item.busy === true;
  const size = sizeWords(item, words);
  const sizeBesideTitle = look.sizePlacement === "besideTitle" && size !== "";
  // A discounted line shows its total after the discount, the total before it struck beside (as Shopify's checkout).
  const was = item.lineWas && item.lineTotal ? item.lineWas : null;
  const price = was || (look.priceShows === "lineTotal" && item.lineTotal) ? (item.lineTotal as string) : item.price;
  const soldOut = look.showSoldOut && item.soldOut === true ? words.soldOutLabel : "";
  const reservation =
    reservationEndsAt === null ? "" : reservationEnded ? words.reservationExpiredLabel : fill(words.reservedLabel, "time", clockTime(reservationEndsAt));
  const quantity = fill(words.quantityLabel, "count", String(item.quantity));
  const preOrder = preOrderLines(item, words);
  const spoken = [item.title, size, was ? `${price}, was ${was}` : price, soldOut, quantity, preOrder?.pill, preOrder?.note, reservation].filter(Boolean).join(", ");
  const forTitle = (template: string) => fill(template, "title", item.title);
  const photo = { width: look.imageSize, height: look.imageHeight, borderRadius: look.imageRadius, backgroundColor: look.colors.imageBackground };
  const boxed = look.stepperStyle === "box";
  const title = (
    <Text
      allowFontScaling={fontScaling}
      numberOfLines={2}
      style={[sizeBesideTitle && styles.titleBesideSize, { color: look.colors.title }, text("body", { size: 12.25, lineHeight: 17.5 }, look.titleTypography)]}
    >
      {item.title}
    </Text>
  );
  const decreaseButton = (
    <StepperButton icon="remove" glyph="−" label={forTitle(words.decreaseLabel)} disabled={busy} onPress={() => onDecrease(item.id)} look={look} />
  );
  const increaseButton = (
    <StepperButton
      icon="add"
      glyph="+"
      label={forTitle(words.increaseLabel)}
      disabled={busy || item.canIncrease !== true}
      onPress={() => onIncrease(item.id)}
      look={look}
    />
  );
  const count = (
    <View style={[styles.quantity, boxed && styles.boxQuantity]}>
      {busy ? (
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={forTitle(words.updatingLabel)}
          size="small"
          color={look.colors.spinner}
        />
      ) : (
        <Text
          allowFontScaling={fontScaling}
          accessibilityLabel={quantity}
          style={[
            styles.centred,
            { color: look.colors.stepperIcon },
            boxed ? text("body", { size: 12, lineHeight: 24, weight: "600" }) : text("body", { size: 14 }),
          ]}
        >
          {item.quantity}
        </Text>
      )}
    </View>
  );

  return (
    <LineFrame look={look} isFirst={isFirst} isLast={isLast}>
      {/* The same link as the words beside it, so screen readers skip it rather than read it twice. */}
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onPress={() => onPress(item.id)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <View style={[styles.photo, photo]}>
          {item.imageUrl ? (
            <Image source={{ uri: sized(item.imageUrl, look.imageSize * 3) }} style={styles.fill} resizeMode={look.imageFit} transition={0} />
          ) : null}
        </View>
      </Pressable>

      <View style={styles.body}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          // Android announces the change when the reservation runs out; the end time itself is read with the row.
          accessibilityLiveRegion={reservationEnded ? "polite" : "none"}
          onPress={() => onPress(item.id)}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}
        >
          {sizeBesideTitle ? (
            <View style={styles.titleRow}>
              {title}
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.sizeBesideTitle, { color: look.colors.size }, text("body", { size: 10.5 })]}>
                {size}
              </Text>
            </View>
          ) : (
            <>
              {title}
              {size ? (
                <Text allowFontScaling={fontScaling} style={[{ color: look.colors.size }, text("body", { size: 10.5 })]}>{size}</Text>
              ) : null}
            </>
          )}
          {was ? (
            <View style={styles.wasPrice}>
              <Text allowFontScaling={fontScaling} style={[styles.struck, { color: look.colors.prizeFullPrice }, text("body", { size: 12.25 })]}>
                {was}
              </Text>
              <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography)]}>
                {price}
              </Text>
            </View>
          ) : (
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography)]}>
              {price}
            </Text>
          )}
          {soldOut ? (
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.soldOut }, text("body", { size: 10.5, weight: "600" })]}>
              {soldOut}
            </Text>
          ) : null}
          {preOrder ? (
            <View style={styles.preOrder}>
              {/* Hugs its words: a full-width fill would read as a banner about the cart, not a label on this line. */}
              <View style={[styles.pill, { backgroundColor: look.colors.preOrderBackground }]}>
                <Ionicons name="time-outline" size={10.5} color={look.colors.preOrder} />
                <Text
                  allowFontScaling={fontScaling}
                  style={[styles.pillWords, { color: look.colors.preOrder }, text("body", { size: 9.625, weight: "700" })]}
                >
                  {preOrder.pill}
                </Text>
              </View>
              {preOrder.note ? (
                <Text allowFontScaling={fontScaling} style={[{ color: look.colors.size }, text("body", { size: 10.5, lineHeight: 14.7 })]}>
                  {preOrder.note}
                </Text>
              ) : null}
            </View>
          ) : null}
          {reservation ? (
            <Text
              allowFontScaling={fontScaling}
              style={[{ color: reservationEnded ? look.colors.size : look.colors.reservation }, text("body", { size: 10.5, weight: "600" })]}
            >
              {reservation}
            </Text>
          ) : null}
        </Pressable>

        {item.service === true ? null : (
        <View style={styles.controls}>
          {boxed ? (
            // One outlined box round `−`, the quantity and `+`.
            <View style={[styles.box, { borderColor: look.colors.stepperBorder }]}>
              {decreaseButton}
              {count}
              {increaseButton}
            </View>
          ) : (
            <>
              {decreaseButton}
              {count}
              {increaseButton}
            </>
          )}
          {look.showRemoveButton ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={forTitle(words.removeLabel)}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              hitSlop={8}
              onPress={() => onRemove(item.id)}
              style={({ pressed }) => [styles.remove, busy && styles.disabled, pressed && styles.pressed]}
            >
              <Ionicons name="trash-outline" size={18} color={look.colors.removeIcon} />
            </Pressable>
          ) : null}
        </View>
        )}
      </View>
    </LineFrame>
  );
});

interface PrizeRowProps {
  item: CartLineView;
  isFirst: boolean;
  isLast: boolean;
  look: RowLook;
  words: Words;
  onPress: (id: string) => void;
}

/**
 * A giveaway prize (decided 2026-10-05, Head of Engineering, from the design they sent): a card with a
 * soft fill and a rose border; the photo, the title in bold, the variant as it is (no "Size"), then "Price:" with the full price
 * struck through and "FREE" once the store has made it free (its real price if not); a gift on the right.
 * No controls: won, not bought. Its quantity shows only when more than one. The whole card
 * opens the product, one element for a screen reader, with nothing inside it to press. Items You Won
 * (AuctionWinsList01) draws its prizes the same ("giveaway design should be same for items you won and
 * normal cart", Head of Engineering, 2026-10-05).
 */
const PrizeRow = memo(function PrizeRow({ item, isFirst, isLast, look, words, onPress }: PrizeRowProps) {
  const { text, fontScaling } = useTheme();
  // The variant as it is ("Pink / One Size"), as in the design and as Items You Won's prize card.
  const size = item.variantTitle && item.variantTitle !== DEFAULT_VARIANT_TITLE ? item.variantTitle : "";
  const price = item.costsNothing === true ? words.freeLabel : item.price;
  const fullPrice = typeof item.fullPrice === "string" ? item.fullPrice : "";
  const quantity = fill(words.quantityLabel, "count", String(item.quantity));
  const spoken = [item.title, size, words.prizeLabel, price, fullPrice ? fill(words.fullPriceLabel, "price", fullPrice) : "", quantity]
    .filter(Boolean)
    .join(", ");
  const photo = { width: look.imageSize, height: look.imageHeight, borderRadius: look.imageRadius, backgroundColor: look.colors.imageBackground };

  return (
    // Its own card in either style: as cards, it takes a card's place in the stack.
    <View style={[styles.row, look.lineStyle === "cards" ? cardSlotStyle(look.rowSpacing, look.cardGap, isFirst, isLast) : look.rowSpacing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={() => onPress(item.id)}
        style={({ pressed }) => [
          styles.prizeCard,
          { backgroundColor: look.colors.prizeCard, borderColor: look.colors.prizeCardBorder },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.photo, photo]}>
          {item.imageUrl ? (
            <Image source={{ uri: sized(item.imageUrl, look.imageSize * 3) }} style={styles.fill} resizeMode={look.imageFit} transition={0} />
          ) : null}
        </View>
        <View style={styles.prizeBody}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[{ color: look.colors.title }, text("body", { size: 12.25, weight: "700", lineHeight: 17.5 }, look.titleTypography)]}
          >
            {item.title}
          </Text>
          {size ? (
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.size }, text("body", { size: 10.5 })]}>{size}</Text>
          ) : null}
          <View style={styles.prizePrice}>
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" })]}>
              {words.prizePriceLabel}
            </Text>
            {fullPrice ? (
              <Text allowFontScaling={fontScaling} style={[styles.struck, { color: look.colors.prizeFullPrice }, text("body", { size: 12.25 })]}>
                {fullPrice}
              </Text>
            ) : null}
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography)]}>
              {price}
            </Text>
          </View>
          {item.quantity > 1 ? (
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.size }, text("body", { size: 10.5 })]}>
              {quantity}
            </Text>
          ) : null}
        </View>
        <Ionicons name="gift-outline" size={28} color={look.colors.prizeIcon} />
      </Pressable>
    </View>
  );
});

/**
 * The cart's lines, as production's: each with its photo, title, size, price, pre-order pill and
 * reservation, a `−` n `+` stepper and a bin. It is a FlashList and the cart tab's scroller; tiles
 * that scroll under the last line (the order note) are its children. A reservation that runs out
 * while the cart is open turns to "Reservation expired" at that moment, from one timer for the whole
 * list, armed for the next reservation to end. It takes sdk-shopify's cart page lines as they are and
 * formats them itself; the screen decides what each tap does (`−` at 1 takes the line out) and hides the
 * list when the cart is empty.
 */
export default function CartLineList01({
  hidden = false,
  lines = [],
  loading = false,
  onIncrease,
  onDecrease,
  onRemove,
  onOpenProduct,
  bottomInset = 0,
  scrollToLineId = null,
  children,
  sizeLabel,
  preOrderLabel,
  preOrderNote,
  preOrderLabelWithoutAmount,
  reservedLabel,
  reservationExpiredLabel,
  freeLabel,
  prizePriceLabel,
  increaseLabel,
  decreaseLabel,
  removeLabel,
  quantityLabel,
  updatingLabel,
  loadingLabel,
  prizeLabel,
  fullPriceLabel,
  soldOutLabel,
  showRemoveButton = true,
  showDividers = true,
  lineStyle = "divided",
  sizePlacement = "below",
  priceShows = "unit",
  stepperStyle = "circles",
  showSoldOut = false,
  imageSize,
  imageRadius,
  imageAspectRatio = "1:1",
  imageFit = "cover",
  imageBackgroundColor,
  cardColor,
  cardRadius,
  cardSpacing,
  cardGap,
  titleColor,
  titleTypography,
  sizeColor,
  priceColor,
  priceTypography,
  reservationColor,
  preOrderColor,
  preOrderBackgroundColor,
  prizeCardColor,
  prizeCardBorderColor,
  prizeIconColor,
  prizeFullPriceColor,
  stepperBorderColor,
  stepperIconColor,
  removeIconColor,
  dividerColor,
  soldOutColor,
  accentColor,
  spacing,
}: CartLineList01Props) {
  const items = useMemo(() => viewsOf(lines), [lines]);
  const { getThemeValue } = useTheme();

  // A reservation's line changes once, when it ends: one timer for the list, armed for the next
  // reservation to end, draws the rows again then. Nothing ticks while nothing is about to end.
  const [clockTick, drawAgain] = useReducer((ticks: number) => ticks + 1, 0);
  const nowMs = Date.now();
  let nextEndMs: number | null = null;
  for (const item of items) {
    const endMs = reservationEnd(item);
    if (endMs !== null && endMs > nowMs && (nextEndMs === null || endMs < nextEndMs)) nextEndMs = endMs;
  }
  useEffect(() => {
    if (hidden || nextEndMs === null) return;
    const timer = setTimeout(drawAgain, Math.min(Math.max(nextEndMs - Date.now(), 0), LONGEST_TIMER_MS));
    return () => clearTimeout(timer);
    // Armed again after every tick, so a timer that fires a moment early tries once more.
  }, [hidden, nextEndMs, clockTick]);

  // What every row looks like, worked out once: rows draw again only when it changes.
  const look = useMemo<RowLook>(() => {
    const photoWidth = Math.round(clamp(imageSize, 64, 120, 96));
    // An unknown shape (a bad publish) is square.
    const shape = aspectOf(imageAspectRatio);
    return {
      imageSize: photoWidth,
      imageHeight: Math.round(photoWidth / (typeof shape === "number" ? shape : 1)),
      imageRadius: clamp(imageRadius, 0, 48, 8),
      // Anything but the other choice (a bad publish included) is the default.
      imageFit: imageFit === "contain" ? "contain" : "cover",
      showDividers: showDividers !== false,
      showRemoveButton: showRemoveButton !== false,
      lineStyle: lineStyle === "cards" ? "cards" : "divided",
      cardRadius: clamp(cardRadius, 0, 16, 4),
      cardSpacing: spacingStyle(cardSpacing, CARD_SPACING),
      cardGap: clamp(cardGap, 0, 24, 12),
      sizePlacement: sizePlacement === "besideTitle" ? "besideTitle" : "below",
      priceShows: priceShows === "lineTotal" ? "lineTotal" : "unit",
      stepperStyle: stepperStyle === "box" ? "box" : "circles",
      showSoldOut: showSoldOut === true,
      rowSpacing: spacingStyle(spacing, SPACING),
      titleTypography,
      priceTypography,
      colors: {
        title: getThemeValue(titleColor, "colors.onBackground"),
        size: getThemeValue(sizeColor, "#707070"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        reservation: getThemeValue(reservationColor, "colors.primary"),
        preOrder: getThemeValue(preOrderColor, "colors.primary"),
        preOrderBackground: getThemeValue(preOrderBackgroundColor, "#E2E2E2"),
        // The design the Head of Engineering sent (2026-10-05): no theme colour is these.
        prizeCard: getThemeValue(prizeCardColor, "#F7F3F1"),
        prizeCardBorder: getThemeValue(prizeCardBorderColor, "#D9BBAF"),
        prizeIcon: getThemeValue(prizeIconColor, "#E0BEB0"),
        prizeFullPrice: getThemeValue(prizeFullPriceColor, "#B6B3B2"),
        stepperBorder: getThemeValue(stepperBorderColor, "#D4D4D4"),
        stepperIcon: getThemeValue(stepperIconColor, "colors.onBackground"),
        removeIcon: getThemeValue(removeIconColor, "#707070"),
        divider: getThemeValue(dividerColor, "#E2E2E2"),
        imageBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        spinner: getThemeValue(accentColor, "colors.primary"),
        card: getThemeValue(cardColor, "#FFFFFF"),
        soldOut: getThemeValue(soldOutColor, "#B3261E"),
      },
    };
  }, [imageSize, imageRadius, showDividers, showRemoveButton, spacing, titleTypography, priceTypography, getThemeValue, titleColor, sizeColor,
    priceColor, reservationColor, preOrderColor, preOrderBackgroundColor, prizeCardColor, prizeCardBorderColor, prizeIconColor, prizeFullPriceColor, stepperBorderColor, stepperIconColor, removeIconColor, dividerColor, accentColor,
    imageAspectRatio, imageFit, imageBackgroundColor, lineStyle, cardColor, cardRadius, cardSpacing, cardGap, sizePlacement, priceShows, stepperStyle,
    showSoldOut, soldOutColor]);

  // A word the PM cleared falls back to its default: no blank price, and every control has a name.
  const words = useMemo<Words>(
    () => ({
      sizeLabel: textOr(sizeLabel, DEFAULTS.sizeLabel),
      preOrderLabel: textOr(preOrderLabel, DEFAULTS.preOrderLabel),
      preOrderNote: textOr(preOrderNote, DEFAULTS.preOrderNote),
      preOrderLabelWithoutAmount: textOr(preOrderLabelWithoutAmount, DEFAULTS.preOrderLabelWithoutAmount),
      reservedLabel: textOr(reservedLabel, DEFAULTS.reservedLabel),
      reservationExpiredLabel: textOr(reservationExpiredLabel, DEFAULTS.reservationExpiredLabel),
      freeLabel: textOr(freeLabel, DEFAULTS.freeLabel),
      prizePriceLabel: textOr(prizePriceLabel, DEFAULTS.prizePriceLabel),
      increaseLabel: textOr(increaseLabel, DEFAULTS.increaseLabel),
      decreaseLabel: textOr(decreaseLabel, DEFAULTS.decreaseLabel),
      removeLabel: textOr(removeLabel, DEFAULTS.removeLabel),
      quantityLabel: textOr(quantityLabel, DEFAULTS.quantityLabel),
      updatingLabel: textOr(updatingLabel, DEFAULTS.updatingLabel),
      loadingLabel: textOr(loadingLabel, DEFAULTS.loadingLabel),
      prizeLabel: textOr(prizeLabel, DEFAULTS.prizeLabel),
      fullPriceLabel: textOr(fullPriceLabel, DEFAULTS.fullPriceLabel),
      soldOutLabel: textOr(soldOutLabel, DEFAULTS.soldOutLabel),
    }),
    [sizeLabel, preOrderLabel, preOrderNote, preOrderLabelWithoutAmount, reservedLabel, reservationExpiredLabel, freeLabel, prizePriceLabel,
      increaseLabel, decreaseLabel, removeLabel, quantityLabel, updatingLabel, loadingLabel, prizeLabel, fullPriceLabel, soldOutLabel],
  );

  // Rows get callbacks with one identity for the list's life, reading the screen's latest ones.
  // The line just added from the cart, brought into view once (`scrollToLineId`), a frame later so the
  // list has laid it out. The cart shows lines oldest first, so the new line is the last: the list
  // scrolls to its end, the line just above the order note. Not `scrollToIndex` with the line at the
  // bottom edge: with every line on screen that asks for a negative offset, which FlashList passes on
  // as is (−400 in the tests), and an iPhone would leave a gap above the list.
  const listRef = useRef<FlashListRef<CartLineView>>(null);
  const scrolledToLineId = useRef<string | null>(null);
  useEffect(() => {
    if (!scrollToLineId || scrolledToLineId.current === scrollToLineId) return;
    if (!items.some((item) => item.id === scrollToLineId)) return;
    const frame = requestAnimationFrame(() => {
      scrolledToLineId.current = scrollToLineId;
      listRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollToLineId, items]);

  const latestCallbacks = useRef({ onIncrease, onDecrease, onRemove, onOpenProduct });
  latestCallbacks.current = { onIncrease, onDecrease, onRemove, onOpenProduct };
  const latestItems = useRef(items);
  latestItems.current = items;
  const increase = useCallback((id: string) => latestCallbacks.current.onIncrease?.(id), []);
  const decrease = useCallback((id: string) => latestCallbacks.current.onDecrease?.(id), []);
  const remove = useCallback((id: string) => latestCallbacks.current.onRemove?.(id), []);
  const pressItem = useCallback((id: string) => {
    const handle = latestItems.current.find((item) => item.id === id)?.handle;
    if (handle) latestCallbacks.current.onOpenProduct?.(handle);
  }, []);

  // What the list draws its rows again for: the clock reaching a reservation's end, or a new look or words.
  const redrawWhen = useMemo(() => ({ clockTick, look, words }), [clockTick, look, words]);

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  if (loading && items.length === 0) {
    return (
      <View style={styles.centredState}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.loadingLabel} color={look.colors.spinner} />
      </View>
    );
  }

  const renderItem: ListRenderItem<CartLineView> = ({ item, index }) => {
    const isFirst = index === 0;
    const isLast = index === items.length - 1;
    if (item.giveaway === true) return <PrizeRow item={item} isFirst={isFirst} isLast={isLast} look={look} words={words} onPress={pressItem} />;
    const endMs = reservationEnd(item);
    return (
      <Row
        item={item}
        isFirst={isFirst}
        isLast={isLast}
        reservationEndsAt={endMs}
        reservationEnded={endMs !== null && endMs <= nowMs}
        look={look}
        words={words}
        onIncrease={increase}
        onDecrease={decrease}
        onRemove={remove}
        onPress={pressItem}
      />
    );
  };

  return (
    <FlashList
      ref={listRef}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      extraData={redrawWhen}
      ListFooterComponent={children ? <>{children}</> : null}
      contentContainerStyle={{ paddingBottom: clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0) }}
      // Done and the screen's pinned buttons take the first tap while the note's keyboard is up,
      // rather than spending it on closing the keyboard.
      keyboardShouldPersistTaps="handled"
      // iOS doesn't lift a field inside a list above the keyboard on its own, and the note sits at the
      // foot of the list. On Android the screen makes the room (the Cart's padding by the keyboard's
      // height, `useKeyboardHeight`): drawn edge to edge, its window no longer shrinks for the keyboard
      // (2026-10-16).
      automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  photo: { overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  body: { flex: 1, gap: 6 },
  details: { gap: 6 },
  // The size at the title's right end: one line, never more than 45% of the row, so the title keeps its room.
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  titleBesideSize: { flex: 1 },
  sizeBesideTitle: { flexShrink: 0, maxWidth: "45%", textAlign: "right" },
  preOrder: { gap: 4 },
  // The pre-order's label on this line: it hugs its words, as a full-width fill would read as a banner
  // about the cart.
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  pillWords: { letterSpacing: 0.3 },
  prizeCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 8, borderWidth: 1 },
  prizeBody: { flex: 1, gap: 4 },
  wasPrice: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 6 },
  prizePrice: { marginTop: 6, flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 6 },
  struck: { textDecorationLine: "line-through" },
  controls: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 12 },
  stepper: { width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 1 },
  quantity: { minWidth: 20, alignItems: "center" },
  // The box stepper: `−` n `+` inside one 1pt outline.
  box: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 8 },
  boxButton: { paddingHorizontal: 14, paddingVertical: 6 },
  boxQuantity: { minWidth: 34 },
  centred: { textAlign: "center" },
  // Pushed to the row's right edge.
  remove: { marginLeft: "auto" },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.6 },
  centredState: { flex: 1, alignItems: "center", justifyContent: "center" },
});
