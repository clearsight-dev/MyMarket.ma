# amore-v2 end-to-end tests (Maestro)

Every journey a shopper can take through amore-v2, run on an iOS simulator or an Android emulator against
Amore's **test store** (`skandi-apparel.myshopify.com`, where cart holds, test customers and Bogus Gateway orders
are allowed). The flows assert what the screen says (titles, prices, counts, selected states, empty states), not
just taps.

**One suite for both phones** (2026-10-20). The app draws the same screens on iOS and Android, so the journeys
check only what the app draws, by its words and its test ids, and no journey has a `when: platform` branch. A
screen of the phone's own (the share sheet, a video's full-screen player, the in-app browser, the sign-in sheet,
the keyboard) is checked only for "the app handed off and came back"; closing one goes through
`shared/close-system-screen.yaml`, the one place the suite does something different on each phone. Where a
phone's own view reads differently (iOS's player view is "Video", Android's has no name), the app's area has a
test id instead (`product-video`, `replay-video`, the Replay controls' `replay-…-button` and `replay-seek-bar`;
amore-v2 b25c42a).

```
maestro/
  config.yaml            the workspace: journeys/ and app/; leaves out the opt-in tags
  config.opt-in.yaml     the same with nothing left out, for the opt-in flows
  journeys/              one flow per journey (01–20), plus 90-known-issue-…
  app/full-app.yaml      every default journey in one run
  shared/                subflows (never run alone) and scripts/collection-product.js
  out/                   reports and screenshots from the npm scripts (git-ignored)
```

## Build, install, run (iOS)

Needs Maestro 2.10.0 (`$HOME/.maestro/bin`), Xcode, and the prebuilt `ios/` (test bundle `com.clearsight.amore.v2`).
Android: "Build, install, run (Android)", below.

1. **Build a Release app for the simulator** (the JS is inside it: no Metro):
   ```bash
   npm run e2e:build
   # = cd ios && SENTRY_DISABLE_AUTO_UPLOAD=true xcodebuild -workspace AmoreFashion.xcworkspace -scheme AmoreFashion \
   #     -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
   #     -derivedDataPath ~/Library/Developer/Xcode/DerivedData/AmoreV2Sim build
   ```
   While others are editing the working tree, build a frozen copy of the committed code instead:
   `git worktree add --detach ../amore-v2-e2e HEAD`, then `cp -cR ios node_modules ../amore-v2-e2e/` (APFS
   clones, almost no disk), build there, and `git worktree remove --force ../amore-v2-e2e` afterwards.
2. **Use an iOS 18 simulator.** An Xcode 27 build doesn't launch on iOS 27 without the scene life cycle
   (docs/00-platform-context.md, "Local native builds"; `plugins/withSceneLifecycle.js` is opt-in). The flows
   were written on an **iPhone 16 Pro, iOS 18.6** (402×874 pt); a few swipes are in screen percentages.
   ```bash
   xcrun simctl create "Amore v2 E2E iPhone 16 Pro" com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro \
     com.apple.CoreSimulator.SimRuntime.iOS-18-6        # prints the UDID
   xcrun simctl boot <udid>
   # English (US) keeps prices as $27.00 and the keyboard as QWERTY:
   xcrun simctl spawn <udid> defaults write -g AppleLanguages -array en-US
   xcrun simctl spawn <udid> defaults write -g AppleLocale -string en_US   # then shutdown + boot again
   # A still status bar: Maestro's driver reads it with every screen, and once (2026-10-14) that read hung for
   # 27 minutes on a live one before it went through.
   xcrun simctl status_bar <udid> override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 \
     --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
   ```
