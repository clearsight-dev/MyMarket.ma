/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useLiveAuction`, the Live
 * screen's auction): ported from the app's own tests (src/core/hooks/useLiveAuction.test.tsx) on
 * 2026-10-21, when the code moved to the SDK (0.14.0; eng928's link lots in 0.15.0), until the SDK has a
 * React Native test setup. The store's name in the bidding rules is `LiveSellingProvider`'s `shopName`
 * (the app's was `APP_NAME`, which App.tsx passes).
 */
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import {
  BID_ON_ITS_WAY_MS,
  type AuctionState,
  type LastAuctionWin,
  type LiveAuctionLot,
  type LiveProduct,
  type LiveSellingRoutes,
  type LiveStream,
} from "@tiledev/sdk-apptile-live-selling";
import type { Product } from "@tiledev/sdk-shopify";
import { APP_NAME } from "@/config";
import { setTestLiveSession, type TestLiveSession } from "@/test/stand-ins/liveSelling";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useLiveAuction } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveAuction";

// Jest lets a mock factory read only names that start with "mock".
/** The screen's way to Items You Won (the header's cart). */
const openItemsYouWon = jest.fn();
let mockFocused = true;
jest.mock("@react-navigation/native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
    useRoute: () => ({ key: "Live-1", name: "Live", params: { streamId: "s-1" } }),
    useNavigation: () => ({ navigate: jest.fn() }),
    useIsFocused: () => mockFocused,
    // On a screen that is on show, a focus effect runs as an effect does.
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
  };
});

/** Who is signed in: a Shopify sign-in with the customer loaded is a bidder. */
let mockCustomer: { loggedIn: boolean; restoring: boolean; sessionKind: string | null; customer: { id: string; email: string } | null } = {
  loggedIn: false,
  restoring: false,
  sessionKind: null,
  customer: null,
};
const BIDDER = { loggedIn: true, restoring: false, sessionKind: "shopify", customer: { id: "gid://shopify/Customer/77", email: "jess@example.com" } };
const SIGNED_OUT = { loggedIn: false, restoring: false, sessionKind: null, customer: null };
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
  useSignIn: () => mockSignIn,
}));
const mockSignIn = { start: jest.fn(async () => undefined), signingIn: false, failed: false };

// The SDK's own bid gate (everything in front of a bid, the amount shown, the sign-in and back), on the
// auction ledger these tests set: the rules accepted or not, the unpaid shows.
let mockTermsAccepted = true;
let mockUnpaid: string[] = [];
const mockAuctions = {
  hasAcceptedTerms: jest.fn(async () => mockTermsAccepted),
  acceptTerms: jest.fn(async () => undefined),
  unpaidStreamIds: jest.fn(async () => mockUnpaid),
  isBiddingBlocked: (ids: string[], streamingId: string | null) => ids.length > 0 && (!streamingId || !ids.includes(streamingId)),
};
// Read when called, not when the module loads (the mocks load before this file's own constants). The
// provider configures the client as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({
  liveSelling: {
    configure: () => undefined,
    get auctions() {
      return mockAuctions;
    },
  },
}));
// The SDK's session, as its page hooks read it (`dist/react/platformSession`): the one a test sets, with
// the SDK's own bid gate over the ledger above.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession, useLiveShow } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return {
    useLiveSession,
    useLiveShow,
    ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useAuctionBidGate"),
  };
});

/** Where the SDK sends the shopper: the app's routes (App.tsx's `LIVE_ROUTES`), as mocks; it opens links (0.15.0). */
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
/** The app's `LiveSellingProvider` around the screen, with its name on the bid bar (App.tsx passes `APP_NAME`). */
const CONFIG = { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() };
const wrapper = ({ children }: { children: ReactNode }) => (
  <LiveSellingProvider config={CONFIG} routes={routes} shopName={APP_NAME}>
    {children}
  </LiveSellingProvider>
);

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/**
 * A lot as the session hands it over: the commerce adapter's product (its Shopify product as `raw`, in
 * one size or several), with the opening bid the SDK joins on from the record (`baseBidPrice`).
 */
function lot(storeProductId: string, title: string, sizes: string[] = ["One Size"], baseBidPrice: number | null = null): LiveProduct<Product> {
  const variants = sizes.map((size) => ({ id: `gid://shopify/ProductVariant/${storeProductId}-${size}`, title: size, price: "120.00", available: true }));
  return {
    id: `gid://shopify/Product/${storeProductId}`,
    storeProductId,
    title,
    price: "120.00",
    currencyCode: "USD",
    imageUrl: null,
    variants,
    baseBidPrice,
    raw: {
      id: `gid://shopify/Product/${storeProductId}`,
      handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title,
      tags: [],
      availableForSale: true,
      priceRange: { min: usd("120.00"), max: usd("120.00") },
      featuredImage: null,
      images: [],
      variants: [],
    } as unknown as Product,
  };
}
const TOTE = lot("1", "Leather Tote", ["Small", "Large"], 20);
const SCARF = lot("2", "Silk Scarf", ["One Size"], 10);
const BAG = lot("3", "Canvas Bag");

