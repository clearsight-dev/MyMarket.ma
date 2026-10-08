import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook, screen } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import type { Product, ProductLike, ProductMedia } from "@tiledev/sdk-shopify";
import { ProductPageBottomBar01, ProductPhotoStrip01, ProductTitle01, type ProductPageBottomBar01Props } from "@/components/modules";
import { renderTile } from "@/test/renderTile";
import { useVariantSelectorPage } from "./useVariantSelectorPage";

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
/** What the page gave `useProductPage`: its auction rule is `isBlocked`. */
let mockProductPageOptions: {
  isBlocked?: (product: ProductLike) => boolean;
  attributes?: unknown;
  source?: unknown;
  onAdded?: () => void;
  recommendations?: { enabled: boolean };
} = {};
/** "You May Also Like", as the SDK reads it for the product. */
let mockRecommended: Product[] = [];
const mockTrack = jest.fn();
let mockProduct: Product;
/** The product's gallery, as the full product brings it. */
let mockMediaItems: ProductMedia[] = [];
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  // The SDK's rule (sdk-shopify 0.10's `useProductPage`): a product its `isBlocked` says yes to is "blocked".
  useProductPage: (_handle: string, options: typeof mockProductPageOptions) => {
    mockProductPageOptions = options;
    const variant = mockProduct.variants[0];
    return {
      shown: mockProduct,
      product: mockProduct,
      status: options.isBlocked?.(mockProduct) ? "blocked" : "available",
      notFound: false,
      error: null,
      selection: {
        variant,
        known: true,
        label: "Default Title",
        lowStock: false,
        optionStates: [],
        setOption: jest.fn(),
        price: { price: variant.price, compareAtPrice: null },
      },
      cart: { add: jest.fn(), adding: false, inCart: 0, canAddMore: true },
      media: { items: mockMediaItems, firstImageUrl: null },
      description: { blocks: [] },
      recommendations: { products: mockRecommended, loading: false },
      favorite: { isFavorite: false, toggle: jest.fn() },
    };
  },
  useCart: () => ({ cart: null, updateLine: jest.fn(), removeLine: jest.fn() }),
  useCustomer: () => ({ loggedIn: false, customer: null }),
  useWaitlist: () => ({ has: () => false, add: jest.fn() }),
}));
jest.mock("@/core/cartHold", () => ({ useVariantHeldOut: () => false }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  showToast: jest.fn(),
  useAnalytics: () => ({ track: mockTrack }),
}));
jest.mock("@/core/liveRoom", () => ({ announceAddToLiveRoom: jest.fn() }));
jest.mock("./useSignIn", () => ({ useSignIn: () => ({ start: jest.fn(), failed: false }) }));
jest.mock("./useStartCheckout", () => ({ useStartCheckout: () => ({ open: jest.fn(), checkingOut: false }) }));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** One size, in stock: on any other page it would offer Add to Cart. */
function product(tags: string[] = []): Product {
  return {
    id: "gid://shopify/Product/2",
    handle: "everyday-crew-tee",
    title: "Everyday Crew Tee",
    tags,
    availableForSale: true,
    priceRange: { min: usd("24.00"), max: usd("24.00") },
    variants: [{ id: "gid://shopify/ProductVariant/20", title: "Default Title", availableForSale: true, quantityAvailable: 5, price: usd("24.00"), compareAtPrice: null }],
  } as unknown as Product;
}

/** The variant page's title row and bottom bar, wired as the screen wires them (src/screens/VariantSelector). */
function VariantPage({ beingAuctioned, layout }: { beingAuctioned?: boolean; layout?: ProductPageBottomBar01Props["layout"] }) {
  const page = useVariantSelectorPage({ handle: "everyday-crew-tee", showSuccessSheet: layout !== "twoButtons", beingAuctioned });
  return (
    <>
      <ProductTitle01 {...page.productTitle} />
      <ProductPageBottomBar01 layout={layout} {...page.bottomBar} />
    </>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockProductPageOptions = {};
  mockProduct = product();
  mockMediaItems = [];
});

