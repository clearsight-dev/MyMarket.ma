import type { OptionState } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface VariantSelector01Props {
  llPath?: string;
  /**
   * One group per selectable option, each value with its state (selected, available, units left).
   * `useProductPage().selection.optionStates` / `useVariantSelection().optionStates` from sdk-shopify.
   */
  groups?: OptionState[];
  onSelect?: (optionName: string, value: string) => void;

  /** Shown under a sold-out value. */
  waitlistLabel?: TText;
  /** After the remaining count, e.g. "20 Left". */
  leftSuffix?: TText;
  showStockCounts?: TBoolean;
  /**
   * How the chosen value is drawn: `filled` with the accent color (the default), or `outlined`, a
   * thicker accent outline on the plain chip (the 2026-10-08 Add to Bag sheet's).
   */
  selectedStyle?: TEnum<"filled" | "outlined">;
  /**
   * How a sold-out value is drawn: `note`, the waitlist word under it (the default), or `crossedOut`,
   * its value struck through and dimmed (the 2026-10-08 Add to Bag sheet's). Either way it stays
   * selectable, for the waitlist, and a screen reader hears the waitlist word.
   */
  soldOutStyle?: TEnum<"note" | "crossedOut">;
  /** "Select a size" before a choice; `{option}` is the option name, lower case. */
  promptTemplate?: TText;

  accentColor?: TColor;
  chipBorderColor?: TColor;
  /** Chip height, 32–56. */
  chipHeight?: TNumber;
  /** Chip corner radius, 0–28. */
  chipRadius?: TNumber;
  promptColor?: TColor;
  promptTypography?: TTypography;
  valueColor?: TColor;
  valueTypography?: TTypography;
  countColor?: TColor;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = { waitlistLabel: "Waitlist", leftSuffix: "Left", promptTemplate: "Select a {option}" };

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingLeft: 16 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * One chip row per product option, drawn from sdk-shopify's option states: no stock or variant
 * logic here. Stock is per combination, so a Size's count follows the selected colour and vice
 * versa. Sold-out values stay selectable: the screen then offers the waitlist instead of Add to Cart.
 */
export default function VariantSelector01({
  groups = [],
  onSelect,
  waitlistLabel = DEFAULTS.waitlistLabel,
  leftSuffix = DEFAULTS.leftSuffix,
  showStockCounts = true,
  selectedStyle = "filled",
  soldOutStyle = "note",
  promptTemplate = DEFAULTS.promptTemplate,
  accentColor,
  chipBorderColor,
  chipHeight,
  chipRadius,
  promptColor,
  promptTypography,
  valueColor,
  valueTypography,
  countColor,
  spacing,
}: VariantSelector01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (groups.length === 0) return null;

  const height = clamp(chipHeight, 32, 56, 44);
  // Anything but the second choice (a bad publish included) is the default.
  const outlined = selectedStyle === "outlined";
  const crossedOut = soldOutStyle === "crossedOut";
  const radius = clamp(chipRadius, 0, 28, 28);
  const colors = {
    primary: getThemeValue(accentColor ?? "colors.primary"),
    outline: getThemeValue(chipBorderColor ?? "colors.control"),
    prompt: getThemeValue(promptColor ?? "colors.text"),
    text: getThemeValue(valueColor ?? "colors.text"),
    secondaryText: getThemeValue(countColor ?? "colors.muted"),
    textOnPrimary: getThemeValue("colors.onPrimary"),
  };

  return (
    <View style={[styles.root, spacingStyle(spacing, SPACING)]}>
      {groups.map((group) => (
        <View key={group.name} style={styles.group}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.prompt }, text("body", { size: 14 }, promptTypography)]}>
            {group.selectedValue
              ? `${group.name}: ${group.selectedValue}`
              : promptTemplate.replace("{option}", group.name.toLowerCase())}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {group.values.map(({ value, selected, available, quantityAvailable }) => {
              // Under the chip: Waitlist when sold out, else how many are left (nothing when the store doesn't track it).
              const stockNote = !available ? waitlistLabel : quantityAvailable != null ? `${quantityAvailable} ${leftSuffix}` : "";
              // A crossed-out value says it on the chip, so nothing under it.
              const crossed = crossedOut && !available;
              const filled = selected && !outlined;
              // A screen reader hears the note with the chip ("Size M, 6 Left"), and Waitlist even with the counts hidden.
              const spokenNote = showStockCounts || !available ? stockNote : "";
              return (
                <View key={value} style={styles.chipColumn}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={spokenNote ? `${group.name} ${value}, ${spokenNote}` : `${group.name} ${value}`}
                    accessibilityState={{ selected }}
                    onPress={() => onSelect?.(group.name, value)}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        minWidth: height,
                        height,
                        borderRadius: radius,
                        borderColor: selected ? colors.primary : colors.outline,
                        borderWidth: selected && outlined ? 2 : 1,
                        backgroundColor: filled ? colors.primary : "transparent",
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      allowFontScaling={fontScaling}
                      style={[
                        { color: filled ? colors.textOnPrimary : colors.text },
                        crossed ? styles.crossedOut : null,
                        text("body", { size: 14, weight: filled ? "600" : "400" }, valueTypography),
                      ]}
                    >
                      {value}
                    </Text>
                  </Pressable>
                  {showStockCounts && !crossed && (
                    // Already read with the chip, so not read again on its own.
                    <Text
                      allowFontScaling={fontScaling}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={[{ color: colors.secondaryText }, text("caption", { size: 10.5 })]}
                    >
                      {stockNote}
                    </Text>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  group: { gap: 10 },
  chips: { gap: 10, paddingRight: 16 },
  chipColumn: { alignItems: "center", gap: 6 },
  chip: { alignItems: "center", justifyContent: "center", borderWidth: 1, paddingHorizontal: 14 },
  crossedOut: { textDecorationLine: "line-through", opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
