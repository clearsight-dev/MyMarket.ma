import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import type { ShopifySignIn01Props } from "./index";
import { DEFAULTS } from "./shared";

/**
 * Web (the Tile preview): the same page, saying sign-in opens on a device. The page's redirect goes
 * to the app's own scheme, which a browser tab can't receive. A browser has no Android back button:
 * the close button closes the page.
 */
export default function SignInPage({
  onClose,
  title = DEFAULTS.title,
  closeLabel,
  unavailableText = DEFAULTS.unavailableText,
  backgroundColor = "colors.background",
  titleColor = "colors.text",
  previewMessageColor = "colors.muted",
  titleTypography,
}: Omit<ShopifySignIn01Props, "hidden">) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A screen-reader label the PM emptied falls back to its default: the close button always has a name.
  const closeButtonName = closeLabel || DEFAULTS.closeLabel;
  return (
    <View style={[styles.fill, { backgroundColor: getThemeValue(backgroundColor) }]}>
      <View style={[styles.header, { borderBottomColor: getThemeValue("colors.border") }]}>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeButtonName}
          hitSlop={8}
          onPress={onClose}
          style={({ pressed }) => [styles.close, { backgroundColor: getThemeValue("colors.surface") }, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={18} color={getThemeValue("colors.muted")} />
        </Pressable>
      </View>
      <Text allowFontScaling={fontScaling} style={[styles.note, { color: getThemeValue(previewMessageColor) }, text("body", { size: 14, lineHeight: 21 })]}>{unavailableText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { alignItems: "center", justifyContent: "center", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  close: {
    position: "absolute",
    right: 16,
    top: "50%",
    marginTop: -16,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  note: { padding: 24, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