3. **Install:** `npm run e2e:install` (the booted simulator, or `E2E_DEVICE=<udid>`).
4. **Run** (`E2E_DEVICE=<udid>` picks the simulator when more than one is booted):

   | Script | Runs | Time (iPhone 16 Pro sim) |
   |---|---|---|
   | `npm run e2e` | every default journey (`smoke` + `full`), JUnit report in `maestro/out/report.xml` | about 22 min |
   | `npm run e2e:smoke` | the `smoke` journeys only (launch, product page, cart, search) | about 6 min |
   | `npm run e2e:app` | `app/full-app.yaml`: the default journeys chained in one flow | about 23 min |
   | `npm run e2e:orders` | 19, places a real order (opt-in) | about 3 min |
   | `npm run e2e:signed-in -- -e CUSTOMER_EMAIL=… -e CUSTOMER_PASSWORD=…` | 20, signed in (opt-in) | |
   | `npm run e2e:known-issues` | 90, an app bug still open: fails until it is fixed | about 1.5 min |

   Or call Maestro directly: `maestro test --include-tags smoke,full maestro/`, one journey:
   `maestro test maestro/journeys/06-product-page.yaml`. A single file runs whatever its tags.

## Tags

| Tag | What | Runs by default |
|---|---|---|
| `smoke` | the core path: launch and Home, product page and add to cart, cart and checkout (opened, not paid), search | yes |
| `full` | every signed-out journey (the `smoke` ones too) | yes |
| `app` | `app/full-app.yaml` | not with `--include-tags smoke,full`; a bare `maestro test maestro/` (no tags) runs it after the journeys, so every journey twice |
| `signedIn` | needs a test customer (see 20) | no: `config.opt-in.yaml` |
| `orders` | places a real order on the test store | no: `config.opt-in.yaml` |
| `knownIssue` | checks an app bug that isn't fixed yet | no: `config.opt-in.yaml` |

`config.yaml`'s `excludeTags` beats `--include-tags`, so an opt-in tag runs only with
`--config maestro/config.opt-in.yaml --include-tags <tag> maestro/` (what the npm scripts do).

## The flows

