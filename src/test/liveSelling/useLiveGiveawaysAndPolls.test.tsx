/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useLiveGiveawaysAndPolls`,
 * the Live screen's giveaways and polls): ported from the app's own tests
 * (src/core/hooks/useLiveGiveawaysAndPolls.test.tsx) on 2026-10-21, when the code moved to the SDK
 * (0.14.0; eng928's account names and blocked names in 0.15.0), until the SDK has a React Native test
 * setup. The hook sits in the app's `LiveSellingProvider`, with its routes and its blocked names (App.tsx's
 * `blockedNamesFrom` the Settings panel's list, here unpublished).
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";
import type { GiveawayState, LiveGiveaway, LivePollView, LiveSellingRoutes, LiveSession, LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { CARD_IMAGE, type Product } from "@tiledev/sdk-shopify";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useLiveGiveawaysAndPolls } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveGiveawaysAndPolls";
import { blockedNamesFrom } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showNames";

// Jest lets a mock factory read only names that start with "mock".
let mockFocused = true;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useRoute: () => ({ key: "Live-1", name: "Live", params: { streamId: "h2rorgm7po" } }),
  useNavigation: () => ({ navigate: jest.fn() }),
  useIsFocused: () => mockFocused,
}));
// The SDK's session, as its page hooks read it (`dist/react/platformSession`): the one a test sets.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession, useLiveShow } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return { useLiveSession, useLiveShow };
});
const mockCustomer: {
  loggedIn: boolean;
  restoring: boolean;
  customer: { email: string; firstName: string; lastName?: string } | null;
  updateProfile: (changes: { firstName?: string; lastName?: string }) => Promise<boolean>;
} = {
  loggedIn: true,
  restoring: false,
  customer: { email: "jane@example.com", firstName: "Jane" },
  updateProfile: async () => true,
};
/** sdk-shopify's profile save, which the test watches: true when Shopify took the name. */
const mockUpdateProfile = jest.fn(async (_changes: { firstName?: string; lastName?: string }) => true);
const mockProductsByIds = jest.fn<(ids: string[], options?: unknown) => Promise<Product[]>>();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
  useCart: () => ({ cart: { id: "gid://shopify/Cart/c-1" } }),
  useSignIn: () => mockSignIn,
}));
const mockSignIn = { start: jest.fn(async () => undefined), signingIn: false, failed: false };
// The gateway's client as `LiveSellingProvider` would configure it as it mounts: left as set below (the
// client's own config, which the prize is read through).
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));

/**
 * The SDK's client, configured as ShopifyLiveSellingProvider configures it (App.tsx: the card photo
 * size, sdk-shopify's `CARD_IMAGE`): the prize is read through the SDK's Shopify adapter
 * (`useGiveawayPrize`), here over a stand-in for sdk-shopify's `products.byIds`.
 */
type LiveSellingClient = typeof import("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client");
type ShopifyAdapter = typeof import("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/shopifyCommerce");
const { setConfig, memoryStorage } = jest.requireActual<LiveSellingClient>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client");
const { createShopifyLiveCommerce } = jest.requireActual<ShopifyAdapter>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/shopifyCommerce");
setConfig({
  apiUrl: "https://live-selling.test",
  companyId: "test",
  storage: memoryStorage(),
  commerce: createShopifyLiveCommerce({
    shopify: {
      products: { byIds: (ids, options) => mockProductsByIds(ids, options) },
      cart: { create: async () => ({ id: "gid://shopify/Cart/wins", checkoutUrl: "https://checkout.test" }) },
    },
    cartSourceName: "apptile-mobile-app-builder",
    prizeWriteKey: "_isGiveawayItem",
    buyer: async () => null,
    imageTransform: CARD_IMAGE,
  }),
});

/** Where the SDK sends the shopper: the app's routes (App.tsx's `LIVE_ROUTES`), as mocks, with its sheets. */
const routes = {
  openLive: jest.fn(),
  openReplay: jest.fn(),
  replaceWithReplay: jest.fn(),
  backToLiveTab: jest.fn(),
  openHome: jest.fn(),
  openCart: jest.fn(),
  openVariantPage: jest.fn(),
  openSignIn: jest.fn(),
  openLink: jest.fn(),
  sheets: ["VariantSelector", "SignIn"],
} satisfies LiveSellingRoutes;
/** The app's `LiveSellingProvider` around the screen, as App.tsx mounts it, with nothing published for its blocked names. */
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(LiveSellingProvider, {
    config: { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() },
    routes,
    blockedNames: blockedNamesFrom(undefined),
    children,
  });

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** The show on air on 2026-10-05, as the SDK reads its record. */
const SHOW = { streamingId: "h2rorgm7po", title: "10/05 - Monday, Live Show", status: "live", isAuction: false, thumbnailUrl: "https://cdn.apptile.io/poster.jpg" } as unknown as LiveStream;

/**
 * The giveaway in its record (`meta.giveawayProducts`), as the SDK hands it over. The record has the
 * variant's price and photo (`variant_price`, `variant_image`, read since SDK move 5); here without
 * them, so the catalogue's are the ones shown.
 */
const GIVEAWAY: LiveGiveaway = {
  storeProductId: "8059327086907",
  variantId: "44145257709883",
  status: "active",
  productName: "LOT #226 - Flutter Sleeve Tie-Front Blouse",
  thumbnailUrl: "https://cdn.shopify.com/blouse.jpg",
  variantTitle: "Navy / XL",
  variantPrice: null,
  entrantNames: [],
  entries: [],
};

/** The prize in the catalogue: the variant on offer has its own photo and price. */
const BLOUSE = {
  id: "gid://shopify/Product/8059327086907",
  title: "LOT #226 - Flutter Sleeve Tie-Front Blouse",
  description: "  A breezy blouse.  ",
  featuredImage: { url: "https://cdn.shopify.com/blouse-featured.jpg" },
  priceRange: { min: usd("20.00"), max: usd("22.00") },
  variants: [
    { id: "gid://shopify/ProductVariant/44145257709850", title: "Navy / S", price: usd("20.00"), image: null },
    { id: "gid://shopify/ProductVariant/44145257709883", title: "Navy / XL", price: usd("22.00"), image: { url: "https://cdn.shopify.com/blouse-navy.jpg" } },
  ],
} as unknown as Product;

const POLL: LivePollView = {
  pollUuid: "lvp-4ycp34bfts",
  question: "How is Poll?",
  choices: [
    { optionId: "1", text: "Good", votes: 0, percent: 0 },
    { optionId: "2", text: "Fine", votes: 0, percent: 0 },
  ],
  totalVotes: 0,
  votedOptionId: null,
};

const OPEN: GiveawayState = { active: GIVEAWAY, entryCount: 12, registered: false, result: null };

/** The session's actions this hook calls, as mocks, kept across renders as the SDK keeps them. */
function giveawayActions() {
  return {
    // The host doesn't take it unless a test says so (`{ entered: true }`, with `registered` on).
    enterGiveaway: jest.fn(async (_cartId?: string | null): Promise<{ entered: boolean }> => ({ entered: false })),
    voteInPoll: jest.fn(async (_optionId: string) => undefined),
    chooseViewerName: jest.fn(async (raw: string) => raw.trim() || null),
    dismissGiveawayResult: jest.fn(),
  };
}

/** The hook on a session in this show's room, on air, with a giveaway open, unless told otherwise. */
async function renderGiveaways(values: Partial<LiveSession> = {}) {
  const actions = giveawayActions();
  let current: Partial<LiveSession> = { status: "playing", stream: SHOW, giveaway: OPEN, poll: null, viewerName: "Jane Doe", products: [], ...values };
  const put = (next: Partial<LiveSession>) => {
    current = { ...current, ...next };
    Object.assign(setTestLiveSession(current).actions, actions);
  };
  put({});
  const rendered = await renderHook(() => useLiveGiveawaysAndPolls(), { wrapper });
  /** The session changes (the room, the record, the shopper), and the screen draws again. */
  const change = async (next: Partial<LiveSession> = {}) => {
    put(next);
    await act(async () => rendered.rerender({}));
  };
  return { actions, hook: () => rendered.result.current, change };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFocused = true;
  mockCustomer.loggedIn = true;
  mockCustomer.restoring = false;
  mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
  mockUpdateProfile.mockResolvedValue(true);
  mockCustomer.updateProfile = mockUpdateProfile;
  mockSignIn.signingIn = false;
  mockProductsByIds.mockResolvedValue([BLOUSE]);
});

describe("the giveaway", () => {
  test("open on air: the pill with the entries, the prize from the catalogue (the variant's photo and price)", async () => {
    const { hook } = await renderGiveaways();
    // Through the SDK's adapter (`useGiveawayPrize`): the same read, at the card size.
    expect(mockProductsByIds).toHaveBeenCalledWith(["gid://shopify/Product/8059327086907"], { imageTransform: CARD_IMAGE });
    expect(hook().giveawayButton).toMatchObject({
      visible: true,
      entryCount: 12,
      entered: false,
      signInToEnter: false,
      sheetVisible: false,
      prize: {
        productName: "LOT #226 - Flutter Sleeve Tie-Front Blouse",
        variantTitle: "Navy / XL",
        retailPrice: "$22.00",
        imageUrl: "https://cdn.shopify.com/blouse-navy.jpg",
        description: "A breezy blouse.",
      },
    });
  });

  test("before the catalogue answers: the record's name, variant and thumbnail; no price, no description", async () => {
    mockProductsByIds.mockReturnValue(new Promise(() => undefined));
    const { hook } = await renderGiveaways();
    expect(hook().giveawayButton.prize).toEqual({
      productName: "LOT #226 - Flutter Sleeve Tie-Front Blouse",
      variantTitle: "Navy / XL",
      retailPrice: null,
      imageUrl: "https://cdn.shopify.com/blouse.jpg",
      description: null,
    });
  });

  test("before the catalogue answers, a record with the variant's price and photo (every record since SDK move 5): those", async () => {
    mockProductsByIds.mockReturnValue(new Promise(() => undefined));
    const { hook } = await renderGiveaways({
      products: [{ currencyCode: "USD" }] as LiveSession["products"],
      giveaway: { ...OPEN, active: { ...GIVEAWAY, variantPrice: "22", variantImageUrl: "https://cdn.shopify.com/blouse-navy-record.jpg" } },
    });
    expect(hook().giveawayButton.prize).toMatchObject({ retailPrice: "$22.00", imageUrl: "https://cdn.shopify.com/blouse-navy-record.jpg" });
  });

  // A rehearsal a shopper can't see is never the session's record (the SDK's `hiddenShows`, tested there).
  test("nothing once the show has ended, or for another show's record", async () => {
    const { hook, change } = await renderGiveaways({ status: "ended" });
    expect(hook().giveawayButton.visible).toBe(false);
    expect(hook().giveawayDraw.visible).toBe(false);
    await change({ status: "playing", stream: { ...SHOW, streamingId: "another" } as LiveStream });
    expect(hook().giveawayButton.visible).toBe(false);
    await change({ stream: null });
    expect(hook().giveawayButton.visible).toBe(false);
    await change({ stream: SHOW });
    expect(hook().giveawayButton.visible).toBe(true);
  });

  test("signed in: Enter enters with the shopper's cart, and the host's confirmation shows as entered", async () => {
    const { actions, hook, change } = await renderGiveaways();
    await act(async () => hook().giveawayButton.onOpenSheet());
    expect(hook().giveawayButton.sheetVisible).toBe(true);
    // The SDK turns `registered` on before its `enterGiveaway` resolves `{ entered: true }`.
    actions.enterGiveaway.mockImplementation(async () => {
      Object.assign(setTestLiveSession({ status: "playing", stream: SHOW, giveaway: { ...OPEN, registered: true, entryCount: 13 }, viewerName: "Jane Doe" }).actions, actions);
      return { entered: true };
    });
    await act(async () => hook().giveawayButton.onEnter());
    await change({ giveaway: { ...OPEN, registered: true, entryCount: 13 } });
    expect(actions.enterGiveaway).toHaveBeenCalledWith("gid://shopify/Cart/c-1");
    expect(hook().giveawayButton).toMatchObject({ entered: true, entering: false, entryFailed: false, entryCount: 13 });
  });

  test("an entry the host didn't take (`{ entered: false }`) says so, and Enter can be tried again", async () => {
    const { actions, hook } = await renderGiveaways();
    await act(async () => hook().giveawayButton.onOpenSheet());
    await act(async () => hook().giveawayButton.onEnter());
    expect(actions.enterGiveaway).toHaveBeenCalledTimes(1);
    expect(hook().giveawayButton).toMatchObject({ entered: false, entering: false, entryFailed: true });
    // Opening the sheet again starts clean.
    await act(async () => hook().giveawayButton.onCloseSheet());
    await act(async () => hook().giveawayButton.onOpenSheet());
    expect(hook().giveawayButton.entryFailed).toBe(false);
  });

  test("signed out: Enter asks for a sign-in, and the sheet opens again once back here signed in", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.customer = null;
    const { actions, hook, change } = await renderGiveaways({ viewerName: null });
    expect(hook().giveawayButton.signInToEnter).toBe(true);
    await act(async () => hook().giveawayButton.onOpenSheet());
    // The tile closes the sheet, then (once it has gone) asks for the sign-in.
    await act(async () => hook().giveawayButton.onCloseSheet());
    await act(async () => hook().giveawayButton.onSignInToEnter());
    expect(mockSignIn.start).toHaveBeenCalledTimes(1);
    expect(hook().giveawayButton.sheetVisible).toBe(false);
    // The Sign In page over the screen; the shopper signs in; the page closes.
    mockFocused = false;
    await change();
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
    await change({ viewerName: "Jane" });
    expect(hook().giveawayButton.sheetVisible).toBe(false);
    mockFocused = true;
    await change();
    expect(hook().giveawayButton.sheetVisible).toBe(true);
    expect(hook().giveawayButton.signInToEnter).toBe(false);
    // They tap Enter themselves: nothing was entered on their behalf.
    expect(actions.enterGiveaway).not.toHaveBeenCalled();
  });

  test("signed in with the system's sheet (the screen never leaves): the sheet opens again as the sign-in lands", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.customer = null;
    const { hook, change } = await renderGiveaways({ viewerName: null });
    await act(async () => hook().giveawayButton.onSignInToEnter());
    mockSignIn.signingIn = true;
    await change();
    mockSignIn.signingIn = false;
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
    await change({ viewerName: "Jane" });
    expect(hook().giveawayButton.sheetVisible).toBe(true);
  });

  test("drawn while the shopper was signing in: the sheet stays shut", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.customer = null;
    const { hook, change } = await renderGiveaways({ viewerName: null });
    await act(async () => hook().giveawayButton.onSignInToEnter());
    mockFocused = false;
    await change({ giveaway: { active: null, entryCount: 0, registered: false, result: { winnerName: "Ana Ruiz", entrantNames: [], entrantNamesReady: false, youEntered: false, isYou: false } } });
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
    mockFocused = true;
    await change({ viewerName: "Jane" });
    expect(hook().giveawayButton.sheetVisible).toBe(false);
    // And the next giveaway doesn't raise a sheet the shopper didn't ask for.
    await change({ giveaway: OPEN });
    expect(hook().giveawayButton.sheetVisible).toBe(false);
  });

  test("back without signing in: nothing reopens, even if they sign in later elsewhere", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.customer = null;
    const { hook, change } = await renderGiveaways({ viewerName: null });
    await act(async () => hook().giveawayButton.onSignInToEnter());
    mockFocused = false;
    await change();
    // The Sign In page closed with no sign-in.
    mockFocused = true;
    await change();
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
    await change({ viewerName: "Jane" });
    expect(hook().giveawayButton.sheetVisible).toBe(false);
  });

  test("the host's draw closes the sheet, and the pill goes", async () => {
    const { hook, change } = await renderGiveaways();
    await act(async () => hook().giveawayButton.onOpenSheet());
    expect(hook().giveawayButton.sheetVisible).toBe(true);
    await change({ giveaway: { active: null, entryCount: 0, registered: false, result: { winnerName: "Ana Ruiz", entrantNames: [], entrantNamesReady: false, youEntered: false, isYou: false } } });
    expect(hook().giveawayButton).toMatchObject({ visible: false, sheetVisible: false });
    // The next giveaway's sheet doesn't open by itself.
    await change({ giveaway: OPEN });
    expect(hook().giveawayButton).toMatchObject({ visible: true, sheetVisible: false });
  });

  test("the entry carries a name: while a signed-in shopper's loads Enter waits; with none, the sheet asks and the entry follows the name", async () => {
    mockCustomer.customer = null;
    const { actions, hook, change } = await renderGiveaways({ viewerName: null });
    expect(hook().giveawayButton).toMatchObject({ waitingForName: true, askForName: false, accountName: null });
    // Loaded with a name the room still has none for (the SDK refuses some names): the room's own ask,
    // one name, kept on the phone.
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane" };
    await change();
    expect(hook().giveawayButton).toMatchObject({ waitingForName: false, askForName: true, accountName: null });
    await act(async () => hook().giveawayButton.onEnter("  Jane  "));
    expect(actions.chooseViewerName).toHaveBeenCalledWith("  Jane  ");
    // Not until the session holds the name: the SDK sends the entry under the name it holds then.
    expect(actions.enterGiveaway).not.toHaveBeenCalled();
    expect(hook().giveawayButton.entering).toBe(true);
    await change({ viewerName: "Jane" });
    expect(actions.enterGiveaway).toHaveBeenCalledTimes(1);
  });

  // ENG-686, option A (decided 2026-10-19, Head of Engineering): the comment box's way, for giveaways too.
  test("an account with no first name (blank or spaces): \"Entering As:\" asks for the account's name, starting from what it has", async () => {
    mockCustomer.customer = { email: "jane@example.com", firstName: "  ", lastName: " Doe " };
    // Even with a name typed as a guest on this phone: the account's governs.
    const { hook } = await renderGiveaways({ viewerName: "Guest Jess" });
    expect(hook().giveawayButton).toMatchObject({ waitingForName: false, askForName: true, accountName: { firstName: "", lastName: "Doe" }, nameSaveFailed: false });
  });

  test("Enter with the account's name: it goes on the account first, then the entry goes under it", async () => {
    mockCustomer.customer = { email: "jane@example.com", firstName: "" };
    const { actions, hook, change } = await renderGiveaways({ viewerName: null });
    await act(async () => hook().giveawayButton.onOpenSheet());
    await act(async () => hook().giveawayButton.onEnterWithAccountName(" Jane ", " Doe "));
    expect(mockUpdateProfile).toHaveBeenCalledWith({ firstName: "Jane", lastName: "Doe" });
    expect(actions.chooseViewerName).toHaveBeenCalledWith("Jane Doe");
    expect(hook().giveawayButton.entering).toBe(true);
    // The account now has the name, and the session with it: the entry goes, under it.
    mockCustomer.customer = { email: "jane@example.com", firstName: "Jane", lastName: "Doe" };
    await change({ viewerName: "Jane Doe" });
    expect(actions.enterGiveaway).toHaveBeenCalledTimes(1);
    // Asked once: neither the giveaway nor the comment box asks again.
    expect(hook().giveawayButton).toMatchObject({ askForName: false, accountName: null });
  });

  test("a name that didn't go on the account (refused, offline): nothing is entered, the sheet says so, and Enter can be tried again", async () => {
    mockCustomer.customer = { email: "jane@example.com", firstName: "" };
    mockUpdateProfile.mockResolvedValueOnce(false);
    const { actions, hook } = await renderGiveaways({ viewerName: null });
    await act(async () => hook().giveawayButton.onOpenSheet());
    await act(async () => hook().giveawayButton.onEnterWithAccountName("Jane", ""));
    expect(actions.chooseViewerName).not.toHaveBeenCalled();
    expect(actions.enterGiveaway).not.toHaveBeenCalled();
    expect(hook().giveawayButton).toMatchObject({ entering: false, nameSaveFailed: true });
    // No first name: nothing goes to the account at all.
    await act(async () => hook().giveawayButton.onEnterWithAccountName("   ", "Doe"));
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    // The failure goes with the sheet.
    await act(async () => hook().giveawayButton.onCloseSheet());
    expect(hook().giveawayButton.nameSaveFailed).toBe(false);
  });

  test("\"Entering As:\" can't take a name the show's team goes by (Host and Moderator unless Settings › Live Room says)", async () => {
    const { hook } = await renderGiveaways({ viewerName: null });
    const { isNameAllowed } = hook().giveawayButton;
    for (const name of ["Host", "MODERATOR", "h.o.s.t"]) expect(isNameAllowed(name)).toBe(false);
    for (const name of ["Jane", "The Host"]) expect(isNameAllowed(name)).toBe(true);
  });

  test("a stored sign-in still being read: Enter waits rather than asking for a sign-in", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = true;
    mockCustomer.customer = null;
    const { hook } = await renderGiveaways({ viewerName: null });
    expect(hook().giveawayButton).toMatchObject({ signInToEnter: false, waitingForName: true });
  });
});

describe("the draw", () => {
  const ENDED = { active: null, entryCount: 0, registered: false };

  test("handed over once the SDK has the entrants' names, not before", async () => {
    const { hook, change } = await renderGiveaways({ giveaway: ENDED as GiveawayState });
    await change({ giveaway: { ...ENDED, result: { winnerName: "Ana Ruiz", entrantNames: [], entrantNamesReady: false, youEntered: false, isYou: false } } });
    expect(hook().giveawayDraw.draw).toBeNull();
    await change({ giveaway: { ...ENDED, result: { winnerName: "Ana Ruiz", entrantNames: ["Ana Ruiz", "Mei Lin"], entrantNamesReady: true, youEntered: false, isYou: false } } });
    expect(hook().giveawayDraw).toMatchObject({ visible: true, draw: { winnerName: "Ana Ruiz", entrantNames: ["Ana Ruiz", "Mei Lin"] }, isWinner: false });
  });

  // Who won is the SDK's (`giveaway.result.isYou`: by customer id when the record names the winner, else
  // among those who entered by name, spaces and capitals aside), tested there.
  test("YOU WON! for the shopper the SDK says won, once the draw is ready", async () => {
    const { hook, change } = await renderGiveaways({ giveaway: { ...OPEN, registered: true } });
    await change({ giveaway: { ...ENDED, result: { winnerName: "Jane Doe", entrantNames: [], entrantNamesReady: false, youEntered: true, isYou: true } } });
    expect(hook().giveawayDraw.isWinner).toBe(false);
    await change({ giveaway: { ...ENDED, result: { winnerName: "Jane Doe", entrantNames: ["Jane Doe", "Mei Lin"], entrantNamesReady: true, youEntered: true, isYou: true } } });
    expect(hook().giveawayDraw.isWinner).toBe(true);
    // Another Jane Doe won: not them.
    const other = await renderGiveaways({ giveaway: OPEN });
    await other.change({ giveaway: { ...ENDED, result: { winnerName: "Jane Doe", entrantNames: ["Jane Doe"], entrantNamesReady: true, youEntered: true, isYou: false } } });
    expect(other.hook().giveawayDraw.isWinner).toBe(false);
  });

  test("done on screen: the SDK lets the draw go", async () => {
    const { actions, hook } = await renderGiveaways();
    hook().giveawayDraw.onDone();
    expect(actions.dismissGiveawayResult).toHaveBeenCalledTimes(1);
  });

  test("a draw already on the session as the screen opens (made while the shopper was elsewhere) isn't played late", async () => {
    const { actions } = await renderGiveaways({ giveaway: { ...ENDED, result: { winnerName: "Ana Ruiz", entrantNames: ["Ana Ruiz"], entrantNamesReady: true, youEntered: false, isYou: false } } });
    expect(actions.dismissGiveawayResult).toHaveBeenCalledTimes(1);
  });
});

describe("the poll", () => {
  test("the chip while a poll is open on air, with the show's poster; none once the show has ended", async () => {
    const { hook, change } = await renderGiveaways({ poll: POLL });
    expect(hook().pollButton).toMatchObject({ visible: true, poll: POLL, logoUrl: "https://cdn.apptile.io/poster.jpg", sheetVisible: false });
    await change({ status: "ended" });
    expect(hook().pollButton.visible).toBe(false);
  });

  test("one vote: a choice votes through the SDK; once voted, another tap does nothing", async () => {
    const { actions, hook, change } = await renderGiveaways({ poll: POLL });
    await act(async () => hook().pollButton.onVote("2"));
    expect(actions.voteInPoll).toHaveBeenCalledWith("2");
    await change({ poll: { ...POLL, votedOptionId: "2", totalVotes: 1 } });
    await act(async () => hook().pollButton.onVote("1"));
    expect(actions.voteInPoll).toHaveBeenCalledTimes(1);
  });

  test("the sheet closes when the poll ends or the host opens another", async () => {
    const { hook, change } = await renderGiveaways({ poll: POLL });
    await act(async () => hook().pollButton.onOpenSheet());
    expect(hook().pollButton.sheetVisible).toBe(true);
    // A new tally of the same poll keeps it open.
    await change({ poll: { ...POLL, totalVotes: 4 } });
    expect(hook().pollButton.sheetVisible).toBe(true);
    await change({ poll: { ...POLL, pollUuid: "lvp-next" } });
    expect(hook().pollButton.sheetVisible).toBe(false);
    await act(async () => hook().pollButton.onOpenSheet());
    await change({ poll: null });
    expect(hook().pollButton).toMatchObject({ visible: false, sheetVisible: false });
  });

  test("voting needs no sign-in", async () => {
    mockCustomer.loggedIn = false;
    mockCustomer.customer = null;
    const { actions, hook } = await renderGiveaways({ poll: POLL, viewerName: null });
    await act(async () => hook().pollButton.onVote("1"));
    expect(actions.voteInPoll).toHaveBeenCalledWith("1");
  });
});
