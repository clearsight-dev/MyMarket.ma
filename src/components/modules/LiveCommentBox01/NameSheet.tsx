import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

/** A signed-in shopper's name on their account, which the sheet asks them to complete. */
export interface AccountName {
  firstName: string;
  lastName: string;
}

export interface NameSheetProps {
  visible: boolean;
  /** The name is being saved: Save is a spinner and nothing closes the sheet. */
  saving: boolean;
  /** The last Save didn't go through: the sheet says so, until the shopper changes the name or closes it. */
  saveFailed: boolean;
  /** The longest name the room takes (the SDK cuts a longer one): each field's limit. */
  maxLength: number;
  /** Phone asks for less motion: the sheet appears without sliding. */
  reduceMotion: boolean;
  /**
   * Signed in: the account's name, which the sheet asks for as a first and a last name (the last
   * optional), starting from what the account has. Null: one name, for this phone.
   */
  accountName: AccountName | null;
  /** Signed out: called with what the shopper typed, once it has a letter in it. */
  onSave: (name: string) => void;
  /** Signed in: called with the first name (never empty) and the last (maybe empty), as typed. */
  onSaveAccountName: (firstName: string, lastName: string) => void;
  /** False for a name nobody watching may use (the show's team's): the sheet says so and Save stays off. */
  isNameAllowed: (name: string) => boolean;
  /** The close button, a tap on the backdrop, or Android's back button. Never while saving. */
  onClose: () => void;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM cleared.
  title: string;
  placeholder: string;
  firstNamePlaceholder: string;
  lastNamePlaceholder: string;
  saveFailedText: string;
  notAllowedText: string;
  saveLabel: string;
  closeLabel: string;
  savingLabel: string;
  /** The colours, worked out by the tile (its fields with their defaults). */
  backgroundColor: string;
  /** The title and the typed name. */
  textColor: string;
  /** The name field's placeholder. */
  placeholderColor: string;
  buttonColor: string;
  buttonTextColor: string;
}

/**
 * "Commenting As:", asked once before a shopper's first comment when the room has no name for them
 * (the ui-kit's `CommentAsSheet01`). Part of LiveCommentBox01, whose Send opens it
 * (§6.2 rule 13). The comment waits behind it: Save names the shopper and the comment goes out under
 * that name; closing it sends nothing, and the words stay in the comment box.
 *
 * - **Signed out:** one name, which the room keeps on this phone.
 * - **Signed in with no name on the account** (ENG-686, old Amore's and old K-Marie's way): a first
 *   name and a last name, the last optional, starting from what the account already has; Save puts
 *   them on the account.
 * - **A name the show's team goes by** (Host, Moderator, or the PM's list): said under the field as it
 *   is typed, and Save stays off until it changes.
 * - **A Save that didn't go through** (the account couldn't be reached, or refused the name) says so
 *   in the sheet, which stays open with the comment still waiting; Save can be tried again. In the
 *   sheet rather than a toast: the sheet is a window of its own, over the app's toasts.
 *
 * The keyboard is up as it opens and Save is the return key (on the last field), so it is one word and
 * one tap. Names are names: no autocorrect, words capitalised.
 */
