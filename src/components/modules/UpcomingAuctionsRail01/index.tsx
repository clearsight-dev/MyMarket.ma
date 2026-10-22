import { Ionicons } from "@expo/vector-icons";
import { useAuctionCountdown } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * One upcoming lot, as the rail draws it. The screen makes it from sdk-apptile-live-selling's
 * `useSilentAuctionLots({ order: "upcoming" })` items: each `{ lot, product }`.
 */
export interface UpcomingAuctionLot {
  /** The product's id as the wishlist keeps it (`product.id`, a Shopify GID): keys the card and its star. */
  productId: string;
  /** The product's handle, which opens its page (`lot.productHandle`, else the store product's). */
  productHandle?: string | null;
  /** `product.title`. */
  title?: string | null;
  /** `product.imageUrl`. None: the card's plain colour. */
  photoUrl?: string | null;
  /** When bidding opens, epoch ms (`lot.startsAt`): the card counts down to it. */
  startsAt?: number | null;
}

export interface UpcomingAuctionsRail01Props {
  llPath?: string;
  /** The upcoming lots, the soonest first. A lot without a `productId` is skipped. */
  lots?: UpcomingAuctionLot[] | null;
  /** The lots are being read: placeholder cards while there are none yet. */
  loading?: boolean;
  /** The shopper's favourite products' ids (the wishlist's): their stars are filled. */
  favoriteIds?: string[] | null;
  /** A card was tapped: open its lot. */
  onPressLot?: (lot: UpcomingAuctionLot) => void;
  /** A star was tapped. Without it there are no stars. */
  onToggleFavorite?: (lot: UpcomingAuctionLot) => void;
  /** The View All beside the heading: every upcoming lot. Without it there is no View All. */
  onPressViewAll?: () => void;
  /**
   * A countdown the rail was showing reached zero: read the lots again. Once per start time, however
   * many lots share it (a round's lots open together), and never for a start already past when it came.
   */
  onCountdownOver?: (lot: UpcomingAuctionLot) => void;

  hide?: TBoolean;
  title?: TText;
  showTitle?: TBoolean;
  /** The link beside the heading. Shown only with `showViewAll` and `onPressViewAll`. */
  viewAllLabel?: TText;
  /** Default: on. */
  showViewAll?: TBoolean;
  /** The title of a lot whose product has none. */
  lotTitleFallback?: TText;
  /** Before the countdown in a card's strip. */
  startsInLabel?: TText;
  /** The strip once bidding has opened. */
  startedLabel?: TText;
  /** The strip of a lot with no start time. */
  noStartTimeLabel?: TText;
  /** Between the countdown's hours, minutes and seconds: 01:02:03. */
  timerSeparator?: TText;
  /** The bell before "Starts in". Default: on. */
  showBell?: TBoolean;
  /** An Ionicons name. None, or one Ionicons doesn't have: `notifications-outline`. */
  bellIcon?: TText;
  /**
   * A star on each card's photo (only when the screen handles it): a star is Favorites, a heart the
   * Waitlist (ENG-682, 2026-10-19; a heart until then). Default: on.
   */
  showFavorites?: TBoolean;
  /** An Ionicons name: a favourite's star. Default: `star`. */
  favoriteSavedIcon?: TText;
  /** Any other's. Default: `star-outline`. */
  favoriteNotSavedIcon?: TText;
  /** For screen readers: the star of a lot that isn't a favourite. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star of a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the View All. `{action}` becomes its words, `{title}` the heading. */
  viewAllAccessibilityLabel?: TText;
  /** For screen readers: the placeholder cards while the lots are read. */
  loadingLabel?: TText;
  /** How many lots the rail shows, 3–15 (default 15). */
  maxLots?: TNumber;
  /** Card width, 160–280 (default 220). */
  cardWidth?: TNumber;
  /** Gap between the cards, 4–24 (default 14). */
  gap?: TNumber;
  /** Card corner radius, 0–16 (default 0, square). */
  cardRadius?: TNumber;
  /**
   * Padding and margin of the heading and the View All beside it. Default: 26 above, 21 below, 16 at
   * the sides.
   */
  headingSpacing?: TSpacing;
  /**
   * Padding and margin of the row of cards. The left and right padding are the space before the first
   * card and after the last, and scroll with the cards. Default: 14 at the sides, 20 below.
   */
  cardRowSpacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The View All's words. Default: the theme's onBackground. */
  viewAllColor?: TColor;
  /** The View All's outline. Default: the theme's onBackground. */
  viewAllBorderColor?: TColor;
  /** Default: the theme's background. */
  viewAllBackgroundColor?: TColor;
  /** Default: the theme's background. */
  cardColor?: TColor;
  /** Default: the theme's background, so none shows. */
  cardBorderColor?: TColor;
  /** A card's title. Default: the theme's onBackground. */
  cardTitleColor?: TColor;
  cardTitleTypography?: TTypography;
  /** The countdown's strip. Default: the theme's accent. */
  timerStripColor?: TColor;
  /** The strip's words and bell. Default: white, #FFFFFF. */
  timerTextColor?: TColor;
  /** The star. Default: the theme's primary. */
  favoriteColor?: TColor;
  /**
   * A circle behind the star. Default: none, a plain star on the photo (decided 2026-10-22, Head of
   * Engineering: "Plain star" on every card); a colour draws the 34pt circle in it.
   */
  favoriteBackgroundColor?: TColor;
}

