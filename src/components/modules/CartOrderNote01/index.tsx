import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface CartOrderNote01Props {
  llPath?: string;
  /** The PM turned the note off, or the cart is empty. Nothing renders. */
  hidden?: boolean;
  /** The note the cart carries now; null or empty when it has none. A change from elsewhere replaces what's shown. */
  note?: string | null;
  /**
   * Writes the note to the cart: trimmed, and null when it was emptied. Resolves true once it landed,
   * false when it didn't (the card says so and keeps what was written, so the next try sends it again).
   * Called when the field loses focus and on Done, never per keystroke, and only when the note changed.
   */
  onSave?: (note: string | null) => Promise<boolean>;
  /**
   * Hears the note's field open and close: true while the shopper is writing the note. The Cart keeps
   * room for the keyboard only then (ENG-981, ENG-969 #5).
   */
  onEditingChange?: (editing: boolean) => void;

  title?: TText;
  /** The button while the cart has no note. */
  addLabel?: TText;
  /** The button once it has one. */
  editLabel?: TText;
  /** In the empty field. */
  placeholder?: TText;
  /** Closes the field, saving the note. */
  doneLabel?: TText;
  /** Under the field once the note has been saved. */
  savedLabel?: TText;
  /** Shown when the note couldn't be saved. */
  saveErrorText?: TText;
  /** For screen readers: the spinner while the note saves. */
  savingLabel?: TText;
  /** Under the field. `{count}` becomes how many characters, `{max}` the most allowed. */
  counterLabel?: TText;

  /** An Ionicons name, before the title. An unknown name falls back to the default. */
  icon?: TText;
  /** The longest note, 50–500 characters. */
  maxLength?: TNumber;
  /** The character count under the field. */
  showCounter?: TBoolean;
  /** The card's fill. Default: soft grey, #F1F1F1. */
  backgroundColor?: TColor;
  /** The card's and the field's outline. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** The card's corner radius, 0–24. */
  borderRadius?: TNumber;
  /** The title, its icon and the note typed. Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The note's preview, "Saved" and the count. Default: grey, #707070. */
  detailsColor?: TColor;
  /**
   * The empty field's placeholder. Default: grey, #707070, the details' (4.1:1 on the card's fill). The
   * control grey (#D4D4D4) was 1.3:1, too faint to read (ENG-952, 2026-10-22).
   */
  placeholderColor?: TColor;
  /** Add, Edit, Done and the spinner. Default: the theme's primary. */
  accentColor?: TColor;
  /** The message when the note couldn't be saved. Default: red, #B3261E. */
  errorColor?: TColor;
  /** Padding and margin of the card. Default: 14 inside; 16 above and at the sides, 8 below. */
  spacing?: TSpacing;
}

/** Production's words (CartOrderNote01, and the Cart screen's toast when a note didn't save). */
const DEFAULTS = {
  title: "Order Note",
  addLabel: "Add",
  editLabel: "Edit",
  placeholder: "Anything we should know about this order?",
  doneLabel: "Done",
  savedLabel: "Saved",
  saveErrorText: "Your note wasn't saved. Try again.",
  savingLabel: "Saving your note",
  counterLabel: "{count}/{max}",
  icon: "create-outline",
};

