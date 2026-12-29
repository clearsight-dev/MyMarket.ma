#!/usr/bin/env node
/**
 * Writes live-layer.schema.json — what the dashboard's PM panel renders.
 *
 *   node scripts/gen-live-layer-schema.mjs          write it
 *   node scripts/gen-live-layer-schema.mjs --check  fail if the file is out of date
 *
 * The dashboard synthesises NO fields for `useLLGroup` calls, so every `llPath` in a screen needs
 * groups here. Each tile's fields are its own, in `liveLayer` of its meta.json (scripts/lib/tile-meta.mjs,
 * checked by check:tiles); this file says which screens place which tile, and the app-level groups.
 *
 * Shape (same as velvet):
 *   tile group  id `<llPath>.<section>.<category>`, label = the section ("Heading", "Card"),
 *               category basic (the essentials) | settings (what shows, how many, other words) | style (look)
 *   tile field  id `<llPath>.<prop>` — the prop the screen spreads into the tile; its `default` as in
 *               meta.json, and its `showWhen` (its section's with its own) with each key the full id of
 *               the same instance's field (`showTabs` → `home.tile5.showTabs`). Groups carry none.
 *   the Layout  type "layout", the first field of the first section's Basic: one option per design in
 *               the record's `layouts`, `{ value, label, picture, values }`, `values` keyed by the same
 *               instance's props (rule 16; the dashboard writes each at `<llPath>.<prop>` when it's picked).
 *   app group   type "app", category = the Settings panel heading ("Alerts & Toasts")
 *
 * INSTANCES is kept by hand, so it is checked against the screens: every tile a screen places (its literal
 * `llPath`) must be listed with that tile, and every listed instance placed (added 2026-10-17, after new
 * placements went unlisted with nothing failing). It is the base's rows below merged with the app's own,
 * `live-layer/instances.json` (free; ENG-1022, 2026-12-14): an app adds, forks (same llPath) or drops (tile
 * `null`) a placement there, never here. Rules in scripts/lib/instances.mjs.
 *
 * Rules: every field is read by the app and bounded — text has maxLength, numbers are sliders with
 * min/max, choices are radios (up to 5) or enums, left/center/right an alignment, the Layout its designs. The tile clamps the same bounds, so a bad publish
 * still can't break it.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, parse, tilePlacements, walk } from "./lib/ast.mjs";
import { alignmentProblems, effectiveShowWhen, fieldBoundsProblems, labelProblems, readTileMeta, tileNames } from "./lib/tile-meta.mjs";
import { mergeInstances, placementProblems, readAppInstances } from "./lib/instances.mjs";

const field = (prop, label, type, extra = {}) => ({ prop, label, type, ...extra });
const slider = (prop, label, min, max, extra = {}) =>
  field(prop, label, "slider", { min, max, help: `${min}–${max}`, ...extra });
/** A choice: buttons (`radio`) for up to 5, a dropdown (`enum`) for more (2026-10-20). */
const choice = (prop, label, options) =>
  field(prop, label, options.length <= 5 ? "radio" : "enum", { options: options.map(([value, optionLabel]) => ({ value, label: optionLabel })) });

/** PM fields per tile, from each tile's meta.json: section → { label, basic, settings, style }. */
const TILE_SECTIONS = Object.fromEntries(tileNames().map((tile) => [tile, readTileMeta(tile).liveLayer ?? {}]));
/** Each tile's designs, its Layout's options (`layouts` in meta.json, rule 16): [{ id, label, picture, values }]. */
const TILE_LAYOUTS = Object.fromEntries(tileNames().map((tile) => [tile, readTileMeta(tile).layouts ?? []]));

/** Home is one page in the D2C base (2026-10-26): no collection tabs. */
const HOME_TABS = ["Home"];

/**
 * The base's tile instances (an app's own go in live-layer/instances.json, merged into INSTANCES below): llPath → tile, the screens it shows on, and what this instance
 * doesn't use, so the PM sees no fields that change nothing: whole sections (`omit`), or single fields
 * the screen fills in itself (`omitFields`, by prop, e.g. a collection page's title, which is the
 * collection's own).
 */
/** Left out of a row of one product's recommendations: no collection of its own, so nowhere for View All to go. */
const NO_VIEW_ALL = [
  "collectionHandle", "showViewAll", "viewAllLabel", "viewAllAccessibilityLabel", "viewAllColor", "viewAllBorderColor",
  "viewAllBorderWidth", "viewAllCornerRadius", "viewAllTypography", "viewAllPlacement",
];

