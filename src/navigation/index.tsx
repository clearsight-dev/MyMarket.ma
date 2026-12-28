import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  createStaticNavigation,
  getStateFromPath,
  type LinkingOptions,
  type StaticParamList,
} from "@react-navigation/native";
import { createNativeStackNavigator, type NativeStackHeaderProps } from "@react-navigation/native-stack";
import type { ReactNode } from "react";
import { Linking, Platform } from "react-native";
import { LINK_PREFIXES } from "@/config";
import { isBuildInfoLink } from "@/core/overlays/BuildInfoPanel";
import { openStorePage, shopifyPathForApp, storePageOnly } from "@/core/services/storeLinks";
import Account from "@/screens/Account";
import CartItems from "@/screens/CartItems";
import CollectionsList from "@/screens/CollectionsList";
import Checkout from "@/screens/Checkout";
import Accessibility from "@/screens/Accessibility";
import Article from "@/screens/Article";
import Blog from "@/screens/Blog";
import Blogs from "@/screens/Blogs";
import Collection from "@/screens/Collection";
import Home from "@/screens/Home";
import HomeLayout from "@/screens/HomeLayout";
import Language from "@/screens/Language";
import Menu from "@/screens/Menu";
import NotificationHistory from "@/screens/NotificationHistory";
import Order from "@/screens/Order";
import OrderConfirmed from "@/screens/OrderConfirmed";
import OrderHistory from "@/screens/OrderHistory";
import Notifications from "@/screens/Notifications";
import Product from "@/screens/Product";
import Search from "@/screens/Search";
import Shop from "@/screens/Shop";
import SignIn from "@/screens/SignIn";
import StoreCredit from "@/screens/StoreCredit";
import VariantSelector from "@/screens/VariantSelector";
import WebPage from "@/screens/WebPage";
import Wishlist from "@/screens/Wishlist";
import { navigationRef } from "./navigationRef";
import { CartHeader, CartTabHeader } from "./CartHeader";
import { TabBar } from "./TabBar";
import { AboveTabBar } from "./TabbedPage";

/**
 * The pages any tab can open, in that tab's own history: the bar stays under them, and each tab keeps its place.
 * The links (`products/:handle`…) belong to one copy only, Home's. Route names and params match the production app,
 * so deep links, push payloads and analytics screen names carry over.
 */
function tabPages(withLinks: boolean) {
  const link = <T extends object>(linking: T) => (withLinks ? { linking } : {});
  return {
    Product: {
      screen: Product,
      // Also Shopify's product-in-a-collection link.
      ...link({ path: "products/:handle", alias: ["collections/:collection/products/:handle"] }),
    },
    Collection: { screen: Collection, ...link({ path: "collections/:handle" }) },
    // Under its own bar: "Your Cart (2)", with back when a page opened it (`CartHeader`), without on the Cart tab.
    Cart: {
      screen: CartItems,
      options: { headerShown: true, title: "Your Cart", header: (props: NativeStackHeaderProps) => (props.back ? <CartHeader {...props} /> : <CartTabHeader />) },
      ...link({ path: "cart" }),
    },
    // Shopify's `/search?q=` arrives as `query` (`shopifyPathForApp`).
    Search: { screen: Search, ...link({ path: "search" }) },
    Wishlist: { screen: Wishlist, ...link({ path: "wishlist", alias: ["favorites"] }) },
    Shop,
    // Account's rows. Editing the profile is a sheet in Account's AccountProfile01 (§6.2 rule 13,
    // decided 2026-10-04), so there is no EditProfile route.
    OrderHistory,
    Order: { screen: Order, ...link({ path: "orders/:id" }) },
    StoreCredit: { screen: StoreCredit, ...link({ path: "store-credit" }) },
    Notifications,
    Accessibility,
    Language,
    NotificationHistory,
    // Every blog, one blog's articles, and an article: also what the store's own blog links open.
    Blogs: { screen: Blogs, ...link({ path: "blogs" }) },
    Blog: { screen: Blog, ...link({ path: "blogs/:blogHandle" }) },
    Article: { screen: Article, ...link({ path: "blogs/:blogHandle/:articleHandle" }) },
    // A web page in the app's own frame: `openWebPageInApp` opens it. Its link (`page?url=…&title=…`) opens only
    // the store's own pages (`storePageOnly`).
    WebPage: { screen: WebPage, ...link({ path: "page", parse: { url: storePageOnly } }) },
  };
}

