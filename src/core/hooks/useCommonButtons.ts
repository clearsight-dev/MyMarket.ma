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

/**
 * The Settings panel's Product Photos (`app.productPhotos`, asked for by the Head of Engineering on
 * 2026-10-08): one shape and one fit for every product card's photo, set once. Like the buttons, each
 * is a default: a tile instance's own published field still wins, and unset leaves each card its own.
 */
interface ProductPhotoSettings {
  aspectRatio?: unknown;
  fit?: unknown;
}

const PRODUCT_PHOTOS = ["app", "productPhotos"] as const;

/** A photo shape every product card offers; anything else means "not set". */
const photoShape = (value: unknown): "1:1" | "4:5" | "3:4" | "2:3" | undefined =>
  value === "1:1" || value === "4:5" || value === "3:4" || value === "2:3" ? value : undefined;
/** A photo fit; anything else means "not set". */
const photoFit = (value: unknown): "cover" | "contain" | undefined => (value === "cover" || value === "contain" ? value : undefined);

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
  const photoSettings = useLL<ProductPhotoSettings>(PRODUCT_PHOTOS);
  return useMemo(() => {
    // Every product card's photo (`app.productPhotos`); the single show cards' square takes the fit only.
    const imageFit = photoFit(photoSettings?.fit);
    const photos = { imageAspectRatio: photoShape(photoSettings?.aspectRatio), imageFit };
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
      /** ProductGrid01, LiveShopButton01 and ReplayShopBar01's cards, and every product card to come (§6.2 rule 15). */
      productCards: setOnly({ addToCartLabel, cartIcon, showQuickAdd, ...favorites, ...photos }),
      /** ProductRecommendations01 (its favourite icon is off unless its own field turns it on). */
      productRecommendations: setOnly({ addToCartLabel, cartIcon, showQuickAdd, ...favorites, ...photos }),
      /** ProductPageBottomBar01. */
      productPageBottomBar: setOnly({ addToCartLabel, waitlistLabel: addToWaitlistLabel, cartIcon }),
      /** PdpOverlayControls01. */
      productPageControls: setOnly({ cartIcon, ...favorites }),
      /** WaitlistGrid01's cards. */
      waitlistCards: setOnly({ addToCartLabel, ...favorites, ...photos }),
      /** RepeatOrders01's cards: Buy Again opens the product (no Add to Cart, no favourite), so the photo's shape and fit only. */
      buyAgainCards: setOnly({ ...photos }),
      /** ReplayNowCard01 and LiveProductCard01: a star and no Add to Cart (each card is Buy), and the photo's fit (its square is fixed). */
      showProductCards: setOnly({ ...favorites, imageFit }),
      /** A favourite star with no Add to Cart beside it: the variant page's ProductTitle01, UpcomingAuctionsRail01's cards. */
      favoriteStars: setOnly({ ...favorites }),
      /**
       * StoreHeader01: the cart icon, and its Favorites button's icon, the not-saved one, as the Favorites
       * tab's while it's closed (ENG-682, 2026-10-19).
       */
      storeHeader: setOnly({ cartIcon, wishlistIcon: favoriteNotSavedIcon }),
      /**
       * SettingsHeader01: the cart icon, and its Favorites button's icon, the not-saved one, as the store
       * header's (2026-10-19).
       */
      settingsHeader: setOnly({ cartIcon, favoritesIcon: favoriteNotSavedIcon }),
      /** SearchHeader01, ReplayHeader01, LiveHeader01. */
      headers: setOnly({ cartIcon }),
      /** FloatingCartButton01, whose icon is its cart icon. */
      floatingCartButton: setOnly({ icon: cartIcon }),
      /** The tab bar's Favorites tab (navigation code, not a tile). */
      favoritesTab: setOnly({ favoriteSavedIcon, favoriteNotSavedIcon }),
    };
  }, [settings, photoSettings]);
}
