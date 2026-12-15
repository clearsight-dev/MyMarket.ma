/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useLiveShop`, the Live
 * screen's shopping, and the show credit it hands the variant page): ported from the app's own tests
 * (src/core/hooks/useLiveShop.test.tsx) on 2026-10-21, when the code moved to the SDK (0.14.0; eng928's
 * link lots in 0.15.0), until the SDK has a React Native test setup. Where the app's hook opened the variant page by route name, the
 * SDK's takes `LiveSellingProvider`'s `routes.openVariantPage`; a show's copy of an add goes to the
 * provider's `track`.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Platform, Share } from "react-native";
import type { CartAnnouncement, LiveProduct, LiveSellingRoutes, LiveStream, SoldCard } from "@tiledev/sdk-apptile-live-selling";
import type { Product } from "@tiledev/sdk-shopify";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { IDLE_AUCTION } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/sessionTypes";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { shareProduct, useLiveShop } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveShop";
import { auctionLotPageParams, liveShowCredit } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showCredit";

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ key: "Live-1", name: "Live", params: { streamId: "s-1" } }),
}));
// The SDK's session, as its page hooks read it (`dist/react/platformSession`): the one a test sets.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession, useLiveShow } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return { useLiveSession, useLiveShow };
});
// The gateway's client, which the provider configures as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));
type AddLine = (input: Record<string, unknown>) => Promise<{ ok: boolean }>;
const mockAddLine = jest.fn<AddLine>();
const mockToggleFavorite = jest.fn();
let mockCustomerEmail: string | null = null;
/** The shop's own currency, which a link lot's price is in (the SDK gives a link none). */
let mockShopCurrency: string | null = "USD";
/** The app's Quick Add setting, as App.tsx gives it to `ShopifyProvider` (`quickAddStraightToCart`, sdk-shopify 0.22). */
let mockQuickAddStraightToCart = true;
// The cart's add and the app's Quick Add setting, inside the SDK too: its `useQuickAdd` (0.15) reads the
// provider's module, not the root.
jest.mock("../../../node_modules/@tiledev/sdk-shopify/dist/react/ShopifyProvider", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-shopify/dist/react/ShopifyProvider"),
  useCart: () => ({ addLine: mockAddLine }),
  useShopify: () => ({ quickAddStraightToCart: mockQuickAddStraightToCart }),
}));
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ addLine: mockAddLine }),
  useCustomer: () => ({ customer: mockCustomerEmail ? { email: mockCustomerEmail } : null }),
  useWishlist: () => ({ ids: ["gid://shopify/Product/2"], has: (id: string) => id === "gid://shopify/Product/2", toggle: mockToggleFavorite }),
  getCurrencyCode: () => mockShopCurrency,
}));
// The live show's room, told of an add that landed (the SDK's `announceAddToLiveRoom`).
const mockAnnounce = jest.fn();
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveRoom", () => ({ announceAddToLiveRoom: (...args: unknown[]) => mockAnnounce(...args) }));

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
  // The app opens links (0.15.0): without it, a link lot is words.
  openLink: jest.fn(),
  sheets: ["VariantSelector", "SignIn"],
} satisfies LiveSellingRoutes;
/** The Live screen's way to open a link the host added: inside the app, the show in the bubble (`useLivePage`'s `openLink`). */
const mockOpenLink = jest.fn();
/** The app's analytics `track`, as the provider takes it. */
const mockTrack = jest.fn();
const CONFIG = { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() };
/** The app's `LiveSellingProvider` around the screen, as App.tsx mounts it. */
const wrapper = ({ children }: { children: ReactNode }) => (
  <LiveSellingProvider config={CONFIG} routes={routes} track={mockTrack}>
    {children}
  </LiveSellingProvider>
);

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A Shopify product as the live adapter hands it over (`raw`), with one size or several. */
function product(id: number, title: string, sizes = 1): Product {
  return {
    id: `gid://shopify/Product/${id}`,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    tags: [],
    availableForSale: true,
    priceRange: { min: usd("58.00"), max: usd("58.00") },
    featuredImage: { url: `https://cdn.shopify.com/${id}.jpg`, altText: null, width: 600, height: 750 },
    images: [],
    variants: Array.from({ length: sizes }, (_, index) => ({
      id: `gid://shopify/ProductVariant/${id}${index}`,
      title: `Size ${index}`,
      availableForSale: true,
      quantityAvailable: 5,
      price: usd("58.00"),
    })),
  } as unknown as Product;
}