const DEFAULTS = {
  title: "Upcoming Auctions",
  viewAllLabel: "View All",
  lotTitleFallback: "Auction lot",
  startsInLabel: "Starts in",
  startedLabel: "Auction Started",
  noStartTimeLabel: "Starting soon",
  timerSeparator: ":",
  bellIcon: "notifications-outline" as IconName,
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  viewAllAccessibilityLabel: "{action}: {title}",
  loadingLabel: "Loading upcoming auctions",
};

/** The most lots the rail shows: 15 or fewer is a FlatList (§6.4's list rule). */
const MOST_LOTS = 15;
/** Placeholder cards while the lots are read. */
const LOADING_CARDS = 3;
const SECOND_MS = 1000;

const HEADING_SPACING: TSpacing = { paddingTop: 26, paddingRight: 16, paddingBottom: 21, paddingLeft: 16 };
const CARD_ROW_SPACING: TSpacing = { paddingRight: 14, paddingBottom: 20, paddingLeft: 14 };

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

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** A start time the card can count down to, or null for one that isn't (none, 0, words, NaN). */
const startTimeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** Each lot that can be drawn, once: one that isn't a lot, or has no product id to key it, is skipped. */
function drawableLots(lots: unknown): UpcomingAuctionLot[] {
  if (!Array.isArray(lots)) return [];
  const seen = new Set<string>();
  return lots.filter((lot): lot is UpcomingAuctionLot => {
    if (!lot || typeof lot !== "object" || typeof lot.productId !== "string" || !lot.productId || seen.has(lot.productId)) return false;
    seen.add(lot.productId);
    return true;
  });
}

/** "01:02:03": the time left, in whole seconds rounded up, as hours, minutes and seconds. */
function clockWords(msLeft: number, separator: string): string {
  const seconds = Math.ceil(msLeft / SECOND_MS);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map(twoDigits).join(separator);
}

/**
 * Calls `onEnd` once when a countdown this card showed running reaches zero; not for a start already past
 * when it arrived (a list read late doesn't ask to be read again). `onEnd` is read as it is at that
 * moment, so a new function on every draw never calls it twice.
 */
function useCountdownEnd(startsAt: number | null, counting: boolean, onEnd: () => void) {
  const latestOnEnd = useRef(onEnd);
  const sawCountingFor = useRef<number | null>(null);
  const endedFor = useRef<number | null>(null);
  useEffect(() => {
    latestOnEnd.current = onEnd;
  });
  useEffect(() => {
    if (startsAt === null) return;
    if (counting) {
      sawCountingFor.current = startsAt;
      return;
    }
    if (sawCountingFor.current === startsAt && endedFor.current !== startsAt) {
      endedFor.current = startsAt;
      latestOnEnd.current();
    }
  }, [startsAt, counting]);
}

