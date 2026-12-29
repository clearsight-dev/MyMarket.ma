import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney, type OrderLimitHit } from "@tiledev/sdk-shopify";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLL } from "./LiveLayerProvider";
import { useSheetInsets } from "./sheetInsets";
import { SheetModal, SheetPanel } from "./sheetMotion";
import { useTheme } from "./ThemeProvider";

type Shown = { hit: OrderLimitHit; message: string };
type Listener = (shown: Shown) => void;

/**
 * The mounted hosts, oldest first, one inside each `ToastHost`: the sheet opens in the newest, for the
 * toast's reason (ToastProvider). An iPhone doesn't open a sheet from under a page drawn over the app.
 */
const hosts: Listener[] = [];

/** Tell the shopper an order limit stopped them (sdk-shopify's `cart:orderLimit`, through `useShopifyAlerts`). */
export function showOrderLimit(hit: OrderLimitHit, message: string) {
  hosts[hosts.length - 1]?.({ hit, message });
}

/** The words a PM can change beside the limit's own message, under `settings.alerts.orderLimit`. */
export const ORDER_LIMIT_WORDS = {
  /** At checkout, when the cart holds more than the limit allows. */
  reduce: "Your cart has {count}. Remove some to continue.",
  button: "OK",
};

/**
 * The order limit's sheet (2026-12-29, the merchant's Order Limiter): the product's photo, name and price,
 * and over them what the limit is ("Limited to 3 per order"). For a limit on the whole order met at checkout there is
 * no one product, so only the words show. It slides over whatever the shopper is on: a category, the product
 * page, the variant page or the cart.
 */
export function OrderLimitHost() {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSheetInsets();
  const published = useLL<Partial<typeof ORDER_LIMIT_WORDS>>(["settings", "alerts", "orderLimit"]);
  const words = useMemo(
    () => ({ reduce: published?.reduce ?? ORDER_LIMIT_WORDS.reduce, button: published?.button?.trim() || ORDER_LIMIT_WORDS.button }),
    [published],
  );
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    const open: Listener = (next) => setShown(next);
    hosts.push(open);
    return () => {
      hosts.splice(hosts.indexOf(open), 1);
    };
  }, []);

  const close = () => setShown(null);
  const hit = shown?.hit;
  const price = hit?.price ? formatMoney(hit.price) : null;
  const was = hit?.price && hit.compareAtPrice && Number(hit.compareAtPrice.amount) > Number(hit.price.amount) ? formatMoney(hit.compareAtPrice) : null;
  // As the product cards' badge: a share of the old price, the same in every language.
  const off = was ? Math.round((1 - Number(hit?.price?.amount) / Number(hit?.compareAtPrice?.amount)) * 100) : 0;
  // The left-to-right mark keeps the minus before the number in Arabic, which otherwise reads "47%-".
  const offLabel = `\u200E-${off}%`;
  // The cart's count of units; a limit on its value isn't about a count.
  const reduce = hit?.at === "checkout" && hit.kind !== "value" ? words.reduce.replace("{count}", String(hit.inCart)) : "";
  const ink = getThemeValue("colors.onBackground");

  return (
    <SheetModal visible={shown !== null} statusBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
        {/* No button to a screen reader: the sheet's own button is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="order-limit-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={close}
          style={[StyleSheet.absoluteFill, styles.backdrop]}
        />
        <SheetPanel accessibilityViewIsModal testID="OrderLimitSheet" style={[styles.panel, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.grabber} />
          <View style={styles.heading}>
            <View style={styles.icon}>
              <Ionicons name="basket" size={22} color={getThemeValue("colors.primary")} />
            </View>
            <View style={styles.words}>
              <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: ink }, text("heading", { size: 20, lineHeight: 26, weight: "700" }), styles.title]}>
                {shown?.message}
              </Text>
              {reduce ? <Text allowFontScaling={fontScaling} style={[styles.reduce, text("body", { size: 14, lineHeight: 20 })]}>{reduce}</Text> : null}
            </View>
          </View>
          {hit?.product ? (
            <View style={styles.product}>
              {hit.image ? <Image source={{ uri: hit.image.url }} resizeMode="contain" style={styles.photo} accessibilityIgnoresInvertColors /> : null}
              <View style={styles.details}>
                <Text allowFontScaling={fontScaling} numberOfLines={3} style={[{ color: ink }, text("body", { size: 14, lineHeight: 20, weight: "500" })]}>
                  {hit.product.title}
                </Text>
                {price ? (
                  <View style={styles.prices}>
                    <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.primary") }, text("body", { size: 18, weight: "700" })]}>{price}</Text>
                    {was ? <Text allowFontScaling={fontScaling} style={[styles.was, text("body", { size: 13 })]}>{was}</Text> : null}
                    {off > 0 ? (
                      <View style={styles.badge}>
                        <Text allowFontScaling={fontScaling} style={[styles.badgeText, text("body", { size: 11, weight: "700" })]}>{offLabel}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.button}
            onPress={close}
            style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue("colors.primary") }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.onPrimary") }, text("body", { size: 15, weight: "600" })]}>{words.button}</Text>
          </Pressable>
        </SheetPanel>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { backgroundColor: "rgba(0,0,0,0.4)" },
  panel: { gap: 16, paddingTop: 10, paddingHorizontal: 16, backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  grabber: { alignSelf: "center", height: 4, width: 40, borderRadius: 2, backgroundColor: "#D9D9D9" },
  product: { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: "#E6E6E6", borderRadius: 12, padding: 12 },
  photo: { width: 96, height: 96, borderRadius: 8 },
  details: { flex: 1, gap: 6 },
  prices: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  was: { color: "#707070", textDecorationLine: "line-through" },
  badge: { backgroundColor: "#C62828", borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: "#FFFFFF" },
  heading: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 6 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#E8EFF9" },
  words: { flex: 1, gap: 2 },
  title: { letterSpacing: -0.2 },
  reduce: { color: "#707070" },
  button: { minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 8, paddingVertical: 14 },
  pressed: { opacity: 0.8 },
});