describe("the variant page in auction mode (a lot on an auction show, opened by the Live screen)", () => {
  test("shows the product page's auction notice, the title's badge and the bar's, and offers no add", async () => {
    await renderTile(<VariantPage beingAuctioned />);
    // The title's badge and the bar's heading: the product page's words.
    expect(screen.getAllByText("This item is being auctioned")).toHaveLength(2);
    // The details sit under the bar's ? (decided 2026-10-05): hidden until it's tapped.
    expect(screen.queryByText("This product is currently unavailable as it is part of an active auction.")).not.toBeOnTheScreen();
    expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Add to Cart|Preauthorize|Waitlist|Notify/ })).not.toBeOnTheScreen();
    // The star and the bar's ? are the only buttons on the page's title row and bar.
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual(["Add to favorites", "More about this auction"]);
  });

  test("the two-button bar offers no add either", async () => {
    await renderTile(<VariantPage beingAuctioned layout="twoButtons" />);
    expect(screen.getAllByText("This item is being auctioned")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Add to Cart|Preauthorize|Waitlist|Notify|View Cart/ })).not.toBeOnTheScreen();
  });

  test("under auction whatever the product's tags say; without it, the product page's tag rule as before", async () => {
    await renderTile(<VariantPage beingAuctioned />);
    expect(mockProductPageOptions.isBlocked?.(product())).toBe(true);
    // Every other caller: the tag decides, so an untagged product is for sale.
    await renderTile(<VariantPage />);
    expect(mockProductPageOptions.isBlocked?.(product())).toBe(false);
    expect(mockProductPageOptions.isBlocked?.(product(["SEARCH-BLOCKED"]))).toBe(true);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
    expect(screen.queryByText("This item is being auctioned")).not.toBeOnTheScreen();
  });
});

/** The page opened with a show's credit, as the Live and Replay screens open it. */
function CreditedPage({ credit }: { credit: Partial<Parameters<typeof useVariantSelectorPage>[0]> }) {
  useVariantSelectorPage({ handle: "everyday-crew-tee", showSuccessSheet: true, ...credit });
  return null;
}

describe("the variant page credited to a show", () => {
  test("the show's attribution source goes with every add, as sdk-shopify's page-wide source (SDK move 6)", async () => {
    const live = { type: "live", showId: "s-1" } as const;
    await renderTile(<CreditedPage credit={{ attributionSource: live, lineAttributes: [{ key: "_stream_id", value: "s-1" }] }} />);
    expect(mockProductPageOptions.source).toEqual(live);
    expect(mockProductPageOptions.attributes).toEqual([{ key: "_stream_id", value: "s-1" }]);
  });

  test("opened without one, the page's adds are the app's own (no source)", async () => {
    await renderTile(<CreditedPage credit={{}} />);
    expect(mockProductPageOptions.source).toBeUndefined();
  });

  // SDK move 7, Freckled Poppy's names: a recording's add has its own event; the fields are unchanged.
  test("an add from a recording sends replayAddToCart, with streamItemParams' fields and streamType replay", async () => {
    await renderTile(<CreditedPage credit={{ addedFromShow: { streamType: "replay", streamId: "replay-feed-1" } }} />);
    await act(async () => {
      mockProductPageOptions.onAdded?.();
    });
    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockTrack).toHaveBeenCalledWith("replayAddToCart", {
      currency: "USD",
      price: 24,
      productId: "gid://shopify/Product/2",
      quantity: 1,
      title: "Everyday Crew Tee",
      variantId: "gid://shopify/ProductVariant/20",
      variantTitle: "Default Title",
      streamId: "replay-feed-1",
      streamType: "replay",
    });
  });

  test("an add during a live show is still streamAddToCart", async () => {
    await renderTile(<CreditedPage credit={{ addedFromShow: { streamType: "live-stream", streamId: "s-1" } }} />);
    await act(async () => {
      mockProductPageOptions.onAdded?.();
    });
    expect(mockTrack).toHaveBeenCalledWith("streamAddToCart", expect.objectContaining({ streamId: "s-1", streamType: "live-stream" }));
  });

  test("an add with no show sends no show event", async () => {
    await renderTile(<CreditedPage credit={{}} />);
    await act(async () => {
      mockProductPageOptions.onAdded?.();
    });
    expect(mockTrack).not.toHaveBeenCalled();
  });
});

const CDN = "https://cdn.shopify.com/s/files/1/0640/files";

/** A still as the SDK gives it, at the product page's size (1080). */
const still = (name: string, alt: string | null = null) =>
  ({
    id: `gid://shopify/MediaImage/${name}`,
    kind: "image",
    alt,
    posterUrl: `${CDN}/tee-${name}_1080x.jpg`,
    width: 1240,
    height: 1653,
    videoUrl: null,
    embeddedUrl: null,
  }) satisfies ProductMedia;

