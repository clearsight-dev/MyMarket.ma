import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TSpacing, TText } from "@tiledev/types";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastHost, useTheme } from "@/core/providers";

/** The prize on offer, as the sheet shows it. The screen builds it from the giveaway's record and the catalogue. */
export interface LiveGiveawayPrize {
  /** The prize's name on the giveaway ("Flutter Sleeve Tie-Front Blouse"). */
  productName: string;
  /** The one variant given away ("Navy / XL"), or null. */
  variantTitle: string | null;
  /** What it costs in the store, formatted ("$22.00"), struck through beside FREE. Null: not known yet. */
  retailPrice: string | null;
  /** The variant's photo, else the product's, else the giveaway's own thumbnail. */
  imageUrl: string | null;
  /** The product's description from the catalogue, as plain text. Null until the catalogue answers, or none. */
  description: string | null;
}

/** A signed-in shopper's name on their account, as the screen passes it (`accountName`). */
export interface GiveawayNameOnAccount {
  firstName?: string | null;
  lastName?: string | null;
}

export interface LiveGiveawayButton01Props {
  llPath?: string;
  /**
   * The screen shows the nudge now: a giveaway is open and not drawn yet, on a show that is on air.
   * Nothing renders otherwise (the sheet closes with it).
   */
  visible?: boolean;
  /** The prize. Null while the giveaway's record is still on its way: the sheet shows the rest. */
  prize?: LiveGiveawayPrize | null;
  /** Entries so far (the host's count, its multiplier applied). Zero is a real state. */
  entryCount?: number;
  /** This shopper has entered: the sheet says so in place of the button. */
  entered?: boolean;
  /** The entry is on its way: the button gives way to a spinner. */
  entering?: boolean;
  /**
   * Entering needs a signed-in shopper and this one isn't: Enter closes the sheet, then asks the screen
   * to sign them in (`onSignInToEnter`).
   */
  signInToEnter?: boolean;
  /** A signed-in shopper's name is still loading: Enter waits for it, so the entry carries a name. */
  waitingForName?: boolean;
  /** The room has no name for this signed-in shopper: the sheet asks for one ("Entering As:") above Enter. */
  askForName?: boolean;
  /**
   * The shopper's account has no first name: "Entering As:" asks for a first and a last name (the last
   * optional), starting from these, and Enter puts them on the account and then enters
   * (`onEnterWithAccountName`). Null or unset: one name, kept on the phone (`onEnter`).
   */
  accountName?: GiveawayNameOnAccount | null;
  /** The name didn't go on the account: the sheet says so over the button, which can be tried again. */
  nameSaveFailed?: boolean;
  /** The longest name the room takes (the SDK's `MAX_VIEWER_NAME`). */
  nameMaxLength?: number;
  /** The last entry didn't go through: the sheet says so over the button, which can be tried again. */
  entryFailed?: boolean;
  /** The entry sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  sheetVisible?: boolean;
  /** The nudge: the screen opens the sheet. */
  onOpenSheet?: () => void;
  /** The sheet's close button, a tap on its backdrop, Android's back button, or Enter while signed out. */
  onCloseSheet?: () => void;
  /** Enter, signed in. With "Entering As:" it carries the name typed, trimmed. */
  onEnter?: (name?: string) => void;
  /** Enter, with "Entering As:" asking for the account's name: the first name (never empty) and the last (maybe empty), trimmed. */
  onEnterWithAccountName?: (firstName: string, lastName: string) => void;
  /**
   * False for a name nobody watching may use (the show's team's: Host, Moderator, or the app's list).
   * "Entering As:" says so as it is typed, and Enter stays off. Unset: every name is allowed.
   */
  isNameAllowed?: (name: string) => boolean;
  /** Enter while signed out, once the sheet has gone (a sign-in can't open over it): the screen signs the shopper in. */
  onSignInToEnter?: () => void;