Each journey starts from a fresh launch (`shared/launch-fresh.yaml`: the app's data and the keychain wiped,
notifications allowed, Home's products loaded), so any one can run alone and in any order.

| Flow | What it checks |
|---|---|
| 01 Launch and Home | the header (account, bell, wordmark, search, cart with no count), the announcement, the six top tabs with Featured selected, the five bottom tabs with Home selected, the live rail (the show on air and Home's live banner when one is on, recordings always), Sort / Filter / two per row, the store's first Featured product; See all opens the Live tab; a card opens its product page and back returns |
| 02 Home top tabs | each of Most Popular, Sale, Activewear, Tops, Shoes & More: selected when tapped and showing its own collection's first product (asked from the store); only Featured has the rail; back on Featured the rail is there; the header stays over every tab; a product opened from a tab comes back to that tab |
| 03 Home grid | one / three / two per row (selected state); the sort sheet's choices, Price: Low to High puts the store's cheapest product first and is remembered, Close sort; the filter sheet: in stock only and a typed price range, applied as two chips and "Filter, 2 applied", the first product is the store's first for those filters; a chip's × removes only that filter; Clear; back to Recommended; scrolling loads page 2 (the store's 18th product appears); pull to refresh keeps the rail and grid with no error |
| 04 Shop tab | the header without the bell; every SHOP ALL card and every Shop by Collections circle (the row swiped for the last three) opens a collection page with the store's title and first product, and back returns to Shop |
| 05 Collection page | opened by its link: back, the store's title, Favorites, cart, no tab bar; sort High to Low (store's dearest first); in-stock filter chip (store's first in stock); one per row; a star makes the bar's "Favorites, 1", which opens the Favorites tab with "1 saved"; the bar's cart opens the empty Cart; back returns to the collection, then to the tab under it |
| 06 Product page | title, price and compare-at price, the variant picked by itself, Add to Cart, cart and Share; the gallery's dots (a swipe and a dot tap move the chosen one); zoom: the full-screen gallery opens on the shown photo ("3 / 6"), swipes, jumps by thumbnail and closes back on the photo it was left at; option chips name their stock, choosing Color and Size updates the row titles and "Your Selection", the price follows; the star toggles; Share opens the system sheet with the store's link and closes; the description; You May Also Like cards with prices open another product and back returns; Add to Cart turns the bar into View Cart + stepper with "1 in your cart" and "Cart, 1 item", + and − change it; View Cart shows the line with variant, price, quantity and its reservation; removing it empties the cart and the page offers Add to Cart again |
| 07 Sold-out size and waitlist | a sold-out size's chip says Waitlist; chosen, the bar shows Login to Get Notified and a disabled Out of Stock instead of Add to Cart; signed out, it opens Shopify's sign-in page, which cancels back to the same selection; an in-stock size brings Add to Cart back; the Waitlist tab is still empty |
| 08 Product with a video | a video product's card says "…, play video" and opens the page with the video playing (Featured live); Unmute/Mute and Pause/Play; Fullscreen hands the video to the phone's own player, which closes back to the page; the photos after the video still zoom; opened by its link instead, the video's slide shows Play Videos, which starts it |
| 09 Variant page and Success sheet | Quick Add on a product card when the Live Layer turns it on (conditional); a show's product opens the variant page over the recording: photos with dots, title, star, options, price, Add to Cart, no Share; a photo opens the gallery and closes back; another size changes the price; Add to Cart opens "Success!" with the product and price, Continue Shopping closes it and the page ("Cart, 1"), the sheet's Close does the same ("Cart, 2"); the cart is emptied |
| 10 Cart and checkout | the empty cart (Cart / Items You Won tabs, Start Shopping goes Home); Items You Won signed out asks to sign in; a line with title, variant, price, quantity and "Reserved till …", "Cart (1)"; Subtotal, the shipping note and "Checkout · $total"; no store credit panel signed out; + makes "Cart (2)" and doubles the subtotal, − goes back; the order note: Add, the character count, Done saves, Edit changes it; Checkout opens Shopify's checkout in the app behind a secure bar with the cart's total, Close returns with the cart and note intact; the cart survives a restart; removing the line empties it |
| 11 Search | the start page: the field, Shop by category pills, Recommended for you with prices; a pill opens its collection (store's title and first product); a recommended card opens its product; a term shows "Showing Results for …" and "found N items" with the expected product, which opens and comes back to the same results; sort (Recommended chosen first, Price: Low to High remembered); in-stock filter chip and its removal; one per row; a no-match term shows the no-results message; Clear search returns to the start page |
| 12 Favorites | the empty state and Explore Products; a Home card's star adds the store's first Featured product ("1 saved", selected star); the product page's star adds another ("2 saved"); a saved card opens its page with the star on; favourites survive a restart; unstarring both brings the empty state back |
| 13 Waitlist tab | signed out with nothing joined: the empty state under the store header, no Filter; Explore Products goes Home |
| 14 Account, signed out | My Account, back, "You are not signed in." with Sign In, the Account / Settings / Links rows; Sign In opens Shopify's sign-in page and cancels; Order History and Store Credit ask to sign in; App Policy, Contact Us, Shipping and Returns each open the store's page in the in-app browser (checked by its title), which closes back to Account; the version row; no Logout |
| 15 Settings and notifications | the bell's notification history (rows with their age, scrolled) or its empty state; Notifications settings (General and its explanation); Accessibility's Dynamic Font Size turns on (checked), survives a restart, turns off |
| 16 Live tab | the store header; a show on air (conditional): its card opens the Live screen and Close live stream returns; the recordings: heading, cards with age and views, scrolling, pull to refresh, a card opens Replay and Close returns; the empty state when there are no shows (conditional) |
| 17 Replay and bubble | from Home's rail: the video (its test id), Close, Mute, mini player, cart; by link: the title; Mute/Unmute; a tap on the video pauses it, as a clips reel, and shows the controls: Play, forward and back, the seek bar, Play plays again; the product on screen (Buy, Share); Shop this show lists the show's products with the one ON SCREEN; the mini player shrinks into a bubble that follows the shopper to the Shop tab, opens the recording again, and closes from its × |
| 18 Deep links | while running: `products/<handle>`, `collections/<handle>`, `live`, `replays/<id>`, `live-selling/<ended show>` (its recording), `search?query=`, `cart`, `account`, `store-credit` (signed out), `build-info` (tile-updater's debug panel over the screen, ✕ closes it), a product that doesn't exist ("Couldn't load this product", back goes Home), a path with no screen (the store's 404 in the in-app browser, closed back to the app); and a cold start from a link (opens the product, not Home) |
| 19 Place an order *(orders)* | adds one item, fills Shopify's checkout (email, address, the state menu, the Bogus Gateway card in its separate frames) and pays; the app's Order Confirmed screen ("Thank you for your order!", the emailed confirmation; a guest's order number can't be read back), Continue Shopping goes Home with an empty cart |
| 20 Signed in *(signedIn)* | Account with Welcome, Edit Profile (the sheet opens and closes) and Logout; Order History and Store Credit without the sign-in prompt; Items You Won; joining the waitlist for a sold-out size opens the Waitlist tab with the product, removed again; Logout with its confirmation. Needs password sign-in or a hand sign-in first (see the flow's header). **Run only up to sign-in** (2026-10-14): the app offers Shopify web sign-in, so it stops there with that explanation; no test customer was available |
| 90 Known issue *(knownIssue)* | Proceed to Checkout from the variant page's Success sheet should open the checkout; today it doesn't (see "App issues found") |

### Shared subflows

| File | Does |
|---|---|
| `launch-fresh.yaml` | fresh launch (data and keychain wiped, notifications allowed), waits for Home's products |
| `relaunch.yaml` | closes and reopens the app keeping its data, waits for Home |
| `dismiss-system-alerts.yaml` | answers iOS's push permission alert and "Open in …?" when they show |
| `open-link.yaml` | `openLink` to `${SCHEME}://${LINK}` and the "Open in …?" answer |
| `open-product.yaml` / `open-collection.yaml` | by link, waiting for the title (and the store's first product) |
| `open-tab.yaml` / `open-home-tab.yaml` | a bottom tab / a Home top tab (the strip swiped to the right end), checked selected and showing its collection |
| `open-shop-card.yaml` | a Shop card or circle → its collection page → back |
| `open-account-link.yaml` | an Account Links row → the store's page in the in-app browser → closed |
| `pause-replay.yaml` | pauses the Replay recording with a tap on the video (`replay-video`), which shows the controls, and checks their Play |
| `close-system-screen.yaml` | closes a screen of the phone's own (`SYSTEM_SCREEN`: `share-sheet`, `video-player`, `browser-tab`, `sign-in-browser`): Back on Android; on iOS the share sheet's ×, a swipe down, Done, Cancel. The only file with a platform difference |
| `fill-checkout-field.yaml` | types into a plain field of Shopify's checkout |
| `empty-cart.yaml` | removes every cart line (gives the Cart Hold reservations back) |
| `wait.yaml` | a fixed pause (`PAUSE_MS`) |
| `scripts/collection-product.js` | asks the Storefront API what a grid should show: the product at a position, under a sort and filters, and the collection's title |

## Env variables

Every value a flow depends on is an env default at the top of that flow: product handles and titles, prices,
sizes, the replay's id, the search words, the collections behind each tab and card. Override any with `-e`:
`maestro test -e PRODUCT_HANDLE=… -e PRODUCT_TITLE=… maestro/journeys/06-product-page.yaml`.

| Variable | Default | Used by |
|---|---|---|
| `APP_ID` | `com.clearsight.amore.v2` (the local test bundle) | every flow |
| `SCHEME` | `amorefashion` | links |
| `STORE_DOMAIN`, `STOREFRONT_TOKEN`, `STOREFRONT_API_VERSION` | the test store, its public Storefront token (app.json `extra.shopify`), `2026-07` | `scripts/collection-product.js` |
| `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD`, `ALREADY_SIGNED_IN`, `LOG_OUT_AT_END` | empty, `no`, `yes` | 20 |

The test store's products the flows use (checked 2026-10-14; change the env when the catalog changes):
`love-ribbed-trim-round-neck-sweater` (Black/Red × S–XL, $27.00 / $31.00, Black S and M sold out, 6 photos),
`plaid-pleated-athletic-skort-with-pockets` (one variant, $35.00, 50 in stock), `blue-owl-earrings-6` (the only
product with a video, 2 in stock), the recording `6accf48dd66dea28fa8f834e` ("Live show", 8 products, among them
`LOT #227 - Forever Link Faux Leather Embroidered Boots`: size 6 $175.00, size 8 $80.00).

**Why `${KEY || "default"}`:** in Maestro 2.10.0 a flow's own `env` wins over `-e`, so a plain `KEY: value` could
never be overridden. Every default is written `KEY: ${KEY || "value"}` (quoted in YAML when the value has
` #` or `: `). A subflow's env stays in that subflow, but a flow's env is visible to the scripts it runs, which is
why the lookup script's inputs are all named `LOOKUP_…`.

## Writing more flows: what this app and Maestro need

- **Words are matched as regular expressions, whole and in any case.** Escape `$ ( ) + . ?` (`'\$27\.00'`,
  `'Cart \(1\)'`); "SORT" also matches the "Sort" button, so a sheet is told by its close button ("Close sort",
  "Close filters").
- **Most controls have accessibility labels** worth reading with `maestro hierarchy`: chips read
  "Size S, Waitlist", cart lines read "<title>, Size <variant>, $price, Quantity n, Reserved till …", the tab bar
  "Home tab". Selected state is `selected: true`; switches are `checked: true`, tapped with
  `rightOf: "<their label>"`.
- **A sheet's or dialog's dimmed backdrop is no button** (amore-v2, every sheet since 2026-10-20): `text: "Close"`
  (or "Cancel", "Close filters", …) finds the sheet's own button only, on both phones, where Android used to
  find the backdrop too. A tap on the backdrop still closes the sheet: tap it by its test id
  (`filter-sheet-backdrop`, `sort-sheet-backdrop`, `shop-sheet-backdrop`, `sheet-page-backdrop`, …) if a flow
  needs it.
- **Product grid cards' prices aren't in their labels** (only the title): check prices on the product page or
  in the cart.
- **Every tap caps Maestro's wait for a still screen** (`waitToSettleTimeoutMs: 3000`). A playing video or a
  spinner never settles; uncapped, Maestro 2.10.0 kept asking "is the screen still?" for 20 minutes until XCTest
  killed its driver, and every flow after it failed. Write new taps the same way.
- **A tap on the Replay video pauses and plays it, as a clips reel** (amore-v2, 2026-10-20, Head of Engineering),
  and shows the controls for 4 s; they hide 4 s after the last touch, playing or paused. Pause with
  `shared/pause-replay.yaml` (a tap on `id: replay-video`, then the controls' `replay-play-pause-button` reads
  "Play"), then use the controls by id (each tap keeps them up). Over the playing video the screen never settles
  (the times change every half second), and on Android Maestro waits for it before every tap on an element:
  4.5–6 s from one tap to the next, longer than the controls stay, so never tap a control while it plays;
  paused, the screen is still and taps by id are quick. Until 2026-10-20 a tap only showed the controls and the
  suite tapped Pause by its place on the screen (`point: "50%,72%"`). Paused, the video shows a play mark in its
  middle (`replay-play-badge`, the reel's), not one of the app's words: check the controls' Play instead.
- **The seek bar's words** are "Playback position" on iOS and "Playback position, 0:20 of 45:00" on Android
  (the value read after the name): match `Playback position.*`.
- **No `when: platform` in a journey.** Check the app's words and test ids (`id:`), which are the same on both
  phones; a phone's own screen is checked only for being there and gone (a word of the app's gone, the shared link
  on the share sheet), and closed with `shared/close-system-screen.yaml`. A new kind of system screen gets a
  `SYSTEM_SCREEN` value there. `hideKeyboard` only while the keyboard is up: with it down, Android's presses Back
  and leaves the screen (Enter on a search field already closes it on both).
- **Shopify's checkout card fields** are frames of their own; one element of each is a tall box whose centre
  lies on the next field, so `index: 0` taps the wrong field. Tap them by neighbours (`above:` / `below:`), close
  the keyboard with its Done (`hideKeyboard` scrolls the page to the top), and scroll with
  `visibilityPercentage: 30`.
- **Search forgives typos:** a made-up word can still find products; use a word with no results on the store.
  Letters alone aren't safe: on 2026-10-20 "nonexistentproductzzz" found two dresses on most asks (not all) and
  "xyzzy" four; letters mixed with digits ("zzzz9999zzzz") found nothing on every ask. Ask the Storefront API
  `search` a few times before choosing one.
- **The filter sheet's rows are the store's facets**, which arrive with the products from the network: wait for
  "Show In Stock Only" before tapping it, and give a chip's words time to arrive after Apply Filters.
- **Permission alerts:** `launchApp`'s `permissions` makes Maestro answer them itself, sometimes between a
  `when: visible` check and the tap, so those taps are `optional`.
- **`openLink` works on a simulator only** (on a physical iPhone use `devicectl … --payload-url`,
  docs/00-platform-context.md).

## Build, install, run (Android)

First run 2026-10-20 on a Pixel 8 emulator (AVD `P8`, Android 16, 1080×2400). The same flows, the same commands.

1. **A frozen copy with the test package.** amore-v2's `app.json` is the store app (`com.amorefashion.app`,
   channel `production`); the test build changes that in the copy only:
   ```bash
   git worktree add --detach ../amore-v2-e2e HEAD && cp -cR node_modules ../amore-v2-e2e/
   cd ../amore-v2-e2e
   # app.json, in the copy: expo.android.package "com.clearsight.amore.v2", and the @tiledev/tile-updater
   # plugin's channel "dev" (no bundle on dev: the build keeps its own JS)
   TILE_PUSH_APP_ID=ed7b925eae1a0a72d76fb0ed npx expo prebuild --platform android --no-install
   cd android && ANDROID_HOME=$HOME/Library/Android/sdk SENTRY_DISABLE_AUTO_UPLOAD=true \
     TILE_PUSH_APP_ID=ed7b925eae1a0a72d76fb0ed ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
   ```
   `TILE_PUSH_APP_ID` is for the updater plugin's fingerprint check. The APK is
   `android/app/build/outputs/apk/release/app-release.apk` (signed with the debug key).
2. **The emulator:** `emulator -avd P8 -no-snapshot-save &`, `adb wait-for-device`, then
   `adb install -r android/app/build/outputs/apk/release/app-release.apk`.
3. **No other app may claim `amorefashion://`** (or `shop.68978180411.app://`): with the store Amore app
   (`com.amorefashion.app`) installed too, every link opens Android's "Open with" chooser (two rows, both "Amore
   Fashion") and every flow that opens a link stops there. Disable it for the run and enable it after:
   `adb shell pm disable-user --user 0 com.amorefashion.app` … `adb shell pm enable com.amorefashion.app`.
4. **Run:** `maestro --device emulator-5554 test --include-tags smoke,full maestro/` (about 20 min).

Results 2026-10-20 (amore-v2 b25c42a, Release builds): iOS 18 of 18; Android 15 of 18, 07 and 14 stopped by the
Chrome caveat below and 17 by the Replay controls' timing, since fixed (the Pause tap by place, and the seek
bar's words) and passing alone on both; 14's Account links, run without its sign-in step, pass on Android.
Again 2026-10-20 after a tap on the Replay video became pause and play and every sheet's backdrop stopped being a
button (amore-v2 branch `eng928/replay-tap-and-backdrops`, 7e14db0, Release builds): 17 with `shared/pause-replay.yaml`, 16 (the video's
new words) and the journeys that open a changed sheet (03, 05, 07, 09, 10, 11, 14) pass on iOS, 9 of 9; on Android the full
default suite is 16 of 18 (about 21 min), 07 and 14 stopped by the Chrome caveat below. On Android the tap on
`replay-video` took 6.6 s (Maestro waiting for the playing video to settle), then every control by id under 2 s.

**Known caveat: Chrome signed in to the store blocks 07 and 14.** Sign-in opens Shopify's page in a Chrome custom
tab; a Chrome that has signed in to the store's customer accounts before finishes sign-in at once, without the
page, so 07 and 14 ("Sign in or create an account") find the app signed in instead. The `P8` emulator's Chrome is
signed in (2026-10-20), and its Chrome stays as it is (Head of Engineering): don't clear it. A clean emulator avoids it: one kept for
these runs only, whose Chrome has never signed in to the store, e.g. `avdmanager create avd -n Amore-E2E -d pixel_8
-k "system-images;android-36;google_apis_playstore_ps16k;arm64-v8a"` (P8's image), Chrome opened once to pass its
first-run screens and never signed in; `emulator -avd Amore-E2E -wipe-data` brings it back to that state.

## Known limits

- **The app update screen** (`AppUpdateScreen`) shows only while a real over-the-air update downloads; a flow can't
  cause one, so it isn't covered.
- **Push:** the Notifications screen's General switch doesn't turn on in this build (the test bundle has no push
  entitlement: the repo README); 15 checks the screen, not the switch. No push is sent or opened.
- **Signed-in journeys** need a test customer and password sign-in (the default Shopify sign-in emails a
  one-time code); 20 has run only up to its sign-in step.
- **A show on air** can't be scheduled from a test: 01 and 16 check the live card, banner and Live screen only
  when a show happens to be on air (the Live screen's own controls aren't covered).
- **Card Quick Add** is off in the Live Layer (Common Buttons); 09 checks it only when it's on, and covers the
  variant page through a show's products.
- **The rewards bubble** isn't drawn: `extra.brand.rewardsUrl` is empty.
- **Pinch to zoom** isn't possible in Maestro; zoom is the full-screen gallery's.
- **Collection blocks:** the Collection page has none today (bar, sort/filter and grid only).
- **Cart Hold:** adding reserves stock for a few minutes; flows remove their lines so it goes back at once.
- **Maestro's iOS driver can stall or die when the Mac is short of memory** (2026-10-14, swap nearly full): once
  its status-bar read hung 27 minutes before it went through; twice a call hung until XCTest killed the driver,
  and every flow after it failed within seconds (a dead driver isn't restarted); once the driver didn't start
  at all. Stopping the run brought the load from 44 to 7 in three minutes, so the run itself tips such a Mac
  over. What worked: reboot the simulator (`xcrun simctl shutdown <udid> && xcrun simctl boot <udid>`, then the
  status bar override again), stop any leftover `xcodebuild test-without-building`, and run with
  `MAESTRO_OPTS=-Xmx768m MAESTRO_DRIVER_STARTUP_TIMEOUT=240000` (Maestro's JVM kept small, more time for the
  driver to start).
- **Live data:** product titles, prices, stock and recordings are the test store's and the live-selling
  feed's today; a catalog change means changing the env defaults (the grid checks ask the store instead).

## App issues found (2026-10-14, Release builds of 12d3e21 and cd7e435 on an iOS 18.6 simulator)

- **Proceed to Checkout on the variant page's "Success!" sheet does nothing visible**: the sheet closes, the
  variant page stays, no checkout opens (journeys/90; seen on both builds, every time). Likely cause, from reading
  the code (not confirmed): `checkoutRoutes`' `onReady` navigates to Checkout and the page's `then` calls
  `nav.goBack()` on the same tick (`src/screens/VariantSelector`, `close = () => nav.goBack()`); React Navigation's
  stack router would drop the page and keep Checkout, so the native stack (a `containedTransparentModal` popped
  while a card is pushed) seems not to follow. The Cart's own Checkout works (10).
- **The in-stock filter chip can read `{"available":true}`** (CollectionHeader01, and the same helper in
  SearchResultsHeader01 and WaitlistHeader01: `GridToolbar.tsx`, `wordsOfInput`). A chip takes its words from the
  store's facets; while they aren't there (the filtered page still loading: once for over 16 s on 2026-10-14, cd7e435) it
  falls back to the filter's own input, and `wordsOfInput` reads a string or a `{…, value}` but not a boolean, so
  the availability filter shows as raw JSON. It could use the sheet's own "In stock" words. 03, 05 and 11 wait
  up to 45 s for the facet's label.
- **ProductMediaSlider01's Fullscreen video has no close button** (the system player without its controls, seen on
  12d3e21); only a swipe down leaves it.
- **ProductGrid01 cards' accessibility label is the title only** (`index.tsx`, the title-and-price Pressable's
  `accessibilityLabel={product.title}`): the price and compare-at price under it are hidden from VoiceOver and
  from tests, so no flow can check a card's price (ProductRecommendations01's cards do include it).
