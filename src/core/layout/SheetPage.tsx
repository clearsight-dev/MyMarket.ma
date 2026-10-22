import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ToastHost, useTheme } from "@/core/providers";

export interface SheetPageProps {
  onClose: () => void;
  /** The close button's accessibility label. */
  closeLabel: string;
  /**
   * A ← at the top row's left, beside nothing else: back to where the page was opened from, as the
   * screen decides (over a live show, its All Products, ENG-971). None: no ←, the ✕ alone.
   */
  onBack?: () => void;
  /** The ← button's accessibility label. */
  backLabel?: string;
  /**
   * Tiles, placed by the screen. The panel is a column as tall as what it holds: a `ScrollView` that
   * may shrink (`flexShrink: 1`) and a pinned bar under it.
   */
  children: ReactNode;
}

/**
 * A page drawn as a sheet over the screen it opened from: the route is presented as a see-through card
 * (`containedTransparentModal`, src/navigation), and this is its frame only: the dimmed backdrop that
 * closes it, the panel, and the row above the tiles with the grabber and the close button. The screen
 * places tiles inside it, like a `ScrollView` or a wrapping `View` between tiles (docs/ARCHITECTURE.md §6.4).
 *
 * Freckled Poppy's product sheet (the variant page's look since 2026-10-05, Head of Engineering): as
 * tall as its tiles, up to 72% of the screen, so a short page is a short sheet, and the screen behind
 * shows dimmed above it (the video keeps playing there on Replay). It was half the screen whatever it
 * held, over a clear backdrop, as production's clip sheet. The backdrop is a sibling of the panel, never
 * around it, so every button in the panel stays reachable on its own (§6.2 rule 9). The grabber is a
 * sign of a sheet only: it doesn't drag.
 */
export function SheetPage({ onClose, closeLabel, onBack, backLabel = "Back", children }: SheetPageProps) {
  const { getThemeValue } = useTheme();
  return (
    <View style={styles.root}>
      {/* A tap closes the page, but the backdrop is no button to a screen reader: the top row's close
          button is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
      <Pressable
        testID="sheet-page-backdrop"
        accessible={false}
        importantForAccessibility="no"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
      />
      <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: "#FFFFFF" }]}>
        <View style={styles.topRow}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.grabber, { backgroundColor: "#E2E2E2" }]}
          />
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              hitSlop={10}
              onPress={onBack}
              style={({ pressed }) => [styles.close, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={19} color={getThemeValue("colors.onBackground")} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            hitSlop={10}
            onPress={onClose}
            style={({ pressed }) => [styles.close, styles.atRight, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={19} color={getThemeValue("colors.onBackground")} />
          </Pressable>
        </View>
        {children}
      </View>
      {/* The page's own toast surface: the newest host shows every toast while the page is open. */}
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end", backgroundColor: "transparent" },
  panel: { maxHeight: "72%", overflow: "hidden", borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  // 12 above and below the 32pt close button (and the ← at the left, when there is one); the tiles start under it.
  topRow: { flexDirection: "row", paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 },
  grabber: { position: "absolute", top: 10, left: "50%", marginLeft: -20, height: 4, width: 40, borderRadius: 2 },
  close: { height: 32, width: 32, alignItems: "center", justifyContent: "center", borderRadius: 16 },
  // The ✕ at the right, with or without a ← at the left.
  atRight: { marginLeft: "auto" },
  pressed: { opacity: 0.6 },
});
