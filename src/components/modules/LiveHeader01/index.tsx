import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useAuctionCountdown, useShowClock } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View, type Insets, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface LiveHeader01Props {
  llPath?: string;
  /** The screen shows the header now. Nothing renders otherwise. */
  visible?: boolean;
  /** The show is over: the LIVE pill, the viewer count and the clock go, as they'd be claims about a show in progress. */
  ended?: boolean;
  /**
   * When the show started, on the phone's clock (milliseconds, like `Date.now()`). The clock counts up
   * from it on its own, a second at a time. None while it isn't known: the clock shows 00:00:00.
   */
  startedAt?: number | null;
  /** How many are watching. None while it isn't known: no viewer pill. */
  viewerCount?: number | null;
  /** The show is an auction: the LIVE pill says `auctionLiveLabel` when there are such words. */
  isAuction?: boolean;
  /** The show's sound is off. */
  muted?: boolean;
  /** There is a show to silence: the sound button can show. */
  canMute?: boolean;
  /** The show can shrink into the floating bubble (it is playing, or waiting for the host): the picture-in-picture button can show. */
  canPip?: boolean;
  /** Back shrinks the show into the bubble rather than closing it: it says so to screen readers. */
  backShrinks?: boolean;
  /** The items in the cart: the cart button's badge (none at 0, "99+" above 99). */
  cartCount?: number;
  /**
   * When each of the cart's holds ends, on the phone's clock (milliseconds, like `Date.now()`): Cart
   * Hold keeps a line for the shopper until then. The hold timer under the cart button counts down to
   * the soonest one still running. None, or an empty list: no timer.
   */
  holdEndTimes?: number[] | null;
  onBack?: () => void;
  onToggleMute?: () => void;
  /** The picture-in-picture button: the show shrinks into the floating bubble. */
  onPip?: () => void;
  onCart?: () => void;

  /** The pill that says the show is on air. */
  liveLabel?: TText;
  /** The same pill on an auction show ("LIVE AUCTION"). Empty: `liveLabel`. */
  auctionLiveLabel?: TText;
  /** Words right of the back icon ("Back"), in its colour. Empty: the icon alone. */
  backText?: TText;
  /** After a viewer count in thousands: 1.2k. */
  thousandsSuffix?: TText;
  /** After a viewer count in millions: 1.5M. */
  millionsSuffix?: TText;
  /** For screen readers: back, while it shrinks the show into the bubble. */
  shrinkLabel?: TText;
  /** For screen readers: back, while it closes the show. */
  closeLabel?: TText;
  /** For screen readers: the sound button while the sound is on. */
  muteLabel?: TText;
  /** For screen readers: the sound button while the sound is off. */
  unmuteLabel?: TText;
  /** For screen readers: the picture-in-picture button. */
  pipLabel?: TText;
  /** For screen readers: the cart button, read with the count ("Cart, 3"). */
  cartLabel?: TText;
  /** For screen readers: the viewer count. `{count}` becomes how many. */
  watchingLabel?: TText;
  /** For screen readers: the clock. `{time}` becomes how long the show has been on. */
  clockLabel?: TText;
  /** For screen readers: the hold timer. `{time}` becomes the time left, as the pill shows it ("9:59"). */
  holdTimerLabel?: TText;
  showLiveBadge?: TBoolean;
  /** The dot before the LIVE word. */
  showLiveDot?: TBoolean;
  showViewerCount?: TBoolean;
  showClock?: TBoolean;
  showMute?: TBoolean;
  showPip?: TBoolean;
  showCart?: TBoolean;
  /** The hold timer under the cart button (on by default). It goes with the cart button. */
  showHoldTimer?: TBoolean;
  /** The hold timer shows once the soonest hold has this many minutes left, or fewer: 1–60, default 10. */
  holdTimerMinutes?: TNumber;
  /**
   * Where the LIVE pill and the viewer count sit in the row: `left`, right after back (the default), or
   * `right`, at the row's right end with LIVE outermost. The right end is the buttons', so `right` takes
   * effect only with the sound, picture-in-picture and cart buttons all switched off.
   */
  statusPlacement?: TEnum<"left" | "right">;
  /** An Ionicons name: the back button's icon. */
  backIcon?: TText;
  /** An Ionicons name: the picture-in-picture button's icon. None, or one Ionicons doesn't have: the picture-in-picture mark. */
  pipIcon?: TText;
  /** An Ionicons name: the cart button's icon. None, or one Ionicons doesn't have: the cart. */
  cartIcon?: TText;

  /** The round sound and picture-in-picture buttons' fill. Default: see-through black, #00000073. */
  buttonColor?: TColor;
  /** The back arrow, its words and the icons on the round buttons. Default: white. */
  iconColor?: TColor;
  backTextTypography?: TTypography;
  /** The LIVE half of the pill. Default: red, #F0323C. */
  liveColor?: TColor;
  /** The viewer count's pill. Default: see-through black, #00000073. */
  pillColor?: TColor;
  /** The LIVE word, its dot and the viewer count. Default: white. */
  pillTextColor?: TColor;
  /** The clock's half of the pill. Default: the theme's background. */
  clockColor?: TColor;
  /** Default: the theme's onBackground. */
  clockTextColor?: TColor;
  pillTypography?: TTypography;
  /** The pills' corners, 0–16. None: fully round. */
  pillRadius?: TNumber;
  /** The cart button's circle. Default: the theme's background. */
  cartColor?: TColor;
  /** Default: the theme's onBackground. */
  cartIconColor?: TColor;
  /** The cart count's badge. Default: the theme's primary. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The hold timer's pill. Default: the theme's onBackground. */
  holdTimerColor?: TColor;
  /** The hold timer's time left. Default: the theme's background. */
  holdTimerTextColor?: TColor;
  holdTimerTypography?: TTypography;
  /** The sound and picture-in-picture buttons' size, 26–40. */
  buttonSize?: TNumber;
  /** The cart button's size, 30–48. */
  cartSize?: TNumber;
  /** Padding and margin. Default: 2 above, 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The header's words.
  liveLabel: "LIVE",
  thousandsSuffix: "k",
  millionsSuffix: "M",
  shrinkLabel: "Minimise live stream",
  closeLabel: "Close live stream",
  muteLabel: "Mute stream",
  unmuteLabel: "Unmute stream",
  pipLabel: "Shrink to mini player",
  cartLabel: "Cart",
  watchingLabel: "{count} watching",
  clockLabel: "Live for {time}",
  holdTimerLabel: "Cart reservation ends in {time}",
  backIcon: "arrow-back" as IconName,
  cartIcon: "cart-outline" as IconName,
  // The sizes of the ui-kit's LiveHeader01 and VideoCartButton01.
  buttonSize: 30,
  cartSize: 36,
  // Old Amore's: the timer showed in a hold's last ten minutes (ENG-691).
  holdTimerMinutes: 10,
};

/**
 * The picture-in-picture mark, from Material Icons: Ionicons
 * has none (its `contract-outline` reads as leaving full screen). The PM's `pipIcon` is an Ionicons name.
 */
const PIP_MARK = "picture-in-picture-alt" as const;

/**
 * Freckled Poppy's look over the video (Head of Engineering, 2026-10-22, ENG-969): the round buttons and the
 * viewer pill see-through black, so the show reads through them, with white on them; the LIVE half red.
 */
const LOOK = { seeThrough: "#00000073", onSeeThrough: "#FFFFFF", liveRed: "#F0323C" } as const;

/**
 * The LIVE word and the clock on one line, their text made smaller to fit when the row is short of room
 * (ENG-969, 2026-10-23, Head of Engineering: "Never wrap, use text auto scaling here on Live and Time
 * count"): the viewer count used to drop under the LIVE pill, which read as the header breaking. Down to
 * 60% of its size, so it stays readable; the viewer count keeps its size.
 */
const FITS_ITS_ROOM = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.6 } as const;