/** An auction show's record: the tote opens at $20, the scarf at $10 and was won earlier, the bag unpriced. */
const SHOW = {
  streamingId: "s-1",
  title: "10/05 - Auction Night",
  status: "live",
  isAuction: true,
  hostName: "Jess",
  products: [
    { storeProductId: "1", baseBidPrice: 20, winnerCount: 0, isCurrent: true },
    { storeProductId: "2", baseBidPrice: 10, winnerCount: 1, isCurrent: false },
    { storeProductId: "3", baseBidPrice: null, winnerCount: 0, isCurrent: false },
  ],
} as unknown as LiveStream;

const NO_ROUND: AuctionState = {
  biddingOpen: false,
  highestBid: 0,
  nextBid: 0,
  closesAt: null,
  isLeading: false,
  leaderName: null,
  extended: false,
  storeProductId: null,
  lastWin: null,
  bidCap: null,
  extendedBiddingMs: 30_000,
  wonLotIds: [],
};
/** A round open on the tote: Jane leads at $45, the next bid is $50, ten minutes to go (on the phone's clock). */
// The leader as the SDK hands the name over: never an email (it keeps the part before the @).
const ROUND: AuctionState = { ...NO_ROUND, biddingOpen: true, highestBid: 45, nextBid: 50, closesAt: Date.now() + 10 * 60_000, leaderName: "jane", storeProductId: "1" };

/** The session's actions the auction uses, beside the stand-in's. */
type AuctionActions = { placeBid: jest.Mock; dismissAuctionWin: jest.Mock };

function showSession(values: Partial<TestLiveSession> = {}): TestLiveSession & { actions: AuctionActions } {
  const session = setTestLiveSession({ status: "playing", stream: SHOW, products: [TOTE, SCARF, BAG], activeProduct: TOTE, auction: ROUND, ...values });
  // The SDK's answer to a bid: sent, unless a test says otherwise.
  Object.assign(session.actions, { placeBid: jest.fn(async () => ({ sent: true })), dismissAuctionWin: jest.fn() });
  return session as TestLiveSession & { actions: AuctionActions };
}

/** Lets the SDK's gate settle: its reads, and the moment it leaves between two sheets. */
const settle = (ms = 0) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

async function renderAuction(values: Partial<TestLiveSession> = {}) {
  const session = showSession(values);
  const rendered = await renderHook(() => useLiveAuction({ openItemsYouWon }), { wrapper });
  await settle();
  return { session, auction: () => rendered.result.current, rerender: () => rendered.rerender({}) };
}

beforeEach(() => {
  mockCustomer = { ...BIDDER };
  mockTermsAccepted = true;
  mockUnpaid = [];
  mockFocused = true;
  jest.clearAllMocks();
});
afterEach(() => {
  mockCustomer = { ...SIGNED_OUT };
});

