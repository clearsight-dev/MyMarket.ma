import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TImage, TLink, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** One collection under a department. */
export interface CategoryAccordionItem {
  title?: TText;
  /** Where a tap goes. */
  link?: TLink;
}

export interface CategoryAccordion01Props {
  llPath?: string;
  /** The department's name, over its picture. Empty: the department isn't shown. */
  title?: TText;
  /** A wide picture (https). Without one, the name on a soft grey strip. */
  imageUrl?: TImage;
  /** Where a tap on the department goes when it has no collections under it. */
  link?: TLink;
  /** The collections under it, at most 15. With any, a tap opens and closes the list. */
  items?: TList<CategoryAccordionItem>;
  /** Default: off. */
  hide?: TBoolean;
  /** Default: off. */
  startsOpen?: TBoolean;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: subheading, size 14. */
  titleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  itemColor?: TColor;
  /** Over the default: body, size 14. */
  itemTypography?: TTypography;
  /** The picture's corners, 0–24 (default 8). */
  cornerRadius?: TNumber;
  /** Padding and margin round the department. Default: 14 at the sides, 10 under it. */
  spacing?: TSpacing;
  onPress?: (collectionHandle: string) => void;
  onPressUrl?: (url: string) => void;
  onOpenProduct?: (productHandle: string) => void;
  onOpenScreen?: (screen: string) => void;
}

const DEFAULTS = { cornerRadius: 8, maxItems: 15 };
const PICTURE_SHAPE = 3.5;
const SPACING: TSpacing = { marginRight: 14, marginBottom: 10, marginLeft: 14 };
const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/** The PM's spacing over the tile's own; a side that isn't a number of 0 or more keeps the default. */
function spacingStyle(requested: TSpacing | undefined): TSpacing {
  const merged: TSpacing = { ...SPACING };
  for (const side of SPACING_SIDES) {
    const raw: unknown = requested?.[side];
    const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) merged[side] = value;
  }
  return merged;
}

const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

type Openers = Pick<CategoryAccordion01Props, "onPress" | "onPressUrl" | "onOpenProduct" | "onOpenScreen">;

/** What a tap on a link does; null when it leads nowhere. */
function tapFor(link: TLink | null | undefined, open: Openers): (() => void) | null {
  if (!link || typeof link !== "object") return null;
  const { onPress, onPressUrl, onOpenProduct, onOpenScreen } = open;
  if (link.type === "collection") {
    const handle = wordsOf(link.handle);
    return handle && onPress ? () => onPress(handle) : null;
  }
  if (link.type === "product") {
    const handle = wordsOf(link.handle);
    return handle && onOpenProduct ? () => onOpenProduct(handle) : null;
  }
  if (link.type === "page") {
    const url = wordsOf(link.url);
    return /^https:\/\//i.test(url) && onPressUrl ? () => onPressUrl(url) : null;
  }
  if (link.type === "screen") {
    const screen = wordsOf(link.screen);
    return screen && onOpenScreen ? () => onOpenScreen(screen) : null;
  }
  return null;
}

/**
 * One department of the store's categories page: its name over a wide picture. With collections under it, a tap
 * opens and closes their list; without, a tap goes straight to its link.
 */
export default function CategoryAccordion01({
  title,
  imageUrl,
  link,
  items,
  hide = false,
  startsOpen = false,
  titleColor,
  titleTypography,
  itemColor,
  itemTypography,
  cornerRadius,
  spacing,
  onPress,
  onPressUrl,
  onOpenProduct,
  onOpenScreen,
}: CategoryAccordion01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [open, setOpen] = useState(startsOpen === true);
  if (hide === true) return null;
  const name = wordsOf(title);
  if (!name) return <EmptyTilePlaceholder tileName="CategoryAccordion01" height={80} message="Add a name in the dashboard" />;

  const openers = { onPress, onPressUrl, onOpenProduct, onOpenScreen };
  const rows = (Array.isArray(items) ? items : [])
    .map((item) => ({ title: wordsOf(item?.title), tap: tapFor(item?.link, openers) }))
    .filter((row): row is { title: string; tap: () => void } => !!row.title && !!row.tap)
    .slice(0, DEFAULTS.maxItems);
  const tapHeading = rows.length > 0 ? () => setOpen((was) => !was) : tapFor(link, openers);
  const picture = wordsOf(imageUrl);
  const radius = Number(cornerRadius ?? DEFAULTS.cornerRadius);

  return (
    <View style={spacingStyle(spacing)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={rows.length > 0 ? { expanded: open } : undefined}
        disabled={!tapHeading}
        onPress={tapHeading ?? undefined}
        style={({ pressed }) => [styles.heading, { borderRadius: Number.isFinite(radius) ? Math.min(24, Math.max(0, radius)) : DEFAULTS.cornerRadius }, pressed && styles.pressed]}
      >
        {/^https:\/\//i.test(picture) ? <Image source={{ uri: picture }} resizeMode="cover" style={styles.picture} /> : null}
        <Text allowFontScaling={fontScaling} style={[styles.name, { color: getThemeValue(titleColor, "colors.onBackground") }, text("subheading", { size: 14, lineHeight: 21 }, titleTypography)]}>
          {name}
        </Text>
        {/* On a white disc: it sits over the picture. */}
        {rows.length > 0 ? (
          <View style={styles.arrow}>
            <Ionicons name={open ? "remove" : "add"} size={18} color="#2A2A2A" />
          </View>
        ) : null}
      </Pressable>
      {open
        ? rows.map((row, index) => (
            <Pressable key={`${index}-${row.title}`} accessibilityRole="link" accessibilityLabel={row.title} onPress={row.tap} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(itemColor, "colors.onBackground") }, text("body", { size: 14, lineHeight: 21 }, itemTypography)]}>
                {row.title}
              </Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { aspectRatio: PICTURE_SHAPE, overflow: "hidden", flexDirection: "row", alignItems: "center", paddingHorizontal: 14, justifyContent: "space-between", backgroundColor: "#F1F1F1" },
  picture: { ...StyleSheet.absoluteFillObject },
  // The merchant's pictures leave their first 45% plain for the name.
  name: { width: "43%" },
  arrow: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.9)" },
  row: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  pressed: { opacity: 0.7 },
});
