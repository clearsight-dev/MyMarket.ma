import { Ionicons } from "@expo/vector-icons";
import { quickBids, winChance } from "@tiledev/sdk-apptile-live-selling";
import { useVariantSelection, type Product } from "@tiledev/sdk-shopify";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, withAlpha } from "@/core/providers";
import type { LiveBidStep } from "./index";

/** The sheets' words: the bar passes them, its DEFAULTS standing in for any the PM cleared. */
export interface BidSheetWords {
  customBidTitle: string;
  skipLabel: string;
  amountPlaceholder: string;
  bidLabel: string;
  customBidLeadingLabel: string;
  overCapLabel: string;
  outbidLabel: string;
  veryHighChanceLabel: string;
  goodChanceLabel: string;
  mediumChanceLabel: string;
  tooLowLabel: string;
  highestBidLabel: string;
  yetToBidLabel: string;
  termsTitle: string;
  /** With the store's name already in it. */
  termsText: string;
  agreeLabel: string;
  unpaidWinsMessage: string;
  checkoutLabel: string;
  continueLabel: string;
  blockedMessage: string;
  checkingAccountMessage: string;
  accountUnknownMessage: string;
  variantTitle: string;
  variantSubtitle: string;
  variantPromptLabel: string;
  confirmVariantLabel: string;
  unavailableLabel: string;
  closeLabel: string;
  termsCloseLabel: string;
}

/** The sheets' buttons, the chosen quick pick and the chosen size (the brand's colour). */
export interface BidSheetLook {
  button: string;
  buttonText: string;
}

interface BidSheetsProps {
  customOpen: boolean;
  step: LiveBidStep | null;
  reduceMotion: boolean;
  nextBid: number;
  highestBid: number;
  msLeft: number;
  /** The bar's clock, as it shows it. */
  clock: string;
  extended: boolean;
  isLeading: boolean;
  ceiling: number | null;
  showStartingBidFirst: boolean;
  showQuickBids: boolean;
  lotProduct: Product | null;
  money: (amount: number) => string;
  words: BidSheetWords;
  look: BidSheetLook;
  onCloseCustom: () => void;
  /** Called once the custom sheet has gone, so a sheet the bid then waits on can open. */
  onCustomBid: (amount: number) => void;
  onAcceptTerms: () => void;
  onChooseVariant: (variantId: string) => void;
  onCloseStep: () => void;
  onSeeWins: () => void;
}

/** On iOS the next sheet can only open once this one has gone; if it never says so, this long. */
const SHEET_CLOSE_WAIT_MS = 500;
/** Long sheets stop short of the status bar. */
const TERMS_MAX_HEIGHT = "82%";
/** Around the rules' ✕, 32 wide: 44 to a finger, as the poll and giveaway sheets' close. */
const CLOSE_REACH = 6;

/**
 * What a shopper typed, as money: digits and one decimal point with at most two places. Anything
 * else is dropped as they type, so "100.005" can't be entered.
 */
export function typedAmount(typed: string): string {
  const digitsAndPoint = typed.replace(/[^0-9.]/g, "");
  const [whole, ...rest] = digitsAndPoint.split(".");
  return rest.length === 0 ? whole : `${whole}.${rest.join("").slice(0, 2)}`;
}

/** Splits a paragraph on its `**bold**` runs, in order. */
function boldRuns(paragraph: string): { words: string; bold: boolean }[] {
  return paragraph
    .split("**")
    .map((words, index) => ({ words, bold: index % 2 === 1 }))
    .filter((run) => run.words.length > 0);
}

/**
 * The bid bar's sheets (the ui-kit's AuctionSheets01), part of LiveBidBar01 (§6.2 rule 13): the custom
 * bid, and the three the SDK's bid gate can wait on: the bidding rules, the unpaid-wins notice and the
 * variant to bid on. One shows at a time; the gate leaves a moment between two.
 */
export function BidSheets(props: BidSheetsProps) {
  const { step, onCloseStep } = props;
  return (
    <>
      <CustomBidSheet {...props} />
      <TermsSheet visible={step === "terms"} {...props} />
      <UnpaidWinsSheet visible={step === "unpaidWins"} {...props} />
      <AccountCheckSheet {...props} />
      {step === "variant" && props.lotProduct ? (
        <VariantSheet {...props} product={props.lotProduct} />
      ) : (
        // No lot to choose from (it left the show): the bid can't go on.
        <EmptyVariantStep visible={step === "variant"} onClose={onCloseStep} />
      )}
    </>
  );
}

