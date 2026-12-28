import type { OptionState, OptionValueState } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface VariantSelector01Props {
  llPath?: string;
  /**
   * One group per selectable option, each value with its state (selected, available, units left,
   * pre-order). `useProductPage().selection.optionStates` / `useVariantSelection().optionStates` from
   * sdk-shopify.
   */
  groups?: OptionState[];
  onSelect?: (optionName: string, value: string) => void;
  /** Draws nothing while true: the screen decides, such as when a bar at the foot carries the chips instead. */
  hidden?: boolean;

  /** Shown under a sold-out value that can't be pre-ordered. */
  soldOutLabel?: TText;
  /** Shown under a sold-out value that can be pre-ordered (sdk-shopify's `preorder`), in place of the sold-out word. */
  preorderLabel?: TText;
  /** After the remaining count, e.g. "20 Left". */
  leftSuffix?: TText;
  showStockCounts?: TBoolean;
  /**
   * How the chosen value is drawn: `filled` with the accent color (the default), or `outlined`, a
   * thicker accent outline on the plain chip (the 2026-10-08 Add to Bag sheet's).
   */
  selectedStyle?: TEnum<"filled" | "outlined">;
  /**
   * How a sold-out value is drawn: `note`, the sold-out word under it (the default), or `crossedOut`,
   * its value struck through and dimmed (the 2026-10-08 Add to Bag sheet's). Either way it stays
   * selectable, so the shopper sees that choice (its photo, the bar's Sold out), and a screen reader hears
   * the sold-out word. A value that can be pre-ordered is never crossed out: it has the pre-order word under it.
   */
  soldOutStyle?: TEnum<"note" | "crossedOut">;
  /** "Select a size" before a choice; `{option}` is the option name, lower case. */
  promptTemplate?: TText;
  /** "Size: M" after a choice; `{option}` is the option name, `{value}` the choice. Default: "{option}: {value}". */
  selectedPromptTemplate?: TText;
  /** Where the prompt sits: `above` the chips (the default), or `inline`, at the start of their row. */
  promptPlacement?: TEnum<"above" | "inline">;

  /** The chosen chip's fill, or its outline when outlined. Default: the theme's primary. */
  accentColor?: TColor;
  /** The other chips' outline. Default: grey, #D4D4D4. */
  chipBorderColor?: TColor;
  /** Chip height, 32–56. Not used once `chipPaddingVertical` is set. */
  chipHeight?: TNumber;
  /** Room above and below a chip's value, 0–16: the chip is then its value's height plus this. Unset: `chipHeight`. */
  chipPaddingVertical?: TNumber;
  /** Room either side of a chip's value, 0–16. Default: 14. */
  chipPaddingHorizontal?: TNumber;
  /** Chip corner radius, 0–28. */
  chipRadius?: TNumber;
  /** Default: the theme's onBackground. */
  promptColor?: TColor;
  promptTypography?: TTypography;
  /** The values' words. Default: the theme's onBackground. */
  valueColor?: TColor;
  /** The chosen value's words on its filled chip. Default: the theme's onPrimary. */
  selectedValueColor?: TColor;
  valueTypography?: TTypography;
  /** The stock count under a chip. Default: grey, #707070. */
  countColor?: TColor;
  /** Behind the whole tile. Default: none, the page shows through. */
  backgroundColor?: TColor;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  soldOutLabel: "Sold Out",
  preorderLabel: "Pre-order",
  leftSuffix: "Left",
  promptTemplate: "Select a {option}",
  selectedPromptTemplate: "{option}: {value}",
};

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingLeft: 16 };

/**
 * One value's state as sdk-shopify gives it. `preorder` came with sdk-shopify 0.19.0; from an older
 * SDK it is missing, and the value reads as before: Sold Out when sold out.
 */
type OptionValue = OptionValueState & { preorder?: boolean };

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

/** A chip padding the PM set, held to 0–16; null when unset or not a number, for the chip's own look. */
function chipPadding(value: unknown): number | null {
  const isSet = typeof value === "number" || (typeof value === "string" && value.trim() !== "");
  return isSet && Number.isFinite(Number(value)) ? clamp(value, 0, 16, 0) : null;
}

/**
 * One chip row per product option, drawn from sdk-shopify's option states: no stock or variant
 * logic here. Stock is per combination, so a Size's count follows the selected colour and vice
 * versa. Sold-out values stay selectable: the screen's bar then says Sold out, disabled, instead of Add
 * to Cart, or offers Preauthorize Now for a value that can be pre-ordered (ENG-607: it says the pre-order
 * word, not Sold Out, and is never crossed out). A count shows only while there are units left: an
 * oversold value (below 0) shows none.
 */
