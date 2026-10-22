import type { OptionState, OptionValueState, ProductVariant } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { VariantSelector01Props } from "./index";

/** A value's state as the SDK works it out: stock is the variant with this value and the other option as chosen. */
interface ValueState {
  selected?: boolean;
  /** Units left; null when the store doesn't track this one. 0 is sold out; below 0, oversold. */
  left: number | null;
  /** Sold out (0 or below) but still for sale on its pre-order plan: sdk-shopify's `preorder`. */
  preorder?: boolean;
}

/** The store's pre-order plan, on each value that can be pre-ordered. */
const PREORDER_PLAN = { id: "gid://shopify/SellingPlan/1", name: "Pre-order" };

/**
 * One value of an option with its state, and the variant choosing it would give. `preorder` is
 * sdk-shopify 0.19.0's; the tile reads it as missing on an older SDK.
 */
function optionValue(optionName: string, value: string, { selected = false, left, preorder = false }: ValueState): OptionValueState & { preorder: boolean } {
  // As the SDK says: 0 left is gone, whatever the plan; an oversold count (below 0) is still for sale.
  const available = left !== 0;
  const variant: ProductVariant = {
    id: `gid://shopify/ProductVariant/${optionName.toLowerCase()}-${value.toLowerCase()}`,
    title: value,
    sku: null,
    availableForSale: available || preorder,
    quantityAvailable: left,
    price: { amount: "58.00", currencyCode: "USD" },
    compareAtPrice: null,
    selectedOptions: [{ name: optionName, value }],
    image: null,
    sellingPlan: preorder ? PREORDER_PLAN : null,
  };
  return { value, selected, variant, available, quantityAvailable: left, preorder };
}

function option(name: string, values: Record<string, ValueState>): OptionState {
  const states = Object.entries(values).map(([value, state]) => optionValue(name, value, state));
  return { name, selectedValue: states.find((state) => state.selected)?.value ?? null, values: states };
}

/** The Linen Shirt Dress in Ivory, size M: Wine is sold out in M, L is sold out in Ivory, XL isn't tracked. */
const color = option("Color", { Ivory: { selected: true, left: 6 }, Sage: { left: 3 }, Wine: { left: 0 } });
const size = option("Size", { S: { left: 4 }, M: { selected: true, left: 6 }, L: { left: 0 }, XL: { left: null } });

/** The same dress with the sold-out L chosen: the screen then offers the waitlist. */
const soldOutSize = option("Size", { S: { left: 4 }, M: { left: 6 }, L: { selected: true, left: 0 }, XL: { left: null } });

/**
 * Sizes on the store's pre-order plan: L sold out (0 left) and XL oversold (10 more ordered than the
 * store had), both pre-ordered; XXL sold out with no plan, the waitlist.
 */
const preorderSizes = option("Size", {
  S: { left: 4 },
  M: { selected: true, left: 6 },
  L: { left: 0, preorder: true },
  XL: { left: -10, preorder: true },
  XXL: { left: 0 },
});

