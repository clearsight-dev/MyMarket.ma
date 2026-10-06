import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { useLL } from "@/core/providers";

/**
 * The Settings panel's Common Buttons (`app.buttons`): words and icons the app uses in many tiles,
 * set once (decided 2026-10-04, Head of Engineering). Each is a default: a tile instance's own
 * published value still wins (`useLLGroup`'s `appSettings`).
 */
interface CommonButtonSettings {
  addToCartLabel?: unknown;
  /** The product page's signed-in "Add to Waitlist" (the signed-out wording stays per tile). */
  addToWaitlistLabel?: unknown;
  /** The favourite star's screen-reader labels. The SDK calls the list the wishlist; shoppers see Favorites. */
  addToWishlistLabel?: unknown;
  removeFromWishlistLabel?: unknown;
  cartIcon?: unknown;
  wishlistSavedIcon?: unknown;
  wishlistNotSavedIcon?: unknown;
  /** Product cards show an Add to Cart button under the price. */
  allowQuickAdd?: unknown;
}

const COMMON_BUTTONS = ["app", "buttons"] as const;

/** Words the PM typed; empty or not text means "not set", so the tile keeps its own. */
const words = (value: unknown) => (typeof value === "string" && value.trim() ? value : undefined);
/** An icon the app can draw; anything else means "not set". */
const icon = (value: unknown) =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? value : undefined;
const onOrOff = (value: unknown) => (typeof value === "boolean" ? value : undefined);

/** Only the settings the PM set, so an unset one never hides a tile's own default. */
function setOnly<T extends Record<string, unknown>>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/**
 * The Common Buttons, as the props each kind of tile takes them under. A screen passes the bundle
 * for its tile as `useLLGroup`'s third argument: `useLLGroup(["product", "tile12"], BOTTOM_BAR,
 * commonButtons.productPageBottomBar)`. Values are checked here (words not empty, icons the app can
 * draw); the tiles check them again.
 */
export function useCommonButtons() {
  const settings = useLL<CommonButtonSettings>(COMMON_BUTTONS);
  return useMemo(() => {
    const addToCartLabel = words(settings?.addToCartLabel);
    const addToWaitlistLabel = words(settings?.addToWaitlistLabel);
    const addFavoriteLabel = words(settings?.addToWishlistLabel);
    const removeFavoriteLabel = words(settings?.removeFromWishlistLabel);
    const cartIcon = icon(settings?.cartIcon);
    const favoriteSavedIcon = icon(settings?.wishlistSavedIcon);
    const favoriteNotSavedIcon = icon(settings?.wishlistNotSavedIcon);
    const showQuickAdd = onOrOff(settings?.allowQuickAdd);
    const favorites = { addFavoriteLabel, removeFavoriteLabel, favoriteSavedIcon, favoriteNotSavedIcon };
    return {
      /** ProductGrid01, ProductRecommendations01, and every product card to come (§6.2 rule 15). */
      productCards: setOnly({ addToCartLabel, cartIcon, showQuickAdd, ...favorites }),
      /** ProductRecommendations01 (its cards have no favourite star). */
      productRecommendations: setOnly({ addToCartLabel, cartIcon, showQuickAdd }),
      /** ProductPageBottomBar01. */
      productPageBottomBar: setOnly({ addToCartLabel, waitlistLabel: addToWaitlistLabel, cartIcon }),
      /** PdpOverlayControls01. */
      productPageControls: setOnly({ cartIcon, ...favorites }),
      /** WaitlistGrid01's cards. */
      waitlistCards: setOnly({ addToCartLabel, ...favorites }),
      /** A favourite star with no Add to Cart beside it: ReplayNowCard01 and LiveProductCard01 (each card is Buy), the variant page's ProductTitle01. */
      favoriteStars: setOnly({ ...favorites }),
      /** StoreHeader01, SearchHeader01, SettingsHeader01, ReplayHeader01, LiveHeader01. */
      headers: setOnly({ cartIcon }),
      /** FloatingCartButton01, whose icon is its cart icon. */
      floatingCartButton: setOnly({ icon: cartIcon }),
      /** The tab bar's Favorites tab (navigation code, not a tile). */
      favoritesTab: setOnly({ favoriteSavedIcon, favoriteNotSavedIcon }),
    };
  }, [settings]);
}