/** One tab's history: its own page first, then whatever it opens, above the bar (the product page hides it). */
function tabStack<First extends Record<string, unknown>>(first: First, withLinks = false) {
  return createNativeStackNavigator({
    screenOptions: { headerShown: false },
    screenLayout: ({ route, children }) => (route.name === "Product" ? <>{children}</> : <AboveTabBar>{children}</AboveTabBar>),
    screens: { ...tabPages(withLinks), ...first } as unknown as ReturnType<typeof tabPages>,
    initialRouteName: Object.keys(first)[0] as never,
  });
}

const Tabs = createBottomTabNavigator({
  screenOptions: { headerShown: false, animation: "none" },
  tabBar: (props) => <TabBar {...props} />,
  // The live MyMarket app's four tabs: Home · Shop All · Cart · Profile. A tab opens on its page by `tabPage`.
  screens: {
    HomeTab: tabStack(
      {
        // Its own `layout` (the header pinned above the page) replaces the stack's, so the bar's room is here too.
        // `home`, and the store's home page (`https://<store>/`).
        Home: {
          screen: Home,
          layout: ({ children }: { children: ReactNode }) => (
            <AboveTabBar>
              <HomeLayout>{children}</HomeLayout>
            </AboveTabBar>
          ),
          linking: { path: "home", alias: [""] },
        },
      },
      true,
    ),
    CollectionsListTab: tabStack({ CollectionsList: { screen: CollectionsList, linking: { path: "categories" } } }),
    CartTab: tabStack({ Cart: tabPages(false).Cart }),
    AccountTab: tabStack({ Account: { screen: Account, linking: { path: "account" } } }),
  },
});

/** The route table. Exported for the link tests (storeLinkRoutes.test.ts), which resolve paths against it. */
export const RootStack = createNativeStackNavigator({
  screenOptions: { headerShown: false },
  screens: {
    Tabs,
    /**
     * Choose a variant and add it, as a sheet over the screen it opened from (§6.2 rule 13). A
     * see-through card in the app's own view hierarchy (`containedTransparentModal`: over the current
     * context on iOS, a fragment in the same activity on Android), so the screen under it shows through
     * its see-through top. To verify on a device.
     */
    VariantSelector: {
      screen: VariantSelector,
      // The sheet slides itself (`SheetPage`), so the dim behind it doesn't move.
      options: { presentation: "containedTransparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } },
    },
    /**
     * Signing in with email and password, or on Shopify's page inside the app (sdk-shopify's `useSignIn`), over the
     * screen it opened from: presented like the variant page, for the same reason (§6.2 rule 13).
     */
    SignIn: {
      screen: SignIn,
      // The email sheet slides itself, so the dim behind it doesn't move; Shopify's page fills the screen and slides whole.
      options: ({ route }) => ({
        presentation: "containedTransparentModal",
        animation: (route.params as { method?: string } | undefined)?.method === "password" ? "none" : "slide_from_bottom",
        contentStyle: { backgroundColor: "transparent" },
      }),
    },
    // The base's slide-out shopping menu, opened by a header's menu button. Nothing opens it in MyMarket: the button goes
    // to the Collections tab.
    Menu: {
      screen: Menu,
      options: { presentation: "containedTransparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } },
    },
    // Shopify's checkout inside the app (`checkoutRoutes` opens it); Order Confirmed replaces it.
    Checkout,
    // Nothing behind it but a spent checkout, so no swipe back; Android's back goes Home (the screen's own).
    OrderConfirmed: { screen: OrderConfirmed, options: { gestureEnabled: false } },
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
/** Only the run's first navigator opens the launch link: a language switch remounts the tree, and must open Home. */
let launchLinkTaken = false;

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
  getInitialURL: () => {
    if (launchLinkTaken) return null;
    launchLinkTaken = true;
    return Promise.race([
      Linking.getInitialURL(),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), LAUNCH_LINK_WAIT_MS);
      }),
    ]);
  },
};

/**
 * Default export on purpose: the dashboard's navigation reader starts from this file's default
 * export and follows it to `createStaticNavigation(...)`. A named export leaves the editor with an
 * empty Screens tree.
 */
export default function AppNavigator() {
  return <Navigation ref={navigationRef} linking={linking} />;
}
