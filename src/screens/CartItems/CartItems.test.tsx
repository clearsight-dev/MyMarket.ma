import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { Cart, CartLine, CartPage, UseCartPageOptions } from "@tiledev/sdk-shopify";
import { Platform, View, type MeasureInWindowOnSuccessCallback } from "react-native";
import { renderTile } from "@/test/renderTile";
import CartItems from "./index";

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
/** Fields of the SDK's page to set by hand (what its hook does on a write is the SDK's to test). */
let mockOverrides: Partial<CartPage> = {};
let mockModel: CartPage | null = null;
let mockOptions: UseCartPageOptions | null = null;
let mockRouteParams: { expired?: boolean } | undefined;
const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
const mockFollow = jest.fn<(preparation: unknown) => Promise<unknown>>(async () => "ready");
let mockCheckoutOutcomes: { onReady?: () => void; onLapsedHold?: () => void } = {};
/** sdk-shopify's store credit on the cart, as a test sets it. */
let mockCredit: Record<string, unknown> = {};
const mockCreditViewed = jest.fn();

// sdk-shopify's page from its real rules and Amore's real cart extensions (src/test/cartPageModel): what
// this screen shows is what the app ships, prizes keyed on `_isGiveawayItem` included.
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCartPage: (options: UseCartPageOptions) => {
    mockOptions = options;
    const { cartPageModelFor } = jest.requireActual<typeof import("@/test/cartPageModel")>("@/test/cartPageModel");
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/services/cartExtensions")>("@/core/services/cartExtensions");
    mockModel = cartPageModelFor(mockCart, CART_EXTENSIONS, options, mockOverrides);
    return mockModel;
  },
  useCheckout: (outcomes: typeof mockCheckoutOutcomes) => {
    mockCheckoutOutcomes = outcomes;
    return { follow: mockFollow, start: jest.fn(), preparing: false };
  },
  useCartStoreCredit: () => ({ status: "hidden", balance: null, applied: null, viewed: mockCreditViewed, apply: jest.fn(), remove: jest.fn(), ...mockCredit }),
  useCart: () => ({ cart: mockCart }),
}));
const mockCaptureError = jest.fn();
jest.mock("@tiledev/sdk-app-monitoring", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-app-monitoring"),
  captureError: (...args: unknown[]) => mockCaptureError(...args),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, setParams: mockSetParams }),
  useRoute: () => ({ params: mockRouteParams }),
  // Runs the visit's effect once, as a first focus does.
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(effect, [effect]);
  },
}));
// Android's keyboard height (Reanimated's, src/core/hooks/useKeyboardHeight), 0 until a test moves it, as
// the real hook's state does once the keyboard settles.
let mockKeyboardSettlesAt: (height: number) => void = () => undefined;
jest.mock("@/core/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    const [height, setHeight] = React.useState(0);
    mockKeyboardSettlesAt = setHeight;
    return height;
  },
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "cartItems.tile1": {"icon": "cart-outline", "title": "Your cart is empty", "message": "Once you add something it shows up here, ready when you are.", "actionLabel": "Start Shopping"},
  "cartItems.tile2": {"preOrderLabel": "Pre-Authorized at {amount}", "preOrderNote": "Pay {amount} when it ships"},
};
// The tiles' Live Layer defaults, as published with nothing over them.
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A cart line as sdk-shopify reads it. */
function line(id: string, title: string, price: string, extra: Partial<CartLine> & { total?: string } = {}): CartLine {
  const { total = price, ...rest } = extra;
  return {
    id,
    quantity: 1,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Navy / L", price: usd(price), availableForSale: true, quantityAvailable: 5 },
    product: { id: `gid://shopify/Product/${id}`, title, handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
    attributes: [],
    sellingPlanId: null,
    sellingPlan: null,
    cost: { totalAmount: usd(total), amountPerQuantity: usd(price), compareAtAmountPerQuantity: null },
    discounts: [],
    ...rest,
  } as unknown as CartLine;
}

function cartOf(lines: CartLine[], subtotal: string, more: Partial<Cart> = {}): Cart {
  return {
    id: "gid://shopify/Cart/1",
    lines,
    note: null,
    attributes: [],
    discountCodes: [],
    discounts: [],
    appliedGiftCards: [],
    cost: { subtotalAmount: usd(subtotal), totalAmount: usd(subtotal), totalTaxAmount: null, checkoutChargeAmount: null },
    ...more,
  } as unknown as Cart;
}

const blouse = line("blouse", "Flutter Sleeve Blouse", "20.00");
const hoodie = line("hoodie", "Drop Shoulder Hoodie", "36.00");

beforeEach(() => {
  mockOverrides = {};
  mockRouteParams = undefined;
  mockNavigate.mockClear();
  mockSetParams.mockClear();
  mockFollow.mockClear();
  mockCreditViewed.mockClear();
  mockCredit = {};
});

describe("the Cart, on sdk-shopify's useCartPage", () => {
  test("asks for the lines oldest first, so a line added here lands at the bottom (2026-10-09)", async () => {
    // As Shopify sends them: the newest first.
    mockCart = cartOf([hoodie, blouse], "56.00");
    await renderTile(<CartItems />);
    expect(mockOptions?.lineOrder).toBe("oldestFirst");
    const titles = screen.getAllByText(/Flutter Sleeve Blouse|Drop Shoulder Hoodie/).map((node) => node.props.children);
    expect(titles).toEqual(["Flutter Sleeve Blouse", "Drop Shoulder Hoodie"]);
  });

  test("a prize stamped with Amore's key is its own card, FREE with its full price struck (live selling's extension)", async () => {
    const prize = line("prize", "Tie-Front Blouse", "20.00", { total: "0.00", attributes: [{ key: "_isGiveawayItem", value: "true" }] });
    mockCart = cartOf([blouse, prize], "20.00");
    await renderTile(<CartItems />);
    expect(screen.getByText("FREE")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Increase quantity of Tie-Front Blouse" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Increase quantity of Flutter Sleeve Blouse" })).toBeOnTheScreen();
  });

  test("the summary: the discount named by its code, the store credit on its own row, the total on Checkout", async () => {
    mockCart = cartOf([line("dress", "Wrap Dress", "58.00")], "58.00", {
      discounts: [{ amount: usd("5.80"), code: "SAVE10", title: null, onShipping: false }],
      appliedGiftCards: [{ id: "card", lastCharacters: "a1b2", presentmentAmountUsed: usd("20.00"), amountUsed: usd("20.00"), balance: usd("0.00") }],
    } as Partial<Cart>);
    await renderTile(<CartItems />);
    expect(screen.getByText(/SAVE10/)).toBeOnTheScreen();
    expect(screen.getAllByText(/\$32\.20/).length).toBeGreaterThan(0);
  });

  // From PGB 15785d8 (DEL-4090), asserting raw amounts only, never words, templates or look (hard rules 12, 14).
  test("DEL-4090: a line-level automatic discount (3 × $29.90 at $26.00) shows on the line and as a Discount row", async () => {
    // Shopify takes a line's own discounts off the line's total and the cart's subtotal already: $78.00, never $89.70.
    const tee = line("tee", "Pinkmas Cheer Tee", "29.90", {
      quantity: 3,
      total: "78.00",
      discounts: [{ amount: usd("11.70"), code: null, title: "3+ items", onShipping: false }],
    });
    mockCart = cartOf([tee], "78.00");
    await renderTile(<CartItems />);
    // The line's total before the discount (beside the line's total after it) and the summary's subtotal.
    expect(screen.getAllByText("$89.70")).toHaveLength(2);
    // The Discount row's amount, inside whatever words the merchant sets around it (discountAmountLabel).
    expect(screen.getAllByText(/\$11\.70/)).toHaveLength(1);
    expect(screen.getAllByText(/\$78\.00/).length).toBeGreaterThan(0); // the line's total after it, and the Total
  });

  test("DEL-4090: a line with no discount shows no amount before it and no discount row", async () => {
    mockCart = cartOf([line("tee", "Pinkmas Cheer Tee", "29.90", { quantity: 3, total: "89.70" })], "89.70");
    await renderTile(<CartItems />);
    expect(screen.queryByText("$89.70")).not.toBeOnTheScreen(); // no amount before a discount, no subtotal row
    expect(screen.queryByText(/\$11\.70/)).not.toBeOnTheScreen();
  });

  test("+ and a tap on a line are the SDK's and the route's; each visit reports the view", async () => {
    const user = userEvent.setup();
    mockCart = cartOf([blouse], "20.00");
    await renderTile(<CartItems />);
    expect(mockModel?.viewed).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Increase quantity of Flutter Sleeve Blouse" }));
    expect(mockModel?.increase).toHaveBeenCalledWith("blouse");
    await user.press(screen.getAllByRole("button", { name: /^Flutter Sleeve Blouse/ })[0]);
    expect(mockNavigate).toHaveBeenCalledWith("Product", { handle: "flutter-sleeve-blouse" });
  });

  test("Checkout starts through the SDK, then goes where its answer says: the Checkout page, or the cart's expired dialog", async () => {
    const user = userEvent.setup();
    mockCart = cartOf([blouse], "20.00");
    await renderTile(<CartItems />);
    await user.press(screen.getByRole("button", { name: /^Checkout/ }));
    expect(mockModel?.checkout.start).toHaveBeenCalledTimes(1);
    expect(mockFollow).toHaveBeenCalledTimes(1);
    mockCheckoutOutcomes.onReady?.();
    expect(mockNavigate).toHaveBeenLastCalledWith("Checkout");
    mockCheckoutOutcomes.onLapsedHold?.();
    expect(mockNavigate).toHaveBeenLastCalledWith("Cart", { screen: "CartItems", params: { expired: true } });
  });

  test("store credit: the SDK's balance, words and Apply reach the panel, and each visit reads the balance again", async () => {
    const user = userEvent.setup();
    const apply = jest.fn();
    mockCart = cartOf([blouse], "20.00");
    mockCredit = { status: "ready", balance: usd("50.00"), suggestedAmount: usd("20.00"), apply };
    await renderTile(<CartItems />);
    expect(mockCreditViewed).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Store Credit · $50.00 available")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    await user.press(screen.getByRole("button", { name: "Apply to Cart" }));
    expect(apply).toHaveBeenCalledWith(2000);
  });

  test("store credit with a pre-order line: the SDK's words in the strip, and no Apply", async () => {
    mockCart = cartOf([blouse], "20.00");
    mockCredit = { status: "ready", balance: usd("50.00"), blockedMessage: "Can't be applied: your cart has a pre-order item" };
    await renderTile(<CartItems />);
    expect(screen.getByText("Can't be applied: your cart has a pre-order item")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply" })).not.toBeOnTheScreen();
  });

  test("a store credit failure goes to Sentry with the cart's country and gift cards (SUP-1046)", async () => {
    mockCart = cartOf([blouse], "20.00");
    const failure = Object.assign(new Error("Gift card was not applied"), { code: "cart_refused" });
    mockCredit = { status: "ready", balance: usd("50.00"), error: failure, errorMessage: "Couldn't add your credit" };
    await renderTile(<CartItems />);
    expect(mockCaptureError).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({ at: "storeCredit", code: "cart_refused", status: "ready", cartId: mockCart.id, cartGiftCards: [] }),
    );
  });

  test("an empty cart: the empty state, no lines, no Checkout; its button goes Home", async () => {
    const user = userEvent.setup();
    mockCart = cartOf([], "0.00");
    await renderTile(<CartItems />);
    expect(screen.getByText("Your cart is empty")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Checkout/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Start Shopping" }));
    expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Home" });
  });

  test("the expired-items dialog opens from the route, and closing it clears the route's flag", async () => {
    const user = userEvent.setup();
    mockRouteParams = { expired: true };
    mockCart = cartOf([blouse], "20.00");
    await renderTile(<CartItems />);
    expect(screen.getByText("Expired items in your cart")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Got it" }));
    expect(mockSetParams).toHaveBeenCalledWith({ expired: undefined });
  });
});

// The order note's keyboard (2026-10-16): Android draws edge to edge, so its window no longer shrinks for
// the keyboard and the screen makes the room, from Reanimated's keyboard height (ENG-575, 2026-10-19); iOS
// lifts the note with the list's own insets.
describe("room for the keyboard", () => {
  /** Where the screen sits in the 844 pt window, as `measureInWindow` answers. */
  let screenInWindow: { top: number; height: number };
  beforeEach(() => {
    // Under the header and the Cart's tabs: the screen starts 150 down the window and reaches its foot.
    screenInWindow = { top: 150, height: 694 };
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((callback) => (callback as MeasureInWindowOnSuccessCallback)(0, screenInWindow.top, 390, screenInWindow.height));
  });

  /** The screen laid out, so it measures where it sits in the window. */
  async function screenIsLaidOut() {
    await fireEvent(screen.getByTestId("keyboard-room"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: screenInWindow.height } } });
  }
  const room = () => screen.getByTestId("keyboard-room");
  /** The order note's field opened, as the shopper's tap on Add does: the Cart makes room only then. */
  async function openTheNote() {
    await act(async () => fireEvent.press(screen.getByLabelText("Add")));
  }

  describe("Android", () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, "OS", "android");
      // A cart with a line, so the note shows.
      mockCart = cartOf([blouse], "20.00");
    });

    test("a keyboard that isn't the note's makes no room: the Live screen's comment box under the Cart (ENG-981, ENG-969 #5)", async () => {
      await renderTile(<CartItems />);
      await screenIsLaidOut();
      // Still read as up from the show's comment box: the Cart keeps its whole height.
      await act(async () => mockKeyboardSettlesAt(300));
      expect(room()).toHaveStyle({ paddingBottom: 0 });
      // Once the note's field is open, the room is made; Done closes it and takes the room away.
      await openTheNote();
      expect(room()).toHaveStyle({ paddingBottom: 266 });
      await act(async () => fireEvent.press(screen.getByLabelText("Done")));
      expect(room()).toHaveStyle({ paddingBottom: 0 });
    });

    test("the screen ends where the keyboard starts, less the safe area the bar keeps clear; closed, no room", async () => {
      await renderTile(<CartItems />);
      await screenIsLaidOut();
      await openTheNote();
      expect(room()).toHaveStyle({ paddingBottom: 0 });
      await act(async () => mockKeyboardSettlesAt(300));
      // The keyboard covers the screen's last 300; the summary bar already keeps the 34 under it clear.
      expect(room()).toHaveStyle({ paddingBottom: 266 });
      await act(async () => mockKeyboardSettlesAt(0));
      expect(room()).toHaveStyle({ paddingBottom: 0 });
    });

    test("Gboard's emoji panel, taller with the keyboard still up, makes more room; letters, less", async () => {
      await renderTile(<CartItems />);
      await screenIsLaidOut();
      await openTheNote();
      await act(async () => mockKeyboardSettlesAt(300));
      await act(async () => mockKeyboardSettlesAt(436));
      expect(room()).toHaveStyle({ paddingBottom: 402 });
      await act(async () => mockKeyboardSettlesAt(300));
      expect(room()).toHaveStyle({ paddingBottom: 266 });
    });

    test("a screen ending above the window's foot makes room only for what the keyboard covers of it", async () => {
      // 94 of window under the screen's foot: the keyboard's first 94 cover none of it.
      screenInWindow = { top: 150, height: 600 };
      await renderTile(<CartItems />);
      await screenIsLaidOut();
      await openTheNote();
      await act(async () => mockKeyboardSettlesAt(300));
      expect(room()).toHaveStyle({ paddingBottom: 300 - 94 - 34 });
      // A keyboard shorter than that and the safe area: none.
      await act(async () => mockKeyboardSettlesAt(100));
      expect(room()).toHaveStyle({ paddingBottom: 0 });
    });

    test("before the screen has measured itself, it is taken to reach the window's foot", async () => {
      await renderTile(<CartItems />);
      await openTheNote();
      await act(async () => mockKeyboardSettlesAt(300));
      expect(room()).toHaveStyle({ paddingBottom: 266 });
    });
  });

  test("on iOS it makes none: the list's own insets lift the note", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    await renderTile(<CartItems />);
    await screenIsLaidOut();
    await act(async () => mockKeyboardSettlesAt(300));
    expect(room()).toHaveStyle({ paddingBottom: 0 });
  });
});