export function NameSheet({
  visible,
  saving,
  saveFailed,
  maxLength,
  reduceMotion,
  accountName,
  onSave,
  onSaveAccountName,
  isNameAllowed,
  onClose,
  title,
  placeholder,
  firstNamePlaceholder,
  lastNamePlaceholder,
  saveFailedText,
  notAllowedText,
  saveLabel,
  closeLabel,
  savingLabel,
  backgroundColor,
  textColor,
  placeholderColor,
  buttonColor,
  buttonTextColor,
}: NameSheetProps) {
  const { text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  /** The failure shown is for the name as it was saved: changing the name puts it away. */
  const [failureShown, setFailureShown] = useState(false);
  const lastNameField = useRef<TextInputInstance>(null);

  // At every opening: empty for one name (a name abandoned last time shouldn't be sitting there); the
  // account's own for a signed-in shopper (a last name already there needn't be typed again).
  const startingFirstName = accountName?.firstName ?? "";
  const startingLastName = accountName?.lastName ?? "";
  useEffect(() => {
    if (!visible) return;
    setName("");
    setFirstName(startingFirstName);
    setLastName(startingLastName);
  }, [visible, startingFirstName, startingLastName]);

  useEffect(() => {
    setFailureShown(visible && saveFailed);
  }, [visible, saveFailed]);
  // Android reads it through its live region; iOS has no live regions, and React Native gives the alert
  // role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (failureShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(saveFailedText);
  }, [failureShown, saveFailedText]);

  const forAccount = accountName !== null;
  const typedName = forAccount ? [firstName.trim(), lastName.trim()].filter(Boolean).join(" ") : name.trim();
  const notAllowed = typedName.length > 0 && !isNameAllowed(typedName);
  useEffect(() => {
    if (visible && notAllowed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(notAllowedText);
  }, [visible, notAllowed, notAllowedText]);
  const ready = (forAccount ? firstName.trim().length > 0 : name.trim().length > 0) && !notAllowed && !saving;
  const save = () => {
    if (!ready) return;
    if (forAccount) onSaveAccountName(firstName, lastName);
    else onSave(name);
  };
  const typed = (setTyped: (words: string) => void) => (words: string) => {
    setTyped(words);
    setFailureShown(false);
  };
  const close = saving ? undefined : onClose;
  const ink = textColor;
  const onButton = buttonTextColor;
  const fieldStyle = [styles.input, { borderColor: "#E2E2E2", color: ink }, text("body", { size: 16 })];

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "slide"} statusBarTranslucent onRequestClose={() => close?.()}>
      {/* A Modal is a window of its own, which the app's keyboard handling doesn't reach: this lifts the
          sheet above the keyboard (`RoomForKeyboard`, below). */}
      <RoomForKeyboard>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. It
              is no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
          <Pressable
            testID="name-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            disabled={saving}
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
          />
          <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor, paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.header}>
              <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.title, { color: ink }, text("heading", { size: 17.5, weight: "700" })]}>
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                accessibilityState={{ disabled: saving }}
                disabled={saving}
                hitSlop={8}
                onPress={close}
                style={({ pressed }) => [styles.close, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={18} color="#707070" />
              </Pressable>
            </View>
            {forAccount ? (
              <>
                <TextInput
                  allowFontScaling={fontScaling}
                  value={firstName}
                  onChangeText={typed(setFirstName)}
                  placeholder={firstNamePlaceholder}
                  placeholderTextColor={placeholderColor}
                  accessibilityLabel={firstNamePlaceholder}
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoComplete="given-name"
                  textContentType="givenName"
                  autoFocus
                  editable={!saving}
                  maxLength={maxLength}
                  // Not Save: the last name is below, and saving from here would skip it.
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => lastNameField.current?.focus()}
                  style={fieldStyle}
                />
                <TextInput
                  allowFontScaling={fontScaling}
                  ref={lastNameField}
                  value={lastName}
                  onChangeText={typed(setLastName)}
                  placeholder={lastNamePlaceholder}
                  placeholderTextColor={placeholderColor}
                  accessibilityLabel={lastNamePlaceholder}
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoComplete="family-name"
                  textContentType="familyName"
                  editable={!saving}
                  maxLength={maxLength}
                  returnKeyType="done"
                  onSubmitEditing={save}
                  style={fieldStyle}
                />
              </>
            ) : (
              <TextInput
                allowFontScaling={fontScaling}
                value={name}
                onChangeText={typed(setName)}
                placeholder={placeholder}
                placeholderTextColor={placeholderColor}
                accessibilityLabel={placeholder}
                autoCapitalize="words"
                autoCorrect={false}
                autoFocus
                editable={!saving}
                maxLength={maxLength}
                returnKeyType="done"
                onSubmitEditing={save}
                style={fieldStyle}
              />
            )}
            {notAllowed ? (
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[{ color: "#B3261E" }, text("body", { size: 13 })]}
              >
                {notAllowedText}
              </Text>
            ) : failureShown ? (
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[{ color: "#B3261E" }, text("body", { size: 13 })]}
              >
                {saveFailedText}
              </Text>
            ) : null}
            {/* While saving, the button gives way to its spinner: a spinner inside a button would be a
                control inside a control, which a screen reader reads as one. */}
            {saving ? (
              <View style={[styles.button, { backgroundColor: buttonColor }]}>
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={savingLabel} color={onButton} />
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={saveLabel}
                accessibilityState={{ disabled: !ready }}
                disabled={!ready}
                onPress={save}
                style={({ pressed }) => [styles.button, { backgroundColor: buttonColor, opacity: ready ? (pressed ? 0.85 : 1) : 0.4 }]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: onButton }, text("body", { size: 16, weight: "700" })]}>
                  {saveLabel}
                </Text>
              </Pressable>
            )}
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
  root: { flex: 1, justifyContent: "flex-end" },
  // The sheet (the ui-kit's CommentAsSheet01): 24 above the title, 20 at the sides, 14 between.
  sheet: { gap: 14, paddingHorizontal: 20, paddingTop: 24, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  input: { height: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 0 },
  button: { height: 54, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
});
