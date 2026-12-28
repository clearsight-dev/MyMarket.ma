import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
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
import Article from "@/screens/Article";
import Blog from "@/screens/Blog";
import Blogs from "@/screens/Blogs";
import Collection from "@/screens/Collection";
import Home from "@/screens/Home";
import HomeLayout from "@/screens/HomeLayout";
import Menu from "@/screens/Menu";
import NotificationHistory from "@/screens/NotificationHistory";
import Order from "@/screens/Order";
import OrderConfirmed from "@/screens/OrderConfirmed";
import OrderHistory from "@/screens/OrderHistory";
import Notifications from "@/screens/Notifications";
import Product from "@/screens/Product";
import SharedWishlist from "@/screens/SharedWishlist";
import Search from "@/screens/Search";
import Shop from "@/screens/Shop";
import SignIn from "@/screens/SignIn";
import StoreCredit from "@/screens/StoreCredit";
import VariantSelector from "@/screens/VariantSelector";
import WebPage from "@/screens/WebPage";
import Wishlist from "@/screens/Wishlist";
import { navigationRef } from "./navigationRef";
import { CartHeader } from "./CartHeader";
import { TabBar } from "./TabBar";

/**
 * Route names and params match the production app, so deep links, push payloads and
 * analytics screen names carry over. An unbuilt screen renders `Placeholder` (src/screens) until it is built.
 */
const Tabs = createBottomTabNavigator({
  screenOptions: { headerShown: false },
  tabBar: (props) => <TabBar {...props} />,
  // The D2C base's five tabs (decided 2026-10-26, Head of Engineering): Home · Shop · Search · Wishlist ·
  // Account, the cart in the headers (docs/D2C.md).
  screens: {
    // One scrolling page, "Classic D2C". `layout` pins the header and announcement above it.
    // `home`, and the store's home page (`https://<store>/`).
    Home: { screen: Home, layout: HomeLayout, linking: { path: "home", alias: [""] } },
    Shop,
    // Shopify's `/search?q=` arrives as `query` (`shopifyPathForApp`).
    Search: { screen: Search, linking: { path: "search" } },
    // The Favorites list, named Wishlist with hearts (decided 2026-10-26).
    Wishlist: { screen: Wishlist, linking: { path: "wishlist", alias: ["favorites"] } },
    Account: { screen: Account, linking: { path: "account" } },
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
     * context on iOS, a fragment in the same activity on Android), so the screen under it shows through
     * its see-through top. To verify on a device.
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
    // The shopping cart alone (the D2C base has no Items You Won tab, docs/D2C.md), under its own bar: back
    // and "Your Cart (2)" (`CartHeader`). Slides up, but as a card.
    Cart: {
      screen: CartItems,
      options: {
        headerShown: true,
        title: "Your Cart",
        header: (props) => <CartHeader {...props} />,
        animation: "slide_from_bottom",
        gestureDirection: "vertical",
      },
      linking: { path: "cart" },
    },
    // Shopify's checkout inside the app (`checkoutRoutes` opens it); Order Confirmed replaces it.
    Checkout,
    // Nothing behind it but a spent checkout, so no swipe back; Android's back goes Home (the screen's own).
    OrderConfirmed: { screen: OrderConfirmed, options: { gestureEnabled: false } },
    // Account's rows. Editing the profile is a sheet in Account's AccountProfile01 (§6.2 rule 13,
    // decided 2026-10-04), so there is no EditProfile route.
    OrderHistory,
    Order: { screen: Order, linking: { path: "orders/:id" } },
    StoreCredit: { screen: StoreCredit, linking: { path: "store-credit" } },
    Notifications,
    Accessibility,
    NotificationHistory,
    // Every blog with its newest articles (2026-10-19): a blog section's View All (BlogSection01) opens it.
    Blogs: { screen: Blogs, linking: { path: "blogs" } },
    // One blog's articles (2026-10-19): a blog's See All on the blogs page opens it, and so does the
    // store's own blog link (until then it opened in the in-app browser).
    Blog: { screen: Blog, linking: { path: "blogs/:blogHandle" } },
    // A blog article (2026-10-18): an article's card opens it, and so does the store's own article link.
    Article: { screen: Article, linking: { path: "blogs/:blogHandle/:articleHandle" } },
    // A web page in the app's own frame (2026-10-19): an app's `openWebPageInApp` opens it. Its link
    // (`page?url=…&title=…`) opens only the store's own pages (`storePageOnly`).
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
  Cart: undefined;
  Collection: { handle: string };
  Checkout: undefined;
  /** The slide-out shopping menu (fleet-lift-2 story 24). */
  Menu: undefined;
  /** `checkoutOpenedAt` tells the new order from the one before. */
  OrderConfirmed: { checkoutOpenedAt?: number } | undefined;
  /** `id`: the order's Shopify id (`gid://shopify/Order/…`). */
  Order: { id: string };
  /** Every blog (sdk-shopify's `useBlogs`). */
  Blogs: undefined;
  /** The blog, by its handle (sdk-shopify's `useBlogArticles`). */
  Blog: { blogHandle: string };
  /** The article's blog, by its handle, and the article's own handle (sdk-shopify's `useArticle`). */
  Article: { blogHandle: string; articleHandle: string };
  /** A store page (https) in the app's own frame, and the header's title, else the page's own (`openWebPageInApp`). */
  WebPage: { url: string; title?: string };
  /** `variantId`: the size to open on; without it, the product's first available. */
  VariantSelector: { handle: string; variantId?: string };
  /** `wishlistshare`: the code in a shared wishlist's link (sdk-shopify's `wishlistShareCodeFrom`). */
  SharedWishlist: { wishlistshare?: string };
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
   * starts, so a tab's link opened Home on the iPhone (2026-10-05). The paths were right: React
   * Navigation's own `getStateFromPath` turned them into their screens. The wait is capped, so a phone
   * that never answers still opens.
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
