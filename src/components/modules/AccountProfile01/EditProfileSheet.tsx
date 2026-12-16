import { Ionicons } from "@expo/vector-icons";
import type { Customer, ProfileChanges } from "@tiledev/sdk-shopify";
import type { TNumber } from "@tiledev/types";
import { useEffect, useRef, useState, type ComponentProps, type RefObject, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { Image } from "@tiledev/react-native-performant-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface EditProfileSheetProps {
  visible: boolean;
  /** The shopper (sdk-shopify's `Customer`) when the sheet opened. The tile mounts a new sheet for every opening. */
  customer: Customer | null;
  onSave: (changes: ProfileChanges) => Promise<boolean>;
  /** The close button, a tap on the backdrop, or Android's back button. Never while saving. */
  onClose: () => void;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM cleared.
  title: string;
  informationTitle: string;
  firstNameLabel: string;
  lastNameLabel: string;
  emailLabel: string;
  marketingLabel: string;
  /** The email-marketing switch. Off, the sheet never changes the consent. */
  showMarketingConsent: boolean;
  saveLabel: string;
  saveErrorText: string;
  closeLabel: string;
  savingLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  backgroundColor: string;
  /** The title, the heading over the fields, and the typed names. */
  textColor: string;
  /** The fields' labels, and the locked email. */
  labelColor: string;
  /** The name fields' placeholder. */
  placeholderColor: string;
  /** The field icons, the consent switch when on, and Update Profile when there's something to save. */
  accentColor: string;
  /** Update Profile's words and its saving spinner, on the accent's fill. */
  buttonTextColor: string;
  fieldBorderColor: string;
  /** The message when the store didn't take the changes. */
  errorColor: string;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  /**
   * The profile photo row over the fields, the screen's (sdk-shopify 0.28's `useShopperProfile`). Null or
   * left out: no photo row (a store without the photo service, or a session that can't have one).
   */
  photo?: EditProfilePhoto | null;
}

/** The photo row: the photo now, what a tap does, and its words. */
export interface EditProfilePhoto {
  /** The photo as the shopper's profile has it (256 wide), or null for none yet. */
  url: string | null;
  /** An upload or removal on its way: a spinner over the photo, and both buttons wait. */
  busy: boolean;
  /** Under the photo when the last upload or removal failed, in the shopper's words. */
  error: string | null;
  /** Opens the phone's photo picker; the screen uploads what was chosen. */
  onChoose: () => void;
  onRemove: () => void;
  addLabel: string;
  changeLabel: string;
  removeLabel: string;
}

/** The icon gutter beside each field, kept on rows without an icon so the boxes line up. */
const ICON_GUTTER = 44;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** Words from the store, or empty for none or for a value that isn't words. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value : "");

/** What the shopper changed from the profile: only the values that differ, the names trimmed. */
function changedValues(
  firstName: string,
  lastName: string,
  acceptsMarketing: boolean,
  customer: Customer | null,
): ProfileChanges {
  const changes: ProfileChanges = {};
  if (firstName.trim() !== wordsOf(customer?.firstName).trim()) changes.firstName = firstName.trim();
  if (lastName.trim() !== wordsOf(customer?.lastName).trim()) changes.lastName = lastName.trim();
  if (acceptsMarketing !== (customer?.acceptsMarketing === true)) changes.acceptsMarketing = acceptsMarketing;
  return changes;
}

/**
 * The Edit Profile sheet: first and last name, the email (read-only), the email-marketing consent and
 * Update Profile, pinned at the bottom. Production's Edit Profile page, drawn as a sheet that is part
 * of AccountProfile01, the tile whose button opens it (docs/ARCHITECTURE.md §6.2 rule 13; decided
 * 2026-10-04, Head of Engineering). Update Profile saves the names and the consent together; production
 * saved the consent the moment it was flipped. A PM can take the consent switch out
 * (`showMarketingConsent`): the sheet then never changes it.
 */
