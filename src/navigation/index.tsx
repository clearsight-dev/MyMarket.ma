import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import {
  createStaticNavigation,
  getStateFromPath,
  type LinkingOptions,
  type StaticParamList,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Linking, Platform } from "react-native";
import { LINK_PREFIXES } from "@/config";
import { isBuildInfoLink } from "@/core/overlays/BuildInfoPanel";
import { openStorePage, shopifyPathForApp, storePageOnly } from "@/core/services/storeLinks";
import Account from "@/screens/Account";
import CartItems from "@/screens/CartItems";
import Checkout from "@/screens/Checkout";
import Accessibility from "@/screens/Accessibility";
import Activewear from "@/screens/Activewear";
import Article from "@/screens/Article";
import Blog from "@/screens/Blog";
import Blogs from "@/screens/Blogs";
import Clips from "@/screens/Clips";
import Collection from "@/screens/Collection";
import Favorites from "@/screens/Favorites";
import SharedWishlist from "@/screens/SharedWishlist";
import Home from "@/screens/Home";
import HomeLayout from "@/screens/HomeLayout";
import ItemsYouWon from "@/screens/ItemsYouWon";
import Live from "@/screens/Live";
import LiveHub from "@/screens/LiveHub";
import Menu from "@/screens/Menu";
import MostPopular from "@/screens/MostPopular";
import NotificationHistory from "@/screens/NotificationHistory";
import Order from "@/screens/Order";
import OrderConfirmed from "@/screens/OrderConfirmed";
import OrderHistory from "@/screens/OrderHistory";
import Notifications from "@/screens/Notifications";
import Product from "@/screens/Product";
import Replay from "@/screens/Replay";
import UpcomingLive from "@/screens/UpcomingLive";
import PreRecordLive from "@/screens/PreRecordLive";
import Sale from "@/screens/Sale";
import Search from "@/screens/Search";
import ShoesAndMore from "@/screens/ShoesAndMore";
import Shop from "@/screens/Shop";
import SignIn from "@/screens/SignIn";
import StoreCredit from "@/screens/StoreCredit";
import Tops from "@/screens/Tops";
import VariantSelector from "@/screens/VariantSelector";
import Waitlist from "@/screens/Waitlist";
import WebPage from "@/screens/WebPage";
import { navigationRef } from "./navigationRef";
import { TabBar } from "./TabBar";
import { CartTabBar } from "./CartTabBar";
import { TopTabBar } from "./TopTabBar";

/**
 * Home's collection strip, one screen per collection. A top-tab navigator is how the dashboard
 * models top tabs, so each tab is editable there. No swipe, as in production.
 */
const HomeTopTabs = createMaterialTopTabNavigator({
  // The active tab is the theme's brand colour, as the Cart's (decided 2026-12-15, Head of Engineering).
  tabBar: (props) => <TopTabBar {...props} />,
  screenOptions: { swipeEnabled: false, lazy: true },
  screens: {
    Home: { screen: Home, options: { title: "Featured" } },
    MostPopular: { screen: MostPopular, options: { title: "Most Popular" } },
    Sale: { screen: Sale, options: { title: "Sale" } },
    Activewear: { screen: Activewear, options: { title: "Activewear" } },
    Tops: { screen: Tops, options: { title: "Tops" } },
    ShoesAndMore: { screen: ShoesAndMore, options: { title: "Shoes & More" } },
  },
});

/**
 * The Cart's two tabs: the shopping cart and what the shopper won in live shows (decided 2026-10-04). A
 * top-tab navigator, as Home's, so each tab is a screen the dashboard can edit; production drew its strip
 * itself. Labels are code. The bar is back and the tabs in one row (`CartTabBar`, decided 2026-10-08):
 * there is no title row above it.
 */
const CartTopTabs = createMaterialTopTabNavigator({
  // Back, then two tabs, half the rest each.
  tabBar: (props) => <CartTabBar {...props} />,
  screenOptions: { swipeEnabled: true },
  screens: {
    CartItems: { screen: CartItems, options: { title: "Cart" } },
    ItemsYouWon: { screen: ItemsYouWon, options: { title: "Items You Won" } },
  },
});

