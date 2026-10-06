import { Ionicons } from "@expo/vector-icons";
import type { TColor } from "@tiledev/types";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

export interface NameSheetProps {
  visible: boolean;
  /** The name is being saved: Save is a spinner and nothing closes the sheet. */
  saving: boolean;
  /** The longest name the room takes (the SDK cuts a longer one). */
  maxLength: number;
  /** Phone asks for less motion: the sheet appears without sliding. */
  reduceMotion: boolean;
  /** Called with what the shopper typed, once it has a letter in it. */
  onSave: (name: string) => void;
  /** The close button, a tap on the backdrop, or Android's back button. Never while saving. */
  onClose: () => void;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM cleared.
  title: string;
  placeholder: string;
  saveLabel: string;
  closeLabel: string;
  savingLabel: string;
  backgroundColor: TColor;
  buttonColor: TColor;
  buttonTextColor: TColor;
}

/**
 * "Commenting As:", asked once before a shopper's first comment when the room has no name for them
 * (Freckled Poppy's and old Amore's `CommentAsSheet01`). Part of LiveCommentBox01, whose Send opens it
 * (§6.2 rule 13). The comment waits behind it: Save names the shopper and the comment goes out under
 * that name; closing it sends nothing, and the words stay in the comment box.
 *
 * The keyboard is up as it opens and Save is the return key, so it is one word and one tap. Names are
 * names: no autocorrect, words capitalised.
 */
export function NameSheet({
  visible,
  saving,
  maxLength,
  reduceMotion,
  onSave,
  onClose,
  title,
  placeholder,
  saveLabel,
  closeLabel,
  savingLabel,
  backgroundColor,
  buttonColor,
  buttonTextColor,
}: NameSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");

  // Empty at every opening: a name abandoned last time shouldn't be sitting there.
  useEffect(() => {
    if (visible) setName("");
  }, [visible]);

  const ready = name.trim().length > 0 && !saving;
  const save = () => {
    if (ready) onSave(name);
  };
  const close = saving ? undefined : onClose;
  const ink = getThemeValue("colors.text");
  const onButton = getThemeValue(buttonTextColor);

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "slide"} statusBarTranslucent onRequestClose={() => close?.()}>
      {/* A Modal is a window of its own, which the app's keyboard handling doesn't reach: this lifts the
          sheet above the keyboard on both platforms, by only what the keyboard covers. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue("colors.backdrop") }]}
          />
          <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: getThemeValue(backgroundColor), paddingBottom: Math.max(insets.bottom, 16) }]}>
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
                style={({ pressed }) => [styles.close, { backgroundColor: getThemeValue("colors.surface") }, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={18} color={getThemeValue("colors.muted")} />
              </Pressable>
            </View>
            <TextInput
              allowFontScaling={fontScaling}
              value={name}
              onChangeText={setName}
              placeholder={placeholder}
              placeholderTextColor={getThemeValue("colors.muted")}
              accessibilityLabel={placeholder}
              autoCapitalize="words"
              autoCorrect={false}
              autoFocus
              editable={!saving}
              maxLength={maxLength}
              returnKeyType="done"
              onSubmitEditing={save}
              style={[styles.input, { borderColor: getThemeValue("colors.border"), color: ink }, text("body", { size: 16 })]}
            />
            {/* While saving, the button gives way to its spinner: a spinner inside a button would be a
                control inside a control, which a screen reader reads as one. */}
            {saving ? (
              <View style={[styles.button, { backgroundColor: getThemeValue(buttonColor) }]}>
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={savingLabel} color={onButton} />
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={saveLabel}
                accessibilityState={{ disabled: !ready }}
                disabled={!ready}
                onPress={save}
                style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue(buttonColor), opacity: ready ? (pressed ? 0.85 : 1) : 0.4 }]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: onButton }, text("body", { size: 16, weight: "700" })]}>
                  {saveLabel}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: "flex-end" },
  // Old Amore's sheet (the ui-kit's CommentAsSheet01): 24 above the title, 20 at the sides, 14 between.
  sheet: { gap: 14, paddingHorizontal: 20, paddingTop: 24, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  input: { height: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 0 },
  button: { height: 54, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
});
