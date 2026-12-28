import { useRef, useState } from "react";
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { useTheme } from "@/core/providers";

/** The thumbs' size and the track's thickness. */
const THUMB = 26;
const TRACK = 3;

export interface PriceSliderProps {
  /** The range the products' prices span: Shopify's price facet. */
  min: number;
  max: number;
  /** The ends chosen: `min` and `max` while no price is filtered. */
  low: number;
  high: number;
  /** A thumb was let go, or a screen reader moved it: the ends chosen, in whole amounts. */
  onChange: (low: number, high: number) => void;
  /** A thumb was pressed: the sheet stops scrolling until it is let go, so the drag stays the thumb's. */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  /** An amount as the shopper reads it: the shop's money format. */
  formatAmount: (amount: number) => string;
  /** For screen readers: each thumb. */
  lowAccessibilityLabel: string;
  highAccessibilityLabel: string;
  trackColor: string;
  /** The track between the thumbs, and the thumbs' rings. */
  fillColor: string;
  /** The thumbs' insides: the sheet's color. */
  thumbColor: string;
  textColor: string;
}

type Thumb = "low" | "high";

/**
 * A two-thumb price slider, the filter sheet's chips layout (2026-10-14, K-Marie's earlier sheet):
 * the two ends' amounts above the track, the part between the thumbs filled. Built on React Native's
 * own touch responder, with no gesture or animation library, so it works the same on a phone and on
 * the web (§6.2 rule 8: the earlier sheet's Reanimated slider broke the web preview). A drag moves a
 * thumb locally and reports the ends when it is let go, so the sheet doesn't redraw on every frame.
 * Thumbs can meet but never cross; when they sit on each other, the drag's direction picks which one
 * moves. Screen readers move a thumb a twentieth of the range at a time.
 */
export function PriceSlider({
  min,
  max,
  low,
  high,
  onChange,
  onDragStart,
  onDragEnd,
  formatAmount,
  lowAccessibilityLabel,
  highAccessibilityLabel,
  trackColor,
  fillColor,
  thumbColor,
  textColor,
}: PriceSliderProps) {
  const { text, fontScaling } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  // The ends while a thumb is being dragged; null otherwise, when the props are shown.
  const [dragged, setDragged] = useState<{ low: number; high: number } | null>(null);
  // The drag in progress: the thumb held, where the finger started, the ends then and the ends now.
  const drag = useRef<{
    thumb: Thumb;
    startX: number;
    low: number;
    high: number;
    decided: boolean;
    now: { low: number; high: number };
  } | null>(null);

  const span = Math.max(max - min, 0);
  const usable = Math.max(trackWidth - THUMB, 1);
  const shown = dragged ?? { low, high };
  const positionOf = (amount: number) => (span ? ((amount - min) / span) * usable : 0);
  const amountAt = (position: number) => Math.min(max, Math.max(min, Math.round(min + (position / usable) * span)));
  const step = Math.max(1, Math.round(span / 20));

  const moveTo = (pageX: number) => {
    const current = drag.current;
    if (!current) return;
    const moved = pageX - current.startX;
    // Thumbs sitting on each other: the first move's direction says which one the shopper meant.
    if (!current.decided && moved !== 0) {
      if (current.low === current.high) current.thumb = moved < 0 ? "low" : "high";
      current.decided = true;
    }
    const start = current.thumb === "low" ? current.low : current.high;
    const amount = amountAt(positionOf(start) + moved);
    current.now =
      current.thumb === "low"
        ? { low: Math.min(amount, current.high), high: current.high }
        : { low: current.low, high: Math.max(amount, current.low) };
    setDragged(current.now);
  };

  const letGo = () => {
    const finished = drag.current;
    if (!finished) return;
    drag.current = null;
    setDragged(null);
    onDragEnd?.();
    if (finished.now.low !== finished.low || finished.now.high !== finished.high) onChange(finished.now.low, finished.now.high);
  };

  const thumb = (which: Thumb) => {
    const amount = which === "low" ? shown.low : shown.high;
    const moveBy = (change: number) => {
      const next = Math.min(max, Math.max(min, amount + change));
      if (which === "low") onChange(Math.min(next, high), high);
      else onChange(low, Math.max(next, low));
    };
    return (
      <View
        key={which}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={which === "low" ? lowAccessibilityLabel : highAccessibilityLabel}
        accessibilityValue={{ min, max, now: amount, text: formatAmount(amount) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          if (event.nativeEvent.actionName === "increment") moveBy(step);
          if (event.nativeEvent.actionName === "decrement") moveBy(-step);
        }}
        hitSlop={12}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // The sheet's scroller can't take a drag that started on a thumb.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event: GestureResponderEvent) => {
          drag.current = { thumb: which, startX: event.nativeEvent.pageX, low, high, decided: false, now: { low, high } };
          setDragged({ low, high });
          onDragStart?.();
        }}
        onResponderMove={(event: GestureResponderEvent) => moveTo(event.nativeEvent.pageX)}
        onResponderRelease={letGo}
        onResponderTerminate={letGo}
        style={[styles.thumb, { left: positionOf(amount), backgroundColor: thumbColor, borderColor: fillColor }]}
      />
    );
  };

  const lowAt = positionOf(shown.low);
  const highAt = positionOf(shown.high);
  return (
    <View style={styles.root}>
      <View style={styles.amounts}>
        <Text allowFontScaling={fontScaling} style={[{ color: textColor }, text("body", { size: 14 })]}>
          {formatAmount(shown.low)}
        </Text>
        <Text allowFontScaling={fontScaling} style={[{ color: textColor }, text("body", { size: 14 })]}>
          {formatAmount(shown.high)}
        </Text>
      </View>
      <View style={styles.track} onLayout={(event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width)}>
        <View style={[styles.line, { backgroundColor: trackColor }]} />
        <View style={[styles.fill, { left: lowAt + THUMB / 2, width: Math.max(highAt - lowAt, 0), backgroundColor: fillColor }]} />
        {thumb("low")}
        {thumb("high")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  amounts: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: THUMB, justifyContent: "center" },
  line: { position: "absolute", left: THUMB / 2, right: THUMB / 2, height: TRACK, borderRadius: TRACK },
  fill: { position: "absolute", height: TRACK, borderRadius: TRACK },
  thumb: { position: "absolute", top: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 2 },
});