const cardigan = product(1, "Brushed Knit Cardigan", 3);
const tee = product(2, "Everyday Crew Tee");
const scarf = product(3, "Silk Scarf");

/** A lot on the show: the adapter's product with the show's lot number and opening bid, which the SDK joins on from the record. */
const lot = (raw: Product, sellId: string | null, baseBidPrice: number | null = null): LiveProduct<Product> =>
  ({ id: raw.id, storeProductId: raw.id.split("/").pop(), title: raw.title, price: "58.00", currencyCode: "USD", imageUrl: null, variants: [], sellId, baseBidPrice, raw }) as LiveProduct<Product>;

const LOTS = [lot(cardigan, "101"), lot(tee, "104", 20), lot(scarf, null)];
const SHOW = {
  streamingId: "s-1",
  title: "10/05 - Monday, Live Show",
  status: "live",
  isAuction: false,
  products: [
    { storeProductId: "1", baseBidPrice: null },
    { storeProductId: "2", baseBidPrice: 20 },
  ],
} as unknown as LiveStream;

/** The hook on a session in this show's room, with the tee featured, unless told otherwise. */
async function renderShop(values: Parameters<typeof setTestLiveSession>[0] = {}) {
  setTestLiveSession({ status: "playing", stream: SHOW, products: LOTS, activeProduct: LOTS[1], sold: [], cartAnnouncements: [], ...values });
  const rendered = await renderHook(() => useLiveShop({ openLink: mockOpenLink }), { wrapper });
  return () => rendered.result.current;
}

/** The live credit the variant page gets for the tee: all of it, the attribution source included (SDK move 6). */
const TEE_PAGE = {
  handle: "everyday-crew-tee",
  lineAttributes: [{ key: "_stream_id", value: "s-1" }],
  addedFromShow: { streamType: "live-stream", streamId: "s-1" },
  attributionSource: { type: "live", showId: "s-1" },
  announceToLiveRoom: { lotNumber: "104" },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCustomerEmail = null;
  mockShopCurrency = "USD";
  mockQuickAddStraightToCart = true;
  mockAddLine.mockResolvedValue({ ok: true });
});

describe("the live credit on an add", () => {
  test("on air: the line's _stream_id, the attribution source, the show for streamAddToCart and the room's lot number", () => {
    expect(liveShowCredit(SHOW, "104")).toEqual({
      lineAttributes: [{ key: "_stream_id", value: "s-1" }],
      addedFromShow: { streamType: "live-stream", streamId: "s-1" },
      attributionSource: { type: "live", showId: "s-1" },
      announceToLiveRoom: { lotNumber: "104" },
    });
  });

  test("once the record says the show is over (or there is none): nothing, so the add is the app's own and the room isn't told", () => {
    expect(liveShowCredit({ ...SHOW, status: "ended" }, "104")).toEqual({});
    expect(liveShowCredit(null, "104")).toEqual({});
  });
});

