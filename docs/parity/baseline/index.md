# Parity baseline: Amber Marie and Company (current production app)

Screenshots of every screen and key state of the **current** app, for screen-by-screen visual parity
checks against the from-scratch rebuild. Captured 2026-09-26 00:31-00:52 IST (2026-09-25 19:01-19:22 UTC) in one
unattended `flows/run-baseline.sh` run (15 flows, 82 screenshots, 0 failures).

## Capture environment

| | |
|---|---|
| Simulator | Dedicated device "Amber Parity iPhone 17 Pro" (iPhone 17 Pro), **iOS 26.5 (23F77)**, created fresh for this capture |
| Resolution | 1206 x 2622 px (402 x 874 pt @3x), portrait |
| Locale / keyboard | en_US, English (US) QWERTY keyboard only. The host Mac is en_IN; the script pins the simulator to en_US |
| Appearance | Light (plus one Dark capture, #16) |
| Status bar | Overridden: 9:41, full Wi-Fi and cellular, 100% charged, no carrier |
| Host | macOS 26.6.1, Xcode 27.0 (27A266a), Maestro 2.10.0, Node 20.19.6 |
| App binary | `AmberMarieCompany.app`, Debug-iphonesimulator, built from the untouched `/Users/manasluthra/Work/JOB2/amber/ios` workspace with `IPHONEOS_DEPLOYMENT_TARGET=15.1` passed on the xcodebuild command line (Xcode 27 rejects the Pods' 11.0/12.4/13.4 targets; no project file was edited). Version 6.1.1 (601), bundle id `com.csambermarieandco.csambermarieandcoIOS` |
| JS | Served by Metro from the local `amber` source (`expo start`). Build Info (#72) shows bundle `00000000-…`, so **no OTA update was applied**: this is exactly the checked-in JS |
| Account state | **Logged out** throughout (clean install + keychain wipe). No customer account was used |
| Data | Live production Shopify catalogue and live-selling gateway, so products, prices, stock, replay titles, "N hours ago" labels and notification history change over time |

### What differs from a store build, and how it was handled
* **LogBox** (debug-only yellow/red toasts, for example the recurring `[apptile-analytics] OneSignal ids not available`) is muted at runtime by `flows/tools/devbridge.mjs` over Metro's inspector (CDP). No toast appears in any screenshot.
* The debug build keeps the dev-only `__navigate` global. It is used only by `13-dev-routes` to open routes that have no UI entry point.
* LogRocket is off in debug builds. Segment/Apptile analytics still ran, so browsing events (page views, one add-to-cart and remove) from this device reached production analytics.

### Safety rules followed
* No login. "Sign In" opens Shopify's hosted page (#58), which was closed with Cancel and nothing typed.
* No checkout. The Checkout button and "Proceed to Checkout" were never tapped. The `Checkout` and `OrderConfirmed` routes were not opened even through the dev bridge.
* Push was never enabled: "Remind Me Later" on the app's own ask, and notification permission left undetermined, so OneSignal was never initialised and no production push subscriber was created.
* **Cart Hold is ON** for this store: the one add-to-cart (a 67-in-stock, $6.99 single-variant item) reserved one unit ("Reserved till …" in #49). The flow removes the line straight after, which releases the reservation (#50).
* Favorites are guest-local (AsyncStorage only); the one star is removed again (#53).
* Live, replay and clips were only watched: no comments, reactions, likes, bids or waitlist joins.

## Re-running

```bash
cd /Users/manasluthra/Work/JOB2/amber-v2/docs/parity/baseline/flows
./run-baseline.sh                              # re-captures into this folder
OUT_DIR=../../candidate ./run-baseline.sh      # capture another build elsewhere to diff
./run-baseline.sh 04-pdp 05-cart               # a subset of flows
```

`run-baseline.sh` creates or reuses the simulator, pins its locale, appearance and status bar, installs
`APP_PATH`, starts Metro (and the dev bridge) if needed, runs the flows in order, and numbers the output
using `flows/order.txt`. The header of the script has the exact xcodebuild command. A full run takes
**about 21 minutes** (measured), plus about 5.5 minutes if the app has to be rebuilt and about 1 minute for Metro's first
bundle. The baseline build is kept at `~/Library/Developer/Xcode/DerivedData/AmberParity/…/AmberMarieCompany.app`, so
no rebuild is needed until the native code changes.

To capture the rebuild, point `APP_ID`, `APP_PATH` and `APP_DIR`/`METRO_CMD` at it (or `SKIP_METRO=1` for a Release build).
Flows select elements by accessibility label or visible text, so the new app needs the same labels
(listed in the flows), or the flows need adjusting. Where an RN `Modal`'s backdrop `Pressable` folds its whole sheet into
one accessibility element (filter sheet, add-to-cart sheet), the flows tap by screen position, noted per row.

### Files
* `NN-<screen>-<state>.png`: the 82 screenshots below
* `flows/NN-*.yaml`: one Maestro flow per area. `flows/_*.yaml` are shared subflows (launch, pause, open a Shop row, open a dev route)
* `flows/order.txt`: screenshot order (sets the NN prefixes)
* `flows/run-baseline.sh`: end-to-end driver
* `flows/tools/devbridge.mjs`: LogBox mute and `__navigate` HTTP bridge. `flows/tools/nav.js` is the Maestro `runScript` client for it

## Screenshots

"Launch" means: cold start of the installed app, with "Remind Me Later" tapped if the push ask shows (`flows/_launch.yaml`).
Header icons on Home: person = `Account`, bell = `Notifications`, magnifier = `Search`, cart = `Cart`.
Every row was captured on the device and OS in the environment table above (iPhone 17 Pro simulator, iOS 26.5).

| # | File | Screen / route | State | Navigation path | Flow | Notes |
|---|---|---|---|---|---|---|
| 01 | `01-push-optin-modal.png` | PushOptInProvider modal over `Tabs/Home` | First launch | Clean install: `launchApp clearState + clearKeychain`, notification permission unset | 01 | App's own ask ("Don't Miss Out"). Shows on every clean launch. "Turn on notifications" never tapped |
| 02 | `02-home-top.png` | `Tabs/Home` | Top, "New Arrivals" tab | Launch → Remind Me Later | 01 | Bell badge = unseen sent pushes (10 at capture). "Shop Live Sales" = recorded shows. Pink gift button = Rewards |
| 03 | `03-home-scrolled-1.png` | `Tabs/Home` | Scrolled 1 swipe | #02 → swipe up (75%→25%) | 01 | |
| 04 | `04-home-scrolled-2.png` | `Tabs/Home` | Scrolled further | #03 → 2 swipes up (75%→15%) | 01 | |
| 05 | `05-home-filter-sheet.png` | `Tabs/Home` + FilterSheet01 | Filter sheet open | Home top → filter icon (`Filter products`) | 01 | Only "Show In Stock Only" exists for this collection. No sort UI exists anywhere in the app |
| 06 | `06-home-filter-applied-in-stock.png` | `Tabs/Home` | In-stock filter applied | #05 → tap "Show In Stock Only" (point 30%,84%) → Apply (73%,92%) | 01 | Small accent dot on the filter icon. The flow then clears it (Clear All) |
| 07 | `07-home-tab-home-gift.png` | `Tabs/Home` | Top tab "Home & Gift" | Home → tap `Home & Gift` in the tab strip | 01 | collection `home-gifts`. No replay row off the first tab |
| 08 | `08-home-tab-fashion.png` | `Tabs/Home` | Top tab "Fashion" | Home → `Fashion` | 01 | `new-arrivals-fashion` |
| 09 | `09-home-tab-jewelry.png` | `Tabs/Home` | Top tab "Jewelry" | Home → `Jewelry` | 01 | `new-arrivals-jewelry` |
| 10 | `10-home-tab-seasonal.png` | `Tabs/Home` | Top tab "Seasonal" | Home → swipe tab strip left (85%→15% at y 21%) → `Seasonal` | 01 | `new-arrivals-seasonal` |
| 11 | `11-home-tab-kitchen-food.png` | `Tabs/Home` | Top tab "Kitchen & Food" | Home → `Kitchen & Food` | 01 | `kitchen-food` |
| 12 | `12-home-tab-kids.png` | `Tabs/Home` | Top tab "Kids" | Home → `Kids` | 01 | `kids` |
| 13 | `13-home-favorite-starred.png` | `Tabs/Home` | A product starred | Launch → scroll to first `Add to favorites` star → tap | 06 | Star filled. The "Added to favorites" toast is transient and may not be in frame |
| 14 | `14-home-rewards-sheet.png` | `Tabs/Home` + RewardsBubble01 modal | Rewards WebView open | Launch → pink gift bubble (`Rewards`) | 12 | Remote Smile.io panel (`https://spwxti-kd.myshopify.com/#smile-home`), read-only |
| 15 | `15-home-replay-pip-bubble.png` | `Tabs/Home` + ReplayPipBubble | Replay mini-player floating | #14 → Close → first `Replay: …` card → header `Shrink to mini player` | 12 | Video frame varies |
| 16 | `16-home-system-dark-appearance.png` | `Tabs/Home` | System appearance Dark | `simctl ui <udid> appearance dark` → Launch | 14 | The binary pins `UIUserInterfaceStyle=Light`, so it renders light. The rebuild should too |
| 17 | `17-shop-menu.png` | `Tabs/Shop` (ShopMenuList01) | Root menu | Launch → `Shop tab` | 02 | Header without the bell (by design). 11 rows from `app.config.json shopMenu` |
| 18 | `18-shop-menu-scrolled.png` | `Tabs/Shop` | Scrolled to end | #17 → swipe up | 02 | Last rows otherwise sit under the tab bar |
| 19 | `19-collection-new-arrivals.png` | `Collection {handle:new-arrivals}` | Top | Shop → `New Arrivals` | 02 | Title comes from the Shopify collection title |
| 20 | `20-collection-home-gifts.png` | `Collection {handle:home-gifts}` | Top | Shop → (scroll to end) → `Home & Gift` | 02 | Title "HOME & GIFTS" (Shopify's casing) |
| 21 | `21-collection-new-arrivals-fashion.png` | `Collection {handle:new-arrivals-fashion}` | Top | Shop → `Fashion` | 02 | |
| 22 | `22-collection-new-arrivals-jewelry.png` | `Collection {handle:new-arrivals-jewelry}` | Top | Shop → `Jewelry & Accessories` | 02 | |
| 23 | `23-collection-kitchen-food.png` | `Collection {handle:kitchen-food}` | Top | Shop → `Kitchen & Food` | 02 | |
| 24 | `24-collection-new-arrivals-seasonal.png` | `Collection {handle:new-arrivals-seasonal}` | Top | Shop → `Seasonal` | 02 | |
| 25 | `25-collection-mackenzie-childs-9.png` | `Collection {handle:mackenzie-childs-9}` | Top | Shop → `MacKenzie-Childs` | 02 | |
| 26 | `26-collection-rebecca-robeson.png` | `Collection {handle:rebecca-robeson}` | Top | Shop → `Rebecca Robeson` | 02 | Prices over $1,000 show no thousands separator ("$1729.99"). Match it or decide deliberately |
| 27 | `27-collection-kids.png` | `Collection {handle:kids}` | Top | Shop → `Kids` | 02 | |
| 28 | `28-collection-ribbon.png` | `Collection {handle:ribbon}` | Top | Shop → `Ribbon` | 02 | Title "RIBBONS" |
| 29 | `29-collection-home-gifts-gifts-blingo.png` | `Collection {handle:home-gifts-gifts-blingo}` | Top, short list | Shop → `Blingo` | 02 | Only 3 products, so it shows the grid's short-content layout |
| 30 | `30-collection-fashion-scrolled.png` | `Collection {handle:new-arrivals-fashion}` | Scrolled | Shop → `Fashion` → swipe up | 02 | |
| 31 | `31-collection-fashion-filter-sheet.png` | `Collection` + FilterSheet01 | Filter sheet open | #30 → back to top → `Filter products` | 02 | Closed by tapping the backdrop (50%,12%) |
| 32 | `32-search-empty.png` | `Search` | Empty query, keyboard up | Launch → header `Search` | 03 | Input auto-focuses, so the keyboard is in frame |
| 33 | `33-search-no-results-keyboard.png` | `Search` | No results, keyboard up | #32 → type `9999999999` | 03 | Shopify search is fuzzy: most gibberish still matches, but an all-digit string returns 0. Shows the empty message plus a fallback grid |
| 34 | `34-search-no-results.png` | `Search` | No results | #33 → hide keyboard | 03 | |
| 35 | `35-search-results.png` | `Search` | Results | Clear (`Clear search`) → type `Animal Print Belt` → hide keyboard | 03 | "Showing Results for …", "found N items" (188 at capture) |
| 36 | `36-search-filter-sheet.png` | `Search` + FilterSheet01 | Filter sheet open | #35 → `Filter results` | 03 | |
| 37 | `37-pdp-default.png` | `Product {handle:animal-print-belt-with-rectangular-buckle}` | Default (first variant preselected) | Search `Animal Print Belt` → tap `Animal Print Belt with Rectangular Buckle` | 04 | Leopard / S preselected. Media pager dots, zoom control, floating back/star/cart |
| 38 | `38-pdp-scrolled-options.png` | `Product` | Scrolled to option pickers | #37 → swipe up | 04 | Colour pills and size circles with "N Left" stock captions |
| 39 | `39-pdp-scrolled-description.png` | `Product` | Scrolled to description | #38 → swipe up | 04 | |
| 40 | `40-pdp-variant-selected.png` | `Product` | Variant selected | #39 → tap `Color Tan Zebra` → tap `Size M` | 04 | "Your Selection: Tan Zebra / M" |
| 41 | `41-pdp-zoom.png` | `Product` + ProductZoom01 | Photo zoom open | #40 → scroll to top → `Zoom photo` | 04 | Close = `Close` |
| 42 | `42-pdp-variant-sold-out-waitlist.png` | `Product {handle:hannah-witch-hat-pumpkin-cat-mockneck-sweatshirt}` | Sold-out variant selected | Search `Hannah Witch Hat` → product → swipe up → `Size XS, waitlist` | 12 | Footer becomes "Variant Out Of Stock" / "Login to Waitlist" (not tapped). Needs a variant that is still sold out |
| 43 | `43-pdp-share-sheet.png` | `Product` + iOS share sheet | Share sheet | #42 → `Share` | 12 | System UI. Closed with `Close` |
| 44 | `44-pdp-single-variant.png` | `Product {handle:fox-run-stick-um-candle-adhesive-0-5-ounce-2}` | Single-variant product | Search `Stick-Um` → `Fox Run Stick-Um Candle Adhesive, 0.5-Ounce` | 05 | No option pickers |
| 45 | `45-pdp-added-to-cart-sheet.png` | `Product` + AddToCartSheet01 | "Success!" sheet after add | #44 → `Add to Cart` | 05 | Proceed to Checkout / Continue Shopping (neither tapped). Dismissed via backdrop (50%,15%). Cart Hold reserved 1 unit |
| 46 | `46-pdp-after-add-cart-badge.png` | `Product` | Cart badge = 1 | #45 → dismiss | 05 | |
| 47 | `47-cart-empty.png` | `Cart` ("Cart" tab) | Empty | Launch → header `Cart` | 05 | Slides up from the bottom (not a native modal) |
| 48 | `48-cart-items-you-won-logged-out.png` | `Cart` ("Items You Won" tab) | Logged out | #47 → `Items You Won` | 05 | Auction wins need sign-in |
| 49 | `49-cart-one-item.png` | `Cart` | One line | #46 → PDP cart button (`Cart`) | 05 | "Your Cart (1)", "Reserved till <time>" (Cart Hold, device time zone), Order Note, Store Credit $0.00, Subtotal, Checkout (not tapped) |
| 50 | `50-cart-after-remove.png` | `Cart` | Emptied again | #49 → `Remove item` (trash) | 05 | Cleanup: releases the hold |
| 51 | `51-favorites-empty.png` | `Tabs/Favorites` | Empty | Launch → `Favorites tab` | 06 | |
| 52 | `52-favorites-one-item.png` | `Tabs/Favorites` | One item | #13 → `Favorites tab` | 06 | "1 saved" |
| 53 | `53-favorites-after-remove.png` | `Tabs/Favorites` | Emptied again | #52 → `Remove from favorites` | 06 | |
| 54 | `54-waitlist-logged-out.png` | `Tabs/Waitlist` | Logged out / empty | Launch → `Waitlist tab` | 07 | Header without the search icon |
| 55 | `55-clips-feed.png` | `Tabs/Clips` | Empty feed ("No clips yet." + Retry) | Launch → `Clips tab` | 08 | **Real current state**: the live-selling video collection `6a903c14ead1ac1d03702c0e` returns `items: []`. Clip pages, buy sheet and comments sheet are unreachable until it has clips |
| 56 | `56-account-logged-out.png` | `Account` | Logged out | Launch → header `Account` (person icon) | 09 | "You are not signed in." + Sign In, Account / Settings / Links sections |
| 57 | `57-account-logged-out-scrolled.png` | `Account` | Scrolled to bottom | #56 → swipe up | 09 | Links incl. "WIN A CAR!". "App Ver: 6.1.1 / Ref Number: 0.0.1" footer. Share & Earn row hidden (no referral config) |
| 58 | `58-account-sign-in-shopify-sheet.png` | Shopify customer-account login (ASWebAuthenticationSession) over `Account` | Sign-in sheet | #56 → `Sign In` | 09 | Hosted by shopify.com, not app UI. No iOS consent alert appears. Cancelled with nothing typed |
| 59 | `59-order-history-logged-out.png` | `OrderHistory` | Logged out | #56 → `Order History` | 15 | "Sign in to view your orders" |
| 60 | `60-store-credit-logged-out.png` | `StoreCredit` | Logged out | #56 → `Store Credit` | 15 | |
| 61 | `61-settings-notifications.png` | `Notifications` (settings) | Push not enabled | #56 → `Notifications` (Settings row, "Disabled" chip) | 15 | Toggle off, not touched |
| 62 | `62-settings-accessibility.png` | `Accessibility` | Default | #56 → `Accessibility` | 15 | Dynamic Font Size toggle (off) |
| 63 | `63-notification-history.png` | `NotificationHistory` | List | Launch → header bell (`Notifications`) | 15 | Sent-push history from the CDN. Opening it clears the bell badge, which is why this flow runs last |
| 64 | `64-notification-history-scrolled.png` | `NotificationHistory` | Scrolled | #63 → swipe up | 15 | |
| 65 | `65-replay-playing.png` | `Replay {feedId}` | Playing, about 9 s in | Launch → Home "Shop Live Sales" first card (`Replay: <title>`) | 10 | Newest replay first. Video frame, timecode, active product and comments vary |
| 66 | `66-replay-paused.png` | `Replay` | Paused | #65 → `Pause` | 10 | |
| 67 | `67-replay-shop-sheet.png` | `Replay` + LiveShopSheet01 | "All Products" sheet | #66 → `Shop products from this stream` (Shop) | 10 | "LIVE" badge on the featured product |
| 68 | `68-replay-product-sheet.png` | `Replay` + ClipBuySheet01 | Product detail sheet | #67 → `Close` → active product card (`View <title>`) | 10 | Add to Cart inside it not tapped |
| 69 | `69-live-no-ongoing-stream.png` | `Live {streamId:"ongoing"}` | No show live ("The live show has ended") | Deep link `ambermarieandcompany://live-selling/ongoing` → iOS "Open" | 11 | Nothing was live at capture, so this is the only reachable live state. Home showed no live card or banner |
| 70 | `70-cohost-invite-form.png` | `Cohost` | Invite-code form | Deep link `ambermarieandcompany://cohost` | 11 | Not submitted |
| 71 | `71-store-credit-deeplink-logged-out.png` | `StoreCredit` | Logged out, via deep link | Deep link `ambermarieandcompany://store-credit` | 11 | Same screen as #60, but opened as root (no back stack) |
| 72 | `72-build-info.png` | `BuildInfo` | Diagnostics | Deep link `ambermarieandcompany://build-info` | 11 | Native fingerprint `cce851d1…`, native/JS 6.1.1, QA ref 0.0.1, bundle all-zero (no OTA) |
| 73 | `73-pdp-error-not-found.png` | `Product {handle:does-not-exist-parity-check}` | Error | Deep link `ambermarieandcompany://products/does-not-exist-parity-check` | 11 | "Couldn't load this product" + Go back |
| 74 | `74-dev-route-menu-stub.png` | `Menu` | Stub screen | Dev bridge `__navigate('Menu')` | 13 | No UI entry point. StubScreen placeholder ("no params") |
| 75 | `75-dev-route-wishlist-stub.png` | `Wishlist` | Stub screen | `__navigate('Wishlist')` | 13 | The Favorites tab is the real list |
| 76 | `76-dev-route-collections-list-stub.png` | `CollectionsList` | Stub screen | `__navigate('CollectionsList')` | 13 | |
| 77 | `77-dev-route-about-us-stub.png` | `AboutUs` | Stub screen | `__navigate('AboutUs')` | 13 | |
| 78 | `78-dev-route-contact-us-stub.png` | `ContactUs` | Stub screen | `__navigate('ContactUs')` | 13 | The Account "Contact Us" link opens the website instead |
| 79 | `79-dev-route-register-stub.png` | `Register` | Stub screen | `__navigate('Register')` | 13 | Passwordless Shopify accounts: no form |
| 80 | `80-dev-route-not-found.png` | `NotFound` → `Tabs/Home` | Redirected | `__navigate('NotFound')` | 13 | NotFound immediately `replace`s itself with Home |
| 81 | `81-dev-route-edit-profile-logged-out.png` | `EditProfile` | Logged out (empty fields) | `__navigate('EditProfile')` | 13 | UI entry (Account → Edit Profile) exists only when signed in. Nothing submitted |
| 82 | `82-dev-route-order-no-id-logged-out.png` | `Order` | No id, logged out ("Couldn't load this order") | `__navigate('Order')` | 13 | UI entry is Order History → order, which needs sign-in |

## Not captured, and why

| Screen / state | Why |
|---|---|
| Any signed-in state: Account with profile, Edit Profile with data, Order History list, Order detail, Store Credit balance, Waitlist items, Items You Won, shared cart (Cart Assist) | Needs a real customer login, which is not allowed. Logged-out states are captured instead (#48, #54, #56-#60, #71, #81, #82) |
| `Checkout` (Shopify web checkout in a WebView), `OrderConfirmed` | Excluded: checkout must not be started or completed, and opening OrderConfirmed would record an order-confirmed page view in production analytics |
| Live stream in progress: live player, comments, reactions, polls, giveaway, auction bid bar and sheets (custom bid, lots, terms, bidding blocked, win celebration), "We are live now" banner and live card on Home, live PIP | Nothing was live at capture time. Rerun `11-deeplinks`/`10-replay` during a scheduled show to get the viewer states. Bidding, commenting and reacting would affect real users and stay out of scope anyway |
| Clip pages, clip buy sheet, clip comments sheet | The clips collection is empty in production today (#55) |
| System push-permission dialog | Would come from "Turn on notifications" and initialise OneSignal, creating a production subscriber |
| Account "Links" rows (App Policy, Contact Us, Shipping, Returns, WIN A CAR!) | They open the system browser (Safari), outside the app |
| Force-update gate (ForceUpdateHost) | Only renders when `forceUpdate.ios` > the build (601 = 601) |
| Network or load-error states for Home, Collection, Search, Clips | Not triggered naturally. Would need the network cut mid-run |
| Transient toasts ("Added to cart", "Added to favorites", "Removed from favorites") | Auto-dismiss. Not reliably in frame |
| PDP with video media / fullscreen video | No product with video was identified in the browsed collections |
| Cart order-note editor, "Expired items in your cart" dialog | The note would write to the cart. Expiry needs waiting out a Cart Hold reservation |
| Spanish locale (`features.locales` includes `es`) | The baseline is en_US only |