const BASE_INSTANCES = [
  // HomeLayout wraps Home: the header and the announcement pinned over the page, and the rewards bubble.
  ["homeLayout.tile1", "StoreHeader01", HOME_TABS],
  ["homeLayout.tile2", "AnnouncementBar01", HOME_TABS],
  // homeLayout.tile3 was the live banner (LiveBanner01), removed with live selling (2026-10-26, docs/D2C.md).
  ["homeLayout.tile4", "RewardsBubble01", HOME_TABS],
  ["homeLayout.tile5", "CartBar01", HOME_TABS],
  ["homeLayout.tile6", "ChatButton01", HOME_TABS],
  // Home, "Classic D2C" (2026-10-26, docs/D2C.md), in its order on the page. Retired, never reused:
  // home.tile1 (the live rail), home.tile2 (the collection's grid) and home.tile4 (its heading), from the
  // tabbed Home; home.tile3 (the filter sheet, part of CollectionHeader01 since 2026-10-04).
  ["home.tile6", "BannerCarousel01", ["Home"]],
  ["home.tile8", "ProductCarousel01", ["Home"]],
  ["home.tile9", "ImageBanner01", ["Home"]],
  ["home.tile10", "ProductCarousel01", ["Home"]],
  // A grid of collections (2026-10-21 on the tabbed Home, the same tile and role here).
  ["home.tile5", "CategoryGrid01", ["Home"]],
  ["home.tile15", "AnnouncementBar01", ["Home"]],
  ["home.tile16", "CategoryGrid01", ["Home"]],
  ["home.tile17", "ImageBanner01", ["Home"]],
  ["home.tile18", "ProductCarousel01", ["Home"]],
  ["home.tile19", "ProductCarousel01", ["Home"]],
  ["home.tile20", "UspList01", ["Home"]],
  // Shop All: the header, then twenty departments (MyMarket).
  ["collectionsList.tile1", "StoreHeader01", ["CollectionsList"]],
  ["collectionsList.tile2", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile3", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile4", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile5", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile6", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile7", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile8", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile9", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile10", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile11", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile12", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile13", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile14", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile15", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile16", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile17", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile18", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile19", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile20", "CategoryAccordion01", ["CollectionsList"]],
  ["collectionsList.tile21", "CategoryAccordion01", ["CollectionsList"]],
  // The product's own media (ProductMediaSlider01).
  ["product.tile1", "ProductMediaSlider01", ["Product"]],
  // The title's photo and favourite star are the variant page's: here the photos are the slider's and
  // the star sits over them (product.tile5).
  ["product.tile2", "ProductTitle01", ["Product"], { omit: ["photo", "favorite"] }],
  ["product.tile3", "VariantSelector01", ["Product"]],
  ["product.tile4", "ProductDescription01", ["Product"]],
  ["product.tile5", "PdpOverlayControls01", ["Product"]],
  // tile8 was the photo zoom; it's part of the gallery since 2026-10-04.
  // The product page's row is Shopify's recommendations: no collection to pick.
  ["product.tile9", "ProductCarousel01", ["Product"], { omitFields: NO_VIEW_ALL }],
  // tile10 and tile11 were the sign-in sheets; signing in is the Sign In page since 2026-10-04.
  // tile6 (the footer) and tile7 (its sheet) became this one tile on 2026-10-03; their numbers aren't reused.
  ["product.tile12", "ProductPageBottomBar01", ["Product"]],
  // Shown when the product is gone or can't load.
  ["product.tile13", "EmptyState01", ["Product"]],
  ["product.tile14", "ProductReviews01", ["Product"]],
  // The store's own banner above "You May Also Like".
  ["product.tile15", "ImageBanner01", ["Product"]],
  ["search.tile1", "SearchHeader01", ["Search"]],
  ["search.tile2", "EmptyState01", ["Search"]],
  // The results are the search's, not a collection's.
  ["search.tile3", "ProductGrid01", ["Search"], { omitFields: ["collectionHandle"] }],
  ["search.tile4", "SearchResultsHeader01", ["Search"]],
  ["search.tile5", "EmptyState01", ["Search"]],
  // The page before anything is typed (2026-10-05): category pills and a collection's products.
  ["search.tile7", "SuggestionPills01", ["Search"]],
  ["search.tile8", "ProductCarousel01", ["Search"]],
  ["search.tile9", "SearchSuggestions01", ["Search"]],
  // search.tile6 was the filter sheet; it's part of SearchResultsHeader01 since 2026-10-04.
  ["account.tile1", "SettingsHeader01", ["Account"]],
  ["account.tile2", "AccountProfile01", ["Account"]],
  // tile4 was the logout confirmation, part of LogoutButton01 since 2026-10-04; tile5 and tile6 were
  // the sign-in sheets, now the Sign In page.
  // tile3 (the single menu tile) was split into these on 2026-10-02; its number isn't reused.
  // tile7, tile9 and tile11 (headings), tile13 (contact) and tile16 (rewards) went on 2026-12-28, unused; nor are theirs.
  ["account.tile8", "CustomerAccountDetails01", ["Account"]],
  ["account.tile10", "AppSettings01", ["Account"]],
  ["account.tile22", "MenuAccordion01", ["Account"]],
  ["account.tile19", "MenuLink01", ["Account"]],
  ["account.tile20", "MenuLink01", ["Account"]],
  ["account.tile21", "MenuLink01", ["Account"]],
  ["account.tile17", "LogoutButton01", ["Account"]],
  ["account.tile18", "AppVersion01", ["Account"]],
  // The slide-out shopping menu (fleet-lift-2 story 24): its top row, seven groups, 17 links (ruling 28).
  ["menu.tile1", "MenuHeader01", ["Menu"]],
  ...[2, 3, 4, 5, 6, 7, 8].map((n) => [`menu.tile${n}`, "MenuAccordion01", ["Menu"]]),
  ...Array.from({ length: 17 }, (_, i) => [`menu.tile${9 + i}`, "MenuLink01", ["Menu"]]),
  // Account's settings pages (2026-10-04).
  ["notifications.tile1", "SettingsHeader01", ["Notifications"]],
  ["notifications.tile2", "MenuHeader01", ["Notifications"]],
  ["notifications.tile3", "SettingToggle01", ["Notifications"]],
  ["notifications.tile4", "NoticeCard01", ["Notifications"]],
  ["accessibility.tile1", "SettingsHeader01", ["Accessibility"]],
  ["accessibility.tile2", "MenuHeader01", ["Accessibility"]],
  // Font size has no "are you sure?": the confirmation's fields would change nothing here.
  ["accessibility.tile3", "SettingToggle01", ["Accessibility"], { omit: ["confirmation"] }],
  // The Cart (2026-10-04): the shopping cart alone (the D2C base has no Items You Won, docs/D2C.md). Its top
  // bar is back and "Your Cart (2)", navigation code (CartHeader): no header tile.
  ["cartItems.tile1", "EmptyState01", ["CartItems"]],
  ["cartItems.tile2", "CartLineList01", ["CartItems"]],
  ["cartItems.tile3", "CartOrderNote01", ["CartItems"]],
  ["cartItems.tile4", "CartStoreCredit01", ["CartItems"]],
  ["cartItems.tile5", "CartSummaryBar01", ["CartItems"]],
  ["cartItems.tile6", "CartCoupon01", ["CartItems"]],
  // The free-shipping bar above the lines (the base's tile6; the coupon has that number here): opt-in, drawn only when the
  // Live Layer sets `show: true`.
  ["cartItems.tile7", "FreeShippingBar01", ["CartItems"]],
  // Checkout in the app, and the thank-you page after it (2026-10-04).
  ["checkout.tile1", "SettingsHeader01", ["Checkout"]],
  ["checkout.tile2", "CheckoutWebView01", ["Checkout"]],
  ["orderConfirmed.tile1", "OrderConfirmation01", ["OrderConfirmed"]],
  // The customer's orders, and one order (2026-10-04). The order page's bar says "Order Details"; the
  // order's name heads its status card (redesigned 2026-10-05, Head of Engineering).
  ["orderHistory.tile1", "SettingsHeader01", ["OrderHistory"]],
  ["orderHistory.tile2", "EmptyState01", ["OrderHistory"]],
  ["orderHistory.tile3", "EmptyState01", ["OrderHistory"]],
  ["orderHistory.tile4", "OrderList01", ["OrderHistory"]],
  ["order.tile1", "SettingsHeader01", ["Order"]],
  ["order.tile2", "BuyAgainButton01", ["Order"]],
  ["order.tile3", "OrderStatus01", ["Order"]],
  ["order.tile4", "OrderLineItems01", ["Order"]],
  ["order.tile5", "OrderTotals01", ["Order"]],
  ["order.tile6", "BuyAgainButton01", ["Order"]],
  ["order.tile7", "WebPage01", ["Order"]],
  // Store credit, from Account's row or the `store-credit` link.
  ["storeCredit.tile1", "SettingsHeader01", ["StoreCredit"]],
  ["storeCredit.tile2", "EmptyState01", ["StoreCredit"]],
  ["storeCredit.tile3", "StoreCreditBalance01", ["StoreCredit"]],
  // The activity behind the balance under its heading (2026-10-05). The heading counts nothing.
  ["storeCredit.tile4", "ListHeader01", ["StoreCredit"], { omitFields: ["countLabel", "showCount", "countColor", "countTypography"] }],
  ["storeCredit.tile5", "StoreCreditLedger01", ["StoreCredit"]],
  // The store's sent notifications, from the store header's bell.
  ["notificationHistory.tile1", "SettingsHeader01", ["NotificationHistory"]],
  ["notificationHistory.tile2", "EmptyState01", ["NotificationHistory"]],
  ["notificationHistory.tile3", "NotificationList01", ["NotificationHistory"]],
  ["wishlist.tile1", "StoreHeader01", ["Wishlist"]],
  // The products are the saved ones, not a collection's.
  ["wishlist.tile2", "ProductGrid01", ["Wishlist"], { omitFields: ["collectionHandle"] }],
  ["wishlist.tile3", "ListHeader01", ["Wishlist"]],
  ["wishlist.tile4", "EmptyState01", ["Wishlist"]],
  // A wishlist someone shared (sdk-shopify 0.29). The products are the sharer's; the heading is their name, and
  // it has no Share of its own. tile4 says the link no longer shares anything, tile5 that nothing on it is for sale.
  ["sharedWishlist.tile1", "SettingsHeader01", ["SharedWishlist"]],
  ["sharedWishlist.tile2", "ProductGrid01", ["SharedWishlist"], { omitFields: ["collectionHandle"] }],
  ["sharedWishlist.tile3", "ListHeader01", ["SharedWishlist"], { omitFields: ["title", "actionLabel", "actionNote", "secondaryActionLabel", "actionColor"] }],
  ["sharedWishlist.tile4", "EmptyState01", ["SharedWishlist"]],
  ["sharedWishlist.tile5", "EmptyState01", ["SharedWishlist"]],
  // The Shop tab (2026-10-04): the store header, then one row per collection (§6.2 rule 12).
  ["shop.tile1", "StoreHeader01", ["Shop"]],
  // The shop menu (2026-10-05): its tree laid flat, headings over rows. tile2–12 are retired.
  // shop.tile13–37 were the flat list's rows, retired 2026-10-05 for the landing (never reused).
  ["shop.tile38", "CollectionsGrid01", ["Shop"]],
  ["shop.tile39", "CollectionsCarousel01", ["Shop"]],
  // A collection's page: the collection comes from the route and the title from the collection, so
  // neither is a field here.
  ["collection.tile1", "SettingsHeader01", ["Collection"], { omitFields: ["title"] }],
  ["collection.tile2", "ProductGrid01", ["Collection"], { omitFields: ["collectionHandle"] }],
  ["collection.tile3", "CollectionHeader01", ["Collection"], { omitFields: ["title"] }],
  ["collection.tile4", "CategorySidebar01", ["Collection"]],
  ["collection.tile5", "CollectionBanner01", ["Collection"]],
  ["collection.tile6", "CartBar01", ["Collection"]],
  // A blog article (2026-10-18): opened from a blog section's card or an article link. The bar's title is
  // the blog's, the photo the article's (not a link), the heading and its line the article's title, day and
  // author: data, not fields. Three messages: loading, not here, couldn't load.
  ["article.tile1", "SettingsHeader01", ["Article"], { omitFields: ["title"] }],
  ["article.tile2", "ImageBanner01", ["Article"], { omitFields: ["imageUrl", "accessibilityLabel", "link"] }],
  ["article.tile3", "TextBlock01", ["Article"], { omitFields: ["heading", "subheading", "body"] }],
  ["article.tile4", "ProductDescription01", ["Article"]],
  // The loading message (2026-10-19): the screen turns its spinner on, in the icon's place, so the icon's
  // fields change nothing, and the spinner's switch is the screen's (its look's showWhen names the switch,
  // so they go with it: publish the switch to give the PM its look, §6.7).
  ["article.tile5", "EmptyState01", ["Article"], { omit: ["icon", "spinner"] }],
  ["article.tile6", "EmptyState01", ["Article"]],
  ["article.tile7", "EmptyState01", ["Article"]],
  // Every blog (2026-10-19): a blog section's View All opens it. The blogs and their articles are the
  // store's (data, not fields). Three messages: loading, no posts, couldn't load.
  ["blogs.tile1", "SettingsHeader01", ["Blogs"]],
  ["blogs.tile2", "BlogsList01", ["Blogs"]],
  ["blogs.tile3", "EmptyState01", ["Blogs"], { omit: ["icon", "spinner"] }],
  ["blogs.tile4", "EmptyState01", ["Blogs"]],
  ["blogs.tile5", "EmptyState01", ["Blogs"]],
  // One blog's articles (2026-10-19): a blog's See All on the blogs page or a blog link opens it. The bar's
  // title is the blog's (data, not a field). Four messages: loading, not here, no posts, couldn't load.
  ["blog.tile1", "SettingsHeader01", ["Blog"], { omitFields: ["title"] }],
  ["blog.tile2", "ArticleGrid01", ["Blog"]],
  ["blog.tile3", "EmptyState01", ["Blog"], { omit: ["icon", "spinner"] }],
  ["blog.tile4", "EmptyState01", ["Blog"]],
  ["blog.tile5", "EmptyState01", ["Blog"]],
  ["blog.tile6", "EmptyState01", ["Blog"]],
  // A store page in the app's own frame (2026-10-19): an app's openWebPageInApp opens it. The bar's title is
  // the route's, else the page's own (data, not a field).
  ["webPage.tile1", "SettingsHeader01", ["WebPage"], { omitFields: ["title"] }],
  ["webPage.tile2", "WebPage01", ["WebPage"]],
  // The variant page: the product page's tiles in a sheet, laid out as Freckled Poppy's product sheet
  // (2026-10-05). No share button on the title; its photo and favourite star are this page's.
  ["variantSelector.tile1", "ProductTitle01", ["VariantSelector"], { omit: ["share"] }],
  ["variantSelector.tile2", "VariantSelector01", ["VariantSelector"]],
  ["variantSelector.tile3", "ProductDescription01", ["VariantSelector"]],
  ["variantSelector.tile4", "ProductPageBottomBar01", ["VariantSelector"]],
  // tile5 and tile6 were the sign-in sheets; signing in is the Sign In page since 2026-10-04.
  ["variantSelector.tile7", "EmptyState01", ["VariantSelector"]],
  ["variantSelector.tile8", "ProductPhotoStrip01", ["VariantSelector"]],
  // "You May Also Like" under the description (2026-10-08): this product's recommendations, so no collection field.
  ["variantSelector.tile9", "ProductCarousel01", ["VariantSelector"], { omitFields: NO_VIEW_ALL }],
  // The Sign In page: one of the two shows, by the app's sign-in method.
  ["signIn.tile1", "PasswordSignIn01", ["SignIn"]],
  ["signIn.tile2", "ShopifySignIn01", ["SignIn"]],
];