describe("the Live screen's shop", () => {
  test("the featured product's card: its lot number, price, star, share, and a tap opens the variant page with the live credit and announcement", async () => {
    const shop = await renderShop();
    expect(shop().productCard).toMatchObject({
      visible: true,
      canBuy: true,
      canShare: true,
      betweenLots: false,
      favorite: true,
      product: { id: tee.id, title: "Everyday Crew Tee", price: "$58.00", lotNumber: "104", startingBid: null, imageUrl: "https://cdn.shopify.com/2.jpg" },
    });
    shop().productCard.onOpenProduct();
    expect(routes.openVariantPage).toHaveBeenCalledWith(TEE_PAGE, mockNav);
    shop().productCard.onToggleFavorite();
    expect(mockToggleFavorite).toHaveBeenCalledWith(tee);
    expect(typeof shop().productCard.onShare).toBe("function");
  });

  test("share opens the phone's share sheet with the product's link (old Amore's), and does nothing without one", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const url = "https://amorefashion.com/products/everyday-crew-tee";
    await shareProduct({ ...tee, onlineStoreUrl: url } as Product);
    expect(share).toHaveBeenCalledWith(Platform.OS === "ios" ? { url } : { message: url });
    share.mockClear();
    // A dismissed sheet rejects on some phones: nothing else happens.
    share.mockRejectedValueOnce(new Error("dismissed"));
    await expect(shareProduct({ ...tee, onlineStoreUrl: url } as Product)).resolves.toBeUndefined();
    share.mockClear();
    await shareProduct(null as unknown as Product);
    expect(share).not.toHaveBeenCalled();
    share.mockRestore();
  });

  test("the Shop sheet: every product, the featured one first, with their lot numbers; a pick opens the variant page", async () => {
    const shop = await renderShop();
    expect(shop().shopButton).toMatchObject({
      visible: true,
      products: [tee, cardigan, scarf],
      onScreenProductId: tee.id,
      lotNumbers: { [cardigan.id]: "101", [tee.id]: "104" },
      favoriteIds: [tee.id],
    });
    shop().shopButton.onPressProduct(cardigan);
    expect(routes.openVariantPage).toHaveBeenCalledWith({ ...TEE_PAGE, handle: "brushed-knit-cardigan", announceToLiveRoom: { lotNumber: "101" } }, mockNav);
    // A product the gateway hasn't numbered yet: announced without one.
    shop().shopButton.onPressProduct(scarf);
    expect(routes.openVariantPage).toHaveBeenLastCalledWith({ ...TEE_PAGE, handle: "silk-scarf", announceToLiveRoom: { lotNumber: null } }, mockNav);
  });

  test("quick add on a one-size product adds here with the live credit, and tells the room only once the line landed", async () => {
    const shop = await renderShop();
    await act(async () => shop().shopButton.onQuickAdd(tee));
    expect(mockAddLine).toHaveBeenCalledWith(
      expect.objectContaining({
        merchandiseId: tee.variants[0].id,
        quantity: 1,
        attributes: [{ key: "_stream_id", value: "s-1" }],
        source: { type: "live", showId: "s-1" },
      }),
    );
    expect(mockTrack).toHaveBeenCalledWith("streamAddToCart", expect.objectContaining({ productId: tee.id, streamId: "s-1", streamType: "live-stream" }));
    expect(mockAnnounce).toHaveBeenCalledWith("Everyday Crew Tee", { lotNumber: "104" });
  });

  test("a quick add the cart refuses (stock, Cart Hold) is never announced, nor reported as a show's add", async () => {
    mockAddLine.mockResolvedValue({ ok: false });
    const shop = await renderShop();
    await act(async () => shop().shopButton.onQuickAdd(tee));
    expect(mockAddLine).toHaveBeenCalledTimes(1);
    expect(mockAnnounce).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalled();
  });

  test("quick add on a product with sizes opens the variant page with the credit and its lot number", async () => {
    const shop = await renderShop();
    await act(async () => shop().shopButton.onQuickAdd(cardigan));
    expect(mockAddLine).not.toHaveBeenCalled();
    expect(routes.openVariantPage).toHaveBeenCalledWith({ ...TEE_PAGE, handle: "brushed-knit-cardigan", announceToLiveRoom: { lotNumber: "101" } }, mockNav);
  });

  test("with the app's Quick Add off, a one-size product opens the variant page too, with the credit (2026-10-22)", async () => {
    mockQuickAddStraightToCart = false;
    const shop = await renderShop();
    await act(async () => shop().shopButton.onQuickAdd(tee));
    expect(mockAddLine).not.toHaveBeenCalled();
    expect(mockAnnounce).not.toHaveBeenCalled();
    expect(routes.openVariantPage).toHaveBeenCalledWith(TEE_PAGE, mockNav);
  });

  test("the room's chips: sales with their lot numbers, adds by first name, never an email", async () => {
    const sold = [{ id: "sold-1", productName: "Silk Scarf", variantLabel: null, quantity: 2, productImage: null, sellId: null, createdAt: 1 }] as SoldCard[];
    const cartAnnouncements: CartAnnouncement[] = [
      { id: "cart-1", productTitle: "Everyday Crew Tee", userName: "Jane Doe", sellId: "104", createdAt: 1 },
      { id: "cart-2", productTitle: "Silk Scarf", userName: "sam@example.com", sellId: null, createdAt: 2 },
      { id: "cart-3", productTitle: "Silk Scarf", userName: "", sellId: null, createdAt: 3 },
    ];
    const shop = await renderShop({ sold, cartAnnouncements });
    expect(shop().soldChips).toEqual({ visible: true, chips: [{ id: "sold-1", quantity: 2, productName: "Silk Scarf", lotNumber: null }] });
    expect(shop().cartChips).toEqual({
      visible: true,
      chips: [
        { id: "cart-1", name: "Jane", productTitle: "Everyday Crew Tee", lotNumber: "104" },
        { id: "cart-2", name: "sam", productTitle: "Silk Scarf", lotNumber: null },
        { id: "cart-3", name: null, productTitle: "Silk Scarf", lotNumber: null },
      ],
    });
  });

  test("an auction show: the starting bid with no Buy, no lot badge and no share, the Shop button (its sheet lists the lots: useLiveAuction) and no cart chips", async () => {
    const shop = await renderShop({ stream: { ...SHOW, isAuction: true } });
    expect(shop().productCard).toMatchObject({ canBuy: false, canShare: false, product: { lotNumber: null, startingBid: "$20.00" } });
    expect(shop().shopButton.visible).toBe(true);
    expect(shop().cartChips.visible).toBe(false);
    expect(shop().soldChips.visible).toBe(true);
  });

  test("an auction show: a tap on the card or on a lot in the sheet opens the variant page in auction mode, with no live credit and no announcement", async () => {
    const shop = await renderShop({ stream: { ...SHOW, isAuction: true } });
    shop().productCard.onOpenProduct();
    expect(routes.openVariantPage).toHaveBeenLastCalledWith({ handle: "everyday-crew-tee", beingAuctioned: true }, mockNav);
    shop().shopButton.onPressProduct(cardigan);
    expect(routes.openVariantPage).toHaveBeenLastCalledWith({ handle: "brushed-knit-cardigan", beingAuctioned: true }, mockNav);
    expect(routes.openVariantPage).toHaveBeenCalledTimes(2);
    expect(auctionLotPageParams(tee)).toEqual({ handle: "everyday-crew-tee", beingAuctioned: true });
  });

  test("a round opened on a lot the host isn't featuring: the card shows that lot, as the bid bar does (ENG-974)", async () => {
    const featuredTee = LOTS[1];
    const cardigansRound = { ...IDLE_AUCTION, biddingOpen: true, storeProductId: LOTS[0].storeProductId };
    const shop = await renderShop({ stream: { ...SHOW, isAuction: true }, activeProduct: featuredTee, auction: cardigansRound });
    expect(shop().productCard.product).toMatchObject({ title: cardigan.title });
    shop().productCard.onOpenProduct();
    expect(routes.openVariantPage).toHaveBeenLastCalledWith({ handle: "brushed-knit-cardigan", beingAuctioned: true }, mockNav);
    // The round over: the featured product again.
    const closed = await renderShop({ stream: { ...SHOW, isAuction: true }, activeProduct: featuredTee, auction: IDLE_AUCTION });
    expect(closed().productCard.product).toMatchObject({ title: tee.title });
  });

  test("an auction between lots holds the card's place while on air", async () => {
    const shop = await renderShop({ stream: { ...SHOW, isAuction: true }, activeProduct: null });
    expect(shop().productCard).toMatchObject({ visible: true, product: null, betweenLots: true });
    const ended = await renderShop({ stream: { ...SHOW, isAuction: true }, activeProduct: null, status: "ended" });
    expect(ended().productCard.betweenLots).toBe(false);
  });

  // A rehearsal a shopper can't see is never the session's record (the SDK's `hiddenShows`, tested there).
  test("nothing shows until the session holds this show", async () => {
    const otherShow = await renderShop({ stream: { ...SHOW, streamingId: "s-0" } });
    for (const tile of ["productCard", "shopButton", "soldChips", "cartChips"] as const) expect(otherShow()[tile].visible).toBe(false);
    const noShow = await renderShop({ stream: null });
    for (const tile of ["productCard", "shopButton", "soldChips", "cartChips"] as const) expect(noShow()[tile].visible).toBe(false);
  });

  test("after the show's record says it ended, a tap on the card opens the variant page with no credit and no announcement", async () => {
    const shop = await renderShop({ stream: { ...SHOW, status: "ended" }, status: "ended" });
    shop().productCard.onOpenProduct();
    expect(routes.openVariantPage).toHaveBeenCalledWith({ handle: "everyday-crew-tee" }, mockNav);
  });
});

