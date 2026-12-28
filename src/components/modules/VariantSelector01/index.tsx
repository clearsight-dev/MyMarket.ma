import type { OptionState, OptionValueState } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
   * The stock line under the options, for the chosen variant: one of three tiers by its units left.
   * Off: no line. Nothing until every option is chosen, nor for a variant the store doesn't track,
   * sold out or on pre-order. Also no line unless `lowStockBelow` is set.
   */
  showStockLine?: TBoolean;
  /** Units left from which the chosen variant reads in stock; below it, the count. 2–100. Unset, empty or 0 (or less): no stock line. */
  lowStockBelow?: TNumber;
  /** At or above `lowStockBelow`. */
  inStockLabel?: TText;
  /** From 2 up to `lowStockBelow`; `{n}` is the count. */
  fewLeftLabel?: TText;
  /** Exactly one left. */
  lastOneLabel?: TText;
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
  /** The in-stock tier's dot. Default: the theme's primary. */
  inStockDotColor?: TColor;
  /** The few-left tier's dot. Default: the theme's accent. */
  fewLeftDotColor?: TColor;
  /** The last-one tier's dot. Default: the theme's onBackground. */
  lastOneDotColor?: TColor;
  /** The in-stock line's words. Default: the theme's onBackground. */
  inStockTextColor?: TColor;
  /** The few-left line's words. Default: the theme's onBackground. */
  fewLeftTextColor?: TColor;
  /** The last-one line's words. Default: the theme's onBackground. */
  lastOneTextColor?: TColor;
  stockLineTypography?: TTypography;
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
  inStockLabel: "In stock",
  fewLeftLabel: "Only {n} left",
  lastOneLabel: "Only 1 left",
};

type StockTier = "inStock" | "fewLeft" | "lastOne";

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
  showStockLine = true,
  lowStockBelow,
  inStockLabel = DEFAULTS.inStockLabel,
  fewLeftLabel = DEFAULTS.fewLeftLabel,
  lastOneLabel = DEFAULTS.lastOneLabel,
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
  inStockDotColor,
  fewLeftDotColor,
  lastOneDotColor,
  inStockTextColor,
  fewLeftTextColor,
  lastOneTextColor,
  stockLineTypography,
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
    inStockDot: getThemeValue(inStockDotColor, "colors.primary"),
    fewLeftDot: getThemeValue(fewLeftDotColor, "colors.accent"),
    lastOneDot: getThemeValue(lastOneDotColor, "colors.onBackground"),
    inStockText: getThemeValue(inStockTextColor, "colors.onBackground"),
    fewLeftText: getThemeValue(fewLeftTextColor, "colors.onBackground"),
    lastOneText: getThemeValue(lastOneTextColor, "colors.onBackground"),
    // Only a colour the PM set: anything else (empty, a bad publish that is no colour) is none.
    background: getThemeValue(backgroundColor),
  };
  // The chosen variant's units left: with every option chosen, the last group's chosen value is that variant.
  const chosen = groups.every((group) => group.selectedValue != null)
    ? (groups[groups.length - 1].values.find((state) => state.selected) as OptionValue | undefined)
    : undefined;
  const left = chosen && chosen.available && chosen.preorder !== true ? chosen.quantityAvailable : null;
  // No finite threshold above 0, no line (unset, null, 0 or less, or not a number); a positive one is held to 2-100.
  const threshold = typeof lowStockBelow === "number" && Number.isFinite(lowStockBelow) && lowStockBelow > 0 ? Math.round(clamp(lowStockBelow, 2, 100, 2)) : null;
  const tier: StockTier | null =
    showStockLine === false || threshold == null || left == null || left <= 0 ? null : left === 1 ? "lastOne" : left < threshold ? "fewLeft" : "inStock";
  // A bad publish of a word (null, a number) is its default; only the chosen tier's words are built.
  const word = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
  const stockWords = (chosenTier: StockTier) =>
    chosenTier === "fewLeft"
      ? word(fewLeftLabel, DEFAULTS.fewLeftLabel).split("{n}").join(String(left))
      : chosenTier === "lastOne"
        ? word(lastOneLabel, DEFAULTS.lastOneLabel)
        : word(inStockLabel, DEFAULTS.inStockLabel);
  const stockLine = tier && {
    words: stockWords(tier),
    dot: colors[`${tier}Dot`],
    color: colors[`${tier}Text`],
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
      {stockLine && (
        <View style={styles.stockLine} accessible accessibilityLabel={stockLine.words}>
          <StockDot color={stockLine.dot} />
          <View style={styles.stockSentences}>
            {sentencesOf(stockLine.words).map((part) => (
              <Text key={part} allowFontScaling={fontScaling} style={[styles.stockWords, { color: stockLine.color }, text("body", { size: 14 }, stockLineTypography)]}>
                {part.replace(/ (\S+)$/, "\u00A0$1")}
              </Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** The stock line in two parts: up to its last sentence end (an emoji straight after it included), and the rest. */
function sentencesOf(words: string): string[] {
  const split = /^(.*[.!?](?:\s*\p{Extended_Pictographic})*)\s+(\S.*)$/u.exec(words);
  return split ? [split[1], split[2]] : [words];
}

/** The stock line's dot, with a ring that grows to 2.3x and fades every 2 s. */
function StockDot({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const ring = {
    backgroundColor: color,
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] }) }],
  };
  return (
    <View style={styles.dotBox}>
      <Animated.View style={[styles.dot, styles.ring, ring]} />
      <View testID="stockDot" style={[styles.dot, { backgroundColor: color }]} />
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
  stockLine: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  dotBox: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  ring: { position: "absolute" },
  stockSentences: { flex: 1, flexDirection: "row", flexWrap: "wrap", columnGap: 4 },
  stockWords: { flexShrink: 0, maxWidth: "100%", lineHeight: 20 },
});
