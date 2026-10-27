import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney, getCurrencyCode } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One lot of the round, as the banner reads it: sdk-apptile-live-selling's `SilentAuctionRoundLot`. */
export interface SilentAuctionBannerLot {
  /** The lot's photo: a circle at the card's foot. */
  thumbnailUrl?: string | null;
  /** Where bidding opens on the lot. None, or 0 (a lot the store didn't price): left out of "bids from". */
  startingBid?: number | null;
}

/** What the store tells shoppers about a round: its title and picture. */
export interface SilentAuctionBannerNotice {
  title?: string;
  thumbnailUrl?: string;
}

/**
 * One silent-auction round, as the banner reads it: sdk-apptile-live-selling's `SilentAuctionRound`
 * (`useSilentAuctionRounds().rounds[0]`), which the screen passes as it is.
 */
export interface SilentAuctionBannerRound {
  /** The round's own name: the title when neither notice has one. */
  name?: string | null;
  /** `ACTIVE` while bidding is open, `SCHEDULED` before it starts. */
  status?: string | null;
  /** When bidding opens, epoch ms: what a scheduled round's summary ends with. */
  startsAt?: number | null;
  /** The notice while bidding is open: the title comes from here first. */
  notification?: SilentAuctionBannerNotice | null;
  /** The notice that the round is starting: the picture comes from here first. */
  startNotification?: SilentAuctionBannerNotice | null;
  lots?: SilentAuctionBannerLot[] | null;
}

export interface SilentAuctionBanner01Props {
  llPath?: string;
  /**
   * The round to show, bidding open or scheduled. Nothing renders without one: while the rounds are
   * read and when none is running.
   */
  round?: SilentAuctionBannerRound | null;
  /** The currency the lots' opening bids are in. Default: the shop's. */
  currencyCode?: string;
  /**
   * The card was tapped: open the round's lots (on a scheduled round, the upcoming ones). Without it the
   * card is a picture, not a button, and has no pill.
   */
  onPress?: () => void;

  hide?: TBoolean;
  /** The tag at the top left while bidding is open. */
  liveTagLabel?: TText;
  /** The tag before the round starts. */
  upcomingTagLabel?: TText;
  /** The pill while bidding is open. */
  bidNowLabel?: TText;
  /** The pill before the round starts. */
  preShopLabel?: TText;
  /** The title of a round whose notices and name have none. */
  titleFallback?: TText;
  /** The summary with one lot. */
  oneLotLabel?: TText;
  /** The summary's lots. `{count}` becomes how many. */
  lotsLabel?: TText;
  /** Where the bids start. `{price}` becomes the lowest opening bid. */
  bidsFromLabel?: TText;
  /** The summary's last words while bidding is open. Empty: none. */
  biddingOpenNudge?: TText;
  /** Between the summary's parts. */
  summarySeparator?: TText;
  /** A scheduled round starting today. `{time}` becomes the time: "7:00 PM". */
  startsTodayLabel?: TText;
  /** Starting tomorrow. `{time}` as above. */
  startsTomorrowLabel?: TText;
  /** Starting later. `{weekday}`, `{month}` and `{day}` become the date ("Sat", "Oct", "18"), `{time}` the time. */
  startsLaterLabel?: TText;
  /** The days' short names, Sunday to Saturday, separated by spaces. Fewer than 7: the default. */
  dayNames?: TText;
  /** The months' short names, January to December, separated by spaces. Fewer than 12: the default. */
  monthNames?: TText;
  /** After a time before noon. */
  amLabel?: TText;
  /** After a time from noon. */
  pmLabel?: TText;
  /** For screen readers: the card. `{title}` becomes the round's title; what else the card shows follows it. */
  cardAccessibilityLabel?: TText;

  /** A line under the title: how many lots, where the bids start, then the nudge or the start time. Default: on. */
  showSummary?: TBoolean;
  /** The pill at the card's foot (only with somewhere to go). Default: on. */
  showButton?: TBoolean;
  /** The first lots' photos, overlapping circles beside the pill, then "+N" for the rest. Default: on. */
  showLotPhotos?: TBoolean;
  /** How many photos, 1–5 (default 3). */
  maxLotPhotos?: TNumber;

