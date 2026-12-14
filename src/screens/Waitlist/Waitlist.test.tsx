import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { StandaloneVariant, WaitlistPage } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Waitlist from "./index";

// The Waitlist tab on sdk-shopify's `useWaitlistPage` (0.15, "Way 1"): the screen's wiring, moved from
// `useWaitlistPage.test.ts` (its rules: `waitlistRules.test.ts` and the SDK's tests).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockOptions: { isBlocked?: (product: unknown) => boolean } = {};
let mockPage: Partial<WaitlistPage> = {};
let mockOutcomes: { onReady?: () => void; onLapsedHold?: () => void } = {};
const mockCheckoutStart = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useWaitlistPage: (options: typeof mockOptions) => {
    mockOptions = options;
    return mockPage;
  },
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useCheckout: (outcomes: typeof mockOutcomes) => {
    mockOutcomes = outcomes;
    return { start: mockCheckoutStart, follow: jest.fn(), preparing: false };
  },
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "waitlist.tile4": {"title": "There's nothing in your waitlist.", "message": "If a product is unavailable, you can add it to your waitlist and be notified when it's restocked.", "actionLabel": "Explore Products"},
  "waitlist.tile2": {"preorderLabel": "Preauthorize Now"},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  useUnreadNotificationCount: () => 0,
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const BOOTS = {
  id: "gid://shopify/ProductVariant/7",
  title: "Black / 8",
  price: usd("175.00"),
  availableForSale: true,
  quantityAvailable: 3,
  sellingPlan: null,
  image: null,
  product: { id: "gid://shopify/Product/7", title: "Riding Boots", handle: "riding-boots", featuredImage: null, hasVideo: false, tags: [] },
} as unknown as StandaloneVariant;

function page(overrides: Partial<WaitlistPage> = {}): Partial<WaitlistPage> {
  const item = { id: BOOTS.id, variant: BOOTS, addedAt: 0, action: "addToCart" as const, busy: false };
  return {
    status: "ready",
    allItems: [item],
    items: [item],
    noMatch: false,
    readyCount: 1,
    waitingCount: 0,
    lowestPrice: 175,
    highestPrice: 175,
    selectedFilters: [],
    setFilters: jest.fn(),
    removeFilter: jest.fn(),
    addToCart: jest.fn(),
    preorder: jest.fn(),
    justAdded: null,
    dismissAdded: jest.fn(),
    remove: jest.fn(),
    retry: jest.fn(),
    viewed: jest.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPage = page();
});

describe("the Waitlist tab, on sdk-shopify's useWaitlistPage", () => {
  test("each visit fetches stock again; the product page's auction rule says what can't be bought here", async () => {
    await renderTile(<Waitlist />);
    expect(mockFocusEffects).toContain(mockPage.viewed);
    expect(mockOptions.isBlocked?.({ tags: ["SEARCH-BLOCKED"] })).toBe(true);
    expect(mockOptions.isBlocked?.({ tags: [] })).toBe(false);
  });

  test("a card's Add to Cart is the SDK's add for that size", async () => {
    const user = userEvent.setup();
    await renderTile(<Waitlist />);
    await user.press(screen.getByRole("button", { name: /Add to Cart/i }));
    expect(mockPage.addToCart).toHaveBeenCalledWith(BOOTS.id);
  });

  test("an add that landed opens \"Success!\"; Checkout goes on, and the sheet closes once the shopper is on their way", async () => {
    const user = userEvent.setup();
    mockPage = page({ justAdded: BOOTS });
    await renderTile(<Waitlist />);
    await user.press(screen.getByRole("button", { name: /Checkout/i }));
    expect(mockCheckoutStart).toHaveBeenCalledTimes(1);
    await act(async () => mockOutcomes.onReady?.());
    expect(mockNav.navigate).toHaveBeenCalledWith("Checkout");
    expect(mockPage.dismissAdded).toHaveBeenCalledTimes(1);
  });

  test("nothing waited on: the empty state, whose button goes Home", async () => {
    const user = userEvent.setup();
    mockPage = page({ status: "empty", allItems: [], items: [] });
    await renderTile(<Waitlist />);
    await user.press(screen.getByRole("button", { name: "Explore Products" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Home" });
  });

  // fleet-lift-2 story 24 (RtS e0a2976): the header's menu button opens the menu once the Live Layer shows it. The
  // button's name is this test's own sentinel, never StoreHeader01's default words.
  test("the header's menu button opens the Menu screen", async () => {
    const user = userEvent.setup();
    const header = mockPublished["waitlist.tile1"];
    mockPublished["waitlist.tile1"] = { ...header, showMenu: true, menuLabel: "sentinel-menu" };
    try {
      await renderTile(<Waitlist />);
      await user.press(screen.getByRole("button", { name: "sentinel-menu" }));
      expect(mockNav.navigate).toHaveBeenCalledWith("Menu");
    } finally {
      mockPublished["waitlist.tile1"] = header;
    }
  });
});
