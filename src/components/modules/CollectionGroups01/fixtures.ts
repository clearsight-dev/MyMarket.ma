import type { TShopifyCollectionList, TSpacing } from "@tiledev/types";
import type { CollectionGroups01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = `https://cdn.example.com/collections/${handle}.jpg`) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const women: TShopifyCollectionList = [pick("skin-care", "Skin Care"), pick("bath-care", "Bath Care"), pick("lip-care", "Lip Care"), pick("kuoca", "Kuoca")];
const men: TShopifyCollectionList = [pick("face-care", "Face Care"), pick("hair-care", "Hair Care"), pick("aromatica", "Aromatica"), pick("barulab", "Barulab")];

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // The old Grouped Collection Grid: WOMEN and MEN tabs across the top, the open group's cards two to a
  // line, each a square photo beside the collection's name in a hairline frame.
  twoGroups: { firstGroupName: "Women", firstGroupCollections: women, secondGroupName: "Men", secondGroupCollections: men },
  // The PM's colours as the theme's: the open tab in the brand's colour.
  themeColours: {
    firstGroupName: "Women",
    firstGroupCollections: women,
    secondGroupName: "Men",
    secondGroupCollections: men,
    selectedTabColor: "colors.primary",
    selectedTabTextColor: "colors.onPrimary",
    tabColor: "colors.background",
    tabTextColor: "colors.accent",
    cardColor: "colors.accent",
    cardBorderColor: "colors.primary",
    nameColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    firstGroupName: "Women",
    firstGroupCollections: women,
    secondGroupName: "Men",
    secondGroupCollections: men,
    selectedTabColor: "#12",
    selectedTabTextColor: "grey-ish",
    tabColor: "  ",
    tabTextColor: 7 as unknown as string,
    cardColor: "colors.",
    cardBorderColor: "#GGGGGG",
    nameColor: "ink",
  },
  // A card per line.
  oneColumn: { layout: "oneColumn", firstGroupName: "Women", firstGroupCollections: women, secondGroupName: "Men", secondGroupCollections: men },
  // Four groups; the third has no name, so it is called by its number.
  fourGroups: {
    firstGroupName: "Women",
    firstGroupCollections: women,
    secondGroupName: "Men",
    secondGroupCollections: men,
    thirdGroupCollections: [pick("gifts", "Gifts")],
    fourthGroupName: "Sale",
    fourthGroupCollections: [pick("sale", "Sale")],
  },
  // One group: no tabs, its cards alone.
  oneGroup: { firstGroupName: "Women", firstGroupCollections: women },
  // A group with no collection is left out: the second and fourth here, so two tabs.
  someGroupsEmpty: {
    firstGroupName: "Women",
    firstGroupCollections: women,
    secondGroupName: "Men",
    secondGroupCollections: [],
    thirdGroupName: "Kids",
    thirdGroupCollections: [pick("kids", "Kids Care")],
    fourthGroupName: "Sale",
  },
  // A card without a photo is a plain square; one without words or a handle is left out.
  photoAndCardFallbacks: {
    firstGroupCollections: [pick("new-in", "New In", null), pick("", "No Handle"), pick("blank", "  ")],
  },
  // The PM's look.
  restyled: {
    firstGroupName: "Women",
    firstGroupCollections: women,
    secondGroupName: "Men",
    secondGroupCollections: men,
    selectedTabColor: "#2E7D32",
    selectedTabTextColor: "#FFFFFF",
    tabColor: "#E8F5E9",
    tabTextColor: "#1B5E20",
    tabTypography: { fontSize: 16, textTransform: "none" },
    tabCornerRadius: 20,
    cardColor: "#FAFAFA",
    cardBorderColor: "#C8E6C9",
    cardRadius: 12,
    photoWidth: 80,
    gap: 8,
    nameColor: "#1B5E20",
    nameTypography: { fontSize: 16, fontWeight: "600" },
    spacing: { paddingTop: 0, marginTop: 24 },
  },
  hidden: { firstGroupName: "Women", firstGroupCollections: women, hide: true },
  noGroups: { firstGroupName: "Women", secondGroupName: "Men" },

  // What a bad publish could send: lists that aren't lists, too many cards, words for numbers, an unknown
  // layout, cleared colours, bad spacing.
  badLiveLayerValues: {
    firstGroupName: "Women",
    firstGroupCollections: Array.from({ length: 16 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)),
    secondGroupName: 7 as unknown as string,
    secondGroupCollections: "men" as unknown as TShopifyCollectionList,
    layout: "grid" as unknown as "twoColumns",
    photoWidth: "big" as unknown as number,
    gap: 99,
    cardRadius: -3,
    tabCornerRadius: "round" as unknown as number,
    cardColor: "  ",
    nameColor: "",
    spacing: { marginTop: "lots", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, CollectionGroups01Props>;