  /** An Ionicons name: the icon in the tag while bidding is open. None, or one Ionicons doesn't have: `radio-outline`. */
  liveTagIcon?: TText;
  /** The icon in the tag before the round starts. Default: `time-outline`. */
  upcomingTagIcon?: TText;
  /** The tag while bidding is open. Default: the theme's primary. */
  liveTagColor?: TColor;
  /** The tag before the round starts. Default: the theme's primary. */
  upcomingTagColor?: TColor;
  /** The tag's words and icon. Default: the theme's background. */
  tagTextColor?: TColor;
  /** The title and summary on the picture. Default: the theme's background. */
  posterTextColor?: TColor;
  titleTypography?: TTypography;
  /** The pill. Default: the theme's background. */
  buttonColor?: TColor;
  /** Default: the theme's primary. */
  buttonTextColor?: TColor;
  /** The ring round each lot photo, and the "+N" circle. Default: the theme's primary. */
  lotPhotoRingColor?: TColor;
  /** The "+N" on its circle (`lotPhotoRingColor`). Default: the theme's background. */
  moreLotsTextColor?: TColor;
  /** Card corner radius, 0–24 (default 12). */
  cardRadius?: TNumber;
  /** The card's width over its height, 0.6–1.6 (default 0.9, a little taller than wide). */
  cardAspectRatio?: TAspectRatio;
  /** Padding and margin around the card. Default: 14 on every side. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  liveTagLabel: "LIVE",
  upcomingTagLabel: "UPCOMING",
  bidNowLabel: "Bid Now",
  preShopLabel: "Pre Shop",
  titleFallback: "Silent Auction",
  oneLotLabel: "1 lot",
  lotsLabel: "{count} lots",
  bidsFromLabel: "bids from {price}",
  biddingOpenNudge: "tap and make one yours",
  summarySeparator: "  •  ",
  startsTodayLabel: "{time}",
  startsTomorrowLabel: "Tomorrow at {time}",
  startsLaterLabel: "Starts {weekday}, {month} {day} at {time}",
  dayNames: "Sun Mon Tue Wed Thu Fri Sat",
  monthNames: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",
  amLabel: "AM",
  pmLabel: "PM",
  cardAccessibilityLabel: "Silent auction: {title}",
  liveTagIcon: "radio-outline" as IconName,
  upcomingTagIcon: "time-outline" as IconName,
};

/** The card's width over its height by default: a little taller than wide. */
const CARD_SHAPE = 0.9;
/** One lot photo's circle, and how far each next one starts from the last (they overlap). */
const PHOTO_SIZE = 36;
const PHOTO_STEP = 30;
/** Darkens the top for the tag and the bottom for the words, so both read on any picture. */
const SCRIM = ["rgba(0,0,0,0.28)", "transparent", "rgba(0,0,0,0.8)"] as const;
const SCRIM_STOPS = [0, 0.4, 1] as const;
const DAY_MS = 86_400_000;

const SPACING: TSpacing = { paddingTop: 14, paddingRight: 14, paddingBottom: 14, paddingLeft: 14 };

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
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return clamp(value, min, max, fallback);
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** Words the round sent, or nothing for a value that isn't words. */
const wordsOrNothing = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A template with each `{name}` filled in. */
function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((filled, [name, value]) => filled.split(`{${name}}`).join(value), template);
}

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** The PM's list of names, or the default when it has too few. */
function namesOr(names: unknown, count: number, fallback: string): string[] {
  const given = typeof names === "string" ? names.trim().split(/\s+/) : [];
  return given.length >= count ? given : fallback.split(" ");
}

type StartWords = Pick<
  typeof DEFAULTS,
  "startsTodayLabel" | "startsTomorrowLabel" | "startsLaterLabel" | "dayNames" | "monthNames" | "amLabel" | "pmLabel"
>;

/**
 * When a scheduled round starts: "7:00 PM" today, "Tomorrow at 7:00 PM", or "Starts Sat, Oct 18 at
 * 7:00 PM" later, on the phone's clock. Empty without a start time.
 */
