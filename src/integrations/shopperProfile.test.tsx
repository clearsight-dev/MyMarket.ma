import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Share } from "react-native";

// sdk-shopify 0.28's hooks, as the adapter finds them.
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
jest.mock("@tiledev/sdk-shopify", () => ({ useShopperProfile: () => mockProfile, useWishlistShare: () => mockShare }));

import { useProfilePhoto, useWishlistSharing } from "./shopperProfile";

beforeEach(() => {
  mockProfile.status = "ready";
  mockProfile.canEdit = true;
  mockProfile.setPhoto.mockReset().mockResolvedValue({});
  mockProfile.removePhoto.mockReset().mockResolvedValue(undefined);
  mockShare.share = null;
});

describe("useProfilePhoto", () => {
  test("the photo at 256; a refused removal says why in the shopper's words, and the next try clears it", async () => {
    mockProfile.removePhoto.mockRejectedValueOnce(Object.assign(new Error("later"), { code: "rate_limited" }));
    const { result } = await renderHook(() => useProfilePhoto());
    expect(result.current.url).toBe("https://cdn.apptile.io/1/profileImages/2/abcd1234/256.webp");
    await act(() => result.current.remove());
    expect(result.current.error).toBe("You've changed your photo a lot. Try again in a while.");
    await act(() => result.current.remove());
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