/** What every card shares: its size, colours and words, worked out once by the rail. */
interface CardLook {
  width: number;
  radius: number;
  card: string;
  border: string;
  placeholder: string;
  cardTitle: string;
  strip: string;
  stripInk: string;
  favorite: string;
  /** None by default: a plain star. */
  favoriteBackground: string | undefined;
  cardTitleTypography?: TTypography;
  showBell: boolean;
  bellIcon: IconName;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  words: {
    lotTitleFallback: string;
    startsInLabel: string;
    startedLabel: string;
    noStartTimeLabel: string;
    timerSeparator: string;
    addFavoriteLabel: string;
    removeFavoriteLabel: string;
  };
}

interface LotCardProps {
  lot: UpcomingAuctionLot;
  look: CardLook;
  favorite: boolean;
  showFavorite: boolean;
  onPress?: (lot: UpcomingAuctionLot) => void;
  onToggleFavorite?: (lot: UpcomingAuctionLot) => void;
  onCountdownEnd: (lot: UpcomingAuctionLot) => void;
}

/**
 * One lot: its photo, title and a strip counting down to when bidding opens. The card's own clock
 * (sdk-apptile-live-selling's `useAuctionCountdown`) draws only this card again, once a second, and
 * stops at zero. The star sits on the photo beside the card's button, never inside it.
 */