/**
 * Route names and params match the production app, so deep links, push payloads and
 * analytics screen names carry over. An unbuilt screen renders `Placeholder` (src/screens) until it is built.
 */
const Tabs = createBottomTabNavigator({
  screenOptions: { headerShown: false },
  tabBar: (props) => <TabBar {...props} />,
  screens: {
    // `layout` pins the header and announcement above the collection strip.
    // `home`, and the store's home page (`https://<store>/`).
    Home: { screen: HomeTopTabs, layout: HomeLayout, linking: { path: "home", alias: [""] } },
    Shop,
    // Amore's Live tab: its route name, screen (LiveHub) and link, in place of Clips (decided
    // 2026-10-05, Head of Engineering; "Live tab today" in docs/ARCHITECTURE.md).
    LiveTab: { screen: LiveHub, options: { title: "Live" }, linking: { path: "live" } },
    Waitlist,
    Favorites,
  },
});

/** The route table. Exported for the link tests (storeLinkRoutes.test.ts), which resolve paths against it. */
export const RootStack = createNativeStackNavigator({
  screenOptions: { headerShown: false },
  screens: {
    Tabs,
    Product: {
      screen: Product,
      // Also Shopify's product-in-a-collection link.
      linking: { path: "products/:handle", alias: ["collections/:collection/products/:handle"] },
    },
    /**
     * Choose a variant and add it, as a sheet over the screen it opened from (§6.2 rule 13). A
     * see-through card in the app's own view hierarchy (`containedTransparentModal`: over the current
     * context on iOS, a fragment in the same activity on Android), not a native modal, which would
     * cover the live picture-in-picture bubble, a JS sibling of the navigator. To verify on a device.
     */
    VariantSelector: {
      screen: VariantSelector,
      options: { presentation: "containedTransparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } },
    },
    /**
     * Signing in with email and password, or on Shopify's page inside the app (sdk-shopify's `useSignIn`), over the
     * screen it opened from: presented like the variant page, for the same reason (§6.2 rule 13).
     */
    SignIn: {
      screen: SignIn,
      options: { presentation: "containedTransparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } },
    },
    Collection: { screen: Collection, linking: { path: "collections/:handle" } },
    // The slide-out shopping menu (fleet-lift-2 story 24), opened by a tab header's menu button. See-through like the
    // sheets above; the screen slides its own panel in from the left, the same on iOS and Android.
    Menu: {
      screen: Menu,
      options: { presentation: "containedTransparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } },
    },
    Cart: {
      screen: CartTopTabs,
      // Slides up, but as a card: a modal presentation would hide the live picture-in-picture bubble.
      options: { animation: "slide_from_bottom", gestureDirection: "vertical" },
      linking: { path: "cart" },
    },
    // Shopify's checkout inside the app (`checkoutRoutes` opens it); Order Confirmed replaces it.
    Checkout,
    // Nothing behind it but a spent checkout, so no swipe back; Android's back goes Home (the screen's own).
    OrderConfirmed: { screen: OrderConfirmed, options: { gestureEnabled: false } },
    // Shopify's `/search?q=` arrives as `query` (`shopifyPathForApp`).
    Search: { screen: Search, linking: { path: "search" } },
    Account: { screen: Account, linking: { path: "account" } },
    // Account's rows. Editing the profile is a sheet in Account's AccountProfile01 (§6.2 rule 13,
    // decided 2026-10-04), so there is no EditProfile route.
    OrderHistory,
    Order: { screen: Order, linking: { path: "orders/:id" } },
    StoreCredit: { screen: StoreCredit, linking: { path: "store-credit" } },
    Notifications,
    Accessibility,
    NotificationHistory,
    // A show on air (Freckled Poppy's Live, phase 1, 2026-10-05): the Live tab's card, a push and
    // `live-selling/:streamId` open it; a link to a show that has ended goes on to its recording
    // (`useLivePage`). The bubble comes back to the one in the stack (`backToTheLiveShow`). A push about a
    // wishlisted product in a show names it too (`live-selling/:streamId/product/:productHandle`, as
    // production's and Sparkl's): the show opens (2026-10-27, Sahil: it opened the store's page in a web view).
    Live: { screen: Live, linking: { path: "live-selling/:streamId", alias: ["live-selling/:streamId/product/:productHandle"] } },
    // A recorded show and the archive around it (old Amore's Replay, built 2026-10-05): a Live tab card
    // passes `feedId`, a push about a show `streamId`.
    Replay: { screen: Replay, linking: { path: "replays/:feedId" } },
    // A show still to come (ENG-1065, 2026-11-25): Home's upcoming strip opens it, and a show's own link
    // (`live-selling/:streamId`) lands here while it is scheduled (`replaceWithUpcoming`). It moves on to
    // the live player when the show goes live, and to the recording once it has ended.
    UpcomingLive: { screen: UpcomingLive, linking: { path: "upcoming-live/:streamId" } },
    // Pre Record Live (2026-12-02, docs/pre-recorded-live.md): a pre-recorded show, the merchant's video
    // played to everyone at once as if live, on the Live screen's tiles with its own comment room and no
    // Zego. The Live tab's and Home's cards open it for such a show; a link to the Live screen hands one on.
    PreRecordLive: { screen: PreRecordLive, linking: { path: "pre-record-live/:streamId" } },
    // The clips reel (2026-10-18): a rail of clips (ClipsRail01) opens it on the clip tapped.
    Clips: { screen: Clips, linking: { path: "clips/:clipId?" } },
    // Every blog with its newest articles (2026-10-19): a blog section's View All (BlogSection01) opens it.
    Blogs: { screen: Blogs, linking: { path: "blogs" } },
    // One blog's articles (2026-10-19): a blog's See All on the blogs page opens it, and so does the
    // store's own blog link (until then it opened in the in-app browser).
    Blog: { screen: Blog, linking: { path: "blogs/:blogHandle" } },
    // A blog article (2026-10-18): an article's card opens it, and so does the store's own article link.
    Article: { screen: Article, linking: { path: "blogs/:blogHandle/:articleHandle" } },
    // A web page in the app's own frame (2026-10-19): an app's `openWebPageInApp` opens it, and so does a link
    // on the Live and Replay screens (`screenForLink`). Its link (`page?url=…&title=…`) opens only the store's own pages (`storePageOnly`).
    WebPage: { screen: WebPage, linking: { path: "page", parse: { url: storePageOnly } } },
    // A wishlist someone shared (sdk-shopify 0.29): its link is the store's `/pages/wishlist?wishlistshare=…`,
    // and the code arrives as the `wishlistshare` param.
    SharedWishlist: { screen: SharedWishlist, linking: { path: "pages/wishlist" } },
  },
});

type RootStackParamList = StaticParamList<typeof RootStack>;

/** Params per route, for typed navigation until each screen declares its own. */
export interface RouteParams {
  Product: { handle: string; playVideo?: "1" };
  SignIn: { method: "password" | "shopify" };
  Search: { query?: string } | undefined;
  /** Which tab: `ItemsYouWon` for production's `initialTab: "auction"`; `expired` raises the expired-items dialog. */
  Cart: { screen?: "CartItems" | "ItemsYouWon"; params?: { expired?: boolean } } | undefined;
  Collection: { handle: string };
  /** The slide-out shopping menu (fleet-lift-2 story 24). */
  Menu: undefined;
  /** `checkoutUrl`: the auction wins' own checkout (`source: "auctionWins"`); without it, the cart's. */
  Checkout: { checkoutUrl?: string; source?: "auctionWins" } | undefined;
  /** `checkoutOpenedAt` tells the new order from the one before. */
  OrderConfirmed: { checkoutOpenedAt?: number } | undefined;
  /** `id`: the order's Shopify id (`gid://shopify/Order/…`). */
  Order: { id: string };
  /** `openAllProducts`: back from a product with the variant page's ←, All Products opens (ENG-971). */
  Live: { streamId: string; openAllProducts?: boolean; productHandle?: string };
  /** A pre-recorded show, by its streaming id (Pre Record Live). */
  PreRecordLive: { streamId: string };
  /** `feedId`: the recording's id (`Replay.id`); `streamId`: its show's streaming id, from a push. One of them. */
  Replay: { feedId?: string; streamId?: string; openAllProducts?: boolean };
  /** `clipId`: the clip tapped in a rail of clips (`ClipItem.id`); the reel opens on it. */
  Clips: { clipId?: string } | undefined;
  /** Every blog (sdk-shopify's `useBlogs`). */
  Blogs: undefined;
  /** The blog, by its handle (sdk-shopify's `useBlogArticles`). */
  Blog: { blogHandle: string };
  /** The article's blog, by its handle, and the article's own handle (sdk-shopify's `useArticle`). */
  Article: { blogHandle: string; articleHandle: string };
  /** A store page (https) in the app's own frame, and the header's title, else the page's own (`openWebPageInApp`). */
  WebPage: { url: string; title?: string };
  /** `wishlistshare`: the code in a shared wishlist's link (sdk-shopify's `wishlistShareCodeFrom`). */
  SharedWishlist: { wishlistshare?: string };
  /**
   * `lineAttributes` and `addedFromShow` credit its adds to a show (the Replay and Live screens'
   * products); `announceToLiveRoom` tells a live show's room about each add that lands (the Live screen's).
   * `beingAuctioned`: a lot on an auction show (the Live screen's): the auction notice and no add.
   */
  VariantSelector: {
    handle: string;
    variantId?: string;
    lineAttributes?: { key: string; value: string }[];
    addedFromShow?: { streamType: "live-stream" | "replay"; streamId: string };
    announceToLiveRoom?: { lotNumber: string | null };
    beingAuctioned?: boolean;
  };
}

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

const Navigation = createStaticNavigation(RootStack);

/** How long the link that launched the app may take to arrive before the app opens without it. */
const LAUNCH_LINK_WAIT_MS = 3000;

const linking: Omit<LinkingOptions<RootStackParamList>, "config"> = {
  // Both schemes: Shopify pushes deep links on `shop.<shopId>.app://`.
  prefixes: LINK_PREFIXES,
  // `shop.<shopId>.app://callback` is the sign-in redirect; it belongs to the auth session. The
  // build-info link opens the debug panel over the current screen (`BuildInfoPanel`), not a route.
  filter: (url) => !url.includes("://callback") && !isBuildInfoLink(url),
  /**
   * The link that launched the app, waited for. React Navigation's own version gives up after 150 ms
   * (a workaround for Chrome's old remote debugger, where the answer never came) and opens Home; on a
   * cold start the answer, which iOS gives on the main thread, can take longer than that while the app
   * starts, so `amorefashion://live` opened Home on the iPhone (2026-10-05). The paths were right:
   * React Navigation's own `getStateFromPath` turns `live` into the Live tab. The wait is capped, so a
   * phone that never answers still opens.
   */
  /**
   * A store link (decided 2026-10-08, src/core/services/storeLinks.ts): Shopify's search arrives as the Search
   * screen's `query`, and a page the app has no screen for (`/pages/about`, a blog's tag page) opens in the
   * in-app browser over the screen the shopper is on. Not on the web, where the path is the preview's.
   */
  getStateFromPath: (path, options) => {
    const state = getStateFromPath(shopifyPathForApp(path), options);
    if (!state && Platform.OS !== "web") openStorePage(path);
    return state;
  },
  getInitialURL: () =>
    Promise.race([
      Linking.getInitialURL(),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), LAUNCH_LINK_WAIT_MS);
      }),
    ]),
};

/**
 * Default export on purpose: the dashboard's navigation reader starts from this file's default
 * export and follows it to `createStaticNavigation(...)`. A named export leaves the editor with an
 * empty Screens tree.
 */
export default function AppNavigator() {
  return <Navigation ref={navigationRef} linking={linking} />;
}