/** The back arrow: the icon alone, no circle. */
const BACK_SIZE = 26;
/** A radius past any pill's height: fully round. */
const ROUND = 9999;
/** Between the pieces of the row. */
const GAP = 8;
/** What a finger needs, each way (Apple's 44 points). */
const FINGER = 44;

/**
 * Below the buttons the row reaches 4 further, so each button is 44 to a finger with its reach inside
 * the row: a reach past its parent's edge takes no touches. 2 above it, as the old app's buttons sat 6
 * under the status bar. Around the row and the hold timer under it (since 2026-10-19), so the timer
 * keeps to the same sides.
 */
const SPACING: TSpacing = { paddingTop: 2, paddingRight: 12, paddingLeft: 12 };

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
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** An Ionicons name the app can draw, or null (an empty field, a typo, a bad publish). */
const ionicon = (value: unknown): IconName | null =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? (value as IconName) : null;

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** A count that was sent, as a whole number of 0 or more; anything else isn't known. */
const knownCount = (count: unknown) => (typeof count === "number" && Number.isFinite(count) && count >= 0 ? Math.floor(count) : null);

/** 1.2k, 1.5M: a viewer count short enough for a pill. */
function shortCount(count: number, thousands: string, millions: string): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}${millions}`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}${thousands}`;
  return String(count);
}

