import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** The most cards a group draws: they're laid out without recycling (§6.4's list rule; each list field's `max`). */
const MAX_CARDS = 12;

export interface CollectionGroups01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /**
   * Up to four groups, each a name and the collections the PM picked (the dashboard's collection list):
   * a tab per group over its cards, the first group's open (the old Grouped Collection Grid's WOMEN and
   * MEN). A group with no collection is left out; a group without a name is called by its number.
   */
  firstGroupName?: TText;
  firstGroupCollections?: TShopifyCollectionList;
  secondGroupName?: TText;
  secondGroupCollections?: TShopifyCollectionList;
  thirdGroupName?: TText;
  thirdGroupCollections?: TShopifyCollectionList;
  fourthGroupName?: TText;
  fourthGroupCollections?: TShopifyCollectionList;

  /**
   * `twoColumns` (the default): the open group's cards two to a line, each a photo beside the
   * collection's name (the old Grouped Collection Grid). `oneColumn`: a card per line.
   */
  layout?: TEnum<"twoColumns" | "oneColumn">;

  /** The open group's tab. Default: "colors.text". */
  selectedTabColor?: TColor;
  /** The open group's tab's words. Default: "colors.background". */
  selectedTabTextColor?: TColor;
  /** The other tabs. Default: "colors.surface". */
  tabColor?: TColor;
  /** The other tabs' words. Default: "colors.text". */
  tabTextColor?: TColor;
  /** Over the default: body, size 14, bold, in capitals. */
  tabTypography?: TTypography;
  /** The tab row's corners, 0–24 (default 4). */
  tabCornerRadius?: TNumber;

  /** Each card's fill. Default: "colors.background". */
  cardColor?: TColor;
  /** The hairline round each card. Default: "colors.border". */
  cardBorderColor?: TColor;
  /** Each card's corners, 0–16 (default 4). */
  cardRadius?: TNumber;
  /** The photo's width at the card's left, a square, 40–120 (default 56). */
  photoWidth?: TNumber;
  /** Between the cards, 4–24 (default 12). */
  gap?: TNumber;
  /** The collection's name. Default: "colors.text". */
  nameColor?: TColor;
  /** Over the default: body, size 14. */
  nameTypography?: TTypography;
  /** Padding and margin of the section. Default: 16 at the sides, 12 above and below. */
  spacing?: TSpacing;

  /** A card's tap, with its collection's handle: the screen opens it. */
  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { groupName: "Group {number}", photoWidth: 56, gap: 12, cardRadius: 4, tabCornerRadius: 4 };

const SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };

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

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** A colour the PM set, else the fallback (an emptied colour is the fallback). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

interface CollectionCard {
  handle: string;
  words: string;
  imageUrl: string | null;
}

interface Group {
  /** Its place among the four, from 1: what a group without a name is called by. */
  number: number;
  name: string;
  cards: CollectionCard[];
}

/** A group's cards: the collections with a handle and words, at most 12. A publish may send anything, so each is checked. */
function cardsOf(collections: unknown): CollectionCard[] {
  return (Array.isArray(collections) ? collections : [])
    .flatMap((item) => {
      const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
      const words = typeof item?.title === "string" ? item.title.trim() : "";
      return handle && words ? [{ handle, words, imageUrl: typeof item.image === "string" && item.image ? item.image : null }] : [];
    })
    .slice(0, MAX_CARDS);
}

/**
 * Groups of collections behind a row of tabs, one tab per group, the open group's cards under it: each
 * card a square photo at its left beside the collection's name, two to a line (`twoColumns`, the
 * default; the old Grouped Collection Grid) or one (`oneColumn`). A tap on a tab opens its group; a tap
 * on a card reports its collection and the screen opens it. With one group there are no tabs; with no
 * group that has a collection it draws nothing (a placeholder on dev).
 */