/** A link the host added (`product_type: "url"`), as the SDK hands it over: a title, a price, a photo and the address, no product. */
const linkLot = (id: string, title: string, url: string, sellId: string | null = null): LiveProduct<Product> =>
  ({ id, storeProductId: id, title, price: "45.0", currencyCode: null, imageUrl: `https://cdn.example.com/${id}.jpg`, variants: [], url, externalUrl: url, sellId }) as unknown as LiveProduct<Product>;
const HOOPS = linkLot("88", "Gold Hoops", "https://go.example-affiliate.com/r?id=12", "107");
/** One the app can't open: not https (none seen so far; every link on one store's last 80 shows was https). */
const PLAIN_HTTP = linkLot("89", "Old Page", "http://example.com/old");

// 2026-10-19: link lots were dropped (the card drew nothing, the sheet left them out, an auction waited
// "for the next lot"). They are shown now, and opened inside the app.
describe("links the host added (link lots)", () => {
  test("featured: the card shows the link with its price in the shop's currency, opens it in the app, and shares its address", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const shop = await renderShop({ products: [LOTS[0], HOOPS, LOTS[1]], activeProduct: HOOPS });
    expect(shop().productCard).toMatchObject({
      visible: true,
      betweenLots: false,
      canShare: true,
      favorite: false,
      product: { id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/88.jpg", lotNumber: "107", startingBid: null, isLink: true, canOpen: true },
    });
    shop().productCard.onOpenProduct();
    expect(mockOpenLink).toHaveBeenCalledWith("https://go.example-affiliate.com/r?id=12", "Gold Hoops");
    // Nowhere else: not the variant page, nor the app's route without the Live screen's bubble.
    expect(routes.openVariantPage).not.toHaveBeenCalled();
    expect(routes.openLink).not.toHaveBeenCalled();
    shop().productCard.onToggleFavorite();
    expect(mockToggleFavorite).not.toHaveBeenCalled();
    await act(async () => shop().productCard.onShare());
    const url = "https://go.example-affiliate.com/r?id=12";
    expect(share).toHaveBeenCalledWith(Platform.OS === "ios" ? { url } : { message: url });
    share.mockRestore();
  });

  test("the SDK gives a link no currency: the price is in the shop's own", async () => {
    mockShopCurrency = "EUR";
    const shop = await renderShop({ products: [HOOPS], activeProduct: HOOPS });
    expect(shop().productCard.product?.price).toBe("€45.00");
  });

  test("the Shop sheet lists links among the products in the host's order, the featured one first, with their lot numbers; a pick opens the link", async () => {
    const shop = await renderShop({ products: [LOTS[0], HOOPS, LOTS[1], LOTS[2]] });
    const items = shop().shopButton.products;
    expect(items.map((item) => item.id)).toEqual([tee.id, cardigan.id, "88", scarf.id]);
    expect(items[2]).toEqual({ kind: "link", id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/88.jpg", url: "https://go.example-affiliate.com/r?id=12" });
    expect(shop().shopButton.lotNumbers).toMatchObject({ "88": "107" });
    // The link's card as the sheet hands it back (the SDK reads its address and title).
    const pickedCard = { kind: "link", id: "88", title: "Gold Hoops", price: "$45.00", url: "https://go.example-affiliate.com/r?id=12" };
    shop().shopButton.onOpenLink(pickedCard);
    expect(mockOpenLink).toHaveBeenCalledWith("https://go.example-affiliate.com/r?id=12", "Gold Hoops");
  });

  test("a show of links only lists them, so the sheet doesn't say the host added nothing", async () => {
    const shop = await renderShop({ products: [HOOPS, PLAIN_HTTP], activeProduct: HOOPS });
    expect(shop().shopButton.products.map((item) => item.id)).toEqual(["88", "89"]);
  });

  test("an auction show featuring a link: the link's card, not 'Waiting for the next lot', with no lot badge and no share", async () => {
    const shop = await renderShop({ stream: { ...SHOW, isAuction: true }, products: [LOTS[0], HOOPS], activeProduct: HOOPS });
    expect(shop().productCard).toMatchObject({ betweenLots: false, canShare: false, product: { title: "Gold Hoops", isLink: true, lotNumber: null } });
    shop().productCard.onOpenProduct();
    expect(mockOpenLink).toHaveBeenCalledWith("https://go.example-affiliate.com/r?id=12", "Gold Hoops");
  });

  test("a link that isn't https is shown but opens nothing, and has no share", async () => {
    const shop = await renderShop({ products: [PLAIN_HTTP], activeProduct: PLAIN_HTTP });
    expect(shop().productCard).toMatchObject({ canShare: false, product: { isLink: true, canOpen: false } });
    shop().productCard.onOpenProduct();
    expect(shop().shopButton.products[0]).toMatchObject({ kind: "link", url: null });
    const pickedCard = { kind: "link", id: "89", title: "Old Page", price: "$45.00", url: null };
    shop().shopButton.onOpenLink(pickedCard);
    expect(mockOpenLink).not.toHaveBeenCalled();
  });
});
