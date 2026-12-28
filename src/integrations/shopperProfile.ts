/**
 * The shopper's profile photo and shared wishlist, as the screens use them (SHOPPER_PROFILE_DESIGN.md).
 *
 * sdk-shopify 0.28 has the hooks (`useShopperProfile`, `useWishlistShare`). On an older SDK they're
 * missing and both features report unavailable, so the screens draw no photo row and no Share button,
 * and the app still builds and runs.
 *
 * The photo itself lives in the shopper's Shopify customer metafield `apptile.profile_photo`: the SDK
 * reads it with the customer, and writes go through Apptile's shopper service (`shopper-actions`), which
 * resizes the photo, puts it on the CDN and sets the metafield. Sharing (sdk-shopify 0.29) saves a
 * snapshot of the favourites and answers a link on the store's own site,
 * `https://{store}/pages/wishlist?wishlistshare={code}`, which the app opens on its SharedWishlist screen.
 */
import * as shopify from "@tiledev/sdk-shopify";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";
import { Share } from "react-native";

/** The SDK's typed failures. */
export type ShopperFeatureError = "unauthorized" | "rate_limited" | "too_large" | "not_image" | "photo_blocked" | "network" | "unavailable" | "empty";

/** What the SDK's `useShopperProfile()` gives (sdk-shopify 0.28). */
interface SdkShopperProfile {
  /** unavailable | signedOut | loading | ready | saving | failed */
  status: string;
  /** False without the photo service: the photo is still read, but can't be changed. */
  canEdit?: boolean;
  avatarUrl: (size: 96 | 256 | 512) => string | null;
  setPhoto: (localUri: string, mimeType?: string) => Promise<unknown>;
  removePhoto: () => Promise<unknown>;
}

/** What the SDK's `useWishlistShare()` gives (sdk-shopify 0.28). */
interface SdkWishlistShare {
  status: string;
  share: { url: string } | null;
  shareWishlist: () => Promise<{ url: string }>;
  stopSharing: () => Promise<unknown>;
}

const sdk = shopify as unknown as { useShopperProfile?: () => SdkShopperProfile; useWishlistShare?: () => SdkWishlistShare };

const noProfile: SdkShopperProfile = {
  status: "unavailable",
  avatarUrl: () => null,
  setPhoto: () => Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" })),
  removePhoto: () => Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" })),
};
const noShare: SdkWishlistShare = {
  status: "unavailable",
  share: null,
  shareWishlist: () => Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" })),
  stopSharing: () => Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" })),
};

// Picked once: a hook that exists in this SDK, or a stand-in that says the feature isn't there.
const useSdkShopperProfile: () => SdkShopperProfile = sdk.useShopperProfile ?? (() => noProfile);
const useSdkWishlistShare: () => SdkWishlistShare = sdk.useWishlistShare ?? (() => noShare);

const ERRORS: readonly ShopperFeatureError[] = ["unauthorized", "rate_limited", "too_large", "not_image", "photo_blocked", "network", "unavailable", "empty"];

/** The SDK's error code for a failure, or "network" for anything it didn't type. */
export function errorCodeOf(error: unknown): ShopperFeatureError {
  const code = error && typeof error === "object" ? (error as { code?: unknown }).code : undefined;
  return ERRORS.includes(code as ShopperFeatureError) ? (code as ShopperFeatureError) : "network";
}

/** The shopper's words for each failure. */
export const PHOTO_ERROR_TEXT: Record<ShopperFeatureError, string> = {
  unauthorized: "Sign in again to change your photo.",
  rate_limited: "You've changed your photo a lot. Try again in a while.",
  too_large: "That photo is too big. Choose a smaller one.",
  not_image: "That file isn't a photo. Choose another.",
  photo_blocked: "Your photo can't be changed right now.",
  network: "Couldn't update your photo. Try again.",
  unavailable: "Photos aren't available right now.",
  empty: "Couldn't update your photo. Try again.",
};

export interface ProfilePhoto {
  /** The photo service and the SDK are both there: the screens offer the photo. */
  available: boolean;
  /** The photo at 256 wide, or null for none. */
  url: string | null;
  /** An upload or removal on its way. */
  busy: boolean;
  /** The last failure, in the shopper's words; cleared by the next try. */
  error: string | null;
  /** The phone's photo picker, cropped square, then the upload. Nothing happens if the shopper backs out. */
  choose: () => Promise<void>;
  remove: () => Promise<void>;
}

/** The signed-in shopper's profile photo, and changing it. */
export function useProfilePhoto(): ProfilePhoto {
  const profile = useSdkShopperProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Signed in, with the photo service: the photo can be changed. (Without the service it's still shown.)
  const available = profile.status !== "unavailable" && profile.status !== "signedOut" && profile.canEdit !== false;
  const shown = profile.status !== "unavailable" && profile.status !== "signedOut";

  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(PHOTO_ERROR_TEXT[errorCodeOf(failure)]);
    } finally {
      setBusy(false);
    }
  }, []);

  const choose = useCallback(async () => {
    // The system picker (PHPicker on iOS, the photo picker on Android) needs no photo-library permission.
    // "Compatible" has iOS hand over a JPEG rather than the iPhone's HEIC, which the photo service can't read.
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      // The largest photo kept is 512 px, so more than this only makes the upload slower.
      quality: 0.6,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    // A HEIC that still got through is sent as what it is; the service says it isn't a photo it can use.
    await run(() => profile.setPhoto(asset.uri, asset.mimeType ?? "image/jpeg"));
  }, [profile, run]);

  const remove = useCallback(() => run(() => profile.removePhoto()), [profile, run]);

  return { available, url: shown ? profile.avatarUrl(256) : null, busy: busy || profile.status === "saving", error, choose, remove };
}

export interface WishlistSharing {
  available: boolean;
  /** The list is shared: its link stays live and follows the favourites. */
  shared: boolean;
  busy: boolean;
  /** Publishes the favourites and opens the share sheet with the link. */
  share: (message: string) => Promise<void>;
  /** Takes the link down: anyone who opens it sees the list is no longer shared. */
  stop: () => Promise<void>;
  error: string | null;
}

/** Sharing the signed-in shopper's favourites: a link to them on the store's own site. */
export function useWishlistSharing(): WishlistSharing {
  const sharing = useSdkWishlistShare();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = sharing.status !== "unavailable" && sharing.status !== "signedOut";

  const share = useCallback(
    async (message: string) => {
      setBusy(true);
      setError(null);
      try {
        const { url } = await sharing.shareWishlist();
        setBusy(false);
        await Share.share({ message: message ? `${message} ${url}` : url, url });
      } catch (failure) {
        setError(errorCodeOf(failure) === "rate_limited" ? "You've shared a lot. Try again in a while." : "Couldn't share your favourites. Try again.");
      } finally {
        setBusy(false);
      }
    },
    [sharing],
  );

  const stop = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await sharing.stopSharing();
    } catch {
      setError("Couldn't stop sharing. Try again.");
    } finally {
      setBusy(false);
    }
  }, [sharing]);

  return { available, shared: available && Boolean(sharing.share), busy, share, stop, error };
}