/** The same sizes as an SDK older than sdk-shopify 0.19.0 gives them: without `preorder`. */
const preorderSizesFromOlderSdk: OptionState = {
  ...preorderSizes,
  values: preorderSizes.values.map(({ value, selected, variant, available, quantityAvailable }) => ({ value, selected, variant, available, quantityAvailable }) as OptionValueState),
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  chosen: { groups: [color, size] },
  nothingChosenYet: {
    groups: [
      option("Color", { Ivory: { left: 6 }, Sage: { left: 3 } }),
      option("Size", { S: { left: 4 }, M: { left: 6 } }),
    ],
  },
  soldOutValueChosen: { groups: [color, soldOutSize] },
  sizeOnly: { groups: [size] },
  countsHidden: { groups: [color, size], showStockCounts: false },
  // The PM's own wording for the prompt, the sold-out note and the count.
  ownWording: {
    groups: [option("Color", { Ivory: { left: 6 }, Wine: { left: 0 } }), option("Size", { S: { left: 4 } })],
    promptTemplate: "Pick your {option}",
    waitlistLabel: "Join waitlist",
    leftSuffix: "to go",
  },
  // The 2026-10-08 Add to Bag sheet's look: square boxes, the chosen one outlined, sold-out ones crossed out.
  boxes: { groups: [color, soldOutSize], chipRadius: 0, selectedStyle: "outlined", soldOutStyle: "crossedOut", accentColor: "#1C1714" },
  // Sold-out sizes that can be pre-ordered (one oversold) say the pre-order word; one that can't, Waitlist.
  preorder: { groups: [color, preorderSizes] },
  // The same on the Add to Bag sheet's look: only the size that can't be pre-ordered is crossed out.
  preorderBoxes: { groups: [preorderSizes], chipRadius: 0, selectedStyle: "outlined", soldOutStyle: "crossedOut", accentColor: "#1C1714" },
  // The PM's own pre-order word.
  preorderOwnWording: { groups: [preorderSizes], preorderLabel: "Pre-order now" },
  // From an SDK without `preorder`: sold-out sizes say Waitlist as before, and the oversold one no count.
  preorderFromOlderSdk: { groups: [preorderSizesFromOlderSdk] },
  // A product with one variant has no options to choose.
  noOptions: { groups: [] },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    groups: [color, size],
    chipHeight: "tall" as unknown as TNumber,
    chipRadius: -6,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  // A bar at the foot of the page: white on black, the prompt at the start of the row ("Size :"),
  // small chips sized by their padding, and the chosen one's words in black on white.
  footerBar: {
    groups: [color, size],
    backgroundColor: "#030303",
    promptPlacement: "inline",
    selectedPromptTemplate: "{option} :",
    chipRadius: 8,
    chipPaddingVertical: 3,
    chipPaddingHorizontal: 6,
    chipBorderColor: "#FFFFFF",
    accentColor: "#FFFFFF",
    selectedValueColor: "#030303",
    valueColor: "#FFFFFF",
    promptColor: "#FFFFFF",
    showStockCounts: false,
    soldOutStyle: "crossedOut",
  },
  // The prompt inline beside chips of the fixed height, with the PM's words after a choice.
  inlinePrompt: { groups: [size], promptPlacement: "inline", selectedPromptTemplate: "{value} chosen ({option})" },
  // Chips sized by their padding, the chosen one outlined: its thicker outline comes off its padding.
  paddedOutlined: { groups: [soldOutSize], chipPaddingVertical: 4, selectedStyle: "outlined" },
  // Only the room at the sides: the fixed height stays.
  sidePaddingOnly: { groups: [size], chipPaddingHorizontal: 6 },
  // The screen hides the chips (a bar at the foot carries them).
  hidden: { groups: [color, size], hidden: true },
  // What a bad publish could send to the new options.
  badNewOptions: {
    groups: [color, size],
    promptPlacement: "beside" as "above",
    selectedPromptTemplate: "",
    chipPaddingVertical: "roomy" as unknown as TNumber,
    chipPaddingHorizontal: 40,
    backgroundColor: "  ",
  },
  paddingBelowZero: { groups: [size], chipPaddingVertical: -3 },
  // The PM's colours as the theme's: a bar in primary with onPrimary words, the chosen chip in the page's colour with onBackground words.
  themeColours: {
    groups: [color, size],
    backgroundColor: "colors.primary",
    accentColor: "colors.background",
    selectedValueColor: "colors.onBackground",
    chipBorderColor: "colors.onPrimary",
    promptColor: "colors.onPrimary",
    valueColor: "colors.onPrimary",
    countColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    groups: [color, size],
    backgroundColor: "#12",
    accentColor: "grey-ish",
    chipBorderColor: "  ",
    promptColor: 7 as unknown as string,
    valueColor: "colors.",
    selectedValueColor: "#GGGGGG",
    countColor: "",
  },
} satisfies Record<string, VariantSelector01Props>;