/** The step waits on a variant but there is no lot to choose from: nothing to show, so the bid is dropped. */
function EmptyVariantStep({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  useEffect(() => {
    if (visible) onClose();
  }, [visible, onClose]);
  return null;
}

/**
 * A sheet's frame: the dimmed backdrop beside the panel (never around it), and the panel. A tap on the
 * backdrop closes the sheet, but it is no button to a screen reader: each sheet has its own button that
 * closes it (✕, Skip, Continue watching), its one way out (docs/ARCHITECTURE.md §6.2 rule 9).
 */
function SheetFrame({
  visible,
  reduceMotion,
  onClose,
  onDismiss,
  avoidKeyboard,
  children,
  panelStyle,
}: {
  visible: boolean;
  reduceMotion: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  avoidKeyboard?: boolean;
  children: ReactNode;
  panelStyle: StyleProp<ViewStyle>;
}) {
  const { getThemeValue } = useTheme();
  const panel = (
    <View style={styles.root}>
      <Pressable
        testID="bid-sheet-backdrop"
        accessible={false}
        importantForAccessibility="no"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
      />
      <View accessibilityViewIsModal style={[panelStyle, { backgroundColor: getThemeValue("colors.background") }]}>
        {children}
      </View>
    </View>
  );
  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "slide"} statusBarTranslucent onRequestClose={onClose} onDismiss={onDismiss}>
      {/* A Modal is a window of its own, which the app's keyboard handling doesn't reach: `RoomForKeyboard`, below. */}
      {avoidKeyboard ? (
        <RoomForKeyboard>{panel}</RoomForKeyboard>
      ) : (
        panel
      )}
    </Modal>
  );
}

/**
 * The custom bid (CustomBidSheet01): the round's bid and clock in an outlined row, "Place a
 * Custom Bid" with Skip, the amount field and the quick picks, the Bid button, and how good a chance the
 * amount stands. The typed amount and the chosen pick are one value: picking clears the field, typing
 * clears the pick. A new round (the bar closes the sheet when the round ends) starts empty.
 */
