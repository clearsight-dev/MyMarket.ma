import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TText, TTypography } from "@tiledev/types";
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

interface Money { amount: string; currencyCode: string }
export interface SearchSuggestion01Product {
  handle: string;
  title: string;
  vendor?: string;
  imageUrl?: string;
  price: Money;
  /** The price before the sale; null when it isn't on sale. */
  compareAtPrice?: Money | null;
}

export interface SearchSuggestions01Props {
  llPath?: string;
  /** What is typed so far. Empty draws nothing. */
  term?: string;
  terms?: string[];
  collections?: { handle: string; title: string }[];
  products?: SearchSuggestion01Product[];
  /** The store's own pages. Shown only with `onOpenPage`. */
  pages?: { url: string; title: string }[];
  /** Default: off. */
  hide?: TBoolean;
  /** Over the suggested searches and categories. */
  title?: TText;
  /** Over the products. */
  productsTitle?: TText;
  /** Over the store's pages. */
  pagesTitle?: TText;
  /** The store's pages, as its delivery conditions. Default: on. */
  showPages?: TBoolean;
  /** A suggested category's tap: `open` (the default) opens it, `search` searches for its name. */
  categoryTap?: TEnum<"open" | "search">;
  /** The last row: `{query}` becomes what is typed. */
  searchForLabel?: TText;
  /** Small words after each price, as "incl. VAT". Default: none. */
  taxLabel?: TText;
  /** The brand over each product's name. Default: on. */
  showVendor?: TBoolean;
  /** Default: the theme's onBackground. */
  textColor?: TColor;
  /** Default: the theme's primary. */
  priceColor?: TColor;
  /** A price on sale. Default: orange, #B45F00. */
  salePriceColor?: TColor;
  /** Lines and picture outlines. Default: light grey, #E0E0E0. */
  borderColor?: TColor;
  titleTypography?: TTypography;
  labelTypography?: TTypography;
  onPickTerm?: (term: string) => void;
  onOpenCollection?: (handle: string) => void;
  onOpenProduct?: (handle: string) => void;
  onOpenPage?: (url: string) => void;
}

const DEFAULTS = { title: "Suggestions", productsTitle: "Products", pagesTitle: "Pages", searchForLabel: "Search for “{query}”" };

/**
 * What the store suggests while a shopper types, over the page: searches and categories, products with their picture,
 * brand and price, the store's pages, then a row that searches for the words as typed.
 */
export default function SearchSuggestions01({
  term = "",
  terms = [],
  collections = [],
  products = [],
  pages = [],
  hide = false,
  title = DEFAULTS.title,
  productsTitle = DEFAULTS.productsTitle,
  pagesTitle = DEFAULTS.pagesTitle,
  showPages = true,
  categoryTap = "open",
  searchForLabel = DEFAULTS.searchForLabel,
  taxLabel = "",
  showVendor = true,
  textColor,
  priceColor,
  salePriceColor,
  borderColor,
  titleTypography,
  labelTypography,
  onPickTerm,
  onOpenCollection,
  onOpenProduct,
  onOpenPage,
}: SearchSuggestions01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const typed = term.trim();
  if (hide || !typed) return null;

  const ink = { color: getThemeValue(textColor, "colors.onBackground") };
  const line = getThemeValue(borderColor, "#E0E0E0");
  const heading = (words: string) => (
    <View style={[styles.heading, { borderBottomColor: line }]}>
      <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[ink, text("heading", { size: 16, weight: "700", lineHeight: 22 }, titleTypography)]}>{words}</Text>
    </View>
  );
  const word = (key: string, words: string, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="link" accessibilityLabel={words} onPress={onPress} style={({ pressed }) => [styles.word, pressed && styles.pressed]}>
      <Text allowFontScaling={fontScaling} numberOfLines={1} style={[ink, text("body", { size: 14, lineHeight: 20 }, labelTypography)]}>{words}</Text>
    </Pressable>
  );
  const pagesShown = showPages !== false && onOpenPage ? pages : [];
  const searchFor = searchForLabel.split("{query}").join(typed);

  return (
    <ScrollView
      style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue("colors.background") }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {terms.length || collections.length ? (
        <View>
          {heading(title)}
          {terms.map((words) => word(`term:${words}`, words, () => onPickTerm?.(words)))}
          {collections.map((item) => word(`collection:${item.handle}`, item.title, () => (categoryTap === "search" ? onPickTerm?.(item.title) : onOpenCollection?.(item.handle))))}
        </View>
      ) : null}
      {products.length ? (
        <View>
          {heading(productsTitle)}
          {products.map((product) => {
            const onSale = !!product.compareAtPrice;
            const price = { color: onSale ? getThemeValue(salePriceColor, "#B45F00") : getThemeValue(priceColor, "colors.primary") };
            return (
              <Pressable
                key={product.handle}
                accessibilityRole="link"
                accessibilityLabel={`${product.title}, ${formatMoney(product.price)}`}
                onPress={() => onOpenProduct?.(product.handle)}
                style={({ pressed }) => [styles.product, pressed && styles.pressed]}
              >
                <View style={[styles.picture, { borderColor: line }]}>
                  {product.imageUrl ? <Image source={{ uri: product.imageUrl }} resizeMode="contain" style={styles.photo} /> : null}
                </View>
                <View style={styles.words}>
                  {showVendor && product.vendor ? (
                    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.atStart, ink, text("body", { size: 12, lineHeight: 16 })]}>{product.vendor}</Text>
                  ) : null}
                  <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.atStart, ink, text("body", { size: 14, lineHeight: 19 }, labelTypography)]}>{product.title}</Text>
                  <View style={styles.prices}>
                    <Text allowFontScaling={fontScaling} style={[price, text("body", { size: 14, weight: "700", lineHeight: 20 })]}>{formatMoney(product.price)}</Text>
                    {product.compareAtPrice ? (
                      <Text allowFontScaling={fontScaling} style={[styles.was, text("body", { size: 12, lineHeight: 20 })]}>{formatMoney(product.compareAtPrice)}</Text>
                    ) : null}
                    {taxLabel ? <Text allowFontScaling={fontScaling} style={[ink, text("body", { size: 11, lineHeight: 20 })]}>{taxLabel}</Text> : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {pagesShown.length ? (
        <View>
          {heading(pagesTitle)}
          {pagesShown.map((page) => word(`page:${page.url}`, page.title, () => onOpenPage?.(page.url)))}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={searchFor}
        onPress={() => onPickTerm?.(typed)}
        style={({ pressed }) => [styles.searchFor, terms.length || collections.length || products.length || pagesShown.length ? { borderTopWidth: 1, borderTopColor: line } : null, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.words, ink, text("body", { size: 15, lineHeight: 21 })]}>{searchFor}</Text>
        <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={16} color={ink.color} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  heading: { marginHorizontal: 16, marginBottom: 6, paddingTop: 16, paddingBottom: 8, borderBottomWidth: 1 },
  word: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  product: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  picture: { width: 70, height: 70, padding: 5, borderWidth: 1, borderRadius: 5 },
  photo: { width: "100%", height: "100%" },
  words: { flex: 1 },
  // From the line's start, whatever the words' language: at the right in Arabic.
  atStart: { alignSelf: "flex-start" },
  prices: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, marginTop: 4 },
  was: { color: "#707070", textDecorationLine: "line-through" },
  searchFor: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, marginTop: 10, paddingHorizontal: 16, borderStyle: "dashed" },
  pressed: { opacity: 0.6 },
});