export default function VariantSelector01({
  groups = [],
  onSelect,
  hidden = false,
  soldOutLabel = DEFAULTS.soldOutLabel,
  preorderLabel = DEFAULTS.preorderLabel,
  leftSuffix = DEFAULTS.leftSuffix,
  showStockCounts = true,
  selectedStyle = "filled",
  soldOutStyle = "note",
  promptTemplate = DEFAULTS.promptTemplate,
  selectedPromptTemplate,
  promptPlacement = "above",
  accentColor,
  chipBorderColor,
  chipHeight,
  chipPaddingVertical,
  chipPaddingHorizontal,
  chipRadius,
  promptColor,
  promptTypography,
  valueColor,
  selectedValueColor,
  valueTypography,
  countColor,
  backgroundColor,
  spacing,
}: VariantSelector01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hidden === true || groups.length === 0) return null;

  const height = clamp(chipHeight, 32, 56, 44);
  // Set, the chip is as tall as its value and this room; unset (or not a number), today's fixed height.
  const paddingVertical = chipPadding(chipPaddingVertical);
  const paddingHorizontal = chipPadding(chipPaddingHorizontal) ?? 14;
  // Anything but "inline" (a bad publish included) keeps the prompt above.
  const inline = promptPlacement === "inline";
  const chosenTemplate = (typeof selectedPromptTemplate === "string" && selectedPromptTemplate) || DEFAULTS.selectedPromptTemplate;
  // Anything but the second choice (a bad publish included) is the default.
  const outlined = selectedStyle === "outlined";
  const crossedOut = soldOutStyle === "crossedOut";
  const radius = clamp(chipRadius, 0, 28, 28);
  const colors = {
    primary: getThemeValue(accentColor, "colors.primary"),
    outline: getThemeValue(chipBorderColor, "#D4D4D4"),
    prompt: getThemeValue(promptColor, "colors.onBackground"),
    text: getThemeValue(valueColor, "colors.onBackground"),
    secondaryText: getThemeValue(countColor, "#707070"),
    textOnPrimary: getThemeValue(selectedValueColor, "colors.onPrimary"),
    // Only a colour the PM set: anything else (empty, a bad publish that is no colour) is none.
    background: getThemeValue(backgroundColor),
  };
  // Inline, the prompt lines up with the chips: the chip's height, or its padding and 1pt border.
  const inlinePromptBox = paddingVertical == null ? { height } : { paddingVertical: paddingVertical + 1 };
  // "Size: M" once chosen, "Select a size" before.
  const promptText = (group: OptionState) => (
    <Text allowFontScaling={fontScaling} style={[{ color: colors.prompt }, text("body", { size: 14 }, promptTypography)]}>
      {group.selectedValue
        ? chosenTemplate.split("{option}").join(group.name).split("{value}").join(group.selectedValue)
        : promptTemplate.replace("{option}", group.name.toLowerCase())}
    </Text>
  );

  return (
    <View style={[styles.root, !!colors.background && { backgroundColor: colors.background }, spacingStyle(spacing, SPACING)]}>
      {groups.map((group) => (
        <View key={group.name} style={inline ? styles.groupInline : styles.group}>
          {inline ? <View style={[styles.inlinePrompt, inlinePromptBox]}>{promptText(group)}</View> : promptText(group)}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={inline ? styles.inlineChips : undefined}
            contentContainerStyle={styles.chips}
          >
            {group.values.map(({ value, selected, available, quantityAvailable, preorder }: OptionValue) => {
              // Sold out, but sold on its pre-order plan: the bar offers Preauthorize Now for it, not Sold out.
              const canPreorder = preorder === true;
              const soldOut = !available && !canPreorder;
              // Under the chip: the pre-order word, Sold Out when sold out, else how many are left (nothing
              // when the store doesn't track it or has none left: an oversold value is below 0).
              const stockNote = canPreorder
                ? preorderLabel
                : soldOut
                  ? soldOutLabel
                  : quantityAvailable != null && quantityAvailable > 0
                    ? `${quantityAvailable} ${leftSuffix}`
                    : "";
              // A crossed-out value says it on the chip, so nothing under it.
              const crossed = crossedOut && soldOut;
              const filled = selected && !outlined;
              const borderWidth = selected && outlined ? 2 : 1;
              // A screen reader hears the note with the chip ("Size M, 6 Left"), and Sold Out or the pre-order word even with the counts hidden.
              const spokenNote = showStockCounts || soldOut || canPreorder ? stockNote : "";
              return (
                <View key={value} style={styles.chipColumn}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={spokenNote ? `${group.name} ${value}, ${spokenNote}` : `${group.name} ${value}`}
                    accessibilityState={{ selected }}
                    onPress={() => onSelect?.(group.name, value)}
                    style={({ pressed }) => [
                      styles.chip,
                      // Sized by its padding, the thicker outline comes off the padding, so a chosen chip is no taller.
                      paddingVertical == null ? { minWidth: height, height } : { paddingVertical: Math.max(0, paddingVertical - (borderWidth - 1)) },
                      {
                        paddingHorizontal,
                        borderRadius: radius,
                        borderColor: selected ? colors.primary : colors.outline,
                        borderWidth,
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
  // Inline: the prompt, then the chips' row beside it; both from the top, the prompt as tall as a chip.
  groupInline: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  inlinePrompt: { justifyContent: "center" },
  inlineChips: { flex: 1 },
  chips: { gap: 10, paddingRight: 16 },
  chipColumn: { alignItems: "center", gap: 6 },
  chip: { alignItems: "center", justifyContent: "center", borderWidth: 1 },
  crossedOut: { textDecorationLine: "line-through", opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