function CustomBidSheet({
  customOpen,
  reduceMotion,
  nextBid,
  highestBid,
  msLeft,
  clock,
  extended,
  isLeading,
  ceiling,
  showStartingBidFirst,
  showQuickBids,
  money,
  words,
  look,
  onCloseCustom,
  onCustomBid,
}: BidSheetsProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  /** The next bid when the amount was entered: an amount that beat it then and doesn't now was outbid. */
  const nextBidWhenEntered = useRef(nextBid);

  useEffect(() => {
    if (!customOpen) return;
    setTyped("");
    setPicked(null);
    nextBidWhenEntered.current = nextBid;
    // Only on opening: a bid from someone else mustn't wipe what the shopper is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customOpen]);

  // The bid goes to the screen once this sheet has gone, so a sheet it waits on can open.
  const bidOnceClosed = useRef<number | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendBidOnceClosed = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    const amount = bidOnceClosed.current;
    bidOnceClosed.current = null;
    if (amount !== null) onCustomBid(amount);
  };
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const floor = Math.ceil(nextBid);
  const picks = useMemo(() => {
    // The quick picks (CustomBidSheet01's), the SDK's `quickBids`: the next bid rounded up,
    // plus 5, 20, 60 and 100, none over the ceiling.
    const fresh = quickBids(floor, ceiling);
    // A pick the next bid has since passed stays in the row, where it can be seen.
    return picked === null || fresh.includes(picked) ? fresh : [picked, ...fresh].sort((a, b) => a - b);
  }, [floor, ceiling, picked]);

  const hasAmount = picked !== null || typed.length > 0;
  const amount = picked ?? Number(typed);
  const valid = Number.isFinite(amount) && amount > 0;
  const overCap = valid && ceiling !== null && amount > ceiling;
  // The next bid itself stands, as the slide bids it (fixed 2026-10-08: the sheet wanted more than it, so the
  // slide's own amount couldn't be typed). Outbid: the room moved past an amount that was enough when typed.
  const outbid = hasAmount && valid && !overCap && amount < nextBid && amount >= nextBidWhenEntered.current;
  const canBid = !isLeading && valid && amount >= nextBid && !overCap && msLeft > 0;

  const verdict = (() => {
    if (overCap && ceiling !== null) return `${words.overCapLabel} ${money(ceiling)}`;
    if (outbid) return `${words.outbidLabel} ${money(nextBid)}`;
    // The "chance of winning", the SDK's `winChance`: 50 over (or double) very high, 20 over (or half again) good.
    const chance = winChance(amount, nextBid);
    if (chance === "veryHigh") return words.veryHighChanceLabel;
    if (chance === "good") return words.goodChanceLabel;
    if (chance === "medium") return words.mediumChanceLabel;
    return words.tooLowLabel;
  })();
  const buttonWords = isLeading ? words.customBidLeadingLabel : hasAmount && valid ? `${words.bidLabel} ${money(amount)}` : words.bidLabel;

  const ink = getThemeValue("colors.onBackground");
  const sheetFill = getThemeValue("colors.background");
  const amountShown = highestBid > 0 ? money(highestBid) : showStartingBidFirst && nextBid > 0 ? money(nextBid) : words.yetToBidLabel;

  const bid = () => {
    if (!canBid) return;
    bidOnceClosed.current = amount;
    onCloseCustom();
    // iOS says when the sheet has gone (`onDismiss`); elsewhere it is gone with the next frame.
    if (Platform.OS === "ios") closeTimer.current = setTimeout(sendBidOnceClosed, SHEET_CLOSE_WAIT_MS);
    else sendBidOnceClosed();
  };

  return (
    <SheetFrame
      visible={customOpen}
      reduceMotion={reduceMotion}
      onClose={onCloseCustom}
      onDismiss={sendBidOnceClosed}
      avoidKeyboard
      panelStyle={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
    >
      {/* The round goes on behind the sheet: its bid and clock, on the sheet. */}
      <View style={[styles.infoOnSheet, { borderColor: withAlpha(ink, 0.12) }]}>
        <View style={styles.bidGroup}>
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "500" })]}>
            {words.highestBidLabel}
          </Text>
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 15, weight: "700" })]}>
            {amountShown}
          </Text>
        </View>
        <View style={[styles.chip, { backgroundColor: sheetFill }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "600" })]}>
            {extended ? `+ ${clock}` : clock}
          </Text>
        </View>
      </View>

      <View style={styles.bidHead}>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: ink }, text("heading", { size: 18, weight: "700" })]}>
          {words.customBidTitle}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={words.skipLabel} hitSlop={10} onPress={onCloseCustom} style={({ pressed }) => pressed && styles.pressed}>
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 16, weight: "500" })]}>
            {words.skipLabel}
          </Text>
        </Pressable>
      </View>

      <TextInput
        allowFontScaling={fontScaling}
        value={typed}
        onChangeText={(value) => {
          if (picked !== null) setPicked(null);
          nextBidWhenEntered.current = nextBid;
          setTyped(typedAmount(value));
        }}
        accessibilityLabel={words.customBidTitle}
        placeholder={words.amountPlaceholder}
        placeholderTextColor={ink}
        keyboardType="decimal-pad"
        autoFocus={Platform.OS !== "web"}
        // No returnKeyType: on iOS a "done" key over a decimal pad makes React Native add a stock "Done"
        // toolbar above the keyboard, which broke the sheet (fixed 2026-10-08). The Bid button stays in view.
        onSubmitEditing={bid}
        style={[styles.input, { borderColor: ink, color: ink }, text("body", { size: 18 })]}
      />

      {showQuickBids && picks.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.picks}>
          {picks.map((pick) => {
            const chosen = picked === pick;
            return (
              <Pressable
                key={pick}
                accessibilityRole="button"
                accessibilityLabel={`${words.bidLabel} ${money(pick)}`}
                accessibilityState={{ selected: chosen }}
                onPress={() => {
                  setTyped("");
                  nextBidWhenEntered.current = nextBid;
                  setPicked(pick);
                }}
                style={({ pressed }) => [
                  styles.pick,
                  { backgroundColor: chosen ? look.button : sheetFill, borderColor: chosen ? look.button : ink },
                  pressed && styles.pressed,
                ]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: chosen ? look.buttonText : ink }, text("body", { size: 15, weight: "600" })]}>
                  {money(pick)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonWords}
        accessibilityState={{ disabled: !canBid }}
        disabled={!canBid}
        onPress={bid}
        style={({ pressed }) => [styles.bidButton, { backgroundColor: look.button, opacity: canBid ? 1 : 0.5 }, pressed && canBid && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: look.buttonText }, text("body", { size: 16, weight: "600" })]}>
          {buttonWords}
        </Text>
      </Pressable>

      {hasAmount && !isLeading ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityLiveRegion="polite"
          style={[styles.verdict, { color: canBid ? withAlpha(ink, 0.6) : ink }, text("body", { size: 14 })]}
        >
          {verdict}
        </Text>
      ) : null}
    </SheetFrame>
  );
}

