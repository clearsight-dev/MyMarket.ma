import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useLL } from "./LiveLayerProvider";
import { useTheme } from "./ThemeProvider";

export type ToastKind = "success" | "info" | "error";

type ToastPayload = { message: string; kind: ToastKind };
type Listener = (toast: ToastPayload) => void;

/**
 * The mounted toast hosts, oldest first. A toast shows in the newest only: the app's own host is
 * mounted first, and a sheet or a page drawn over the app (a Modal, the variant page, the Sign In
 * page) mounts its own on top while it's open, so the toast lands where the shopper is looking, once.
 */
const hosts: Listener[] = [];

/** The toast on screen and when it appeared: one still showing moves to the host underneath when its host closes. */
let showing: { toast: ToastPayload; shownAt: number } | null = null;
/** About how long a toast stays (the Settings panel's 2.2 s by default): after this it isn't moved. */
const STILL_SHOWING_MS = 2000;

const ICON: Record<ToastKind, keyof typeof Ionicons.glyphMap> = {
  success: "checkmark-circle",
  info: "information-circle",
  error: "alert-circle",
};

/** Show a toast from anywhere: components, hooks, SDK event handlers. */
export function showToast(message: string, kind: ToastKind = "success") {
  if (!message) return;
  showing = { toast: { message, kind }, shownAt: Date.now() };
  hosts[hosts.length - 1]?.({ message, kind });
}

/** App-level toast look, from the Live Layer (`app.toast.*`), kept inside safe bounds. */
interface ToastSettings {
  durationSeconds?: number;
  backgroundColor?: string;
  errorColor?: string;
  textColor?: string;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * A toast surface. The app mounts one above every screen (App.tsx); a sheet or page drawn over the
 * app mounts its own, which then shows every toast while it's open (see `hosts`). Inside the theme.
 */
export function ToastHost() {
  const { getThemeValue, text, fontScaling } = useTheme();
  const settings = useLL<ToastSettings>(["app", "toast"]) ?? {};
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const duration = clamp(settings.durationSeconds, 1.5, 5, 2.2) * 1000;

  const animateIn = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  const animateOut = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 20, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  useEffect(() => {
    const notify: Listener = (next) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast(next);
    };
    hosts.push(notify);
    return () => {
      const index = hosts.indexOf(notify);
      if (index < 0) return;
      const wasNewest = index === hosts.length - 1;
      hosts.splice(index, 1);
      // A sheet or page closing right after its toast (a failed sign-in start, an add then Continue
      // Shopping): the toast carries on in the host underneath rather than leaving with it.
      if (wasNewest && showing && Date.now() - showing.shownAt < STILL_SHOWING_MS) hosts[hosts.length - 1]?.(showing.toast);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    animateIn();
    hideTimer.current = setTimeout(animateOut, duration);
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [toast, animateIn, animateOut, duration]);

  if (!toast) return null;
  const colors = {
    buttonFill: getThemeValue(
    toast.kind === "error" ? settings.errorColor ?? "#B42318" : settings.backgroundColor ?? "#1F2937",
  ),
    text: getThemeValue(settings.textColor ?? "#FFFFFF"),
  };
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.toast, { backgroundColor: colors.buttonFill, opacity, transform: [{ translateY }] }]}
      >
        <Ionicons name={ICON[toast.kind]} size={20} color={colors.text} />
        <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.message, { color: colors.text }, text("body", { size: 14, weight: "500" })]}>
          {toast.message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 96, alignItems: "center", zIndex: 9999 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: "88%",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 26,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  message: { flexShrink: 1 },
});