// The app's own rows (ENG-1022). LIVE_LAYER_INSTANCES points elsewhere only for scripts/lib/instances.test.mjs.
const APP_INSTANCES = readAppInstances(process.env.LIVE_LAYER_INSTANCES ?? path.join(ROOT, "live-layer/instances.json"), {
  mustExist: Boolean(process.env.LIVE_LAYER_INSTANCES),
});
const MERGED_INSTANCES = mergeInstances(BASE_INSTANCES, APP_INSTANCES.rows);
const INSTANCES = MERGED_INSTANCES.rows;

/** App-wide settings. Alert and cart paths must match @tiledev/sdk-shopify's ALERT_SETTING_FIELDS and MAX_LINE_ITEMS_SETTING_PATH. */
const alert = (group, alertName, label, type = "text") =>
  ({ id: `settings.alerts.${group}.${alertName}`, label, type, maxLength: 200 });
const APP_GROUPS = [
  {
    category: "Store Settings",
    id: "settings.cart.storefront",
    label: "Store Settings",
    fields: [
      { id: "app.storefront.productsPerPage", ...slider(null, "Products per Page", 6, 24, { help: "How many products a list loads at a time. 6–24" }) },
    ],
  },
  {
    category: "Cart Settings",
    id: "settings.cart.rules",
    label: "Cart",
    fields: [
      {
        id: "settings.cart.maxLineItems",
        label: "Most Products",
        type: "number",
        min: 1,
        max: 100,
        help: "The most different products a cart holds, 1–100. Leave empty for no limit.",
      },
      {
        id: "settings.cart.appDiscountCode",
        label: "App Discount Code",
        type: "text",
        maxLength: 60,
        help: "Applied to every cart in the app, once per cart. Leave empty for none.",
      },
      {
        id: "settings.cart.linkTrackingDays",
        label: "Link Tracking Days",
        type: "number",
        min: 0,
        max: 90,
        help: "How many days the ref and utm_ tags of a link that opened the app go on new carts, so orders say which link the shopper came from. 0 turns it off. Leave empty for 7.",
      },
    ],
  },
  {
    // Read by src/screens/Checkout as it opens.
    category: "Cart Settings",
    id: "settings.checkout",
    label: "Checkout",
    fields: [
      {
        id: "settings.checkout.type",
        ...choice(null, "Checkout Type", [
          ["kit", "Checkout Kit"],
          ["web", "Web Page"],
        ]),
        help: "Checkout Kit (default): Shopify's own checkout sheet. Web Page: Shopify's checkout page under the app's header. A shopper already in checkout keeps the one they opened. Set it the same for every language.",
      },
    ],
  },
  {
    // Read by src/core/providers/useShopifyAuth.ts.
    category: "Customer Accounts",
    id: "settings.auth",
    label: "Sign-in",
    fields: [
      {
        id: "settings.auth.method",
        ...choice(null, "Sign-in Method", [
          ["shopify", "Shopify Account"],
          ["password", "Email & Password"],
        ]),
        help: "Shopify Account: a code by email. Email & Password only while a build is in App Store review: the reviewer can't receive Shopify's email code. Shoppers signed in stay signed in when this changes.",
      },
      {
        id: "settings.auth.passwordSignInBuilds",
        label: "Email & Password on Builds",
        type: "text",
        maxLength: 60,
        help: "Build numbers, e.g. 210, 211: only those builds sign in with Email & Password (the build in App Store or Play review); every other build keeps the Sign-in Method. Empty it once the build is approved, before releasing it.",
      },
      {
        id: "settings.auth.signInSurface",
        ...choice(null, "Sign-in Opens In", [
          ["webview", "In the App"],
          ["sheet", "Browser Sheet"],
        ]),
        help: "In the App (default): a page inside the app, so the shopper comes back to where they were. Browser Sheet: the system browser's sheet.",
      },
    ],
  },
  {
    // Read by useAppSettings() (src/core/providers/LiveLayerProvider.tsx), passed to each tile as a default its
    // own field can override (useLLGroup's appSettings). Decided 2026-10-04, Head of Engineering. Quick Add
    // fills no tile's field: it goes to App.tsx's ShopifyProvider (`quickAddStraightToCart`) and decides what
    // a card's Add to Cart does, not whether it shows (decided 2026-10-22, Head of Engineering).
    category: "Common Buttons",
    id: "app.buttons",
    label: "Common Buttons",
    fields: [
      { id: "app.buttons.addToCartLabel", label: "Add to Cart Button", type: "text", maxLength: 30, help: "Every Add to Cart: the product page, the variant page, quick add." },
      { id: "app.buttons.addToWishlistLabel", label: "Add to Wishlist", type: "text", maxLength: 40, help: "The heart, read aloud by screen readers. Default: \"Add to wishlist\"." },
      { id: "app.buttons.removeFromWishlistLabel", label: "Remove from Wishlist", type: "text", maxLength: 40, help: "The heart, read aloud by screen readers. Default: \"Remove from wishlist\"." },
      { id: "app.buttons.cartIcon", label: "Cart Icon", type: "icon", help: "Every cart button and Add to Cart." },
      { id: "app.buttons.wishlistSavedIcon", label: "Saved Icon", type: "icon", help: "A saved product's icon: the heart on cards and the product page, and the Wishlist tab while it's open. Default: a heart." },
      { id: "app.buttons.wishlistNotSavedIcon", label: "Not Saved Icon", type: "icon", help: "The heart on a product not saved yet, the Wishlist tab while it's closed, and the headers' Wishlist buttons. Default: a heart outline." },
      {
        id: "app.buttons.allowQuickAdd",
        label: "Quick Add",
        type: "boolean",
        default: true,
        help: "On: a product with one size goes straight into the cart; one with more opens its options. Off: Add to Cart always opens the product's options.",
      },
    ],
  },
  {
    // Read by useAppSettings() (src/core/providers/LiveLayerProvider.tsx) with the buttons, and passed the same
    // way: each product card's default, which its own field can override. Asked for by the Head of
    // Engineering, 2026-10-08. The shape is the dashboard's aspect-ratio control (2026-10-21), as the tiles'.
    category: "Common Buttons",
    id: "app.productPhotos",
    label: "Product Photos",
    fields: [
      {
        id: "app.productPhotos.aspectRatio",
        label: "Photo Shape",
        type: "aspectRatio",
        help: "Every product card's photo: the grids and You May Also Like. Leave empty for each card's own.",
      },
      {
        id: "app.productPhotos.fit",
        label: "Photo Fit",
        type: "radio",
        options: [
          { value: "cover", label: "Fill" },
          { value: "contain", label: "Whole photo" },
        ],
        help: "Every product card's photo. Fill: fill the shape, cropping the edges. Leave empty for each card's own.",
      },
      {
        // ENG-958, decided 2026-10-22, Head of Engineering: "an app setting that enables/disables the carousel in
        // product cards, OFF by default". useAppSettings() reads it as `productPhotos.swipe` and gives the cards
        // that can swipe their photos (ProductGrid01) `photosPerCard: 1` while it is off.
        id: "app.productPhotos.swipe",
        label: "Swipe Photos",
        type: "boolean",
        default: false,
        help: "Product cards show more than one photo, swiped sideways.",
      },
    ],
  },
  // No "Theme Colours" group (`app.theme.colors`): decided 2026-10-22, Head of Engineering, "Don't expose in
  // live layer schema; it's added via a UI into live layer." The dashboard's own Theme UI writes the four
  // colours there, and the app reads them as before (useBrandOverrides.ts, docs/ARCHITECTURE.md §7.3.1).
  {
    // sdk-shopify's order limits (`readOrderLimits`): the most of something one order may hold. The words are
    // the Order Limit Alerts'.
    category: "Cart Settings",
    id: "settings.cart.orderLimits",
    label: "Order Limits",
    fields: [
      {
        id: "settings.cart.orderLimits.byTag",
        label: "By Product Tag",
        type: "list",
        maxItems: 10,
        help: "The most units of each product with this Shopify tag. The tag is read when the shopper adds, so it can change through the day.",
        itemFields: [
          { prop: "tag", label: "Product Tag", type: "text", maxLength: 100 },
          { prop: "max", label: "Most per Order", type: "number", min: 1, max: 999 },
        ],
      },
      { id: "settings.cart.orderLimits.maxPerVariant", label: "Most of One Variant", type: "number", min: 1, max: 999, help: "Units. Leave empty for no limit." },
      { id: "settings.cart.orderLimits.maxOrderItems", label: "Most Items per Order", type: "number", min: 1, max: 9999, help: "Units in the whole cart. Leave empty for no limit." },
      { id: "settings.cart.orderLimits.maxOrderValue", label: "Highest Order Value", type: "number", min: 1, max: 1000000, help: "The cart's subtotal, in the store's currency. Leave empty for no limit." },
    ],
  },
  {
    category: "Alerts & Toasts",
    id: "app.toast",
    label: "Toast Style",
    fields: [
      { id: "app.toast.durationSeconds", label: "Show For", type: "number", min: 1.5, max: 5, help: "Seconds, 1.5–5." },
      { id: "app.toast.backgroundColor", label: "Toast Color", type: "color" },
      { id: "app.toast.errorColor", label: "Error Toast Color", type: "color" },
      { id: "app.toast.textColor", label: "Toast Text Color", type: "color" },
    ],
  },
  {
    category: "Alerts & Toasts",
    id: "settings.alerts.cart",
    label: "Cart Alerts",
    fields: [
      alert("cart", "added", "Added to Cart"),
      alert("cart", "removed", "Removed from Cart"),
      alert("cart", "limitExceeded", "Cart Limit Reached", "textarea"),
      { ...alert("cart", "noMoreStock", "No More Stock"), help: "Adding past what is left." },
      { ...alert("cart", "updateFailed", "Update Failed"), help: "The product page's −." },
    ],
  },
  {
    // The first three are sdk-shopify's; the last two are the sheet's own (src/core/providers/OrderLimitSheet.tsx).
    category: "Alerts & Toasts",
    id: "settings.alerts.orderLimit",
    label: "Order Limit Alerts",
    fields: [
      { ...alert("cart", "productLimit", "Product Limit"), help: "{max} is the limit. Leave empty to refuse without a word." },
      { ...alert("cart", "orderItemsLimit", "Items Limit"), help: "{max} is the limit." },
      { ...alert("cart", "orderValueLimit", "Value Limit"), help: "{max} is the amount." },
      { ...alert("orderLimit", "reduce", "Too Many at Checkout"), help: "{count} is how many the cart has." },
      { ...alert("orderLimit", "button", "Button"), maxLength: 30 },
    ],
  },
  {
    category: "Alerts & Toasts",
    id: "settings.alerts.wishlist",
    label: "Wishlist Alerts",
    fields: [
      alert("wishlist", "added", "Added"),
      alert("wishlist", "removed", "Removed"),
      alert("wishlist", "empty", "Wishlist Empty"),
    ],
  },
  {
    category: "Alerts & Toasts",
    id: "settings.alerts.waitlist",
    label: "Notify Me Alert",
    fields: [alert("waitlist", "added", "Asked")],
  },
  {
    category: "Alerts & Toasts",
    id: "settings.alerts.auth",
    label: "Login Alerts",
    fields: [
      alert("auth", "loginSuccess", "Logged In"),
      alert("auth", "loginFailed", "Login Failed"),
      alert("auth", "loggedOut", "Logged Out"),
      alert("auth", "resetLinkSent", "Reset Link Sent"),
      alert("auth", "profileUpdated", "Profile Updated"),
      alert("auth", "couldNotReachStore", "Store Unreachable"),
    ],
  },
  {
    // sdk-shopify's alerts since 0.15 (its `useCartStoreCredit`, the Cart's store credit), at the paths this
    // app published them before. Toasts: empty turns one off. The note and the errors: empty keeps the
    // default, so Apply turned off always says why.
    category: "Alerts & Toasts",
    id: "settings.alerts.storeCredit",
    label: "Store Credit Alerts",
    fields: [
      { ...alert("storeCredit", "applied", "Applied"), help: "A toast. {amount} is what it takes off. Leave empty for none." },
      { ...alert("storeCredit", "removed", "Removed"), help: "A toast. Leave empty for none." },
      { ...alert("storeCredit", "preOrder", "Off for Pre-orders"), help: "Why store credit is off: the cart has pre-order items." },
      { ...alert("storeCredit", "unauthorized", "Sign In Again"), help: "An error.", advanced: true },
      { ...alert("storeCredit", "forbidden", "Not Available"), help: "An error: not available on this account.", advanced: true },
      { ...alert("storeCredit", "notFound", "No Balance Found"), help: "An error.", advanced: true },
      { ...alert("storeCredit", "validation", "Amount Not Allowed"), help: "An error.", advanced: true },
      { ...alert("storeCredit", "insufficientBalance", "Over the Balance"), help: "An error: more than the balance.", advanced: true },
      { ...alert("storeCredit", "conflict", "Already Applying"), help: "An error: already being applied.", advanced: true },
      { ...alert("storeCredit", "rateLimited", "Too Many Tries"), help: "An error.", advanced: true },
      { ...alert("storeCredit", "shopifyUpstream", "Store Down"), help: "An error: the store isn't responding.", advanced: true },
      { ...alert("storeCredit", "network", "No Connection"), help: "An error.", advanced: true },
      { ...alert("storeCredit", "internal", "Other Error"), help: "An error: something went wrong.", advanced: true },
      { ...alert("storeCredit", "cartRefused", "Not Added to Cart"), help: "An error.", advanced: true },
    ],
  },
  {
    category: "Alerts & Toasts",
    id: "settings.alerts.checkout",
    label: "Checkout Alerts",
    fields: [
      alert("checkout", "orderPlaced", "Order Placed"),
      alert("checkout", "paymentFailed", "Payment Failed"),
      alert("checkout", "outOfStock", "Out of Stock"),
      // sdk-shopify's key and default words are a reservation's (Cart Hold's), but it also raises it for a cart
      // that came back empty at checkout or emptied while checkout was open, which can happen without holds.
      { ...alert("checkout", "reservationExpired", "Cart Emptied"), help: "The cart came back empty before checkout, or emptied while it was open." },
      alert("checkout", "couldNotStart", "Couldn't Open"),
    ],
  },
  {
    // sdk-shopify's `useOrder().buyAgain()` (0.15): one alert for the whole order.
    category: "Alerts & Toasts",
    id: "settings.alerts.orders",
    label: "Order Alerts",
    fields: [
      { ...alert("orders", "boughtAgain", "All Added"), help: "Buy Again added everything." },
      { ...alert("orders", "boughtAgainPartly", "Some Added"), help: "Buy Again added some. {added} and {skipped} are how many items went in and how many didn't." },
      { ...alert("orders", "nothingToBuyAgain", "Nothing Available"), help: "Buy Again found nothing to add." },
    ],
  },
  {
    // Read by src/core/overlays/AppUpdateScreen.tsx (the update screen, 2026-10-13). Unset uses
    // Freckled Poppy's words; empty turns that toast, or the words under the bar, off.
    category: "Alerts & Toasts",
    id: "settings.alerts.appUpdate",
    label: "App Update Alerts",
    fields: [
      { ...alert("appUpdate", "downloading", "Downloading"), help: "Under the bar while an update downloads. Leave empty for the bar alone." },
      { ...alert("appUpdate", "offline", "Offline"), help: "The update failed.", advanced: true },
      { ...alert("appUpdate", "timeout", "Too Slow"), help: "The update failed.", advanced: true },
      { ...alert("appUpdate", "serverError", "Our Side"), help: "The update failed on our side.", advanced: true },
      { ...alert("appUpdate", "downloadFailed", "Didn't Finish"), help: "The update's download didn't finish.", advanced: true },
      { ...alert("appUpdate", "diskFull", "Phone Full"), help: "The update failed: the phone is out of storage.", advanced: true },
      { ...alert("appUpdate", "damaged", "Arrived Damaged"), help: "The update failed.", advanced: true },
      { ...alert("appUpdate", "notSaved", "Couldn't Save"), help: "The update failed.", advanced: true },
      { ...alert("appUpdate", "heldBack", "Held Back"), help: "The update failed.", advanced: true },
      { ...alert("appUpdate", "unknownError", "Anything Else"), help: "The update failed for another reason.", advanced: true },
    ],
  },
];

