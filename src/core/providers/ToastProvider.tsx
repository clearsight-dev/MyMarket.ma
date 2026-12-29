import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Keyboard, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLL } from "./LiveLayerProvider";
import { OrderLimitHost } from "./OrderLimitSheet";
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

/** The toast's lowest place, in points above the bottom of the screen: where it sat on every phone until 2026-10-19. */
const LOWEST_PLACE = 96;
/** Room for the bar a screen draws just above what covers the bottom of the screen, and 12 points of air. */
const ROOM_FOR_A_BAR = 64;

/**
 * Where the toast sits, in points above the bottom of the screen (2026-10-19, ENG-695): 64 above what
 * covers the bottom (the keyboard while one is up, else the bottom safe area), never lower than 96.
 *
 * - **64** is the bar drawn on that edge, plus 12 of air: a live screen's comment row (44 tall, 8 above
 *   the edge) and the tab bar (about 50). The comment row rises with the keyboard, so the toast keeps its
 *   12 over the comment box while the shopper types; 16 above the keyboard covered the box.
 * - **96** was the fixed place: it is higher than 64 on a phone with no safe area at the bottom, and is
 *   kept there, so nothing it cleared before is covered now. A Face ID iPhone (34) gets 98, Android with
 *   gesture navigation (about 24) keeps 96, Android with three buttons (48) gets 112, where 96 covered the
 *   comment row's top 4 points. The web preview has no keyboard events and no safe area: 96.
 * - **The keyboard's height:** iOS measures it from the bottom of the screen. Android (React Native 0.81,
 *   drawn edge to edge) leaves out the navigation bar under it (`ReactRootView`: the keyboard's inset less
 *   the system bars'), which is the bottom safe area, so that is added back.
 * - **Not cleared** (docs/ARCHITECTURE.md §6.3, TASKS.md): a taller bar, the product page's bottom bar.
 *   The toast is drawn over it. (This app has no live screen, docs/D2C.md; the numbers still fit its tab bar.)
 */
function toastPlace(keyboardHeight: number, bottomSafeArea: number) {
  const keyboardTop = Platform.OS === "android" ? keyboardHeight + bottomSafeArea : keyboardHeight;
  const coveredAtTheBottom = keyboardHeight > 0 ? keyboardTop : bottomSafeArea;
  return Math.max(LOWEST_PLACE, coveredAtTheBottom + ROOM_FOR_A_BAR);
}

/**
 * The keyboard's height while one is up, else 0. iOS says so as the keyboard starts to move, so the toast
 * moves up with it; Android only once it is up. Starts from a keyboard already up (a page opened over a
 * screen while its text field has it). The web has no keyboard events: always 0.
 */
function useKeyboardHeight() {
  const [height, setHeight] = useState(() => (Keyboard.isVisible() ? Keyboard.metrics()?.height ?? 0 : 0));
  useEffect(() => {
    const shown = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hidden = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/**
 * A toast surface. The app mounts one above every screen (App.tsx); a sheet or page drawn over the
 * app mounts its own, which then shows every toast while it's open (see `hosts`). Inside the theme.
 * The order limit's sheet opens from the same place, for the same reason.
 */
export function ToastHost() {
  return (
    <>
      <ToastSurface />
      <OrderLimitHost />
    </>
  );
}

function ToastSurface() {
  const { getThemeValue, text, fontScaling } = useTheme();
  const settings = useLL<ToastSettings>(["app", "toast"]) ?? {};
  const keyboardHeight = useKeyboardHeight();
  const bottomSafeArea = useSafeAreaInsets().bottom;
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
    buttonFill: toast.kind === "error" ? getThemeValue(settings.errorColor, "#B42318") : getThemeValue(settings.backgroundColor, "#1F2937"),
    text: getThemeValue(settings.textColor, "#FFFFFF"),
  };
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: toastPlace(keyboardHeight, bottomSafeArea) }]}>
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
  // `bottom` is the toast's place (`toastPlace`).
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 9999 },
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