function LotCard({ lot, look, favorite, showFavorite, onPress, onToggleFavorite, onCountdownEnd }: LotCardProps) {
  const { text, fontScaling } = useTheme();
  const startsAt = startTimeOf(lot.startsAt);
  const msLeft = useAuctionCountdown(startsAt);
  const counting = startsAt !== null && msLeft > 0;
  useCountdownEnd(startsAt, counting, () => onCountdownEnd(lot));

  const { words } = look;
  const title = typeof lot.title === "string" && lot.title.trim() ? lot.title : words.lotTitleFallback;
  const photoUrl = typeof lot.photoUrl === "string" && lot.photoUrl ? lot.photoUrl : null;
  // "Starts in" and the clock while it counts, "Auction Started" once it has, "Starting soon" with no time.
  const stripStart = startsAt === null ? words.noStartTimeLabel : counting ? words.startsInLabel : words.startedLabel;
  const clock = counting ? clockWords(msLeft, words.timerSeparator) : "";
  const stripWords = [{ color: look.stripInk }, text("body", { size: 12, lineHeight: 18 })];
  return (
    <View style={[styles.card, { width: look.width, borderRadius: look.radius, backgroundColor: look.card, borderColor: look.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, [stripStart, clock].filter(Boolean).join(" ")].join(", ")}
        onPress={() => onPress?.(lot)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <View style={[styles.photo, { backgroundColor: look.placeholder }]}>
          {photoUrl ? <Image source={{ uri: photoUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
        </View>
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={2}
          style={[styles.cardTitle, { color: look.cardTitle }, text("body", { size: 14, lineHeight: 20 }, look.cardTitleTypography)]}
        >
          {title}
        </Text>
        {/* The strip is what makes this an auction rail rather than a product one. */}
        <View style={[styles.strip, { backgroundColor: look.strip }]}>
          <View style={styles.stripStart}>
            {look.showBell ? <Ionicons name={look.bellIcon} size={12} color={look.stripInk} /> : null}
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={stripWords}>
              {stripStart}
            </Text>
          </View>
          {clock ? (
            <Text allowFontScaling={fontScaling} style={[stripWords, styles.clock]}>
              {clock}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {/* On the photo's top right, beside the card's button, never inside it. */}
      {showFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${favorite ? words.removeFavoriteLabel : words.addFavoriteLabel}: ${title}`}
          accessibilityState={{ selected: favorite }}
          // A 44pt target round the 34pt box (a circle when the PM gives it a colour).
          hitSlop={5}
          onPress={() => onToggleFavorite?.(lot)}
          style={({ pressed }) => [styles.favorite, { backgroundColor: look.favoriteBackground }, pressed && styles.pressed]}
        >
          <Ionicons name={favorite ? look.favoriteSavedIcon : look.favoriteNotSavedIcon} size={20} color={look.favorite} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * "Upcoming Auctions": a heading with a View All, then a row of the silent auction's upcoming lots that
 * scrolls sideways. Each card shows the lot's photo, its title and a strip counting down to when bidding
 * opens ("Starts in 01:02:03", with a bell), then "Auction Started" at zero; a star on the photo adds
 * it to the shopper's favourites. Placeholder cards while the lots are read; nothing at all when there
 * are none, so a store without an upcoming auction shows no empty section.
 *
 * The card opens its lot (`onPressLot`). It has no Quick Add (§6.2 rule 15, decided here): a lot not
 * open for bidding can't be bought yet. sdk-apptile-live-selling's `productPageBuyBar` shows neither
 * Add to Cart nor the bid console before a round opens, so a Quick Add on these cards would offer an add
 * the product page itself refuses.
 */
export default function UpcomingAuctionsRail01({
  lots,
  loading = false,
  favoriteIds,
  onPressLot,
  onToggleFavorite,
  onPressViewAll,
  onCountdownOver,
  hide = false,
  title,
  showTitle = true,
  viewAllLabel,
  showViewAll = true,
  lotTitleFallback,
  startsInLabel,
  startedLabel,
  noStartTimeLabel,
  timerSeparator,
  showBell = true,
  bellIcon,
  showFavorites = true,
  favoriteSavedIcon,
  favoriteNotSavedIcon,
  addFavoriteLabel,
  removeFavoriteLabel,
  viewAllAccessibilityLabel,
  loadingLabel,
  maxLots = MOST_LOTS,
  cardWidth = 220,
  gap = 14,
  cardRadius = 0,
  headingSpacing,
  cardRowSpacing,
  titleColor,
  titleTypography,
  viewAllColor,
  viewAllBorderColor,
  viewAllBackgroundColor,
  cardColor,
  cardBorderColor,
  cardTitleColor,
  cardTitleTypography,
  timerStripColor,
  timerTextColor,
  favoriteColor,
  favoriteBackgroundColor,
}: UpcomingAuctionsRail01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // The start times already reported over: a round's lots open together, and the screen reads the lots
  // once for all of them.
  const reportedStarts = useRef(new Set<number>());

  // After every hook, so hiding never changes the hook order.
  if (hide === true) return null;
  const shown = drawableLots(lots).slice(0, Math.round(clamp(maxLots, 3, MOST_LOTS, MOST_LOTS)));
  const showLoading = loading === true && shown.length === 0;
  if (shown.length === 0 && !showLoading) return null;

  const headingWords = textOr(title, DEFAULTS.title);
  const actionWords = textOr(viewAllLabel, DEFAULTS.viewAllLabel);
  const viewAllShown = showViewAll !== false && !!onPressViewAll;
  const titleShown = showTitle !== false;
  const gapBetweenCards = clamp(gap, 4, 24, 14);
  const look: CardLook = {
    width: clamp(cardWidth, 160, 280, 220),
    radius: clamp(cardRadius, 0, 16, 0),
    card: getThemeValue(cardColor, "colors.background"),
    border: getThemeValue(cardBorderColor, "colors.background"),
    placeholder: "#F1F1F1",
    cardTitle: getThemeValue(cardTitleColor, "colors.onBackground"),
    strip: getThemeValue(timerStripColor, "colors.accent"),
    stripInk: getThemeValue(timerTextColor, "#FFFFFF"),
    favorite: getThemeValue(favoriteColor, "colors.primary"),
    favoriteBackground: getThemeValue(favoriteBackgroundColor),
    cardTitleTypography,
    showBell: showBell !== false,
    bellIcon: iconOr(bellIcon, DEFAULTS.bellIcon),
    favoriteSavedIcon: iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
    favoriteNotSavedIcon: iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
    words: {
      lotTitleFallback: textOr(lotTitleFallback, DEFAULTS.lotTitleFallback),
      startsInLabel: textOr(startsInLabel, DEFAULTS.startsInLabel),
      startedLabel: textOr(startedLabel, DEFAULTS.startedLabel),
      noStartTimeLabel: textOr(noStartTimeLabel, DEFAULTS.noStartTimeLabel),
      timerSeparator: textOr(timerSeparator, DEFAULTS.timerSeparator),
      addFavoriteLabel: textOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel),
      removeFavoriteLabel: textOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel),
    },
  };
  const favorites = new Set(Array.isArray(favoriteIds) ? favoriteIds : []);
  const starsShown = showFavorites !== false && !!onToggleFavorite;
  const reportCountdownEnd = (lot: UpcomingAuctionLot) => {
    const startsAt = startTimeOf(lot.startsAt);
    if (startsAt === null || reportedStarts.current.has(startsAt)) return;
    reportedStarts.current.add(startsAt);
    onCountdownOver?.(lot);
  };

  // The row's left and right padding scroll with the cards; the rest of its spacing goes around the row.
  const { paddingLeft: rowStart, paddingRight: rowEnd, ...aroundRow } = spacingStyle(cardRowSpacing, CARD_ROW_SPACING);

  return (
    <View>
      {titleShown || viewAllShown ? (
        <View style={[styles.heading, spacingStyle(headingSpacing, HEADING_SPACING)]}>
          {titleShown ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[styles.title, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 18, weight: "700", lineHeight: 27 }, titleTypography)]}
            >
              {headingWords}
            </Text>
          ) : null}
          {viewAllShown ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={textOr(viewAllAccessibilityLabel, DEFAULTS.viewAllAccessibilityLabel)
                .split("{action}")
                .join(actionWords)
                .split("{title}")
                .join(headingWords)}
              hitSlop={8}
              onPress={onPressViewAll}
              style={({ pressed }) => [
                styles.viewAll,
                { backgroundColor: getThemeValue(viewAllBackgroundColor, "colors.background"), borderColor: getThemeValue(viewAllBorderColor, "colors.onBackground") },
                pressed && styles.pressed,
              ]}
            >
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: getThemeValue(viewAllColor, "colors.onBackground") }, text("subheading", { size: 14, lineHeight: 21 })]}>
                {actionWords}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={aroundRow}>
        {showLoading ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
            style={[styles.loadingRow, { gap: gapBetweenCards, paddingLeft: rowStart, paddingRight: rowEnd }]}
          >
            {Array.from({ length: LOADING_CARDS }, (_, index) => (
              <View
                key={index}
                style={[styles.card, { width: look.width, borderRadius: look.radius, backgroundColor: look.card, borderColor: look.border }]}
              >
                <View style={[styles.photo, { backgroundColor: look.placeholder }]} />
                <View style={[styles.strip, styles.placeholderStrip, { backgroundColor: look.placeholder }]} />
              </View>
            ))}
          </View>
        ) : (
          <FlatList
            horizontal
            data={shown}
            keyExtractor={(lot) => lot.productId}
            // Drawn again whenever the rail is: the stars, words and colours aren't in `data`.
            extraData={{ look, favorites, starsShown }}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingLeft: rowStart, paddingRight: rowEnd, gap: gapBetweenCards }}
            initialNumToRender={4}
            renderItem={({ item }) => (
              <LotCard
                lot={item}
                look={look}
                favorite={favorites.has(item.productId)}
                showFavorite={starsShown}
                onPress={onPressLot}
                onToggleFavorite={onToggleFavorite}
                onCountdownEnd={reportCountdownEnd}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", gap: 14 },
  // Takes the room left beside the View All, so a long heading wraps rather than pushing it off.
  title: { flex: 1 },
  // At the heading's right edge, with or without the heading beside it.
  viewAll: { marginLeft: "auto", borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  pressed: { opacity: 0.85 },
  loadingRow: { flexDirection: "row" },
  card: { padding: 10, borderWidth: 1, overflow: "hidden" },
  photo: { width: "100%", aspectRatio: 1, overflow: "hidden" },
  cardTitle: { marginTop: 4, paddingVertical: 2, textAlign: "center" },
  strip: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 10, padding: 8 },
  // The placeholder strip, as tall as a strip with its words.
  placeholderStrip: { height: 34 },
  stripStart: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  // Digits all the same width, so the clock doesn't shift as it ticks.
  clock: { fontVariant: ["tabular-nums"] },
  // 16 in from the card's top right: 6 inside the photo's corner.
  favorite: { position: "absolute", top: 16, right: 16, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
});