/** Production's longest note: Shopify's own limit is far higher; this keeps it a note. */
const LONGEST_NOTE = 500;
const SPACING: TSpacing = {
  paddingTop: 14, paddingRight: 14, paddingBottom: 14, paddingLeft: 14,
  marginTop: 16, marginRight: 16, marginBottom: 8, marginLeft: 16,
};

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

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** The icon when Ionicons has it, the default otherwise. */
const knownIcon = (name: unknown, fallback: string) => (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/**
 * The cart's order note, for whoever packs the order: production's card. Closed, it offers Add, or
 * shows the note in two lines with Edit. Open, it is a field with Done, "Saved" once the note has
 * landed, and how many characters are left. The note is saved when the field loses focus and on Done,
 * never per keystroke (`onSave`), with a spinner while it saves; when a save fails, the card says so
 * and keeps what was written.
 */
export default function CartOrderNote01({
  hidden = false,
  note,
  onSave,
  onEditingChange,
  title,
  addLabel,
  editLabel,
  placeholder,
  doneLabel,
  savedLabel,
  saveErrorText,
  savingLabel,
  counterLabel,
  icon,
  maxLength,
  showCounter = true,
  backgroundColor,
  borderColor,
  borderRadius,
  titleColor,
  titleTypography,
  detailsColor,
  placeholderColor,
  accentColor,
  errorColor,
  spacing,
}: CartOrderNote01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [editing, setEditing] = useState(false);
  // Told when the field opens or closes, not on every render: a new callback each render mustn't repeat it.
  const editingHeard = useRef(onEditingChange);
  editingHeard.current = onEditingChange;
  useEffect(() => {
    editingHeard.current?.(editing);
  }, [editing]);
  const [draft, setDraft] = useState(note ?? "");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const errorWords = textOr(saveErrorText, DEFAULTS.saveErrorText);

  // The note the cart is known to carry: what was last sent while a save is in flight, so a blur and a
  // Done in a row send it once, and a note changed elsewhere can be told apart from our own.
  const knownNote = useRef(note ?? "");
  // Only the newest save's ending is shown: an older one finishing late can't undo it.
  const newestSave = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A note changed elsewhere (another device, a support agent) replaces what's shown.
  useEffect(() => {
    const incoming = note ?? "";
    if (incoming === knownNote.current) return;
    knownNote.current = incoming;
    setDraft(incoming);
    setJustSaved(false);
    setSaveFailed(false);
  }, [note]);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  const errorShown = !hidden && saveFailed;
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  if (hidden) return null;

  const save = async () => {
    const next = draft.trim();
    const previous = knownNote.current;
    if (!onSave || next === previous) return;
    knownNote.current = next;
    const saveNumber = ++newestSave.current;
    // Spaces at the ends never reach the cart; the field shows what it will carry.
    setDraft(next);
    setSaving(true);
    setJustSaved(false);
    setSaveFailed(false);
    let landed = false;
    try {
      landed = (await onSave(next.length > 0 ? next : null)) === true;
    } catch {
      landed = false;
    }
    if (!mounted.current || saveNumber !== newestSave.current) return;
    setSaving(false);
    if (landed) {
      setJustSaved(true);
    } else {
      // Still to be saved: the next blur or Done sends it again.
      knownNote.current = previous;
      setSaveFailed(true);
    }
  };

  const close = () => {
    setEditing(false);
    // Done also saves: a shopper who taps it with the keyboard already down never blurs the field.
    void save();
  };

  const colors = {
    title: getThemeValue(titleColor, "colors.onBackground"),
    details: getThemeValue(detailsColor, "#707070"),
    accent: getThemeValue(accentColor, "colors.primary"),
    border: getThemeValue(borderColor, "#E2E2E2"),
  };
  const longest = Math.round(clamp(maxLength, 50, LONGEST_NOTE, LONGEST_NOTE));
  const written = draft.trim();
  const buttonWords = written ? textOr(editLabel, DEFAULTS.editLabel) : textOr(addLabel, DEFAULTS.addLabel);
  const doneWords = textOr(doneLabel, DEFAULTS.doneLabel);
  const titleWords = textOr(title, DEFAULTS.title);
  const action = text("body", { size: 12.25, weight: "600" });
  const details = text("body", { size: 10.5 });

  return (
    <View
      style={[
        styles.card,
        spacingStyle(spacing, SPACING),
        { backgroundColor: getThemeValue(backgroundColor, "#F1F1F1"), borderColor: colors.border, borderRadius: clamp(borderRadius, 0, 24, 12) },
      ]}
    >
      <View style={styles.head}>
        <Ionicons name={knownIcon(icon, DEFAULTS.icon)} size={20} color={colors.title} />
        <View style={styles.headWords}>
          <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.title }, text("body", { size: 14, weight: "600" }, titleTypography)]}>
            {titleWords}
          </Text>
          {/* The note itself while the field is closed: enough to recognise it, never a paragraph. */}
          {!editing && written ? (
            <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.details }, text("body", { size: 11.375, lineHeight: 17.5 })]}>
              {written}
            </Text>
          ) : null}
        </View>
        {saving ? (
          <ActivityIndicator
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={textOr(savingLabel, DEFAULTS.savingLabel)}
            color={colors.accent}
          />
        ) : editing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={doneWords}
            hitSlop={8}
            onPress={close}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: colors.accent }, action]}>{doneWords}</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonWords}
            onPress={() => setEditing(true)}
            style={({ pressed }) => [styles.pill, { borderColor: colors.accent }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: colors.accent }, action]}>{buttonWords}</Text>
          </Pressable>
        )}
      </View>

      {editing ? (
        <View style={styles.editor}>
          <TextInput
            allowFontScaling={fontScaling}
            value={draft}
            onChangeText={(next) => {
              setDraft(next);
              // "Saved" described the note before this change.
              setJustSaved(false);
            }}
            // The save. The shopper is done with the field when it loses focus, including the blur a tap
            // on the screen's pinned Checkout causes.
            onBlur={() => void save()}
            accessibilityLabel={titleWords}
            placeholder={textOr(placeholder, DEFAULTS.placeholder)}
            placeholderTextColor={getThemeValue(placeholderColor, "#707070")}
            multiline
            maxLength={longest}
            autoFocus
            // A note is prose and may want a second line; a multiline field's return can't submit on iOS anyway.
            returnKeyType="default"
            textAlignVertical="top"
            style={[styles.input, { color: colors.title, borderColor: colors.border }, text("body", { size: 14, lineHeight: 19.6 })]}
          />
          {justSaved || showCounter !== false ? (
            <View style={styles.underField}>
              {justSaved ? (
                <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, details]}>{textOr(savedLabel, DEFAULTS.savedLabel)}</Text>
              ) : null}
              {showCounter !== false ? (
                <Text allowFontScaling={fontScaling} style={[styles.counter, { color: colors.details }, details]}>
                  {textOr(counterLabel, DEFAULTS.counterLabel).split("{count}").join(String(draft.length)).split("{max}").join(String(longest))}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
      {saveFailed ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[{ color: getThemeValue(errorColor, "#B3261E") }, text("body", { size: 12.25 })]}
        >
          {errorWords}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: "hidden", gap: 14 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  headWords: { flex: 1, gap: 2 },
  pill: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  editor: { gap: 6 },
  input: { borderWidth: 1, borderRadius: 8, minHeight: 70, paddingHorizontal: 12, paddingVertical: 10 },
  underField: { flexDirection: "row", alignItems: "center" },
  // Kept at the right edge whether or not "Saved" is showing.
  counter: { marginLeft: "auto" },
  pressed: { opacity: 0.6 },
});
