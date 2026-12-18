import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Share } from "react-native";

// sdk-shopify 0.28's hooks and the system photo picker, as the adapter finds them.
const mockProfile = {
  status: "ready",
  canEdit: true,
  avatarUrl: jest.fn((size: number) => `https://cdn.apptile.io/1/profileImages/2/abcd1234/${size}.webp`),
  setPhoto: jest.fn(async (_uri: string, _type?: string) => ({})),
  removePhoto: jest.fn(async () => undefined),
};
const mockShare = {
  status: "ready",
  share: null as { url: string } | null,
  shareWishlist: jest.fn(async () => ({ url: "https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl" })),
  stopSharing: jest.fn(async () => undefined),
};
const mockPick = jest.fn<(options: unknown) => Promise<unknown>>();
jest.mock("@tiledev/sdk-shopify", () => ({ useShopperProfile: () => mockProfile, useWishlistShare: () => mockShare }));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: (options: unknown) => mockPick(options),
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: "compatible" },
}));

import { useProfilePhoto, useWishlistSharing } from "./shopperProfile";

beforeEach(() => {
  mockProfile.status = "ready";
  mockProfile.canEdit = true;
  mockProfile.setPhoto.mockReset().mockResolvedValue({});
  mockProfile.removePhoto.mockReset().mockResolvedValue(undefined);
  mockShare.share = null;
  mockPick.mockReset();
});

describe("useProfilePhoto", () => {
  test("the photo at 256; choosing one crops it square, asks iOS for a JPEG, and uploads it", async () => {
    mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///me.jpg", mimeType: "image/jpeg" }] });
    const { result } = await renderHook(() => useProfilePhoto());
    expect(result.current.available).toBe(true);
    expect(result.current.url).toBe("https://cdn.apptile.io/1/profileImages/2/abcd1234/256.webp");
    await act(() => result.current.choose());
    expect(mockPick).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1], preferredAssetRepresentationMode: "compatible" }));
    expect(mockProfile.setPhoto).toHaveBeenCalledWith("file:///me.jpg", "image/jpeg");
    expect(result.current.error).toBeNull();
  });

  test("backing out of the picker uploads nothing", async () => {
    mockPick.mockResolvedValue({ canceled: true, assets: null });
    const { result } = await renderHook(() => useProfilePhoto());
    await act(() => result.current.choose());
    expect(mockProfile.setPhoto).not.toHaveBeenCalled();
  });

  test("a refused upload says why in the shopper's words, and the next try clears it", async () => {
    mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///big.jpg" }] });
    mockProfile.setPhoto.mockRejectedValueOnce(Object.assign(new Error("too big"), { code: "too_large" }));
    const { result } = await renderHook(() => useProfilePhoto());
    await act(() => result.current.choose());
    expect(result.current.error).toBe("That photo is too big. Choose a smaller one.");
    await act(() => result.current.remove());
    expect(mockProfile.removePhoto).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });

  test("without the photo service the photo still shows but can't be changed; signed out, nothing", async () => {
    mockProfile.canEdit = false;
    const { result, rerender } = await renderHook(() => useProfilePhoto());
    expect(result.current.available).toBe(false);
    expect(result.current.url).not.toBeNull();
    mockProfile.status = "signedOut";
    await rerender({});
    expect(result.current.url).toBeNull();
  });
});

describe("useWishlistSharing", () => {
  test("share publishes the list and opens the share sheet with the link; stop takes it down", async () => {
    const sheet = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    const { result } = await renderHook(() => useWishlistSharing());
    expect(result.current.available).toBe(true);
    await act(() => result.current.share("My favourites:"));
    expect(sheet).toHaveBeenCalledWith({
      message: "My favourites: https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl",
      url: "https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl",
    });
    await act(() => result.current.stop());
    expect(mockShare.stopSharing).toHaveBeenCalledTimes(1);
  });
});