  /** The nudge's word. */
  nudgeLabel?: TText;
  /** After the count, on the nudge and in the sheet. */
  entriesLabel?: TText;
  sheetTitle?: TText;
  subtitle?: TText;
  priceLabel?: TText;
  freeLabel?: TText;
  /** Before the variant on offer. */
  variantLabel?: TText;
  descriptionTitle?: TText;
  enterLabel?: TText;
  /** In place of the button once entered. */
  enteredMessage?: TText;
  /** Over the name field, when the room has no name for the shopper. */
  nameTitle?: TText;
  namePlaceholder?: TText;
  /** "Entering As:" for the account's name: its two fields. */
  firstNamePlaceholder?: TText;
  lastNamePlaceholder?: TText;
  /** Over the button when the name didn't go on the account. */
  nameSaveFailedMessage?: TText;
  /** Over the button when an entry didn't go through. */
  entryFailedMessage?: TText;
  /** Under "Entering As:", when the name typed is one the show's team goes by. */
  nameNotAllowedMessage?: TText;
  /** For screen readers: the nudge. `{label}` and `{count}` become its word and the entries. */
  nudgeAccessibilityLabel?: TText;
  /** For screen readers: the sheet's close button. */
  closeLabel?: TText;
  /** For screen readers: the spinner while the entry is on its way. */
  enteringLabel?: TText;

  /** The prize's description, under it. */
  showDescription?: TBoolean;

  /** The nudge's fill. Default: the theme's primary. */
  nudgeColor?: TColor;
  /** The nudge's words and icon. Default: the theme's onPrimary. */
  nudgeTextColor?: TColor;
  /** Default: the theme's background. */
  sheetColor?: TColor;
  /** The sheet's words. Default: the theme's onBackground. */
  textColor?: TColor;
  /** The "Entering As:" field's placeholder. Default: grey, #707070. */
  placeholderColor?: TColor;
  /**
   * The messages under the sheet: an entry that didn't go through, a name not saved, a name kept for the
   * show's team. Default: red, #B3261E.
   */
  errorColor?: TColor;
  /** The gifts beside the title, the Enter button and the "entered" message. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Enter button's word. Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** The panel behind the price and FREE. Default: soft grey, #F1F1F1. */
  priceRowColor?: TColor;
  /** Padding and margin around the nudge. Default: 10 above, flush with the screen's left edge. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The giveaway's words (the `live.giveaway.*` keys and the ui-kit's GiveawayNudge01 and
  // GiveawaySheet01; "Entering As:" is the name sheet's title when Enter raises it).
  nudgeLabel: "GIVEAWAY",
  entriesLabel: "Entries",
  sheetTitle: "Giveaway",
  subtitle: "Join now for your chance to win big!",
  priceLabel: "Price:",
  freeLabel: "FREE",
  variantLabel: "Winning:",
  descriptionTitle: "About this prize",
  enterLabel: "Enter Giveaway",
  enteredMessage: "You're officially part of the giveaway, good luck!",
  nameTitle: "Entering As:",
  namePlaceholder: "Enter your name",
  firstNamePlaceholder: "First name",
  lastNamePlaceholder: "Last name",
  nameSaveFailedMessage: "Couldn't save your name. Try again.",
  // New: without it, a failed entry said nothing and Enter read as a dead button.
  entryFailedMessage: "Couldn't enter the giveaway. Try again.",
  nameNotAllowedMessage: "That name is kept for the show's team. Choose another.",
  nudgeAccessibilityLabel: "{label}, {count} entries",
  closeLabel: "Close",
  enteringLabel: "Entering the giveaway",
};

/** The nudge's place: under the product card, against the screen's left edge. */
const SPACING: TSpacing = { marginTop: 10 };
/** The prize's photo, beside the details: portrait, as clothing photos are. */
const PHOTO_WIDTH = 108;
const PHOTO_HEIGHT = 135;
/** The SDK's `MAX_VIEWER_NAME`, used when the screen doesn't pass it. */
const NAME_MAX_LENGTH = 24;
/** On iOS a sign-in can only open once the sheet has gone; if it never says so, this long. */
const SHEET_CLOSE_WAIT_MS = 500;
/** The sheet's close button: 32, reaching 6 more each way, so 44 to a finger. */
const CLOSE_REACH = 6;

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

/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);
/** A count the SDK gave, as a whole number of 0 or more ("12" too). */
const wholeCount = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * A giveaway on a live show (the ui-kit's `GiveawayNudge01` and `GiveawaySheet01`, as one tile): the
 * pill against the screen's left edge while the host runs a giveaway, with the count of entries, and
 * its entry sheet (part of this tile, §6.2 rule 13): the prize's photo, name, variant and price struck
 * through beside FREE, its description, the entries, and Enter Giveaway.
 *
 * - **The pill slides in once** from the edge, and then holds still while the count changes; with
 *   reduce motion on it is simply there.
 * - **Entering needs a signed-in shopper:** signed out, Enter closes the sheet and hands over to the
 *   screen's sign-in only once the sheet has gone (ENG-583: a sign-in can't open over a sheet still
 *   on screen). The screen reopens the sheet afterwards.
 * - **The entry carries a name:** while a signed-in shopper's name loads, Enter waits; when the room
 *   has none, the sheet asks for one ("Entering As:") and Enter carries it. When their account has no
 *   first name (ENG-686), it asks for a first and a last name, and Enter puts them on the account
 *   before entering; one that didn't go on says so, and Enter can be tried again.
 *   A name the show's team goes by (`isNameAllowed`) is refused as it is typed, with the reason, and
 *   Enter stays off.
 * - Once entered, the button gives way to "You're officially part of the giveaway, good luck!"; an
 *   entry that didn't go through says so, read out, and Enter can be tried again.
 * - The sheet has a close button beside the title (it is modal to a screen reader), the spinner sits
 *   beside the button rather than inside it, and an entry count that arrives as words still shows.
 */