const stylingVideo = {
  id: "gid://shopify/Video/9",
  kind: "video",
  alt: "Styling the tee",
  posterUrl: `${CDN}/tee-styling_1080x.jpg`,
  width: 1080,
  height: 1080,
  videoUrl: "https://cdn.shopify.com/videos/c/o/v/tee-styling.mp4",
  embeddedUrl: null,
} satisfies ProductMedia;

/** What the page hands its photo strip, which the screen spreads into `ProductPhotoStrip01`. */
let photoStrip: ReturnType<typeof useVariantSelectorPage>["photoStrip"] | null = null;
function PhotoStripOfThePage() {
  const page = useVariantSelectorPage({ handle: "everyday-crew-tee", showSuccessSheet: true });
  photoStrip = page.photoStrip;
  return <ProductPhotoStrip01 {...page.photoStrip} />;
}

describe("the variant page's photo strip and its full-screen photo gallery", () => {
  beforeEach(() => {
    photoStrip = null;
  });

  test("builds the gallery's photos as the product page does, each growing out of the strip's own copy", async () => {
    mockMediaItems = [stylingVideo, still("front", "Everyday Crew Tee, front"), still("back")];
    await renderTile(<PhotoStripOfThePage />);
    // Stills only: the video stays out of both.
    expect(photoStrip?.photos).toEqual([
      { id: "gid://shopify/MediaImage/front", url: `${CDN}/tee-front_480x.jpg`, alt: "Everyday Crew Tee, front" },
      { id: "gid://shopify/MediaImage/back", url: `${CDN}/tee-back_480x.jpg`, alt: null },
    ]);
    expect(photoStrip?.zoomPhotos).toEqual([
      {
        id: "gid://shopify/MediaImage/front",
        previewUrl: `${CDN}/tee-front_480x.jpg`,
        url: `${CDN}/tee-front_2048x.jpg`,
        thumbUrl: `${CDN}/tee-front_240x.jpg`,
        width: 1240,
        height: 1653,
        alt: "Everyday Crew Tee, front",
      },
      {
        id: "gid://shopify/MediaImage/back",
        previewUrl: `${CDN}/tee-back_480x.jpg`,
        url: `${CDN}/tee-back_2048x.jpg`,
        thumbUrl: `${CDN}/tee-back_240x.jpg`,
        width: 1240,
        height: 1653,
        alt: null,
      },
    ]);
    // So every photo in the strip is a button that opens the gallery on it.
    expect(screen.getByRole("imagebutton", { name: "Everyday Crew Tee, front, tap to zoom" })).toBeOnTheScreen();
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" })).toBeOnTheScreen();
  });

  // Since 2026-10-08 the strip leads the sheet and the title shows no photo, so one photo is a strip of one.
  test("with one photo the strip shows that one, and the gallery has it; a video is never in either", async () => {
    mockMediaItems = [stylingVideo, still("front")];
    await renderTile(<PhotoStripOfThePage />);
    expect(photoStrip?.photos).toHaveLength(1);
    expect(photoStrip?.zoomPhotos).toHaveLength(1);
    expect(screen.getAllByRole("imagebutton")).toHaveLength(1);
  });

  test("with no photo at all there is no strip", async () => {
    mockMediaItems = [stylingVideo];
    await renderTile(<PhotoStripOfThePage />);
    expect(photoStrip?.photos).toEqual([]);
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
  });
});

// The Add to Bag sheet of 2026-10-08 keeps this page's description and adds "You May Also Like" under it.
describe("the variant page's \"You May Also Like\"", () => {
  test("is read once the sheet has slid up, and lists the product's recommendations", async () => {
    mockRecommended = [{ ...mockProduct, id: "gid://shopify/Product/99", handle: "linen-shirt", title: "Linen Shirt" }];
    const { result } = await renderHook(() => useVariantSelectorPage({ handle: "navy-dress", showSuccessSheet: false }));
    await act(async () => undefined);
    expect(mockProductPageOptions.recommendations).toMatchObject({ enabled: true });
    expect(result.current.recommendations.products.map((product) => product.handle)).toEqual(["linen-shirt"]);
    mockRecommended = [];
  });

  test("a product tapped opens its page in the sheet's place, so back returns to the screen under the sheet", async () => {
    const { result } = await renderHook(() => useVariantSelectorPage({ handle: "navy-dress", showSuccessSheet: false }));
    await act(async () => result.current.recommendations.onPressProduct({ handle: "linen-shirt" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Product", { handle: "linen-shirt" }));
  });
});
