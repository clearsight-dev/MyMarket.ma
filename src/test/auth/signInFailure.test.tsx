/**
 * Characterisation (auth spec AUTH-35, SUSPECT S2): a system-sheet sign-in that can't reach the store.
 * Ported from Whiskey Skies `src/characterise/auth/signInFailure.test.tsx` (`b2c2234`, SUP-1013) for fleet-lift-2 A18,
 * word-free: WS's copy assertions are dropped (hard rule 12; Rohit, 2026-12-14). The control and the per-screen
 * "identical" cases carry what they proved, without the words.
 * The visible outcome depends on two things, both pinned: the `alertOnFailure` each screen passes to
 * sdk-shopify's `useSignIn` (Product, Variant, and in Whiskey Skies Order History, Items You Won, Store Credit:
 * true, so the SDK raises its alert), and what Account does with `failed`. The base's Order History, Items You
 * Won and Store Credit pass none, so a failure there shows nothing (S2); WS fixed that first (SUP-1013, a
 * base-fix in .fleet/customisations.md, lifted with ENG-1014), so these three cases pin the fix, not the base. What the SDK does
 * with `alertOnFailure` is pinned in sdkSignIn.test.tsx. The Product half is also pinned by
 * src/screens/Product/Product.test.tsx "signed out: the app's sign-in starts, and a sheet that can't reach
 * the store says so (the SDK's alert)"; it is not repeated here.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type { OrdersState, Product, StoreCreditPage } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Account from "@/screens/Account";
import ItemsYouWon from "@/screens/ItemsYouWon";
import OrderHistory from "@/screens/OrderHistory";
import StoreCredit from "@/screens/StoreCredit";
import VariantSelector from "@/screens/VariantSelector";

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), canGoBack: () => true };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ key: "variant-page", params: { handle: "everyday-crew-tee" } }),
  useNavigationState: <T,>(pick: (state: { routes: { key: string; name: string }[] }) => T) =>
    pick({ routes: [{ key: "under", name: "Home" }, { key: "variant-page", name: "VariantSelector" }] }),
  useFocusEffect: jest.fn(),
}));

type SignInOptions = { onOpenSignInPage?: (method: string) => void; alertOnFailure?: boolean };
/** What the screen under test gave `useSignIn`, and what the hook says (a sheet that failed, or not). */
let mockSignInOptions: SignInOptions | null = null;
let mockSignInFailed = false;
const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const mockProduct = {
  id: "gid://shopify/Product/2", handle: "everyday-crew-tee", title: "Everyday Crew Tee", tags: [], availableForSale: true,
  featuredImage: null, images: [], priceRange: { min: usd("24.00"), max: usd("24.00") },
  variants: [{ id: "gid://shopify/ProductVariant/20", title: "Default Title", availableForSale: true, quantityAvailable: 5, price: usd("24.00"), compareAtPrice: null }],
} as unknown as Product;
const mockOrders: Partial<OrdersState> = { orders: [], status: "signedOut", loadingMore: false, refreshing: false, loadMore: jest.fn(), pullToRefresh: jest.fn(), viewed: jest.fn() };
const mockCreditPage = {
  signedOut: true, balance: null, balanceLoading: false, balanceFailed: false, historyShown: false, historyLoading: false, historyFailed: false,
  refreshing: false, pullToRefresh: jest.fn(), retrying: false, retry: jest.fn(), viewed: jest.fn(),
  history: { source: "tile", available: false, entries: [], loading: false, loadingMore: false, hasMore: false, error: null, loadMore: jest.fn(), refresh: jest.fn(async () => undefined) },
} as unknown as StoreCreditPage;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useSignIn: (options: SignInOptions) => {
    mockSignInOptions = options;
    return { start: jest.fn(async () => undefined), signingIn: false, failed: mockSignInFailed };
  },
  useOrders: () => mockOrders,
  useStoreCreditPage: () => mockCreditPage,
  useStoreCredit: () => ({ balance: null, available: false, refresh: jest.fn(async () => undefined) }),
  // The base's Items You Won spends Cart store credit (SUP-1096); WS's screen does not, so WS's test had no mock.
  useCartStoreCredit: () => ({ status: "hidden", balance: null, applied: null, viewed: jest.fn(), apply: jest.fn(), remove: jest.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useCustomer: () => ({ loggedIn: false, restoring: false, customer: null, logout: jest.fn(), updateProfile: jest.fn(), refresh: jest.fn(async () => null) }),
  useProductPage: () => {
    const variant = mockProduct.variants[0];
    return {
      shown: mockProduct, product: mockProduct, status: "available", notFound: false, error: null,
      selection: { variant, known: true, label: "Default Title", lowStock: false, optionStates: [], setOption: jest.fn(), price: { price: variant.price, compareAtPrice: null } },
      cart: { add: jest.fn(), adding: false, inCart: 0, canAddMore: true },
      purchase: { mode: "buy", inCartCount: 0, updating: false, add: jest.fn(), preorder: jest.fn(), increase: jest.fn(), removeOne: jest.fn(), joinWaitlist: jest.fn() },
      media: { items: [], firstImageUrl: null }, description: { blocks: [] },
      recommendations: { products: [], loading: false }, favorite: { isFavorite: false, toggle: jest.fn() },
    };
  },
  useCheckout: () => ({ start: jest.fn(), follow: jest.fn(), preparing: false }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
}));
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  // The base's page always has a total (the screen reads its currency); WS's mock had null.
  useItemsYouWonPage: () => ({ status: "signedOut", rows: [], total: { amount: "0.00", currencyCode: "USD" }, refreshing: false, refresh: jest.fn(), viewed: jest.fn(), checkout: jest.fn(), checkingOut: false }),
}));
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveRoom", () => ({ announceAddToLiveRoom: jest.fn() }));
// The app's pre-recorded player (as VariantSelector.test has it): only its shrink is used here.
jest.mock("@/core/providers/PreRecordedPlayerProvider", () => ({ usePreRecordedPlayer: () => ({ shrink: () => false }) }));
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  usePushNotifications: () => ({ permission: null, enabled: false }),
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: jest.fn() }),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSignInOptions = null;
  mockSignInFailed = false;
});