/** The slide (friction 8, tension 60) settles in about a second; past this the pill is put in place regardless (SUP-1023). */
export const SETTLE_FALLBACK_MS = 2000;

export default function LiveGiveawayButton01({
  visible = true,
  prize = null,
  entryCount = 0,
  entered = false,
  entering = false,
  signInToEnter = false,
  waitingForName = false,
  askForName = false,
  accountName = null,
  nameSaveFailed = false,
  nameMaxLength = NAME_MAX_LENGTH,
  entryFailed = false,
  sheetVisible = false,
  onOpenSheet,
  onCloseSheet,
  onEnter,
  onEnterWithAccountName,
  isNameAllowed,
  onSignInToEnter,
  nudgeLabel = DEFAULTS.nudgeLabel,
  entriesLabel = DEFAULTS.entriesLabel,
  sheetTitle = DEFAULTS.sheetTitle,
  subtitle = DEFAULTS.subtitle,
  priceLabel = DEFAULTS.priceLabel,
  freeLabel = DEFAULTS.freeLabel,
  variantLabel = DEFAULTS.variantLabel,
  descriptionTitle = DEFAULTS.descriptionTitle,
  enterLabel = DEFAULTS.enterLabel,
  enteredMessage = DEFAULTS.enteredMessage,
  nameTitle = DEFAULTS.nameTitle,
  namePlaceholder = DEFAULTS.namePlaceholder,
  firstNamePlaceholder = DEFAULTS.firstNamePlaceholder,
  lastNamePlaceholder = DEFAULTS.lastNamePlaceholder,
  nameSaveFailedMessage = DEFAULTS.nameSaveFailedMessage,
  entryFailedMessage = DEFAULTS.entryFailedMessage,
  nameNotAllowedMessage = DEFAULTS.nameNotAllowedMessage,
  nudgeAccessibilityLabel = DEFAULTS.nudgeAccessibilityLabel,
  closeLabel = DEFAULTS.closeLabel,
  enteringLabel = DEFAULTS.enteringLabel,
  showDescription = true,
  nudgeColor,
  nudgeTextColor,
  sheetColor,
  textColor,
  placeholderColor,
  errorColor,
  accentColor,
  buttonTextColor,
  priceRowColor,
  spacing,
}: LiveGiveawayButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  // ─── The pill slides in once per giveaway ──────────────────────────────────────────────────────
  // From just past the screen's left edge. The tile stays on the screen between giveaways, so the
  // next one slides in again; a count changing never restarts it.
  //
  // SUP-1023 / ENG-1072: once in place, the pill is drawn with no slide offset at all. On Android the
  // pill was seen mostly off the left edge seconds after the shopper closed its sheet, and stayed there for
  // six minutes (LogRocket); a native-driven offset showing a mid-slide value is the likely cause (not
  // reproduced). If the slide's end never reaches JS, SETTLE_FALLBACK_MS puts the pill in place anyway.
  const slide = useRef(new Animated.Value(-Dimensions.get("window").width)).current;
  const slidIn = useRef(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!visible) {
      slidIn.current = false;
      setSettled(false);
      slide.setValue(-Dimensions.get("window").width);
      return;
    }
    if (slidIn.current) return;
    slidIn.current = true;
    if (reduceMotion) {
      slide.setValue(0);
      setSettled(true);
      return;
    }
    const spring = Animated.spring(slide, { toValue: 0, friction: 8, tension: 60, useNativeDriver: Platform.OS !== "web" });
    spring.start(() => setSettled(true));
    const fallback = setTimeout(() => setSettled(true), SETTLE_FALLBACK_MS);
    // Stopped part way (reduce motion turned on, the tile leaving): the pill is put in its place.
    return () => {
      clearTimeout(fallback);
      spring.stop();
      slide.setValue(0);
      setSettled(true);
    };
  }, [visible, reduceMotion, slide]);

  // ─── The name typed for "Entering As:" ─────────────────────────────────────────────────────────
  const [typedName, setTypedName] = useState("");
  const [typedFirstName, setTypedFirstName] = useState("");
  const [typedLastName, setTypedLastName] = useState("");
  const lastNameField = useRef<TextInputInstance>(null);
  // At every opening: empty for one name (a name abandoned last time shouldn't be sitting there); the
  // account's own for its name (a last name already there needn't be typed again).
  const startingFirstName = typeof accountName?.firstName === "string" ? accountName.firstName.trim() : "";
  const startingLastName = typeof accountName?.lastName === "string" ? accountName.lastName.trim() : "";
  useEffect(() => {
    if (!sheetVisible) return;
    setTypedName("");
    setTypedFirstName(startingFirstName);
    setTypedLastName(startingLastName);
  }, [sheetVisible, startingFirstName, startingLastName]);

  // ─── Signing in once the sheet has gone ────────────────────────────────────────────────────────
  const afterClose = useRef<(() => void) | null>(null);
  const closeWait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runAfterClose = useCallback(() => {
    if (closeWait.current) clearTimeout(closeWait.current);
    closeWait.current = null;
    const action = afterClose.current;
    afterClose.current = null;
    action?.();
  }, []);
  const latest = useRef({ onCloseSheet, onSignInToEnter });
  latest.current = { onCloseSheet, onSignInToEnter };
  const closeThenSignIn = useCallback(() => {
    afterClose.current = () => latest.current.onSignInToEnter?.();
    latest.current.onCloseSheet?.();
    // iOS says when the sheet has gone (`onDismiss`); elsewhere it is gone with the next frame.
    if (Platform.OS === "ios") closeWait.current = setTimeout(runAfterClose, SHEET_CLOSE_WAIT_MS);
    else runAfterClose();
  }, [runAfterClose]);
  useEffect(
    () => () => {
      if (closeWait.current) clearTimeout(closeWait.current);
    },
    [],
  );

  // ─── An entry that didn't go through is read out ───────────────────────────────────────────────
  // Android reads it through its live region; iOS has no live regions, and React Native gives the
  // alert role no meaning there, so VoiceOver is told directly.
  const failedWords = wordsOr(entryFailedMessage, DEFAULTS.entryFailedMessage);
  const failureShown = visible && sheetVisible && entryFailed && !entered && !entering;
  useEffect(() => {
    if (failureShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(failedWords);
  }, [failureShown, failedWords]);
  const notSavedWords = wordsOr(nameSaveFailedMessage, DEFAULTS.nameSaveFailedMessage);
  const nameNotSavedShown = visible && sheetVisible && nameSaveFailed && !entered && !entering;
  useEffect(() => {
    if (nameNotSavedShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(notSavedWords);
  }, [nameNotSavedShown, notSavedWords]);

  // ─── A name the show's team goes by is refused as it is typed, read out the same way ───────────
  const notAllowedWords = wordsOr(nameNotAllowedMessage, DEFAULTS.nameNotAllowedMessage);
  const asking = visible && sheetVisible && askForName && !signInToEnter && !entered;
  // Signed in with no first name on the account: its two fields in place of the one.
  const forAccount = askForName && !signInToEnter && !!accountName && typeof accountName === "object";
  // The whole name as the room would show it: one field's, or the account's first and last.
  const nameTyped = forAccount ? [typedFirstName.trim(), typedLastName.trim()].filter(Boolean).join(" ") : typedName.trim();
  const nameNotAllowed = asking && nameTyped.length > 0 && typeof isNameAllowed === "function" && !isNameAllowed(nameTyped);
  useEffect(() => {
    if (nameNotAllowed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(notAllowedWords);
  }, [nameNotAllowed, notAllowedWords]);

  if (!visible) return null;

  const label = wordsOr(nudgeLabel, DEFAULTS.nudgeLabel);
  const entries = wordsOr(entriesLabel, DEFAULTS.entriesLabel);
  const count = wholeCount(entryCount);
  const onNudge = getThemeValue(nudgeTextColor, "colors.onPrimary");
  const ink = getThemeValue(textColor, "colors.onBackground");
  const accent = getThemeValue(accentColor, "colors.primary");
  const onButton = getThemeValue(buttonTextColor, "colors.onPrimary");
  const placeholderInk = getThemeValue(placeholderColor, "#707070");
  const errorInk = getThemeValue(errorColor, "#B3261E");
  const close = wordsOr(closeLabel, DEFAULTS.closeLabel);
  const nameReady = (forAccount ? typedFirstName : typedName).trim().length > 0 && !nameNotAllowed;
  const canEnter = !waitingForName && (!askForName || signInToEnter || nameReady);
  const enter = () => {
    if (!canEnter) return;
    if (signInToEnter) closeThenSignIn();
    else if (forAccount) onEnterWithAccountName?.(typedFirstName.trim(), typedLastName.trim());
    else onEnter?.(askForName ? typedName.trim() : undefined);
  };
  const description = typeof prize?.description === "string" ? prize.description.trim() : "";
  const nameLimit = Math.max(1, Math.round(Number(nameMaxLength) || NAME_MAX_LENGTH));
  const nameFieldStyle = [styles.nameField, { borderColor: "#E2E2E2", color: ink }, text("body", { size: 16 })];

  return (
    <View style={[styles.root, spacingStyle(spacing, SPACING)]}>
      <Animated.View style={settled ? undefined : { transform: [{ translateX: slide }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={fill(wordsOr(nudgeAccessibilityLabel, DEFAULTS.nudgeAccessibilityLabel), { label, count: String(count) })}
          onPress={onOpenSheet}
          style={({ pressed }) => [styles.nudge, { backgroundColor: getThemeValue(nudgeColor, "colors.primary") }, pressed && styles.nudgePressed]}
        >
          <Ionicons name="gift-outline" size={22} color={onNudge} />
          <View>
            <Text allowFontScaling={fontScaling} style={[{ color: onNudge }, text("body", { size: 12, weight: "700" })]}>
              {label}
            </Text>
            <View style={styles.countRow}>
              <Text allowFontScaling={fontScaling} style={[{ color: onNudge }, text("body", { size: 12, weight: "700" })]}>
                {count}
              </Text>
              <Text allowFontScaling={fontScaling} style={[{ color: onNudge }, text("body", { size: 10, weight: "600" })]}>
                {entries}
              </Text>
            </View>
          </View>
        </Pressable>
      </Animated.View>

      <Modal
        visible={sheetVisible}
        transparent
        animationType={reduceMotion ? "none" : "slide"}
        onRequestClose={() => onCloseSheet?.()}
        onDismiss={runAfterClose}
        statusBarTranslucent
      >
        {/* A Modal is a window of its own, which the app's keyboard handling doesn't reach: this lifts the
            sheet above the keyboard when "Entering As:" asks for a name (`RoomForKeyboard`, below). */}
        <RoomForKeyboard>
          <View style={styles.sheetRoot}>
            {/* The backdrop is beside the sheet, never around it, so each control stays reachable. A tap on
                it closes the sheet, but it is no button to a screen reader: the sheet's ✕ is its one Close
                (docs/ARCHITECTURE.md §6.2 rule 9). */}
            <Pressable
              testID="giveaway-sheet-backdrop"
              accessible={false}
              importantForAccessibility="no"
              onPress={onCloseSheet}
              style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
            />
            <View
              accessibilityViewIsModal
              style={[styles.sheet, { backgroundColor: getThemeValue(sheetColor, "colors.background"), paddingBottom: insets.bottom }]}
            >
              <View style={styles.titleRow}>
                <Ionicons name="gift" size={20} color={accent} />
                <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.title, { color: ink }, text("heading", { size: 16, weight: "700" })]}>
                  {wordsOr(sheetTitle, DEFAULTS.sheetTitle)}
                </Text>
                <Ionicons name="gift" size={20} color={accent} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={close}
                hitSlop={CLOSE_REACH}
                onPress={onCloseSheet}
                style={({ pressed }) => [styles.close, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={18} color="#707070" />
              </Pressable>
              <Text allowFontScaling={fontScaling} style={[styles.subtitle, { color: ink }, text("body", { size: 13 })]}>
                {wordsOr(subtitle, DEFAULTS.subtitle)}
              </Text>

              {/* The details scroll; the entries and the button below them stay put, so a long
                  description never pushes Enter off the screen. */}
              <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
                {prize ? (
                  <View style={styles.prize}>
                    <View style={[styles.photo, { backgroundColor: getThemeValue(sheetColor, "colors.background") }]}>
                      {prize.imageUrl ? <Image source={{ uri: prize.imageUrl }} style={styles.photoImage} resizeMode="cover" transition={0} /> : null}
                    </View>
                    <View style={styles.prizeWords}>
                      <Text allowFontScaling={fontScaling} numberOfLines={3} style={[{ color: ink }, text("body", { size: 16, weight: "700", lineHeight: 21 })]}>
                        {prize.productName}
                      </Text>
                      {prize.variantTitle ? (
                        <View style={styles.variantRow}>
                          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13 })]}>
                            {wordsOr(variantLabel, DEFAULTS.variantLabel)}
                          </Text>
                          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, weight: "600" })]}>
                            {prize.variantTitle}
                          </Text>
                        </View>
                      ) : null}
                      {/* The store's price struck through beside FREE: together they are the point. */}
                      <View style={[styles.priceRow, { backgroundColor: getThemeValue(priceRowColor, "#F1F1F1") }]}>
                        <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 12 })]}>
                          {wordsOr(priceLabel, DEFAULTS.priceLabel)}
                        </Text>
                        {prize.retailPrice ? (
                          <Text allowFontScaling={fontScaling} style={[styles.strike, { color: ink }, text("body", { size: 13 })]}>
                            {prize.retailPrice}
                          </Text>
                        ) : null}
                        <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 15, weight: "700" })]}>
                          {wordsOr(freeLabel, DEFAULTS.freeLabel)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : null}
                {/* Only once the catalogue has answered, and only with words: a heading over nothing reads as a failed load. */}
                {showDescription !== false && description ? (
                  <View style={styles.description}>
                    <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: ink }, text("body", { size: 14, weight: "700" })]}>
                      {wordsOr(descriptionTitle, DEFAULTS.descriptionTitle)}
                    </Text>
                    <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, lineHeight: 20 })]}>
                      {description}
                    </Text>
                  </View>
                ) : null}
              </ScrollView>

              <View style={styles.entriesRow}>
                <Ionicons name="people-outline" size={16} color={ink} />
                <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "600" })]}>
                  {count}
                </Text>
                <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13 })]}>
                  {entries}
                </Text>
              </View>

              {entered ? (
                <Text allowFontScaling={fontScaling} style={[styles.enteredMessage, { color: accent }, text("body", { size: 14, weight: "600" })]}>
                  {wordsOr(enteredMessage, DEFAULTS.enteredMessage)}
                </Text>
              ) : (
                <View style={styles.action}>
                  {askForName && !signInToEnter ? (
                    <View style={styles.nameBlock}>
                      <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, weight: "700" })]}>
                        {wordsOr(nameTitle, DEFAULTS.nameTitle)}
                      </Text>
                      {forAccount ? (
                        <>
                          <TextInput
                            allowFontScaling={fontScaling}
                            value={typedFirstName}
                            onChangeText={setTypedFirstName}
                            placeholder={wordsOr(firstNamePlaceholder, DEFAULTS.firstNamePlaceholder)}
                            placeholderTextColor={placeholderInk}
                            accessibilityLabel={wordsOr(firstNamePlaceholder, DEFAULTS.firstNamePlaceholder)}
                            autoCapitalize="words"
                            autoCorrect={false}
                            autoComplete="given-name"
                            textContentType="givenName"
                            editable={!entering}
                            maxLength={nameLimit}
                            // Not Enter: the last name is below, and entering from here would skip it.
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() => lastNameField.current?.focus()}
                            style={nameFieldStyle}
                          />
                          <TextInput
                            allowFontScaling={fontScaling}
                            ref={lastNameField}
                            value={typedLastName}
                            onChangeText={setTypedLastName}
                            placeholder={wordsOr(lastNamePlaceholder, DEFAULTS.lastNamePlaceholder)}
                            placeholderTextColor={placeholderInk}
                            accessibilityLabel={wordsOr(lastNamePlaceholder, DEFAULTS.lastNamePlaceholder)}
                            autoCapitalize="words"
                            autoCorrect={false}
                            autoComplete="family-name"
                            textContentType="familyName"
                            editable={!entering}
                            maxLength={nameLimit}
                            returnKeyType="done"
                            onSubmitEditing={enter}
                            style={nameFieldStyle}
                          />
                        </>
                      ) : (
                        <TextInput
                          allowFontScaling={fontScaling}
                          value={typedName}
                          onChangeText={setTypedName}
                          placeholder={wordsOr(namePlaceholder, DEFAULTS.namePlaceholder)}
                          placeholderTextColor={placeholderInk}
                          accessibilityLabel={wordsOr(namePlaceholder, DEFAULTS.namePlaceholder)}
                          autoCapitalize="words"
                          autoCorrect={false}
                          editable={!entering}
                          maxLength={nameLimit}
                          returnKeyType="done"
                          onSubmitEditing={enter}
                          style={nameFieldStyle}
                        />
                      )}
                      {nameNotAllowed ? (
                        <Text
                          allowFontScaling={fontScaling}
                          accessibilityRole="alert"
                          accessibilityLiveRegion="polite"
                          style={[{ color: errorInk }, text("body", { size: 13 })]}
                        >
                          {notAllowedWords}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {nameNotSavedShown ? (
                    <Text
                      allowFontScaling={fontScaling}
                      accessibilityRole="alert"
                      accessibilityLiveRegion="polite"
                      style={[styles.failed, { color: errorInk }, text("body", { size: 13 })]}
                    >
                      {notSavedWords}
                    </Text>
                  ) : null}
                  {failureShown ? (
                    <Text
                      allowFontScaling={fontScaling}
                      accessibilityRole="alert"
                      accessibilityLiveRegion="polite"
                      style={[styles.failed, { color: errorInk }, text("body", { size: 13 })]}
                    >
                      {failedWords}
                    </Text>
                  ) : null}
                  {/* While the entry is on its way the button gives way to its spinner: a spinner inside a
                      button would be a control inside a control, which a screen reader reads as one. */}
                  {entering ? (
                    <View style={[styles.enterButton, { backgroundColor: accent }]}>
                      <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={wordsOr(enteringLabel, DEFAULTS.enteringLabel)} color={onButton} />
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={wordsOr(enterLabel, DEFAULTS.enterLabel)}
                      accessibilityState={{ disabled: !canEnter }}
                      disabled={!canEnter}
                      onPress={enter}
                      style={({ pressed }) => [styles.enterButton, { backgroundColor: accent, opacity: canEnter ? (pressed ? 0.85 : 1) : 0.4 }]}
                    >
                      <Text allowFontScaling={fontScaling} style={[{ color: onButton }, text("body", { size: 15, weight: "600" })]}>
                        {wordsOr(enterLabel, DEFAULTS.enterLabel)}
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          </View>
        </RoomForKeyboard>
        {/* The sheet's own toast surface: a Modal draws above the app's. */}
        <ToastHost />
      </Modal>
    </View>
  );
}

/**
 * Room for the keyboard under a sheet in a Modal (ENG-942, decided 2026-10-22, Head of Engineering: "fix
 * inside each tile"; the same lines are in every tile with such a sheet). iOS keeps React Native's
 * KeyboardAvoidingView. On Android it left the sheet short of the screen's foot once the keyboard had
 * closed, a see-through gap over the screen behind (React Native 0.81 reports the keyboard going with the
 * visible area's height, not the screen's), so there the sheet is padded by what the keyboard covers,
 * from React Native's keyboard events (a Modal is a window Reanimated's keyboard watcher doesn't see), and
 * by nothing once it has closed. Android's height leaves out the navigation bar under the keyboard, so the
 * bottom safe area is added back (docs/00-platform-context.md, "Three layout and keyboard traps").
 */
function RoomForKeyboard({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(() =>
    Platform.OS === "android" && Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0,
  );
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", (event) => setAndroidKeyboardHeight(event.endCoordinates.height));
    const gone = Keyboard.addListener("keyboardDidHide", () => setAndroidKeyboardHeight(0));
    return () => {
      shown.remove();
      gone.remove();
    };
  }, []);
  if (Platform.OS !== "android") {
    return (
      <KeyboardAvoidingView testID="keyboard-room" behavior="padding" style={styles.fill}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  const keyboardRoom = androidKeyboardHeight > 0 ? androidKeyboardHeight + insets.bottom : 0;
  return (
    <View testID="keyboard-room" style={[styles.fill, { paddingBottom: keyboardRoom }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: "flex-start" },
  // The pill: square on the left, against the edge it slid in from, rounded on the right; more
  // room on the left, the only gap between the screen's edge and the icon.
  nudge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 10,
  },
  nudgePressed: { opacity: 0.9 },
  countRow: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  fill: { flex: 1 },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  // The sheet: 16 corners, 18 above the title, at most 82% of the screen, the details scrolling inside.
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 18, maxHeight: "82%" },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  title: { letterSpacing: 0.5 },
  close: { position: "absolute", top: 12, right: 16, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  subtitle: { marginTop: 4, textAlign: "center", paddingHorizontal: 56 },
  scroll: { flexShrink: 1 },
  scrollBody: { paddingHorizontal: 18, paddingTop: 16, gap: 12 },
  prize: { flexDirection: "row", gap: 14 },
  photo: { width: PHOTO_WIDTH, height: PHOTO_HEIGHT, flexShrink: 0, overflow: "hidden", borderRadius: 10 },
  photoImage: { width: "100%", height: "100%" },
  prizeWords: { flex: 1, gap: 8 },
  variantRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  strike: { textDecorationLine: "line-through" },
  description: { gap: 8, paddingTop: 4 },
  entriesRow: { marginTop: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  action: { marginTop: 14, marginBottom: 16, marginHorizontal: 18, gap: 10 },
  nameBlock: { gap: 8 },
  nameField: { height: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 0 },
  failed: { textAlign: "center" },
  enterButton: { height: 48, alignItems: "center", justifyContent: "center", borderRadius: 9999 },
  enteredMessage: { marginHorizontal: 24, marginTop: 14, marginBottom: 20, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
