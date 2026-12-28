import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText, TTypography, TUrl } from "@tiledev/types";
import { useState } from "react";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "@/core/providers";

export interface RewardsBubble01Props {
  llPath?: string;
  hide?: TBoolean;
  /** https only; anything else hides the bubble. */
  url?: TUrl;
  title?: TText;
  titleTypography?: TTypography;
  icon?: TText;
  /** Bubble diameter, 44–64. */
  size?: TNumber;
  /** The bubble, and the rewards page's spinner. Default: the theme's primary. */
  backgroundColor?: TColor;
  /** Default: the theme's onPrimary. */
  iconColor?: TColor;
  closeLabel?: TText;
  /** The rewards page's spinner, for screen readers. Empty keeps the default. */
  loadingLabel?: TText;
}

const DEFAULTS = {
  title: "Rewards",
  closeLabel: "Close rewards",
  loadingLabel: "Loading rewards",
};

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** A floating rewards button. Opens the rewards page in-app (a new tab on web). */
export default function RewardsBubble01({
  hide = false,
  url = "",
  title = DEFAULTS.title,
  titleTypography,
  icon = "gift",
  size = 52,
  backgroundColor,
  iconColor,
  closeLabel = DEFAULTS.closeLabel,
  loadingLabel = DEFAULTS.loadingLabel,
}: RewardsBubble01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  // A published link that isn't https would open something we can't vouch for.
  if (hide || !/^https:\/\//i.test(url)) return null;

  const diameter = clamp(size, 44, 64, 52);
  const iconName = icon in Ionicons.glyphMap ? (icon as keyof typeof Ionicons.glyphMap) : "gift";
  const colors = {
    bubble: getThemeValue(backgroundColor, "colors.primary"),
    text: getThemeValue("colors.onBackground"),
  };
  const openRewards = () => {
    if (Platform.OS === "web") void Linking.openURL(url);
    else {
      setLoading(true);
      setOpen(true);
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={openRewards}
        style={({ pressed }) => [
          styles.bubble,
          { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: colors.bubble },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name={iconName} size={Math.round(diameter * 0.46)} color={getThemeValue(iconColor, "colors.onPrimary")} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.panel, { backgroundColor: getThemeValue("colors.background") }]}>
          <View style={[styles.header, { borderBottomColor: "#D4D4D4" }]}>
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("heading", { size: 16.1, weight: "600" }, titleTypography)]}>
              {title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} onPress={() => setOpen(false)}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.panel}>
            <WebView
              source={{ uri: url }}
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              onLoadEnd={() => setLoading(false)}
            />
            {loading ? (
              <ActivityIndicator
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={loadingLabel || DEFAULTS.loadingLabel}
                color={colors.bubble}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  pressed: { opacity: 0.85 },
  panel: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