/**
 * The bidding rules (AuctionTermsSheet01), once per phone before the first bid: the title
 * in the store's colour with a ✕ beside it, the rules scrolling under it, "Agree and Continue" pinned
 * below. The ✕ and the backdrop close it without agreeing: agreeing is something the shopper does, never
 * a dismissal read as one. The ✕ is the poll and giveaway sheets' (decided 2026-10-20, Head of
 * Engineering): until then the backdrop was the only way out, which VoiceOver skips, so on an iPhone a
 * screen reader could only agree.
 */
function TermsSheet({ visible, reduceMotion, words, look, onAcceptTerms, onCloseStep }: BidSheetsProps & { visible: boolean }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const ink = getThemeValue("colors.onBackground");
  const paragraphs = words.termsText.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
  return (
    <SheetFrame
      visible={visible}
      reduceMotion={reduceMotion}
      onClose={onCloseStep}
      panelStyle={[styles.sheet, { paddingBottom: insets.bottom + 16, maxHeight: TERMS_MAX_HEIGHT }]}
    >
      <View style={styles.termsTitleRow}>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.centred, { color: look.button }, text("heading", { size: 19, weight: "700" })]}>
          {words.termsTitle}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.termsCloseLabel}
          hitSlop={CLOSE_REACH}
          onPress={onCloseStep}
          style={({ pressed }) => [styles.termsClose, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={18} color="#707070" />
        </Pressable>
      </View>
      <ScrollView style={styles.termsBody} contentContainerStyle={styles.termsBodyContent} showsVerticalScrollIndicator={false}>
        {paragraphs.map((paragraph, index) => (
          <Text key={index} allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 16, lineHeight: 23 })]}>
            {boldRuns(paragraph).map((run, runIndex) => (
              <Text key={runIndex} allowFontScaling={fontScaling} style={run.bold ? styles.bold : undefined}>
                {run.words}
              </Text>
            ))}
          </Text>
        ))}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.agreeLabel}
        onPress={onAcceptTerms}
        style={({ pressed }) => [styles.wideButton, { backgroundColor: look.button }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: look.buttonText }, text("body", { size: 16, weight: "600" })]}>
          {words.agreeLabel}
        </Text>
      </Pressable>
    </SheetFrame>
  );
}

/**
 * Wins from an earlier auction not paid for yet (BiddingBlockedSheet01): the cart in a soft
 * circle, the words, and "Checkout now" (Items You Won) beside "Continue watching". A tap on the
 * backdrop does what "Continue watching" does.
 */
function UnpaidWinsSheet({ visible, reduceMotion, words, look, onSeeWins, onCloseStep }: BidSheetsProps & { visible: boolean }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <SheetFrame
      visible={visible}
      reduceMotion={reduceMotion}
      onClose={onCloseStep}
      panelStyle={[styles.centredSheet, { paddingBottom: insets.bottom + 16 }]}
    >
      <View style={[styles.well, { backgroundColor: withAlpha(look.button, 0.12) }]}>
        <Ionicons name="cart-outline" size={56} color={look.button} />
      </View>
      <Text allowFontScaling={fontScaling} style={[styles.unpaidMessage, { color: getThemeValue("colors.onBackground") }, text("body", { size: 16, lineHeight: 24 })]}>
        {words.unpaidWinsMessage}
      </Text>
      <View style={styles.unpaidActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.checkoutLabel}
          onPress={onSeeWins}
          style={({ pressed }) => [styles.unpaidAction, { backgroundColor: look.button }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.buttonText }, text("body", { size: 16, weight: "600" })]}>
            {words.checkoutLabel}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.continueLabel}
          onPress={onCloseStep}
          style={({ pressed }) => [styles.unpaidAction, styles.outlined, { borderColor: look.button }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.button }, text("body", { size: 16, weight: "600" })]}>
            {words.continueLabel}
          </Text>
        </Pressable>
      </View>
    </SheetFrame>
  );
}