function startWords(startsAt: unknown, nowMs: number, words: StartWords): string {
  if (typeof startsAt !== "number" || !Number.isFinite(startsAt) || startsAt <= 0) return "";
  const start = new Date(startsAt);
  const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded: a day with a clock change is 23 or 25 hours long.
  const daysAway = Math.round((dayOf(start) - dayOf(new Date(nowMs))) / DAY_MS);
  const hour = start.getHours();
  const time = `${hour % 12 || 12}:${String(start.getMinutes()).padStart(2, "0")} ${hour >= 12 ? words.pmLabel : words.amLabel}`;
  const template = daysAway === 0 ? words.startsTodayLabel : daysAway === 1 ? words.startsTomorrowLabel : words.startsLaterLabel;
  return fill(template, {
    time,
    weekday: namesOr(words.dayNames, 7, DEFAULTS.dayNames)[start.getDay()],
    month: namesOr(words.monthNames, 12, DEFAULTS.monthNames)[start.getMonth()],
    day: String(start.getDate()),
  });
}

/** The round's lots that are lots at all (a bad record can send anything). */
function lotsOf(round: SilentAuctionBannerRound): SilentAuctionBannerLot[] {
  return Array.isArray(round.lots)
    ? round.lots.filter((lot): lot is SilentAuctionBannerLot => !!lot && typeof lot === "object")
    : [];
}

/** The lowest opening bid among the lots; a lot with none, or with 0, is left out. Null when none has one. */
function lowestStartingBid(lots: SilentAuctionBannerLot[]): number | null {
  let lowest: number | null = null;
  for (const lot of lots) {
    const amount = lot.startingBid;
    if (typeof amount === "number" && Number.isFinite(amount) && amount > 0 && (lowest === null || amount < lowest)) lowest = amount;
  }
  return lowest;
}

/** A notice's field, or nothing for a notice or field that isn't the right shape. */
const noticeField = (notice: unknown, field: keyof SilentAuctionBannerNotice) =>
  notice && typeof notice === "object" ? wordsOrNothing((notice as SilentAuctionBannerNotice)[field]) : "";

/**
 * A store's silent-auction round as a show card: its picture, a LIVE or UPCOMING tag at the top left,
 * and along the bottom its title, a summary ("12 lots • bids from $10.00 • tap and make one yours"; a
 * scheduled round's start in place of the nudge: "Tomorrow at 7:00 PM"), a Bid Now or Pre Shop pill and
 * the first lots' photos. The whole card is one button that opens the round's lots, when the screen
 * says where they are (`onPress`); without it the card is a picture and has no pill.
 *
 * It takes sdk-apptile-live-selling's `SilentAuctionRound` as it is (the fields it reads are
 * `SilentAuctionBannerRound`): the title is the notice's (`notification`, then `startNotification`, then
 * the round's `name`), the picture the start notice's (then the other's; none: the card's plain colour),
 * and `status` `SCHEDULED` makes it the upcoming card. Nothing renders without a round, so a store with
 * no auction running shows nothing, and nothing flashes while the rounds are read. The look is
 * `LiveNowCard01`'s card, copied here (a tile never imports another).
 */