export function EditProfileSheet({
  visible,
  customer,
  onSave,
  onClose,
  title,
  informationTitle,
  firstNameLabel,
  lastNameLabel,
  emailLabel,
  marketingLabel,
  showMarketingConsent,
  saveLabel,
  saveErrorText,
  closeLabel,
  savingLabel,
  backgroundColor,
  textColor,
  labelColor,
  placeholderColor,
  accentColor,
  buttonTextColor,
  fieldBorderColor,
  errorColor,
  cornerRadius,
  photo,
}: EditProfileSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const lastNameInput = useRef<TextInputInstance>(null);

  // The shopper as they were when the sheet opened: the edits are compared with that, so a profile that
  // loads while the sheet is open can't turn an untouched field into a change.
  const [profileAtOpening] = useState(customer);
  const [firstName, setFirstName] = useState(wordsOf(customer?.firstName));
  const [lastName, setLastName] = useState(wordsOf(customer?.lastName));
  const [acceptsMarketing, setAcceptsMarketing] = useState(customer?.acceptsMarketing === true);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (saveFailed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(saveErrorText);
  }, [saveFailed, saveErrorText]);

  const changes = changedValues(firstName, lastName, acceptsMarketing, profileAtOpening);
  const hasChanges = Object.keys(changes).length > 0;
  // While saving, nothing closes the sheet, so the shopper always sees how the save ended.
  const close = saving ? undefined : onClose;

  const save = async () => {
    if (!hasChanges || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    setSaveFailed(false);
    let saved = false;
    try {
      saved = (await onSave(changes)) === true;
    } catch {
      saved = false;
    }
    setSaving(false);
    if (saved) onClose();
    else setSaveFailed(true);
  };

  const colors = {
    accent: accentColor,
    text: textColor,
    label: labelColor,
    // No field sets these: the close button's grey ×, the soft grey fills, the switch's track when off,
    // the wash behind the sheet and the footer's line.
    secondaryText: "#707070",
    lightBackground: "#F1F1F1",
    switchOff: "#D4D4D4",
    backdrop: "rgba(0,0,0,0.2)",
    line: "#E2E2E2",
    fieldBorder: fieldBorderColor,
  };
  const onAccent = buttonTextColor;
  const radius = clamp(cornerRadius, 0, 24, 16);

  /** A labelled box with an icon in the gutter beside it, as production's ProfileField01. */
  const field = (options: {
    label: string;
    icon?: IconName;
    value: string;
    onChangeText?: (value: string) => void;
    /** Read-only: drawn locked (a `surface` fill, in the labels' colour), so it doesn't look like an empty field. */
    locked?: boolean;
    inputProps?: Partial<ComponentProps<typeof TextInput>>;
    inputRef?: RefObject<TextInputInstance | null>;
  }) => {
    const editable = !options.locked && !saving;
    return (
      <View style={styles.fieldRow}>
        {options.icon ? <Ionicons name={options.icon} size={26} color={colors.accent} style={styles.fieldIcon} /> : null}
        <View
          style={[
            styles.fieldBox,
            { borderColor: colors.fieldBorder },
            !options.icon && styles.fieldBoxWithoutIcon,
            options.locked && { backgroundColor: colors.lightBackground },
          ]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, text("body", { size: 10.5 })]}>
            {options.label}
          </Text>
          <TextInput
            allowFontScaling={fontScaling}
            ref={options.inputRef}
            value={options.value}
            onChangeText={options.onChangeText}
            editable={editable}
            accessibilityLabel={options.label}
            accessibilityState={{ disabled: !editable }}
            placeholderTextColor={placeholderColor}
            style={[styles.fieldInput, { color: options.locked ? colors.label : colors.text }, text("body", { size: 14 })]}
            {...options.inputProps}
          />
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={() => close?.()}>
      {/* Lifts the sheet above the keyboard: `RoomForKeyboard`, below. */}
      <RoomForKeyboard>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. It
              is no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
          <Pressable
            testID="edit-profile-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            disabled={saving}
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { backgroundColor, borderTopLeftRadius: radius, borderTopRightRadius: radius },
            ]}
          >
            <View style={styles.header}>
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="header"
                style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "600" })]}
              >
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                accessibilityState={{ disabled: saving }}
                disabled={saving}
                hitSlop={8}
                onPress={close}
                style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressedLight]}
              >
                <Ionicons name="close" size={18} color={colors.secondaryText} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {photo ? (
                <View style={styles.photoRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={photo.url ? photo.changeLabel : photo.addLabel}
                    accessibilityState={{ busy: photo.busy, disabled: photo.busy }}
                    disabled={photo.busy}
                    onPress={photo.onChoose}
                    hitSlop={8}
                  >
                    <View testID="edit-profile-photo" style={[styles.photo, { backgroundColor: colors.lightBackground, borderColor: colors.line }]}>
                      {photo.url ? (
                        <Image source={{ uri: photo.url }} style={styles.photoImage} resizeMode="cover" transition={0} />
                      ) : (
                        <Ionicons name="person" size={40} color={colors.secondaryText} />
                      )}
                      {photo.busy ? (
                        <View style={styles.photoBusy}>
                          <ActivityIndicator color="#FFFFFF" />
                        </View>
                      ) : null}
                    </View>
                    <View style={[styles.photoBadge, { backgroundColor: colors.accent, borderColor: backgroundColor }]}>
                      <Ionicons name="camera" size={14} color={buttonTextColor} />
                    </View>
                  </Pressable>
                  <View style={styles.photoActions}>
                    <Text
                      allowFontScaling={fontScaling}
                      accessible={false}
                      onPress={photo.busy ? undefined : photo.onChoose}
                      style={[{ color: colors.accent }, text("body", { size: 14, weight: "600" })]}
                    >
                      {photo.url ? photo.changeLabel : photo.addLabel}
                    </Text>
                    {photo.url ? (
                      <Text
                        allowFontScaling={fontScaling}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: photo.busy }}
                        onPress={photo.busy ? undefined : photo.onRemove}
                        style={[{ color: colors.label }, text("body", { size: 14 })]}
                      >
                        {photo.removeLabel}
                      </Text>
                    ) : null}
                  </View>
                  {photo.error ? (
                    <Text allowFontScaling={fontScaling} accessibilityLiveRegion="polite" style={[styles.photoError, { color: errorColor }, text("body", { size: 13 })]}>
                      {photo.error}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="header"
                style={[styles.section, { color: colors.text }, text("heading", { size: 21, weight: "700" })]}
              >
                {informationTitle}
              </Text>

              <View style={styles.fields}>
                {field({
                  label: firstNameLabel,
                  icon: "person-outline",
                  value: firstName,
                  onChangeText: setFirstName,
                  inputProps: {
                    autoCapitalize: "words",
                    autoComplete: "given-name",
                    textContentType: "givenName",
                    returnKeyType: "next",
                    submitBehavior: "submit",
                    onSubmitEditing: () => lastNameInput.current?.focus(),
                  },
                })}
                {field({
                  label: lastNameLabel,
                  value: lastName,
                  onChangeText: setLastName,
                  inputRef: lastNameInput,
                  inputProps: { autoCapitalize: "words", autoComplete: "family-name", textContentType: "familyName", returnKeyType: "done" },
                })}
                {field({ label: emailLabel, icon: "mail-outline", value: wordsOf(profileAtOpening?.email), locked: true })}
              </View>

              {showMarketingConsent ? (
                <View style={[styles.consent, { backgroundColor: colors.lightBackground }]}>
                  {/* On the consent card's own soft grey fill, so the theme's onBackground, not the sheet's words colour. */}
                  <Text allowFontScaling={fontScaling} style={[styles.consentLabel, { color: getThemeValue("colors.onBackground") }, text("body", { size: 14, lineHeight: 22 })]}>
                    {marketingLabel}
                  </Text>
                  <Switch
                    value={acceptsMarketing}
                    onValueChange={setAcceptsMarketing}
                    disabled={saving}
                    accessibilityLabel={marketingLabel}
                    accessibilityState={{ checked: acceptsMarketing, disabled: saving }}
                    trackColor={{ true: colors.accent, false: colors.switchOff }}
                  />
                </View>
              ) : null}

            </ScrollView>

            <View style={[styles.footer, { borderTopColor: colors.line, paddingBottom: insets.bottom || 12 }]}>
              {/* An alert to screen readers; Android also announces it as it appears (the live region). Pinned
                  here, not at the foot of the scrolling body: with the keyboard up that body is short and a
                  message under the fields sat out of sight (DEL-4089). */}
              {saveFailed ? (
                <Text
                  allowFontScaling={fontScaling}
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[styles.error, { color: errorColor }, text("body", { size: 12.25 })]}
                >
                  {saveErrorText}
                </Text>
              ) : null}
              {/* While saving, the button gives way to its spinner: a spinner inside a button would be a
                  control inside a control, which a screen reader reads as one. */}
              {saving ? (
                <View style={[styles.saveButton, { backgroundColor: colors.accent }]}>
                  <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={savingLabel} color={onAccent} />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={saveLabel}
                  accessibilityState={{ disabled: !hasChanges }}
                  disabled={!hasChanges}
                  onPress={() => void save()}
                  style={({ pressed }) => [
                    styles.saveButton,
                    { backgroundColor: hasChanges ? colors.accent : colors.lightBackground },
                    hasChanges && pressed && styles.pressedStrong,
                  ]}
                >
                  <Text
                    allowFontScaling={fontScaling}
                    style={[{ color: hasChanges ? onAccent : colors.secondaryText }, text("body", { size: 14, weight: "600" })]}
                  >
                    {saveLabel}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </RoomForKeyboard>
    </Modal>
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
  // The photo over the fields: 88 round, a camera badge at its foot, its two words beside it.
  photoRow: { alignItems: "center", gap: 8, paddingTop: 8, paddingBottom: 16 },
  photo: { width: 88, height: 88, borderRadius: 44, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  photoImage: { width: 88, height: 88 },
  photoBusy: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.35)" },
  photoBadge: { position: "absolute", right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  photoActions: { flexDirection: "row", alignItems: "center", gap: 16 },
  photoError: { textAlign: "center" },
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "90%" },
  header: { alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  close: {
    position: "absolute",
    right: 16,
    top: 16,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  body: { paddingHorizontal: 16, paddingBottom: 24 },
  section: { paddingVertical: 16 },
  fields: { gap: 16 },
  fieldRow: { flexDirection: "row", alignItems: "center" },
  fieldIcon: { width: ICON_GUTTER },
  fieldBox: { flex: 1, borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  fieldBoxWithoutIcon: { marginLeft: ICON_GUTTER },
  fieldInput: { paddingVertical: 4, paddingHorizontal: 0 },
  consent: { marginTop: 20, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 8, padding: 16 },
  consentLabel: { flex: 1 },
  error: { marginBottom: 12 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
  saveButton: { height: 52, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  pressedLight: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
