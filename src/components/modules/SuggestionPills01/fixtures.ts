import type { TSpacing, TTypography } from "@tiledev/types";
import type { SuggestionPills01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = null) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const pills = [
  pick("tops", "Tops"),
  pick("t-shirts", "T-Shirts"),
  pick("shoes-accessories", "Shoes & Accessories"),
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 pills, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)) },
  byCategory: { title: "Shop by category", items: pills },
  noHeading: { items: pills },
  headingHidden: { title: "Shop by category", showTitle: false, items: pills },
  noIcon: { title: "Shop by category", items: pills, showIcon: false },
  otherIcon: { items: pills, icon: "pricetag-outline" },
  blankIcon: { items: pills, icon: "  " },
  // Pills that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      pick("  tops  ", "Tops"),
      pick("sale", ""),
      pick("", "Sale"),
    ],
  },
  noPills: { title: "Shop by category", items: [] },
  itemsNotAList: { title: "Shop by category", items: "tops" as unknown as SuggestionPills01Props["items"] },
  hidden: { title: "Shop by category", items: pills, hide: true },

  // The PM's look.
  restyled: {
    title: "Popular Searches",
    items: pills,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#1B5E20",
    labelTypography: { fontSize: 14 },
    iconColor: "#D4A373",
    spacing: { marginTop: 0, paddingBottom: 8 },
  },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "Shop by category",
    items: pills,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots" } as unknown as TSpacing,
  },

  // A collection's rail: rounded outlined pills a gap apart, the collection on screen filled.
  outlinedRail: {
    items: pills,
    showIcon: false,
    pillColor: "colors.background",
    pillBorderColor: "colors.border",
    pillBorderWidth: "1",
    pillCornerRadius: 24,
    pillSpacing: { paddingRight: 12, paddingLeft: 12 },
    pillGap: 8,
    selectedPillColor: "colors.primary",
    selectedLabelColor: "colors.onPrimary",
    selectedHandle: "t-shirts",
  },
  hairlineOutline: { items: pills, pillBorderWidth: "hairline", pillBorderColor: "#9E9E9E" },
  // The chosen pill in its default colours, its handle with spaces round it.
  chosenByDefault: { items: pills, selectedHandle: "  tops  " },
  // A handle no pill has: none is chosen.
  chosenNotInList: { items: pills, selectedHandle: "sale" },
  // What a bad publish could send to the pills' look.
  badPillLook: {
    items: pills,
    pillColor: "  ",
    pillBorderWidth: "thick" as unknown as "1",
    pillCornerRadius: "round" as unknown as number,
    pillSpacing: { paddingTop: "lots", paddingLeft: -4 } as unknown as TSpacing,
    pillGap: "wide" as unknown as number,
    selectedHandle: 42 as unknown as string,
  },
} satisfies Record<string, SuggestionPills01Props>;