describe("useLiveAuction", () => {
  test("a round open: the bid bar and the final countdown get the round, with when it closes (the SDK's `closesAt`)", async () => {
    const { auction } = await renderAuction();
    expect(auction().bidBar).toMatchObject({ visible: true, currencyCode: "USD", highestBid: 45, nextBid: 50, isLeading: false, bidCap: null, extendedSeconds: 30, step: null });
    expect(auction().bidBar.closesAt).toBe(ROUND.closesAt);
    expect(auction().finalCountdown).toEqual({ visible: true, closesAt: ROUND.closesAt });
    // The store's name in the bidding rules: app.json's name.
    expect(auction().bidBar.shopName).toBe(APP_NAME);
  });

  test("the featured lot's round on the card: its state, the highest bid formatted, the leader by the name the SDK hands out", async () => {
    const { auction } = await renderAuction();
    expect(auction().productCard.auctionRound).toEqual({ state: "open", highestBid: "$45.00", leaderName: "jane", leaderIsYou: false });
    // No name yet (the room sent none): no leader line rather than an empty one.
    const nameless = await renderAuction({ auction: { ...ROUND, leaderName: "" } });
    expect(nameless.auction().productCard.auctionRound?.leaderName).toBeNull();
  });

  test("the lots for the Shop button's sheet: open, won (on the record), not opened, each with where bidding opens", async () => {
    const { auction } = await renderAuction();
    expect(auction().shopButton.lots?.map((item) => ("product" in item ? [item.product.title, item.startingBid, item.state] : [item.title]))).toEqual([
      ["Leather Tote", "$20.00", "open"],
      ["Silk Scarf", "$10.00", "closed"],
      ["Canvas Bag", null, "upcoming"],
    ]);
  });

  // 2026-10-19: a link the host added (a web address, no product of the store) is opened, never bid on.
  test("a link the host added sits among the lots in the host's order, with its price and no state; featured, the card has no round", async () => {
    const link = { id: "https://go.example-affiliate.com/r?id=12", storeProductId: "https://go.example-affiliate.com/r?id=12", title: "Gold Hoops", price: "45.0", currencyCode: null, imageUrl: "https://cdn.example.com/hoops.jpg", variants: [], externalUrl: "https://go.example-affiliate.com/r?id=12" } as LiveProduct<Product>;
    const { auction } = await renderAuction({ products: [TOTE, link, SCARF], activeProduct: link, auction: NO_ROUND });
    expect(auction().shopButton.lots?.map((item) => ("product" in item ? item.product.title : item))).toEqual([
      "Leather Tote",
      { kind: "link", id: link.id, title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/hoops.jpg", url: "https://go.example-affiliate.com/r?id=12" },
      "Silk Scarf",
    ]);
    expect(auction().productCard.auctionRound).toBeNull();
  });

  test("nothing on a live show that isn't an auction, before the session holds this show, after it ends, or between rounds", async () => {
    const plain = await renderAuction({ stream: { ...SHOW, isAuction: false } });
    expect(plain.auction().bidBar.visible).toBe(false);
    expect(plain.auction().productCard.auctionRound).toBeNull();
    expect(plain.auction().shopButton.lots).toBeNull();
    const otherShow = await renderAuction({ stream: { ...SHOW, streamingId: "s-0" } });
    expect(otherShow.auction().bidBar.visible).toBe(false);
    const ended = await renderAuction({ status: "ended" });
    expect(ended.auction().bidBar.visible).toBe(false);
    expect(ended.auction().finalCountdown.visible).toBe(false);
    const between = await renderAuction({ auction: NO_ROUND });
    expect(between.auction().bidBar.visible).toBe(false);
    expect(between.auction().bidBar.closesAt).toBeNull();
    expect(between.auction().productCard.auctionRound?.state).toBe("upcoming");
  });

  test("a bid that meets nothing in the way goes out at the amount asked, and the bar holds a moment", async () => {
    const { session, auction } = await renderAuction({ products: [SCARF, BAG], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
    await act(() => auction().bidBar.onBid(50));
    await settle();
    expect(session.actions.placeBid).toHaveBeenCalledWith({ amount: 50, variantId: null });
    expect(auction().bidBar.busy).toBe(true);
    await settle(BID_ON_ITS_WAY_MS + 50);
    expect(auction().bidBar.busy).toBe(false);
  });

  describe("the gate, in the SDK's order: signed in, nothing unpaid, the rules, the variant", () => {
    test("the rules, then the variant, then the bid they asked for", async () => {
      mockTermsAccepted = false;
      const { session, auction } = await renderAuction();
      await act(() => auction().bidBar.onBid(55));
      expect(auction().bidBar.step).toBe("terms");
      await act(() => auction().bidBar.onAcceptTerms());
      expect(mockAuctions.acceptTerms).toHaveBeenCalled();
      // The SDK leaves a moment between two sheets.
      await settle(450);
      expect(auction().bidBar.step).toBe("variant");
      expect(session.actions.placeBid).not.toHaveBeenCalled();
      await act(() => auction().bidBar.onChooseVariant("gid://shopify/ProductVariant/1-Small"));
      await settle();
      expect(session.actions.placeBid).toHaveBeenCalledWith({ amount: 55, variantId: "gid://shopify/ProductVariant/1-Small" });
      expect(auction().bidBar.step).toBeNull();
    });

    test("unpaid wins from another show come before the rules: Checkout now opens Items You Won (as the header's cart does)", async () => {
      mockTermsAccepted = false;
      mockUnpaid = ["s-0"];
      const { session, auction } = await renderAuction();
      await act(() => auction().bidBar.onBid(50));
      expect(auction().bidBar.step).toBe("unpaidWins");
      await act(() => auction().bidBar.onSeeWins());
      expect(openItemsYouWon).toHaveBeenCalledTimes(1);
      expect(auction().bidBar.step).toBeNull();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("a sheet open as the round closes goes with it, and doesn't come back with the next round", async () => {
      mockTermsAccepted = false;
      const { session, auction, rerender } = await renderAuction();
      await act(() => auction().bidBar.onBid(55));
      expect(auction().bidBar.step).toBe("terms");
      session.auction = NO_ROUND;
      await rerender();
      expect(auction().bidBar.step).toBeNull();
      session.auction = { ...ROUND, storeProductId: "3" };
      await rerender();
      await settle(450);
      expect(auction().bidBar.step).toBeNull();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("closing a sheet drops the bid", async () => {
      mockTermsAccepted = false;
      const { session, auction } = await renderAuction();
      await act(() => auction().bidBar.onBid(50));
      await act(() => auction().bidBar.onCloseStep());
      await settle(450);
      expect(auction().bidBar.step).toBeNull();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("unpaid wins are read again each time the screen comes back", async () => {
      await renderAuction();
      expect(mockAuctions.unpaidStreamIds).toHaveBeenCalled();
    });
  });

  describe("signing in to bid", () => {
    test("signed out: the app's sign-in opens, and once signed in the bid comes back (the lot still open) and goes out", async () => {
      mockCustomer = { ...SIGNED_OUT };
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(mockSignIn.start).toHaveBeenCalledTimes(1);
      expect(auction().bidBar.step).toBeNull();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
      mockCustomer = { ...BIDDER };
      await rerender();
      await settle();
      await settle();
      expect(mockAuctions.unpaidStreamIds).toHaveBeenCalled();
      expect(session.actions.placeBid).toHaveBeenCalledWith({ amount: 50, variantId: null });
    });

    test("back after sign-in, the gate goes on where it stopped: the rules come next", async () => {
      mockCustomer = { ...SIGNED_OUT };
      mockTermsAccepted = false;
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      mockCustomer = { ...BIDDER };
      await rerender();
      await settle();
      await settle();
      expect(auction().bidBar.step).toBe("terms");
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("back after sign-in with unpaid wins: the notice, not the bid (read fresh, not waiting on the gate's own read)", async () => {
      mockCustomer = { ...SIGNED_OUT };
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      mockUnpaid = ["s-0"];
      mockCustomer = { ...BIDDER };
      await rerender();
      await settle();
      await settle();
      expect(auction().bidBar.step).toBe("unpaidWins");
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("the lot closed while signing in: nothing comes back", async () => {
      mockCustomer = { ...SIGNED_OUT };
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      session.auction = { ...NO_ROUND, storeProductId: "2" };
      await rerender();
      mockCustomer = { ...BIDDER };
      session.auction = { ...ROUND, storeProductId: "2" };
      await rerender();
      await settle();
      await settle();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("back from the Sign In page without signing in: the bid is dropped", async () => {
      mockCustomer = { ...SIGNED_OUT };
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      mockFocused = false;
      await rerender();
      mockFocused = true;
      await rerender();
      mockCustomer = { ...BIDDER };
      await rerender();
      await settle();
      await settle();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
    });

    test("signed in, the customer still loading: no sign-in opens, and the bid waits for them", async () => {
      mockCustomer = { loggedIn: true, restoring: false, sessionKind: "shopify", customer: null };
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(mockSignIn.start).not.toHaveBeenCalled();
      mockCustomer = { ...BIDDER };
      await rerender();
      await settle();
      await settle();
      expect(session.actions.placeBid).toHaveBeenCalledWith({ amount: 50, variantId: null });
    });
  });

  describe("a bid refused", () => {
    test("the room moved past the amount while a sheet was open: not sent, and the bar says what to beat", async () => {
      mockTermsAccepted = false;
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      await act(() => auction().bidBar.onBid(50));
      session.auction = { ...ROUND, storeProductId: "2", highestBid: 55, nextBid: 60 };
      await rerender();
      await act(() => auction().bidBar.onAcceptTerms());
      await settle();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
      expect(auction().bidBar.refusal).toEqual({ id: 1, reason: "outbid", amount: 60 });
    });

    test("over the host's ceiling: not sent, and the bar names the ceiling", async () => {
      const { session, auction } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2", bidCap: 100 } });
      await act(() => auction().bidBar.onBid(150));
      await settle();
      expect(session.actions.placeBid).not.toHaveBeenCalled();
      expect(auction().bidBar.refusal).toEqual({ id: 1, reason: "overCap", amount: 100 });
    });
  });

  // Decided 2026-10-06, Head of Engineering: "Bid didn't go through".
  describe("a bid that didn't go through", () => {
    test.each(["noModerator", "sendFailed"])("the SDK sent nothing (%s): the bar says so, and takes a bid again at once", async (reason) => {
      const { session, auction } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      session.actions.placeBid.mockImplementation(async () => ({ sent: false, reason }));
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(session.actions.placeBid).toHaveBeenCalledWith({ amount: 50, variantId: null });
      expect(auction().bidBar.refusal).toEqual({ id: 1, reason: "notSent", amount: 50 });
      // Not the 1.2 s hold a bid on its way gets: the shopper can slide again now.
      expect(auction().bidBar.busy).toBe(false);
    });

    test("the line goes with the next bid, and with the round", async () => {
      const { session, auction, rerender } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      session.actions.placeBid.mockImplementation(async () => ({ sent: false, reason: "noModerator" }));
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(auction().bidBar.refusal?.reason).toBe("notSent");
      // The next bid: this one goes through.
      session.actions.placeBid.mockImplementation(async () => ({ sent: true }));
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(auction().bidBar.refusal).toBeNull();
      expect(auction().bidBar.busy).toBe(true);
      // Again, then the round closes.
      session.actions.placeBid.mockImplementation(async () => ({ sent: false, reason: "sendFailed" }));
      await settle(BID_ON_ITS_WAY_MS + 50);
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(auction().bidBar.refusal?.id).toBe(2);
      session.auction = { ...NO_ROUND, storeProductId: "2" };
      await rerender();
      expect(auction().bidBar.refusal).toBeNull();
    });

    test("a reason that never reaches a shopper here (signed out) says nothing", async () => {
      const { session, auction } = await renderAuction({ products: [SCARF], activeProduct: SCARF, auction: { ...ROUND, storeProductId: "2" } });
      session.actions.placeBid.mockImplementation(async () => ({ sent: false, reason: "signedOut" }));
      await act(() => auction().bidBar.onBid(50));
      await settle();
      expect(auction().bidBar.refusal).toBeNull();
    });
  });

  describe("the hammer", () => {
    test("the shopper led with the winning bid (the SDK's `lastWin.isYou`): the winner is 'You', and the lot is won", async () => {
      const { session, auction, rerender } = await renderAuction({ auction: { ...ROUND, isLeading: true, highestBid: 50, leaderName: "Jess" } });
      expect(auction().productCard.auctionRound?.leaderIsYou).toBe(true);
      const win: LastAuctionWin = { userName: "Jess", winningBid: 50, storeProductId: "1", isYou: true };
      // The SDK keeps the lots seen won during the show (`wonLotIds`): the record says so only once read again.
      session.auction = { ...NO_ROUND, lastWin: win, storeProductId: "1", wonLotIds: ["1"] };
      await rerender();
      expect(auction().win.winner).toEqual({ key: "1|Jess|50", name: "Jess", amount: "$50.00", isYou: true });
      expect((auction().shopButton.lots?.[0] as LiveAuctionLot).state).toBe("closed");
      auction().win.onDone();
      expect(session.actions.dismissAuctionWin).toHaveBeenCalled();
    });

    test("someone else won (or outbid the shopper at the last moment): their name, as the SDK hands it out (never an email)", async () => {
      const { session, auction, rerender } = await renderAuction({ auction: { ...ROUND, isLeading: true, highestBid: 50 } });
      session.auction = { ...NO_ROUND, lastWin: { userName: "jane", winningBid: 55, storeProductId: "1", isYou: false } };
      await rerender();
      expect(auction().win.winner).toEqual({ key: "1|jane|55", name: "jane", amount: "$55.00", isYou: false });
    });
  });

  test("the bidding war banner plays once a round", async () => {
    const { session, auction, rerender } = await renderAuction({ auction: { ...ROUND, extended: true } });
    expect(auction().biddingWar.active).toBe(true);
    await act(() => auction().biddingWar.onDone());
    expect(auction().biddingWar.active).toBe(false);
    session.auction = NO_ROUND;
    await rerender();
    session.auction = { ...ROUND, extended: true };
    await rerender();
    expect(auction().biddingWar.active).toBe(true);
  });
});