/** Everything a shopper sees and can tap: the whole rendered tree, as the renderer holds it. */
const rendered = () => JSON.stringify(screen.toJSON());
/** The screen drawn with the sheet sign-in not failed, then failed (the only difference), as two renderings. */
async function bothWays(tile: () => ReactElement) {
  mockSignInFailed = false;
  const normal = await renderTile(tile());
  const before = rendered();
  await normal.unmount();
  mockSignInFailed = true;
  await renderTile(tile());
  return { before, after: rendered() };
}

describe("AUTH-35 SUSPECT S2: a sheet sign-in that can't reach the store, per screen", () => {
  test("AUTH-35 SUSPECT S2 Account: asks the SDK for no alert (it passes no alertOnFailure; its own errorText shows the failure, see the control)", async () => {
    mockSignInFailed = true;
    await renderTile(<Account />);
    expect(mockSignInOptions).not.toBeNull();
    expect(mockSignInOptions?.alertOnFailure).toBeUndefined();
  });

  test("AUTH-35 SUSPECT S2 Variant: asks the SDK for its alert (alertOnFailure true)", async () => {
    await renderTile(<VariantSelector />);
    expect(mockSignInOptions?.alertOnFailure).toBe(true);
  });

  test("AUTH-35 S2 fixed in WS (SUP-1013) Order History: asks the SDK for its alert (alertOnFailure true); the screen itself is unchanged (see the identical cases)", async () => {
    mockSignInFailed = true;
    await renderTile(<OrderHistory />);
    expect(mockSignInOptions).not.toBeNull();
    expect(mockSignInOptions?.alertOnFailure).toBe(true);
  });

  test("AUTH-35 S2 fixed in WS (SUP-1013) Items You Won: asks the SDK for its alert (alertOnFailure true); the screen itself is unchanged (see the identical cases)", async () => {
    mockSignInFailed = true;
    await renderTile(<ItemsYouWon />);
    expect(mockSignInOptions).not.toBeNull();
    expect(mockSignInOptions?.alertOnFailure).toBe(true);
  });

  test("AUTH-35 S2 fixed in WS (SUP-1013) Store Credit: asks the SDK for its alert (alertOnFailure true); the screen itself is unchanged (see the identical cases)", async () => {
    mockSignInFailed = true;
    await renderTile(<StoreCredit />);
    expect(mockSignInOptions).not.toBeNull();
    expect(mockSignInOptions?.alertOnFailure).toBe(true);
  });

  test("AUTH-35 SUSPECT S2 (control) Account does look different when the sign-in has failed, so the comparison can see a failure", async () => {
    const { before, after } = await bothWays(() => <Account />);
    expect(after).not.toBe(before);
  });

  test.each([
    ["Order History", () => <OrderHistory />],
    ["Items You Won", () => <ItemsYouWon />],
    ["Store Credit", () => <StoreCredit />],
  ] as [string, () => ReactElement][])("AUTH-35 S2 %s: the failed and non-failed screens are identical (same text, same tappables): the message is the SDK's alert, not the screen's", async (_name, tile) => {
    const { before, after } = await bothWays(tile);
    expect(after).toBe(before);
  });
});