/** The account check's three steps: their icon and words. */
const ACCOUNT_CHECK = {
  blocked: { icon: "ban-outline", words: "blockedMessage" },
  checkingAccount: { icon: "time-outline", words: "checkingAccountMessage" },
  accountUnknown: { icon: "alert-circle-outline", words: "accountUnknownMessage" },
} as const;

/**
 * The account check (sdk-apptile-live-selling 0.16.0): the unpaid-wins sheet's look with its message and
 * Continue watching alone, which drops the bid. While the account is read it waits on its own: the gate
 * goes on to the bid, or to `blocked`, and this sheet follows.
 */
function AccountCheckSheet(props: BidSheetsProps) {
  const { step, reduceMotion, words, look, onCloseStep } = props;
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  // Kept while the sheet closes, so its words don't change on the way out.
  const [shown, setShown] = useState<keyof typeof ACCOUNT_CHECK>("blocked");
  const current = step && step in ACCOUNT_CHECK ? (step as keyof typeof ACCOUNT_CHECK) : null;
  useEffect(() => {
    if (current) setShown(current);
  }, [current]);
  const which = ACCOUNT_CHECK[current ?? shown];
  return (
    <SheetFrame
      visible={current !== null}
      reduceMotion={reduceMotion}
      onClose={onCloseStep}
      panelStyle={[styles.centredSheet, { paddingBottom: insets.bottom + 16 }]}
    >
      <View style={[styles.well, { backgroundColor: withAlpha(look.button, 0.12) }]}>
        <Ionicons name={which.icon} size={56} color={look.button} />
      </View>
      <Text
        allowFontScaling={fontScaling}
        accessibilityLiveRegion="polite"
        style={[styles.unpaidMessage, { color: getThemeValue("colors.onBackground") }, text("body", { size: 16, lineHeight: 24 })]}
      >
        {words[which.words]}
      </Text>
      <View style={styles.unpaidActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.continueLabel}
          onPress={onCloseStep}
          style={({ pressed }) => [styles.unpaidAction, styles.outlined, { borderColor: look.button }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.button }, text("body", { size: 16, weight: "600" })]}>
            {words.continueLabel}
          </Text>
        </Pressable>
      </View>
    </SheetFrame>
  );
}

/**
 * Which variant the bid is for (BidVariantSheet01, with its option chips): the title, why,
 * each option's choices, and "Confirm and bid". Asked once a round (the SDK's bid gate). The shortest
 * sheet: the clock runs behind it. Choices are sdk-shopify's (`useVariantSelection`); a sold-out
 * combination says so and can't be confirmed.
 */