/** "00:12:23": zero-padded, so the pill doesn't grow and push the buttons when an hour or a digit turns over. */
function clockOf(elapsedMs: unknown): string {
  const totalSeconds = Math.max(0, Math.floor((Number(elapsedMs) || 0) / 1000));
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return `${twoDigits(Math.floor(totalSeconds / 3600))}:${twoDigits(Math.floor((totalSeconds % 3600) / 60))}:${twoDigits(totalSeconds % 60)}`;
}

/**
 * The clock's words in the pill, counting up from `startedAt` (the SDK's `useShowClock`). Its own
 * component, so each second draws only these words again, never the rest of the header.
 */
function ShowClock({ startedAt, label, fontScaling, style }: { startedAt: number | null; label: string; fontScaling: boolean; style: StyleProp<TextStyle> }) {
  const clock = clockOf(useShowClock(startedAt));
  return (
    <Text allowFontScaling={fontScaling} {...FITS_ITS_ROOM} accessibilityLabel={label.split("{time}").join(clock)} style={style}>
      {clock}
    </Text>
  );
}

/** The soonest of the cart's holds still running at `now`, or null: anything in the list that isn't a time is left out. */
function soonestHoldEnd(holdEndTimes: unknown, now: number): number | null {
  if (!Array.isArray(holdEndTimes)) return null;
  let soonest: number | null = null;
  for (const end of holdEndTimes) {
    if (typeof end === "number" && Number.isFinite(end) && end > now && (soonest === null || end < soonest)) soonest = end;
  }
  return soonest;
}

/** "9:59", "10:00": the time a hold has left, its seconds rounded up, so the last second reads 0:01 and 0:00 never shows. */
function minutesAndSeconds(timeLeftMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(timeLeftMs / 1000));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

/**
 * The hold timer's pill, under the cart button (ENG-691; old Amore's): m:ss to the soonest of the
 * cart's holds still running, once it has `showWithinMs` or less to go. Nothing at 0: the cart's own
 * handling of a hold that ran out takes over, and a later hold still running, if that close, takes its
 * place. Its own component, as `ShowClock`, so each second draws only the pill, never the rest of the
 * header. It counts with the SDK's `useAuctionCountdown`, which counts down to any moment, not only an
 * auction round's close.
 */
function HoldTimer({
  holdEndTimes,
  showWithinMs,
  label,
  fontScaling,
  pillStyle,
  textStyle,
}: {
  holdEndTimes: unknown;
  showWithinMs: number;
  label: string;
  fontScaling: boolean;
  pillStyle: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
}) {
  const soonest = soonestHoldEnd(holdEndTimes, Date.now());
  const timeLeft = useAuctionCountdown(soonest);
  if (soonest === null || timeLeft <= 0 || timeLeft > showWithinMs) return null;
  const time = minutesAndSeconds(timeLeft);
  return (
    <View accessible accessibilityLabel={label.split("{time}").join(time)} style={pillStyle}>
      <Text allowFontScaling={fontScaling} style={textStyle}>
        {time}
      </Text>
    </View>
  );
}

