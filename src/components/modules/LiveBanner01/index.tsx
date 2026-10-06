import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface LiveBanner01Props {
  llPath?: string;
  visible?: boolean;
  hide?: TBoolean;
  /** Show the ✕ so the shopper can dismiss the banner for this show. */
  dismissible?: TBoolean;
  title?: TText;
  message?: TText;
  dismissLabel?: TText;
  fromColor?: TColor;
  toColor?: TColor;
  textColor?: TColor;
  /** The ✕ on the dismiss button. */
  dismissIconColor?: TColor;
  /** The circle behind the ✕. */
  dismissButtonColor?: TColor;
  titleTypography?: TTypography;
  messageTypography?: TTypography;
  /** Corner radius, 0–20. */
  radius?: TNumber;
  onPress?: () => void;
  onDismiss?: () => void;
}

const DEFAULTS = {
  title: "We are live now!",
  message: "Join us now for a live shopping experience.",
  dismissLabel: "Dismiss live banner",
};

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** "We are live now!" — shown while a show is on air. Dismissal is the caller's state. */
export default function LiveBanner01({
  visible = false,
  hide = false,
  dismissible = true,
  title = DEFAULTS.title,
  message = DEFAULTS.message,
  dismissLabel = DEFAULTS.dismissLabel,
  fromColor = "#c8202b",
  toColor = "#e8555f",
  textColor = "#ffffff",
  dismissIconColor = "#fff",
  dismissButtonColor = "#00000055",
  titleTypography,
  messageTypography,
  radius = 10,
  onPress,
  onDismiss,
}: LiveBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible || hide) return null;
  const colors = {
    text: getThemeValue(textColor),
  };
  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title} ${message}`} onPress={onPress}>
        <LinearGradient
          colors={[getThemeValue(fromColor), getThemeValue(toColor)]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.banner, { borderRadius: clamp(radius, 0, 20, 10), paddingRight: dismissible ? 36 : 12 }]}
        >
          <Ionicons name="videocam" size={24} color={colors.text} />
          <View style={styles.copy}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("heading", { size: 16, weight: "700" }, titleTypography)]}>{title}</Text>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14 }, messageTypography)]}>{message}</Text>
          </View>
        </LinearGradient>
      </Pressable>
      {/* A sibling, not a child, so VoiceOver can reach it. */}
      {dismissible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          hitSlop={8}
          onPress={onDismiss}
          style={[styles.dismiss, { backgroundColor: getThemeValue(dismissButtonColor) }]}
        >
          <Ionicons name="close" size={15} color={getThemeValue(dismissIconColor)} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 12 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 12,
  },
  copy: { flex: 1 },
  dismiss: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