export default function SilentAuctionBanner01({
  round = null,
  currencyCode,
  onPress,
  hide = false,
  liveTagLabel,
  upcomingTagLabel,
  bidNowLabel,
  preShopLabel,
  titleFallback,
  oneLotLabel,
  lotsLabel,
  bidsFromLabel,
  biddingOpenNudge,
  summarySeparator,
  startsTodayLabel,
  startsTomorrowLabel,
  startsLaterLabel,
  dayNames,
  monthNames,
  amLabel,
  pmLabel,
  cardAccessibilityLabel,
  showSummary = true,
  showButton = true,
  showLotPhotos = true,
  maxLotPhotos = 3,
  liveTagIcon,
  upcomingTagIcon,
  liveTagColor,
  upcomingTagColor,
  tagTextColor,
  posterTextColor,
  titleTypography,
  buttonColor,
  buttonTextColor,
  lotPhotoRingColor,
  moreLotsTextColor,
  cardRadius = 12,
  cardAspectRatio,
  spacing,
}: SilentAuctionBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true || !round || typeof round !== "object") return null;

  const scheduled = typeof round.status === "string" && round.status.trim().toUpperCase() === "SCHEDULED";
  const title =
    noticeField(round.notification, "title") ||
    noticeField(round.startNotification, "title") ||
    wordsOrNothing(round.name) ||
    textOr(titleFallback, DEFAULTS.titleFallback);
  const picture = noticeField(round.startNotification, "thumbnailUrl") || noticeField(round.notification, "thumbnailUrl");
  const lots = lotsOf(round);

  // The summary's parts: how many lots, where the bids start, then the nudge or when it starts; each
  // left out when there is none.
  const lowest = lowestStartingBid(lots);
  const currency = typeof currencyCode === "string" && currencyCode ? currencyCode : (getCurrencyCode() ?? "USD");
  const lastWords = scheduled
    ? startWords(round.startsAt, Date.now(), {
        startsTodayLabel: textOr(startsTodayLabel, DEFAULTS.startsTodayLabel),
        startsTomorrowLabel: textOr(startsTomorrowLabel, DEFAULTS.startsTomorrowLabel),
        startsLaterLabel: textOr(startsLaterLabel, DEFAULTS.startsLaterLabel),
        dayNames: textOr(dayNames, DEFAULTS.dayNames),
        monthNames: textOr(monthNames, DEFAULTS.monthNames),
        amLabel: textOr(amLabel, DEFAULTS.amLabel),
        pmLabel: textOr(pmLabel, DEFAULTS.pmLabel),
      })
    : // Unset: the default; cleared by the PM: none.
      typeof biddingOpenNudge === "string" ? biddingOpenNudge.trim() : DEFAULTS.biddingOpenNudge;
  const summaryParts =
    showSummary !== false
      ? [
          lots.length === 0 ? "" : lots.length === 1 ? textOr(oneLotLabel, DEFAULTS.oneLotLabel) : fill(textOr(lotsLabel, DEFAULTS.lotsLabel), { count: String(lots.length) }),
          lowest === null ? "" : fill(textOr(bidsFromLabel, DEFAULTS.bidsFromLabel), { price: formatMoney({ amount: String(lowest), currencyCode: currency }) }),
          lastWords,
        ].filter(Boolean)
      : [];
  const summary = summaryParts.join(textOr(summarySeparator, DEFAULTS.summarySeparator));

  const tagWords = scheduled ? textOr(upcomingTagLabel, DEFAULTS.upcomingTagLabel) : textOr(liveTagLabel, DEFAULTS.liveTagLabel);
  const tagIcon = scheduled ? iconOr(upcomingTagIcon, DEFAULTS.upcomingTagIcon) : iconOr(liveTagIcon, DEFAULTS.liveTagIcon);
  const tagInk = getThemeValue(tagTextColor, "colors.background");
  // The pill says where a tap goes, so it shows only when there is somewhere to go.
  const buttonWords =
    showButton !== false && onPress ? (scheduled ? textOr(preShopLabel, DEFAULTS.preShopLabel) : textOr(bidNowLabel, DEFAULTS.bidNowLabel)) : "";

  // The first lots with a photo, and how many lots are left for the "+N".
  const photographed =
    showLotPhotos !== false
      ? lots
          .filter((lot): lot is SilentAuctionBannerLot & { thumbnailUrl: string } => typeof lot.thumbnailUrl === "string" && lot.thumbnailUrl !== "")
          .slice(0, Math.round(clamp(maxLotPhotos, 1, 5, 3)))
      : [];
  const otherLots = photographed.length > 0 ? lots.length - photographed.length : 0;
  const ringColor = getThemeValue(lotPhotoRingColor, "colors.primary");
  const photoGround = getThemeValue("colors.background");

  const ink = getThemeValue(posterTextColor, "colors.background");
  const cardName = [
    textOr(cardAccessibilityLabel, DEFAULTS.cardAccessibilityLabel).split("{title}").join(title),
    tagWords,
    ...summaryParts,
  ]
    .filter((part, place, parts) => part && parts.indexOf(part) === place)
    .join(", ");
  const cardLook = {
    aspectRatio: shapeOf(cardAspectRatio, 0.6, 1.6, CARD_SHAPE),
    borderRadius: clamp(cardRadius, 0, 24, 12),
    backgroundColor: "#F1F1F1",
  };

  const content = (
    <>
      {picture ? <Image source={{ uri: picture }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
      <LinearGradient colors={SCRIM} locations={SCRIM_STOPS} style={StyleSheet.absoluteFill} />
      <View style={[styles.tag, { backgroundColor: scheduled ? getThemeValue(upcomingTagColor, "colors.primary") : getThemeValue(liveTagColor, "colors.primary") }]}>
        <Ionicons name={tagIcon} size={12} color={tagInk} />
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.tagWords, { color: tagInk }, text("subheading", { size: 11, lineHeight: 16.5 })]}>
          {tagWords}
        </Text>
      </View>
      <View style={styles.foot}>
        <View style={styles.words}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[styles.title, { color: ink }, text("heading", { size: 23, weight: "700", lineHeight: 34.5 }, titleTypography)]}
          >
            {title}
          </Text>
          {summary ? (
            <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: ink }, text("body", { size: 12, lineHeight: 18 })]}>
              {summary}
            </Text>
          ) : null}
        </View>
        {buttonWords || photographed.length > 0 ? (
          <View style={styles.buttonRow}>
            {/* Part of the card's button, so a tap on it opens the lots as the card does. */}
            {buttonWords ? (
              <View style={[styles.button, { backgroundColor: getThemeValue(buttonColor, "colors.background") }]}>
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={1}
                  style={[{ color: getThemeValue(buttonTextColor, "colors.primary") }, text("heading", { size: 15, weight: "700", lineHeight: 22.5 })]}
                >
                  {buttonWords}
                </Text>
              </View>
            ) : null}
            {/* Pictures only: screen readers hear how many lots from the card's name. Drawn last lot first,
                so the first lot sits on top at the right, with the "+N" after it. */}
            {photographed.length > 0 ? (
              <View style={styles.photos} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {[...photographed].reverse().map((lot, place) => (
                  <View key={`${lot.thumbnailUrl}-${place}`} style={[styles.photo, { backgroundColor: photoGround }, place > 0 && styles.overlapping]}>
                    <View style={[styles.photoRing, { borderColor: ringColor, backgroundColor: "#F1F1F1" }]}>
                      <Image source={{ uri: lot.thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} />
                    </View>
                  </View>
                ))}
                {otherLots > 0 ? (
                  <View style={[styles.photo, styles.overlapping, styles.centred, { backgroundColor: ringColor }]}>
                    <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(moreLotsTextColor, "colors.background") }, text("body", { size: 11, lineHeight: 16.5 })]}>
                      {`+${otherLots}`}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </>
  );

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cardName}
          onPress={onPress}
          style={({ pressed }) => [styles.card, cardLook, pressed && styles.pressed]}
        >
          {content}
        </Pressable>
      ) : (
        // Nowhere to go: a picture screen readers read as one, never a dimmed button.
        <View accessible accessibilityLabel={cardName} style={[styles.card, cardLook]}>
          {content}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", overflow: "hidden" },
  pressed: { opacity: 0.85 },
  // 10 in from the picture's top left.
  tag: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tagWords: { letterSpacing: 1.5 },
  // The words and the pill row, 20 above the picture's bottom.
  foot: { position: "absolute", left: 0, right: 0, bottom: 20 },
  words: { padding: 14 },
  title: { letterSpacing: 1 },
  buttonRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14 },
  button: { height: 36, paddingHorizontal: 16, borderRadius: 999, justifyContent: "center" },
  photos: { flexDirection: "row" },
  // A circle in the page colour holding the photo in its ring, 2 inside.
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: PHOTO_SIZE / 2, padding: 2 },
  photoRing: { flex: 1, borderRadius: PHOTO_SIZE / 2, borderWidth: 1, overflow: "hidden" },
  // Each circle after the first starts PHOTO_STEP after the one before, overlapping it.
  overlapping: { marginLeft: PHOTO_STEP - PHOTO_SIZE },
  centred: { alignItems: "center", justifyContent: "center" },
});