/**
 * How far a button reaches past its edges so it is 44 points to a finger: up and down evenly, and across
 * only half the gap toward a button beside it (two buttons never claim the same spot), the rest on its
 * open side. A button with buttons on both sides gets half of each gap.
 */
function reachOf(width: number, height: number, buttonOnLeft: boolean, buttonOnRight: boolean): Insets {
  const across = Math.max(0, FINGER - width);
  const down = Math.max(0, (FINGER - height) / 2);
  const shared = Math.min(across / 2, GAP / 2);
  if (buttonOnLeft && buttonOnRight) return { top: down, bottom: down, left: shared, right: shared };
  if (buttonOnLeft) return { top: down, bottom: down, left: shared, right: across - shared };
  if (buttonOnRight) return { top: down, bottom: down, left: across - shared, right: shared };
  return { top: down, bottom: down, left: across / 2, right: across / 2 };
}

/** Back's reach: 9 each way around its 26 points. */
const BACK_REACH = reachOf(BACK_SIZE, BACK_SIZE, false, false);
/** Back's reach with a round button right beside it: to the screen's edge on its left (the row's 12), 6 on its right. */
const BACK_REACH_BESIDE_BUTTON: Insets = { ...BACK_REACH, left: 12, right: 6 };

/**
 * The bar over a live show, in one row (the ui-kit's `LiveHeader01`): back, a plain arrow; one pill
 * that says LIVE on its dark half and the clock on its light half; how many are watching; round
 * buttons for sound and picture-in-picture; and, at the right edge, the cart on a light circle with its
 * count.
 *
 * - **LIVE always shows whole.** At 390 points the row fits with about 13 to spare (at the default
 *   sizes, 2026-10-05). Where it can't (a narrower phone, a bigger audience, larger text), the viewer
 *   count moves under the LIVE pill, whole; the clock and the count never shrink, as a cut-off number
 *   reads as another number, and LIVE shortens only when the pill alone is wider than the room left.
 * - **Every button is 44 points to a finger:** each reaches past its
 *   edges inside the row, which is 44 tall, taking only half the gap toward a button beside it.
 *   Picture-in-picture reaches over the free space before the cart; when the row is full (the viewer
 *   count gone under LIVE) there is none, and it is 38 across there.
 * - **Back** shrinks a show that is playing or waiting for its host into the floating bubble, and
 *   closes one that has ended; the screen decides which (`backShrinks` gives it the right name).
 * - **Once the show has ended** the LIVE pill, the clock and the viewer count go: over "The live show
 *   has ended" they'd contradict it.
 * - **The clock is the header's own:** it counts up from `startedAt` a second at a time, and only its
 *   words are drawn again each second (`ShowClock`), never the screen. It stops while it isn't shown.
 * - **Picture-in-picture and the cart** shrink the show into the bubble; the cart then opens the Cart.
 * - **The hold timer** (ENG-691, 2026-10-19; old Amore's): under the cart button, a pill with the time
 *   left on the soonest of the cart's holds (`holdEndTimes`), "9:59", in its last 10 minutes
 *   (`holdTimerMinutes`), counting down a second at a time and gone at 0 (`HoldTimer`). A row of its own
 *   under the buttons, right-aligned under the cart, so the row stays as it is and what is under the
 *   header moves down while the pill shows. It goes with the cart button, and stays once the show has
 *   ended (a hold is the cart's, not the show's). Not a button: the cart beside it is the one control.
 * - Off by default: words beside the back arrow, the LIVE pill's own words on an auction show, square
 *   pills, no dot, and the pills at the right end of the row once every button there is switched off.
 */
