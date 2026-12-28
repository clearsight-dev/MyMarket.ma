# The D2C base

**What it is:** amore-v2 for direct-to-consumer stores. A shopper browses a standard home screen (a brand's
own, like Nike's), a Shop menu, collections, search and products, keeps a wishlist, and checks out a cart.
There is **no live selling, no Cart Hold and no waitlist**: they are removed from the code, not switched off
(decided 2026-10-26, Head of Engineering).

- Repository: `d2c-base` (branch `d2c-base`), cut from amore-v2 at `ab359a20`. Its remote `base` is amore-v2.
- Tile app: `cab3bf9d2fbc6240ec1e6a88`, in `tile.json`.
- Everything else in amore-v2's docs still holds unless this page says otherwise; the docs listed at the end
  still describe the removed features and are amore-v2's record, not this base's.

## What was removed, and why

The three features belong to live commerce: shows with a host, lots and bids, stock held in carts while a
show sells it, and a list of sold-out sizes to come back to. A D2C store has none of them, and code that
stays switched off still has to be read, tested, kept in the bundle and linked into the binary. So each one
is gone, with everything that only served it.

### Live selling

- **Screens and routes:** Live, LiveHub (the Live tab), Replay, Clips and ItemsYouWon. The links
  `live`, `live-selling/…`, `replays/…` and `clips/…` open no screen; like any path the app has no
  screen for, the navigator hands one to the store's website in the in-app browser.
- **Tiles (34):** every `Live*` tile (player, header, comments and comment box, pinned comment, reactions
  and their button, product card, shop button, sold and cart chips, giveaway button and draw, poll button,
  bid bar, final countdown, bidding war, auction win, banner, now card, sales rail), every `Replay*` tile
  (player, header, controls, now card, comments, shop bar, grid), `AuctionWinsList01`,
  `SilentAuctionBanner01`, `UpcomingAuctionsRail01`, `ClipReel01`, `ClipsRail01` and
  `ProductGalleryWithLiveClip01`.
- **App.tsx:** the live-selling providers (`ShopifyLiveSellingProvider`, `ShopifyLiveSessionProvider`,
  `ReplayPlayerProvider`), the live and replay bubbles, picture-in-picture and the routes the SDK was given;
  the giveaway prize cart extension; cart attribution (`_apptile_attribution`, which only told a show's
  units from the app's); the pictures saved for iOS Live Activities.
- **Push:** no iOS Live Activities (`liveActivities` on OneSignal's init, the Live Activity widget, the
  pictures). A live show's push in the notification history opens nothing and isn't a button.
- **The auction rule:** the product and variant pages no longer block a product tagged `SEARCH-BLOCKED`, and
  no tile draws an auction badge or notice. A store moving from a live-selling app may still carry the tag on
  products from past shows: here they are ordinary products, priced and for sale.
- **Shared tiles** keep their D2C behaviour without their live parts: `ProductTitle01` (no auction badge),
  `ProductGrid01` (no auction flag), `ProductPageBottomBar01` (no auction notice), `CartLineList01` (no
  giveaway prize card), `CartSummaryBar01` (no Items You Won words), `AnnouncementBar01` (its countdown is
  any date's, a sale's), `EmptyState01` (wired from the notification history now, not Replay) and
  `ProductPhotoStrip01` (wired from the variant page).
- **Home:** no live and recorded shows' rail (`home.tile1`) and no live banner (`homeLayout.tile3`); the
  rewards bubble stays.
- **Native:** the packages `@tiledev/sdk-apptile-live-selling`, `@tiledev/sdk-apptile-live-selling-native`,
  `zego-express-engine-reactnative`, `expo-haptics` (the show's taps) and the direct `expo-keep-awake` (the
  player's; Expo still brings its own); in `app.json`, the live-selling-native plugin (camera and microphone
  words, the `audio` background mode, Android's picture-in-picture, Zego's Maven repository), expo-video's
  `supportsPictureInPicture`, OneSignal's `liveActivities` widget and sdk-tile-notification's
  `liveActivityImages`, and `extra.liveSelling`.
- **Live Layer:** the Settings panel's "Live Room" (blocked names) and every live instance.

### Cart Hold

- `@tiledev/sdk-apptile-cart-hold`, `src/core/services/cartHold.ts`, `ShopifyProvider`'s `cartGuard` and
  Cart Hold's cart extension, `src/config`'s `CART_HOLD` and `app.json`'s `extra.cartHold`.
- The toast the moment a hold runs out (`reservationExpiredAlert`, the Settings panel's "Say It Ran Out" and
  "Ran Out"), checkout's lapsed hold (`onLapsedHold`, the Cart's `expired` param and CartSummaryBar01's
  "Expired items in your cart" dialog) and CartLineList01's "Reserved till …" / "Reservation expired" line.
- The product page's bar has no "Fully Reserved".
- **Kept:** Cart Assist (`@tiledev/sdk-apptile-cart-sync`), which read Cart Hold's app id and now reads
  `src/config`'s `APPTILE_APP_ID` (the same `extra.apptile.appId`). sdk-shopify's checkout alert
  `checkout.reservationExpired` stays in the schema as "Cart Emptied": the SDK raises it for any cart that
  comes back empty at checkout, held or not.

### The waitlist

- The Waitlist tab and screen, `WaitlistGrid01`, `WaitlistHeader01`, `ShopifyProvider`'s waitlist options
  and `src/config`'s `WAITLIST`, the Settings panel's "Add to Waitlist" and "Waitlist Alerts".
- **The product page:** no Add to Waitlist, Notify Me or its sheet, and no back-in-stock analytics
  (`waitlistSubscriptionEvent`). **A sold-out size simply can't be added:** the bar keeps the price and says
  "Sold out", disabled (the two-button bar: "Out of Stock" across the row); the size's chip says "Sold Out"
  (`VariantSelector01`'s `soldOutLabel`, which was the waitlist word) and can still be chosen, so the
  shopper sees that size and its photo.

## What a shopper sees: the design (decided 2026-10-26, Head of Engineering)

The D2C base looks like a brand's own app (Nike's, Sparkl's), not a boutique's live-selling one.

- **Tabs:** Home · Shop · Search · Wishlist · Account (`src/navigation`). Search and Account are tabs, so their
  headers have no back button (`SearchHeader01` and `SettingsHeader01` draw none without `onBack`); the
  pages that used to fall back to Account go to its tab (`navigate("Tabs", { screen: "Account" })`). The cart
  is in the headers. The store header's account and search buttons are off in the Live Layer
  (`showAccount`, `showSearch`), the tabs doing their job; the bell and the cart stay. The Search tab opens without the
  keyboard ("Keyboard Up", `search.tile1.autoFocus`, off): up, it covered the tab bar.
- **Wishlist, with hearts:** the Favorites list is called the Wishlist everywhere a shopper sees or hears it:
  the tab and its screen (`src/screens/Wishlist`, route `Wishlist`, links `wishlist` and the old
  `favorites`), its heading and empty state, the headers' buttons, the screen-reader words ("Add to
  wishlist"), the toasts ("Saved to your wishlist", `useShopifyAlerts`' `WISHLIST_ALERTS` under what the
  store publishes; sdk-shopify's own say "favorites") and the Settings panel's labels. Every wishlist icon
  is a heart: Common Buttons default to `heart` / `heart-outline` (`useAppSettings`' `WISHLIST`), and every
  tile that fell back to a star falls back to a heart (product ratings keep their stars). **Device storage
  is unchanged:** the same keys and migration as Favorites, so nothing a shopper saved is lost.
- **Home, "Classic D2C":** one scrolling page, no collection tabs, under the pinned store header and
  announcement (`HomeLayout`). In order, each tile wired as its `wiring.json` says:

  | Tile | Instance | What it is |
  |---|---|---|
  | `StoreHeader01`, `AnnouncementBar01` | `homeLayout.tile1`, `tile2` | the header and the announcement, pinned |
  | `BannerCarousel01` | `home.tile6` | hero banners, each opening a collection, product or page |
  | `CollectionsCarousel01` | `home.tile7` | category circles |
  | `ProductCarousel01` | `home.tile8` | New Arrivals |
  | `ImageBanner01` | `home.tile9` | a picture banner (the Live Layer's picture, not an article's) |
  | `ProductCarousel01` | `home.tile10` | Best Sellers |
  | `CollectionsGrid01` | `home.tile5` | a grid of collections (the tabbed Home's instance kept) |
  | `VideoBanner01` | `home.tile11` | a video banner |
  | `ProductGridSection01` | `home.tile12` | Trending |
  | `RecentlyViewed01` | `home.tile13` | what the shopper viewed lately |
  | `SocialLinks01` | `home.tile14` | the store's social links |

  A pull reads the three product rows again. Retired, never reused: `home.tile1` (the live rail), `tile2` and
  `tile4` (the tabbed Home's grid and heading), `tile3`. Amore's other Home tabs (Most Popular, Sale,
  Activewear, Tops, Shoes & More) and `HomeTopTabs` with its `TopTabBar` are gone.
- **The Cart** is the shopping cart alone, under its own bar: back and "Your Cart (2)" (`CartHeader`, in
  place of the two top tabs, Cart and Items You Won).
- **The product page** shows the product's own photos and videos (`ProductMediaSlider01`), shares through
  the phone's share sheet (a double tap opens one, ENG-983), and offers Add to Cart, Pre-order Now, View
  Cart, or Sold out.

### Its Live Layer (Tile app `cab3bf9d…`)

`live-layer/store-content.json` is the D2C base's own, on the test store (`skandi-apparel`): a neutral theme
(ink `#111111` and white, a warm red accent `#D43F21`), Home's collections and pictures from the store's own
collections (New Arrivals is `all`, Best Sellers `cardigans`, Trending `active-bottoms`; the store's
`new-arrivals` collection is empty), "Free shipping on orders over $50", and the Wishlist's words. Published
to **dev** (v2, 2026-10-26); nothing is published to prod yet, so a `production` build shows the tiles'
neutral defaults until it is. Two stand-ins to replace with the store's own: the video banner plays Mux's
public test stream (the store has no product video), and the social links are the networks' home pages.

## What stays

Push (OneSignal, the notification history, the tracking question first), analytics (Segment and Apptile:
page views, cart and wishlist events, sign-ins, Apptile app users), monitoring (Sentry, LogRocket), store
credit (Tile Credit: the Cart's panel, the balance and its activity), Cart Assist, pre-orders, blogs and
articles, orders (history, an order, Buy Again, the in-app checkout and Order Confirmed), the account
(sign-in, profile, settings pages), the wishlist (Favorites' storage keys, unchanged), recently viewed, the
in-app web page, over-the-air updates and the Live Layer.

## Native changes: a new build is needed

The removed packages are native modules, so the OTA fingerprint moved: iOS `8ba8b3f6…` → `d939d3be…`,
Android `ae9f8d87…` → `6e50f0ed…` (`fingerprint.json`, from `tile-push fingerprint create`; only removals).
No binary built before this change can take an update made after it. The `app.json` changes also reach only
a new build (the fingerprint doesn't see them): no camera or microphone words, no `audio` background mode,
no Android picture-in-picture, no Live Activity widget target.

Before the first build, per the App Store checklist (JOB2's CLAUDE.md): the App Privacy answers must match
the build, which no longer carries Zego or any camera or microphone use.

## Still Amore's

The Tile app (`tile.json` and `extra.tile.appId`, `cab3bf9d…` since 2026-10-26), its Live Layer values and
the bundled snapshot are the D2C base's own. Still Amore's, for the next steps to change: `app.json`'s
identity (name, slug, schemes, bundle ids, icon and splash, the tracking question's words) and the rest of
`extra` (the test store, Apptile, OneSignal, Segment, Sentry), and the README's first section.

## Its tiles are not amore-v2's any more

Twenty kept tiles changed here (`AccountProfile01`, `AnnouncementBar01`, `CartLineList01`,
`CartSummaryBar01`, `CheckoutWebView01`, `CollectionHeader01`, `EmptyState01`, `ListHeader01`,
`LogoutButton01`, `NotificationList01`, `OrderConfirmation01`, `ProductGrid01`, `ProductPageBottomBar01`,
`ProductPhotoStrip01`, `ProductRecommendations01`, `ProductTitle01`, `SearchResultsHeader01`,
`StoreCreditLedger01`, `StoreHeader01`, `VariantSelector01`), several only in fixtures or words, and two
more in their wiring alone (`PdpOverlayControls01`, `ProductMediaSlider01`). amore-v2 pushes the Tile Store's
copies under these ids ("only the base app pushes", ARCHITECTURE §6.2 rule 14), so this repository must not
push them: it would replace the live-selling stores' tiles. Merging amore-v2 later brings conflicts in these
tiles and in the removed features' files: keep the removal, take the rest.

## Merged from amore-v2 2.0.0 (2026-12-28, tag `d2c.2.0.0`)

- **Came with it:** Expo SDK 58 / React Native 0.88, Shopify's Checkout Kit, the Menu, sharing the Wishlist
  (`SharedWishlist`), the profile photo, `FreeShippingBar01`, `PageAccordion01`, a line's own discounts in the
  cart, and `react-native-worklets` 0.13.4 (0.13.0 could crash an iPhone restarting for an update). **A new
  build is needed:** no binary built before takes an update made from here.
- **Left out:** Cloudflare, Bunny and pre-recorded shows, Upcoming Lives and its reminders, picture-in-picture,
  the bubbles' layer above the checkout, comment photos (`src/core/shopper/pic.ts`), the giveaway prize's
  full price, the auction flag, the expired-items dialog, and the fixtures for Cart Hold and live selling.
- **Written differently here:** `screenForLink` reads a store link itself (amore-v2 uses the live-selling
  SDK's `classifyCommentLink`), and `SettingsHeader01` shows no back button when there is nowhere to go back
  to, keeping its place only when `showBack` hides it.
- **After `npm run wiring`, put back the hand-kept wirings:** `AccountProfile01`, `CustomerAccountDetails01`,
  `ImageBanner01` and `MenuLink01` (the screens wire them with the app's own files, which a dropped tile can't
  import), and `CartSummaryBar01`'s `amounts={cart.amounts}`. `npm run check:wiring` says which.
- **Its Live Layer isn't published to prod** (the snapshot's `prod` is null): publish it before a store build.

## Docs that still describe the removed features

Not rewritten here; read them as amore-v2's:

- `README.md`: the store and services (Cart Hold, the live-selling company), "Live native setup", and the
  layout's `services/` (cart hold) and `screens/` (the floating banner).
- `TASKS.md`: every Live, Replay, Clips, auction, giveaway, waitlist and Cart Hold item.
- `docs/00-platform-context.md`: "What amore-v2 is" (the base for apps "with live selling"), "Layer 1: Node
  modules" (the live-selling SDKs in the package table), "Unit tests" (the live-selling stand-in) and "Local
  native builds" (the `expo-haptics` note).
- `docs/ARCHITECTURE.md`:
  - §1 ("Done means": the Waitlist kept on upgrade) and §1.1 (live selling in `extra`).
  - §2 ("Screens in scope": Live, Replay, Waitlist, Items You Won; "App-level overlays": the bubbles).
  - §4 (the folder tree's live screens and Cart Hold service) and §5 (the live-selling SDK).
  - §6.2, the tile contract: rule 2 (the auction tiles' versions), 6 (`LiveVideoTarget`'s example), 9 (the
    live sheets), 12 (`WaitlistHeader01`; the bar's waitlist, auction notice and Fully Reserved), 13 (the
    Waitlist's and Clips' sheets, the bubble), 14 (the live screens' tiles, the live tiles in the Store), 15
    (the auction and live-link exceptions), 16 (`LiveBanner01`, `LiveNowCard01`, `LiveSalesRail01`,
    `WaitlistGrid01`) and 17 (`LiveReactionButton01`, `LiveBidBar01`).
  - §6.3 (the toast over the Live bid bar).
  - §6.4, the screens: "Rules" (`WaitlistGrid01`, `ReplayGrid01` holding tiles), "Global chrome" (the live
    banner), "Home today" (the live rail), "Product today" (the waitlist, the auction rule, the featured
    clip, Cart Hold), "Waitlist today", "Live tab today", "The SDK moves", "SDK page models", "No page
    hooks", "Live player plan", "Live today", "Live chat today", "Live shop today", "Live auctions today",
    "Live picture-in-picture today", "Live giveaways and polls today", "Replay today", "Variant page today"
    (a show's credit, the ←, auction mode), "Cart today" (`CartTabBar`, Items You Won, reservations),
    "Checkout today" (the wins' checkout), "NotificationHistory today" (live links).
  - §6.5–§6.7 (the live tiles' options, "The Clips page", "Rule 15's exceptions").
  - §7.7 ("Common Buttons": Add to Waitlist; the Live Room and reservation toast settings).
  - §8 (Cart Hold, live selling, the waitlist's storage) and §8.1 ("Plugins": live-selling-native,
    expo-video's picture-in-picture, Live Activities).
  - §9 (the Live tab, the Cart's two tabs, the live links), §10 (the Waitlist's storage keys), §14 (phase 2's
    live screens).
- `docs/audit/`, `docs/parity/`, `docs/design/`, `docs/amore-republish-plan.md`: amore-v2's records.