/**
 * What each screen sets for a tile instance itself, out of the panel's sight: the keys of its
 * `useLLGroup` defaults (a module constant, §6.4: `useLLGroup(["home", "tile2"], GRID, …)`) and of its own
 * objects beside the Common Buttons in the third argument (`{ ...WHOLE_PHOTOS, ...commonButtons.productCards }`;
 * the Common Buttons themselves are check:tiles'). llPath → { screen, keys: key → the constant that sets
 * it (null: written in the call), unread: code it can't read }.
 */
function valuesScreensSet() {
  const bare = (node) => {
    while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
    return node;
  };
  const found = new Map();
  for (const folder of fs.readdirSync(path.join(ROOT, "src/screens"))) {
    const file = `src/screens/${folder}/index.tsx`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    const sourceFile = parse(file);
    const constants = new Map();
    for (const statement of sourceFile.statements) {
      if (!ts.isVariableStatement(statement)) continue;
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.initializer) constants.set(declaration.name.text, declaration.initializer);
      }
    }
    const commonButtonNames = new Set();
    walk(sourceFile, (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isCallExpression(node.initializer) && node.initializer.expression.getText(sourceFile) === "useCommonButtons") {
        commonButtonNames.add(node.name.text);
      }
    });
    walk(sourceFile, (node) => {
      if (!ts.isCallExpression(node) || node.expression.getText(sourceFile) !== "useLLGroup") return;
      const [pathArgument, defaults, appSettings] = node.arguments;
      if (!pathArgument || !ts.isArrayLiteralExpression(pathArgument) || !pathArgument.elements.every((element) => ts.isStringLiteral(element))) return;
      const entry = { screen: folder, keys: new Map(), unread: [] };
      const collect = (expression, constantName) => {
        const value = bare(expression);
        if (!value || (ts.isIdentifier(value) && value.text === "undefined")) return;
        if (ts.isIdentifier(value) && constants.has(value.text)) return collect(constants.get(value.text), value.text);
        if (ts.isPropertyAccessExpression(value) && ts.isIdentifier(value.expression) && commonButtonNames.has(value.expression.text)) return;
        if (!ts.isObjectLiteralExpression(value)) return void entry.unread.push(value.getText(sourceFile));
        for (const property of value.properties) {
          if (ts.isSpreadAssignment(property)) collect(property.expression, constantName);
          else if (property.name && !ts.isComputedPropertyName(property.name)) entry.keys.set(property.name.getText(sourceFile).replace(/^["']|["']$/g, ""), constantName);
          else entry.unread.push(property.getText(sourceFile));
        }
      };
      collect(defaults, null);
      collect(appSettings, null);
      found.set(pathArgument.elements.map((element) => element.text).join("."), entry);
    });
  }
  return found;
}

// ─── Guards: a placement or app field that can't be built fails the build ───────────────────────────
// Each tile's own fields (a real prop, bounded) are checked with its record, by check:tiles.
const problems = [...APP_INSTANCES.problems, ...MERGED_INSTANCES.problems];
for (const group of APP_GROUPS) for (const field of group.fields) problems.push(...fieldBoundsProblems(field.id, field), ...labelProblems(field.id, field, group.label), ...alignmentProblems(field.id, field));
const screenValues = valuesScreensSet();
for (const [id, tile, , { omit = [], omitFields = [] } = {}] of INSTANCES) {
  if (!TILE_SECTIONS[tile]) {
    problems.push(`${id}: no fields declared for ${tile}`);
    continue;
  }
  for (const key of omit) if (!TILE_SECTIONS[tile][key]) problems.push(`${id}: omits "${key}", which ${tile} has no section for`);
  const props = Object.values(TILE_SECTIONS[tile]).flatMap((section) =>
    ["basic", "settings", "style"].flatMap((fieldCategory) => (section[fieldCategory] ?? []).map((field) => field.prop)),
  );
  for (const prop of omitFields) if (!props.includes(prop)) problems.push(`${id}: omits the field "${prop}", which ${tile} has no field for`);

  // What this instance's showWhen name: each must be a field here, with a value the panel can see.
  const shownProps = new Set();
  const namedBy = new Map();
  for (const [key, section] of Object.entries(TILE_SECTIONS[tile])) {
    if (omit.includes(key)) continue;
    for (const fieldCategory of ["basic", "settings", "style"]) {
      for (const field of section[fieldCategory] ?? []) {
        if (omitFields.includes(field.prop)) continue;
        shownProps.add(field.prop);
        for (const name of Object.keys(effectiveShowWhen(section, field) ?? {})) if (!namedBy.has(name)) namedBy.set(name, field.prop);
      }
    }
  }
  const setByScreen = screenValues.get(id);
  for (const [name, prop] of namedBy) {
    if (!shownProps.has(name)) problems.push(`${id}: omits "${name}", which "${prop}"'s showWhen names: the panel couldn't judge it (keep "${name}", or omit "${prop}" too)`);
    if (setByScreen?.keys.has(name)) {
      problems.push(
        `${id}: ${setByScreen.screen}'s ${setByScreen.keys.get(name) ?? "useLLGroup call"} sets "${name}", which "${prop}"'s showWhen names: the panel judges "${name}" by what is published, else its default, never the screen's value, so it would hide the wrong fields. Publish it in the Live Layer instead (§7.4)`,
      );
    }
  }
  if (namedBy.size && setByScreen?.unread.length) {
    problems.push(`${id}: ${setByScreen.screen}'s useLLGroup passes ${setByScreen.unread.join(", ")}, which can't be read here to see if it sets a field a showWhen names: use a module constant (§6.4)`);
  }
}

// INSTANCES against the screens: what each `src/screens/<Name>/index.tsx` places, by its literal llPath.
problems.push(...placementProblems(tilePlacements(), INSTANCES));

if (problems.length) {
  console.error(`live-layer schema problems:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

// ─── Emit ─────────────────────────────────────────────────────────────────────────────────────────
// A list's columns: the dashboard keys each row's values by the last part of a column's id
// (`shop.tile38.items.title` → `{ title }`), the item type's own keys. `showWhen` is the field's whole
// condition (its section's with its own), each key the full id of the same instance's field.
const toField = (id, { prop, itemFields, showWhen: ownShowWhen, ...rest }, showWhen = null) => ({
  id,
  ...rest,
  ...(showWhen ? { showWhen } : {}),
  ...(itemFields ? { itemFields: itemFields.map((column) => toField(`${id}.${column.prop}`, column)) } : {}),
  advanced: rest.advanced ?? false,
});
const withFullIds = (llPath, showWhen) =>
  showWhen ? Object.fromEntries(Object.entries(showWhen).map(([name, condition]) => [`${llPath}.${name}`, condition])) : null;
/**
 * The Layout's options: one per design, what it sets keyed by the instance's props. A field this instance
 * leaves out (`omitFields`, a value its screen fills in) isn't the PM's here, so no layout sets it.
 */
const layoutOptions = (tile, omitFields) =>
  TILE_LAYOUTS[tile].map(({ id, label, picture, values }) => ({
    value: id,
    label,
    picture,
    values: Object.fromEntries(Object.entries(values).filter(([prop]) => !omitFields.includes(prop))),
  }));
const tileField = (llPath, tile, omitFields, section, field) => {
  const built = toField(`${llPath}.${field.prop}`, field, withFullIds(llPath, effectiveShowWhen(section, field)));
  if (field.type !== "layout") return built;
  const { advanced, ...rest } = built;
  return { ...rest, options: layoutOptions(tile, omitFields), advanced };
};

const tileGroups = INSTANCES.flatMap(([llPath, tile, screens, { omit = [], omitFields = [] } = {}]) =>
  Object.entries(TILE_SECTIONS[tile]).filter(([key]) => !omit.includes(key)).flatMap(([key, section]) =>
    ["basic", "settings", "style"]
      .map((fieldCategory) => ({ fieldCategory, fields: (section[fieldCategory] ?? []).filter((field) => !omitFields.includes(field.prop)) }))
      .filter(({ fields }) => fields.length)
      .map(({ fieldCategory, fields }) => ({
        type: "tile",
        category: fieldCategory,
        id: `${llPath}.${key}.${fieldCategory}`,
        label: section.label,
        screens,
        fields: fields.map((field) => tileField(llPath, tile, omitFields, section, field)),
      })),
  ),
);
const appGroups = APP_GROUPS.map(({ fields, ...group }) => ({
  type: "app",
  ...group,
  screens: ["App"],
  fields: fields.map(({ id, ...field }) => toField(id, field)),
}));
const schema = [...appGroups, ...tileGroups];

const fieldCount = schema.reduce((total, group) => total + group.fields.length, 0);
const out = JSON.stringify(schema, null, 2) + "\n";
const file = new URL("../live-layer.schema.json", import.meta.url);
if (process.argv.includes("--check")) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (current !== out) {
    console.error("live-layer.schema.json is out of date — run: npm run schema");
    process.exit(1);
  }
  console.log(`live-layer.schema.json is up to date (${schema.length} groups, ${fieldCount} fields)`);
} else {
  fs.writeFileSync(file, out);
  console.log(`wrote live-layer.schema.json (${schema.length} groups, ${fieldCount} fields)`);
}