export default function CollectionGroups01({
  hide = false,
  firstGroupName,
  firstGroupCollections,
  secondGroupName,
  secondGroupCollections,
  thirdGroupName,
  thirdGroupCollections,
  fourthGroupName,
  fourthGroupCollections,
  layout = "twoColumns",
  selectedTabColor = "colors.text",
  selectedTabTextColor = "colors.background",
  tabColor = "colors.surface",
  tabTextColor = "colors.text",
  tabTypography,
  tabCornerRadius,
  cardColor = "colors.background",
  cardBorderColor = "colors.border",
  cardRadius,
  photoWidth,
  gap,
  nameColor = "colors.text",
  nameTypography,
  spacing,
  onPress,
}: CollectionGroups01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [openGroup, setOpenGroup] = useState(0);
  // Only a PM's "on" hides it: a bad publish never takes the section away.
  if (hide === true) return null;
  const groups: Group[] = [
    [firstGroupName, firstGroupCollections],
    [secondGroupName, secondGroupCollections],
    [thirdGroupName, thirdGroupCollections],
    [fourthGroupName, fourthGroupCollections],
  ].flatMap(([name, collections], index) => {
    const cards = cardsOf(collections);
    const words = typeof name === "string" ? name.trim() : "";
    return cards.length ? [{ number: index + 1, name: words || DEFAULTS.groupName.replace("{number}", String(index + 1)), cards }] : [];
  });
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod.
  if (groups.length === 0) return <EmptyTilePlaceholder tileName="CollectionGroups01" height={240} message="Add collections to a group in the dashboard" />;

  // A PM may take away the group that was open: the first opens instead.
  const open = groups[openGroup] ?? groups[0];
  // Anything off the list (a bad publish included) is two to a line.
  const perLine = layout === "oneColumn" ? 1 : 2;
  const between = numberInRange(gap, 4, 24, DEFAULTS.gap);
  const photo = numberInRange(photoWidth, 40, 120, DEFAULTS.photoWidth);
  const colors = {
    selectedTab: getThemeValue(colorOr(selectedTabColor, "colors.text")),
    selectedTabText: getThemeValue(colorOr(selectedTabTextColor, "colors.background")),
    tab: getThemeValue(colorOr(tabColor, "colors.surface")),
    tabText: getThemeValue(colorOr(tabTextColor, "colors.text")),
    card: getThemeValue(colorOr(cardColor, "colors.background")),
    cardBorder: getThemeValue(colorOr(cardBorderColor, "colors.border")),
    name: getThemeValue(colorOr(nameColor, "colors.text")),
    placeholder: getThemeValue("colors.surface"),
  };
  const corners = numberInRange(cardRadius, 0, 16, DEFAULTS.cardRadius);

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {groups.length > 1 ? (
        // The tabs share the row's width, the open group's filled.
        <View
          testID="collection-groups-tabs"
          accessibilityRole="tablist"
          style={[styles.tabs, { borderRadius: numberInRange(tabCornerRadius, 0, 24, DEFAULTS.tabCornerRadius), marginBottom: 20 }]}
        >
          {groups.map((group) => {
            const chosen = group === open;
            return (
              <Pressable
                key={group.number}
                accessibilityRole="tab"
                accessibilityLabel={group.name}
                accessibilityState={{ selected: chosen }}
                onPress={() => setOpenGroup(groups.indexOf(group))}
                style={({ pressed }) => [styles.tab, { backgroundColor: chosen ? colors.selectedTab : colors.tab }, pressed && styles.pressed]}
              >
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={1}
                  style={[
                    styles.tabWords,
                    { color: chosen ? colors.selectedTabText : colors.tabText },
                    text("body", { size: 14, weight: "700" }, tabTypography),
                  ]}
                >
                  {group.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {/* Each card in its cell, a share of the row's width; the cells' room makes the gap, and the row's
          negative margin keeps the cards' outer edges in line with the tabs. */}
      <View style={[styles.cards, { margin: -between / 2 }]}>
        {open.cards.map((card) => (
          <View key={card.handle} style={{ width: perLine === 1 ? "100%" : "50%", padding: between / 2 }}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={card.words}
              onPress={() => onPress?.(card.handle)}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.cardBorder, borderRadius: corners },
                pressed && styles.pressed,
              ]}
            >
              {card.imageUrl ? (
                <Image source={{ uri: card.imageUrl }} resizeMode="cover" style={[styles.photo, { width: photo }]} />
              ) : (
                <View style={[styles.photo, { width: photo, backgroundColor: colors.placeholder }]} />
              )}
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={2}
                style={[styles.name, { color: colors.name }, text("body", { size: 14 }, nameTypography)]}
              >
                {card.words}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", overflow: "hidden" },
  tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  tabWords: { textTransform: "uppercase", letterSpacing: 0.5, textAlign: "center" },
  cards: { flexDirection: "row", flexWrap: "wrap" },
  card: { flexDirection: "row", alignItems: "center", borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  photo: { aspectRatio: 1 },
  name: { flex: 1, paddingHorizontal: 12 },
  pressed: { opacity: 0.7 },
});