export default function LiveHeader01({
  visible = true,
  ended = false,
  startedAt = null,
  viewerCount = null,
  isAuction = false,
  muted = false,
  canMute = true,
  canPip = true,
  backShrinks = false,
  cartCount = 0,
  holdEndTimes = null,
  onBack,
  onToggleMute,
  onPip,
  onCart,
  liveLabel,
  auctionLiveLabel,
  backText,
  thousandsSuffix,
  millionsSuffix,
  shrinkLabel,
  closeLabel,
  muteLabel,
  unmuteLabel,
  pipLabel,
  cartLabel,
  watchingLabel,
  clockLabel,
  holdTimerLabel,
  showLiveBadge = true,
  showLiveDot = true,
  showViewerCount = true,
  showClock = true,
  showMute = true,
  showPip = true,
  showCart = true,
  showHoldTimer = true,
  holdTimerMinutes = DEFAULTS.holdTimerMinutes,
  statusPlacement = "left",
  backIcon = DEFAULTS.backIcon,
  pipIcon,
  cartIcon = DEFAULTS.cartIcon,
  buttonColor,
  iconColor,
  backTextTypography,
  liveColor,
  pillColor,
  pillTextColor,
  clockColor,
  clockTextColor,
  pillTypography,
  pillRadius,
  cartColor,
  cartIconColor,
  badgeColor,
  badgeTextColor,
  holdTimerColor,
  holdTimerTextColor,
  holdTimerTypography,
  buttonSize,
  cartSize,
  spacing,
}: LiveHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible) return null;
  const size = clamp(buttonSize, 26, 40, DEFAULTS.buttonSize);
  const cartDiameter = clamp(cartSize, 30, 48, DEFAULTS.cartSize);
  const chip = { width: size, height: size, borderRadius: size / 2, backgroundColor: getThemeValue(buttonColor, LOOK.seeThrough) };
  const icon = getThemeValue(iconColor, LOOK.onSeeThrough);
  const pillInk = getThemeValue(pillTextColor, LOOK.onSeeThrough);
  const clockInk = getThemeValue(clockTextColor, "colors.onBackground");
  const liveFill = getThemeValue(liveColor, LOOK.liveRed);
  const clockFill = getThemeValue(clockColor, "colors.background");
  const backIconName = ionicon(backIcon) ?? DEFAULTS.backIcon;
  const pipIconName = ionicon(pipIcon);
  const cartIconName = ionicon(cartIcon) ?? DEFAULTS.cartIcon;
  const count = Math.max(0, Math.floor(Number(cartCount) || 0));
  // A label the PM cleared falls back to the default: a button is never unlabelled, or read as ", 2".
  const cartButtonLabel = textOr(cartLabel, DEFAULTS.cartLabel);
  const viewers = !ended && showViewerCount !== false ? knownCount(viewerCount) : null;
  const clockShown = !ended && showClock !== false;
  const liveBadge = !ended && showLiveBadge !== false;
  const statusShown = liveBadge || clockShown || viewers !== null;
  const soundShown = showMute !== false && canMute;
  const pipShown = showPip !== false && canPip;
  // At the right end only while every button there is switched off: by the switches, not by what shows
  // now, so the pills don't move when the show can't be silenced or shrunk for a moment.
  const statusOnTheRight = statusPlacement === "right" && showMute === false && showPip === false && showCart === false;
  const liveWords = (isAuction === true && textOr(auctionLiveLabel, "")) || textOr(liveLabel, DEFAULTS.liveLabel);
  const backWords = textOr(backText, "");
  const pillCorners = { borderRadius: pillRadius == null ? ROUND : clamp(pillRadius, 0, 16, ROUND) };
  // The hold timer hangs under the cart button, so it goes with it.
  const holdTimerShown = showCart !== false && showHoldTimer !== false;

  // Who sits beside whom, for each button's reach. The pills take no touches, so the button after them
  // reaches over them; the cart, past the free space before it, keeps to half a gap on its left.
  const soundReach = reachOf(size, size, false, pipShown);
  const pipReach = reachOf(size, size, soundShown, false);
  const cartReach = reachOf(cartDiameter, cartDiameter, true, false);
  // Back reaches over the pills, or, with a round button right beside it (every pill off), to the
  // screen's edge on its left and 6 on its right, keeping enough room after it for both reaches.
  const buttonBesideBack = !statusShown && (soundShown || pipShown);
  const backReach = buttonBesideBack ? BACK_REACH_BESIDE_BUTTON : BACK_REACH;
  const nextButtonReach = soundShown ? soundReach.left : pipReach.left;
  const backRoom = buttonBesideBack ? Math.max(0, (backReach.right ?? 0) + (nextButtonReach ?? 0) - GAP) : 0;

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backShrinks ? textOr(shrinkLabel, DEFAULTS.shrinkLabel) : textOr(closeLabel, DEFAULTS.closeLabel)}
          hitSlop={backReach}
          onPress={onBack}
          style={({ pressed }) => [styles.back, backWords !== "" && styles.backWithWords, backRoom > 0 && { marginRight: backRoom }, pressed && styles.pressed]}
        >
          <Ionicons name={backIconName} size={BACK_SIZE} color={icon} />
          {backWords ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: icon }, text("body", { size: 14, lineHeight: 21 }, backTextTypography)]}>
              {backWords}
            </Text>
          ) : null}
        </Pressable>

        {/* The show's state. Left out with nothing in it: an ended show, or every pill switched off. */}
        {statusShown ? (
          <View style={[styles.status, statusOnTheRight && styles.statusOnTheRight]}>
            {liveBadge || clockShown ? (
              // One pill: LIVE on its dark half, the clock on its light half.
              <View style={[styles.statusPill, pillCorners, { backgroundColor: clockShown ? clockFill : liveFill }]}>
                {liveBadge ? (
                  <View style={[styles.liveHalf, pillCorners, { backgroundColor: liveFill }]}>
                    {showLiveDot !== false ? <View style={[styles.dot, { backgroundColor: pillInk }]} /> : null}
                    <Text allowFontScaling={fontScaling} {...FITS_ITS_ROOM} style={[styles.shrinks, { color: pillInk }, text("body", { size: 13, weight: "700" }, pillTypography)]}>
                      {liveWords}
                    </Text>
                  </View>
                ) : null}
                {clockShown ? (
                  <ShowClock
                    startedAt={typeof startedAt === "number" ? startedAt : null}
                    label={textOr(clockLabel, DEFAULTS.clockLabel)}
                    fontScaling={fontScaling}
                    style={[styles.clock, { color: clockInk }, text("body", { size: 13, weight: "500" }, pillTypography)]}
                  />
                ) : null}
              </View>
            ) : null}
            {viewers !== null ? (
              <View
                accessible
                accessibilityLabel={textOr(watchingLabel, DEFAULTS.watchingLabel).split("{count}").join(String(viewers))}
                style={[styles.viewers, pillCorners, { backgroundColor: getThemeValue(pillColor, LOOK.seeThrough) }]}
              >
                <Ionicons name="people" size={15} color={pillInk} />
                <Text allowFontScaling={fontScaling} style={[{ color: pillInk }, text("body", { size: 13, weight: "500" }, pillTypography)]}>
                  {shortCount(viewers, textOr(thousandsSuffix, DEFAULTS.thousandsSuffix), textOr(millionsSuffix, DEFAULTS.millionsSuffix))}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {soundShown ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={muted ? textOr(unmuteLabel, DEFAULTS.unmuteLabel) : textOr(muteLabel, DEFAULTS.muteLabel)}
            hitSlop={soundReach}
            onPress={onToggleMute}
            style={({ pressed }) => [styles.centred, chip, pressed && styles.pressed]}
          >
            <Ionicons name={muted ? "volume-mute" : "volume-high"} size={Math.round((size * 16) / 30)} color={icon} />
          </Pressable>
        ) : null}

        {pipShown ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={textOr(pipLabel, DEFAULTS.pipLabel)}
            hitSlop={pipReach}
            onPress={onPip}
            style={({ pressed }) => [styles.centred, chip, pressed && styles.pressed]}
          >
            {pipIconName ? (
              <Ionicons name={pipIconName} size={Math.round((size * 16) / 30)} color={icon} />
            ) : (
              <MaterialIcons name={PIP_MARK} size={Math.round((size * 16) / 30)} color={icon} />
            )}
          </Pressable>
        ) : null}

        {showCart !== false ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `${cartButtonLabel}, ${count}` : cartButtonLabel}
            hitSlop={cartReach}
            onPress={onCart}
            style={({ pressed }) => [
              styles.centred,
              styles.cart,
              { width: cartDiameter, height: cartDiameter, borderRadius: cartDiameter / 2, backgroundColor: getThemeValue(cartColor, "colors.background") },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={cartIconName} size={Math.round((cartDiameter * 19) / 36)} color={getThemeValue(cartIconColor, "colors.onBackground")} />
            {count > 0 ? (
              <View style={[styles.badge, { backgroundColor: getThemeValue(badgeColor, "colors.primary") }]}>
                <Text
                  allowFontScaling={fontScaling}
                  style={[{ color: getThemeValue(badgeTextColor, "colors.onPrimary") }, text("body", { size: 10, weight: "700" })]}
                >
                  {count > 99 ? "99+" : String(count)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>

      {holdTimerShown ? (
        <HoldTimer
          holdEndTimes={holdEndTimes}
          showWithinMs={clamp(holdTimerMinutes, 1, 60, DEFAULTS.holdTimerMinutes) * 60_000}
          label={textOr(holdTimerLabel, DEFAULTS.holdTimerLabel)}
          fontScaling={fontScaling}
          pillStyle={[styles.holdTimer, pillCorners, { minWidth: cartDiameter, backgroundColor: getThemeValue(holdTimerColor, "colors.onBackground") }]}
          textStyle={[styles.holdTimerTime, { color: getThemeValue(holdTimerTextColor, "colors.background") }, text("body", { size: 12, weight: "600" }, holdTimerTypography)]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 44 tall, so every button's reach is inside it (a reach past the parent's edge takes no touches).
  row: { flexDirection: "row", alignItems: "center", gap: GAP, minHeight: FINGER },
  back: { width: BACK_SIZE, height: BACK_SIZE, alignItems: "center", justifyContent: "center" },
  // With words beside the arrow: as wide as both.
  backWithWords: { width: "auto", flexDirection: "row", gap: 2 },
  centred: { alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
  // The pills, on one line: the part of the row that gives way. When the row is too narrow the LIVE pill
  // narrows and its words and clock get smaller (`FITS_ITS_ROOM`); the viewer count stays whole beside it.
  status: { flexDirection: "row", alignItems: "center", columnGap: GAP, flexShrink: 1 },
  // At the row's right end, mirrored: LIVE outermost, the viewer count before it.
  statusOnTheRight: { marginLeft: "auto", flexDirection: "row-reverse" },
  // LIVE shortens only when the pill alone is wider than the room left for it.
  // The pills' corners are `pillRadius` (fully round by default).
  statusPill: { flexDirection: "row", alignItems: "center", flexShrink: 1, maxWidth: "100%" },
  liveHalf: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingLeft: 8, paddingRight: 12, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  shrinks: { flexShrink: 1 },
  // The clock gets smaller rather than wrap or cut (`FITS_ITS_ROOM`), and every digit is the same width
  // where the font has them, so the pill doesn't twitch each second.
  clock: { paddingHorizontal: 8, flexShrink: 1, fontVariant: ["tabular-nums"] },
  viewers: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, flexShrink: 0 },
  // Pushed to the right edge by its own margin, so the row needs no filler before it.
  cart: { marginLeft: "auto" },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  // Under the cart, its right edge on the cart's (old Amore's), and at least as wide as the cart (the
  // tile sets `minWidth`), so a short time sits centred under it. 2 under the row: 6 under the cart at its
  // default size. The pill's corners are `pillRadius`, as the header's other pills.
  holdTimer: { alignSelf: "flex-end", alignItems: "center", marginTop: 2, paddingHorizontal: 6, paddingVertical: 2 },
  // Every digit the same width where the font has them, so the pill doesn't twitch each second.
  holdTimerTime: { fontVariant: ["tabular-nums"] },
});