function VariantSheet({ reduceMotion, words, look, product, onChooseVariant, onCloseStep }: BidSheetsProps & { product: Product }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const selection = useVariantSelection(product);
  const ink = getThemeValue("colors.onBackground");
  const sheetFill = getThemeValue("colors.background");
  const chosen = selection.variant;
  const canConfirm = !!chosen && !selection.unavailable;
  return (
    <SheetFrame
      visible
      reduceMotion={reduceMotion}
      onClose={onCloseStep}
      panelStyle={[styles.narrowSheet, { paddingBottom: insets.bottom + 16 }]}
    >
      <View style={styles.variantHeader}>
        <View style={styles.fill}>
          <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: ink }, text("heading", { size: 18, weight: "700" })]}>
            {words.variantTitle}
          </Text>
          <Text allowFontScaling={fontScaling} style={[styles.variantSubtitle, { color: ink }, text("body", { size: 14 })]}>
            {words.variantSubtitle}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={words.closeLabel} hitSlop={10} onPress={onCloseStep}>
          <Ionicons name="close" size={24} color={ink} />
        </Pressable>
      </View>
      <View style={styles.options}>
        {selection.optionStates.map((option) => (
          <View key={option.name} style={styles.option}>
            <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 12 })]}>
              {option.selectedValue ? `${option.name}: ${option.selectedValue}` : words.variantPromptLabel.split("{option}").join(option.name.toLowerCase())}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.values}>
              {option.values.map((value) => (
                <Pressable
                  key={value.value}
                  accessibilityRole="button"
                  accessibilityLabel={`${option.name} ${value.value}`}
                  accessibilityState={{ selected: value.selected }}
                  onPress={() => selection.setOption(option.name, value.value)}
                  style={({ pressed }) => [
                    styles.value,
                    // The chosen size in the brand's colour, as the sheets' buttons and the chosen quick pick
                    // (ENG-974, 2026-10-23: it was the ink, black, unlike the rest of the app).
                    { borderColor: value.selected ? look.button : withAlpha(ink, 0.2), backgroundColor: value.selected ? look.button : "transparent" },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text allowFontScaling={fontScaling} style={[{ color: value.selected ? look.buttonText : ink }, text("body", { size: 12, weight: value.selected ? "600" : "400" })]}>
                    {value.value}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ))}
      </View>
      {!canConfirm ? (
        <Text allowFontScaling={fontScaling} style={[styles.unavailable, { color: ink }, text("body", { size: 14, weight: "500" })]}>
          {words.unavailableLabel}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.confirmVariantLabel}
        accessibilityState={{ disabled: !canConfirm }}
        disabled={!canConfirm}
        onPress={() => {
          if (chosen) onChooseVariant(chosen.id);
        }}
        style={[styles.wideButton, { backgroundColor: look.button }, !canConfirm && styles.disabled]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: look.buttonText }, text("body", { size: 16, weight: "600" })]}>
          {words.confirmVariantLabel}
        </Text>
      </Pressable>
    </SheetFrame>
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
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: "flex-end" },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  centred: { textAlign: "center" },
  bold: { fontWeight: "700" },
  // The sheets: 16 rounded at the top; the custom bid and the rules 20 inside, the variant 16, the notice 24.
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 20, paddingTop: 20 },
  narrowSheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 16, paddingTop: 16 },
  centredSheet: { alignItems: "center", borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 24, paddingTop: 24 },
  // The round's row on the sheet: outlined, 6 rounded.
  infoOnSheet: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  bidGroup: { flex: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
  chip: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
  bidHead: { marginTop: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  input: { marginTop: 14, height: 44, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 0 },
  picks: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12 },
  pick: { borderWidth: 1, borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 8, alignItems: "center", justifyContent: "center" },
  bidButton: { marginTop: 18, height: 46, borderRadius: 9999, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  verdict: { marginTop: 6, textAlign: "center" },
  // The rules' title stays centred, clear of the ✕ at the right of its row (the poll and giveaway sheets' close).
  termsTitleRow: { minHeight: 32, paddingHorizontal: 40, alignItems: "center", justifyContent: "center" },
  termsClose: { position: "absolute", right: 0, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  termsBody: { flexGrow: 0, flexShrink: 1, marginTop: 16 },
  termsBodyContent: { gap: 14, paddingBottom: 4 },
  wideButton: { marginTop: 20, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 9999, alignSelf: "stretch" },
  well: { height: 100, width: 100, alignItems: "center", justifyContent: "center", borderRadius: 9999 },
  unpaidMessage: { marginTop: 20, textAlign: "center" },
  unpaidActions: { marginTop: 24, flexDirection: "row", gap: 6, alignSelf: "stretch" },
  unpaidAction: { flex: 1, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 9999, paddingHorizontal: 8 },
  outlined: { borderWidth: 1 },
  variantHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  variantSubtitle: { marginTop: 4 },
  // The option chips (VariantSwatches01): 16 between options, 10 between a prompt and its row and between chips, 44 tall.
  options: { marginTop: 16, gap: 16 },
  option: { gap: 10 },
  values: { gap: 10, paddingRight: 16 },
  value: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 9999, paddingHorizontal: 14 },
  unavailable: { marginTop: 4 },
});
