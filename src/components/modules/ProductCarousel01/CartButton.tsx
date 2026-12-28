import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/core/providers";

/** The room the − 2 + box takes at each height. */
export const stepperWidth = (size: number) => Math.round(size * 1.9);

interface CartButtonProps {
  /** How many the cart holds: none draws the +, any draws − 2 +. */
  quantity: number;
  /** The cart is being written. */
  busy: boolean;
  disabled: boolean;
  /** Off when the cart holds all there is in stock. */
  canAddMore: boolean;
  size: number;
  /** Across the card instead of a square: the + and the − 2 + take the same room, so nothing moves. */
  wide?: boolean;
  colors: { button: string; icon: string; box: string; boxInk: string };
  /** For screen readers; `add` names the product, and `{count}` in `quantity` becomes how many. */
  words: { add: string; adding: string; increase: string; decrease: string; quantity: string; product: string };
  onAdd: () => void;
  onChange: (by: 1 | -1) => void;
  style: StyleProp<ViewStyle>;
}

/**
 * A card's cart button: a square + (or one across the card), and once the product is in the cart, how many with a − and a +. The same
 * file in each tile whose cards have it.
 */
export function CartButton({ quantity, busy, disabled, canAddMore, size, wide = false, colors, words, onAdd, onChange, style }: CartButtonProps) {
  const { text, fontScaling } = useTheme();
  if (quantity > 0) {
    const step = (by: 1 | -1, label: string, off: boolean) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${words.product}`}
        accessibilityState={{ disabled: off || busy }}
        disabled={off || busy}
        hitSlop={{ top: 6, bottom: 6, left: by < 0 ? 6 : 0, right: by > 0 ? 6 : 0 }}
        onPress={() => onChange(by)}
        style={({ pressed }) => [styles.step, { width: size * (wide ? 1.2 : 0.65), height: size }, (off || pressed) && styles.faded]}
      >
        <Ionicons name={by > 0 ? "add" : "remove"} size={size * 0.45} color={colors.boxInk} />
      </Pressable>
    );
    return (
      <View style={[style, styles.box, { width: wide ? undefined : stepperWidth(size), height: size, backgroundColor: colors.box }]}>
        {step(-1, words.decrease, false)}
        <View style={styles.count} accessible accessibilityLabel={words.quantity.split("{count}").join(String(quantity))} accessibilityLiveRegion="polite">
          {busy ? (
            <ActivityIndicator size="small" color={colors.boxInk} />
          ) : (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.boxInk }, text("body", { size: 14, weight: "700" })]}>{quantity}</Text>
          )}
        </View>
        {step(1, words.increase, !canAddMore)}
      </View>
    );
  }
  const square = [style, styles.square, { width: wide ? undefined : size, height: size, backgroundColor: colors.button }];
  return busy ? (
    <View style={square}>
      <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.adding} size="small" color={colors.icon} />
    </View>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words.add}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onAdd}
      style={({ pressed }) => [square, pressed && styles.pressed]}
    >
      <Ionicons name="add" size={size * (wide ? 0.55 : 0.6)} color={colors.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  square: { borderRadius: 10, alignItems: "center", justifyContent: "center" },
  box: { flexDirection: "row", alignItems: "center", borderRadius: 10 },
  step: { alignItems: "center", justifyContent: "center" },
  count: { flex: 1, alignItems: "center", justifyContent: "center" },
  faded: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
});
