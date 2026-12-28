# Amore v2

**Amore's app on Tile, and the base every next Tile Shopify app is copied from** (decided 2026-10-13, Head of Engineering). It runs on Amore's test store, so every path can be tested end to end.

What is Amore's own (a next app changes these):
- **Store and services:** Shopify `skandi-apparel.myshopify.com` (a **test store**: Cart Hold claims, test customers and real orders through the Bogus Gateway are all allowed), its Customer Account client, Apptile app `c6a46a39…`, live-selling company `cafaed78a1`, OneSignal and Segment, the tag on its Sentry crashes (`extra.sentry.appTag`, `amorefashion`) and where its store credit comes from (`extra.storeCredit`: Tile Credit; leave it out for none), all in `app.json` `extra`.
- **Apptile app users:** `extra.apptile.appId` must be the store's own Apptile app, and Apptile must hold the store's Shopify Admin credentials with `write_customers` for it: every signed-in shopper is registered with it and tagged `APPTILE_MOBILE_APP_USER` in the Shopify admin (`docs/ARCHITECTURE.md` §8.1, "Apptile app users"). Amore's `c6a46a39…` is old Amore's production app, not the test store's, so no tag appears on the test store.
- **Tile app:** `ed7b925eae1a0a72d76fb0ed` (the "UI Kit Amore" app), in `tile.json`.
- **Look:** Amore's icon and splash (`assets/`, app.json). Its colours are in its Live Layer (`live-layer/store-content.json`, published from there) over the base's neutral theme; its logo is `brand.logo` there too: the brown "Amore" lettering in Alegreya as an inline picture, 145 wide (published to dev and prod 2026-12-15 with `tile ll set`; the dashboard has no logo uploader any more, and the store app reads the same key). The update screen shows the splash in app.json's own colour (the `expo-splash-screen` plugin's `backgroundColor`), so a next app's splash needs nothing more.
- **Its Live Layer** (2026-10-19): every value a PM can set (each tab's collection, the Shop and Search lists, every tile's words and look, the pre-order words "Preauthorize Now" and "Pre-Authorized at {amount}", the announcement, the theme colours) is Amore's published Live Layer, kept in `live-layer/store-content.json`. The code holds none of it. **Publish it to prod before any build or update from this code** (TASKS, "Publish and ship").
- **Home's tabs:** old Amore's six (Featured, Most Popular, Sale, Activewear, Tops, Shoes & More), in code; see `docs/ARCHITECTURE.md` "Home today".
- **App links:** none (decided 2026-10-08): the store's https links open in the browser. Its website domain is `extra.shopify.webDomains`. **Every app made from this one decides and sets up its own** for its production domain: `docs/00-platform-context.md`, "App links: set up per app" (`npm run check:app-links` checks the setup).

## Making a store's app from this one

A store's app is a copy of this repository (with its history, to merge the base's changes later). It changes only the files in `docs/ARCHITECTURE.md` §1.1; everything a PM can set is its own Live Layer. In order:
1. **Identity and services:** `app.json` (name, slug, schemes, bundle ids, splash colour, `extra`: its store, Customer Account client, services and policy pages), `tile.json` (its own Tile app id, never Amore's), `assets/`. App links per `docs/00-platform-context.md`, "App links: set up per app".
   - **The App Tracking Transparency question's words**, with its own name: `ios.infoPlist.NSUserTrackingUsageDescription` in `app.json`, "<its app name> would like to use your app and web activity in order to improve your experience and grow our community." (Amore's says "Amore Fashion …"). iOS shows it under the question at first launch, before the push prompt (`docs/ARCHITECTURE.md` §8.2), and App Review reads it: a store that leaves Amore's name there ships Amore's name.
2. **Home's tabs**, if they differ: `src/navigation/index.tsx` (`HomeTopTabs`), a screen per tab (`src/screens/<Tab>/index.tsx`), `HOME_TABS` in `scripts/gen-live-layer-schema.mjs` and the tab screens' instance rows in `live-layer/instances.json`, then `npm run schema`. Any other tile it adds, forks or drops on a screen is a row in that file too (`docs/ARCHITECTURE.md` §1.1).
3. **Its Live Layer, dev first**, in the dashboard: each Home tab's collection, the Shop and Search lists, the words and look of each page's tiles (with nothing published a tile shows its own neutral defaults and the screen's neutral words, and a list left empty shows a dashed placeholder in the preview, which reads dev, and nothing in a store build: TASKS, "Neutral base"); in the Theme panel its logo (a hosted picture) and its primary and accent colours, and its other four theme colours (`app.theme.colors`) in the dashboard's Theme UI, not the Settings panel (2026-10-22); in the Settings panel its Common Buttons. Or write them in `live-layer/store-content.json` and publish it with `scripts/live-layer-publish.mjs` (a dry run without `--yes`; `docs/00-platform-context.md`, "Moving a screen's defaults").
4. **Check it in the preview** (`tile preview --web`, which reads dev): every tab, Shop, Search, a product, the cart, Account.
5. **The same values to prod** (the publish script with `--env prod`, which needs the `live_layer:publish:prod` scope). While a build is in App Store review: `settings.auth.method` = `password` (§7.7).
6. **`npm run live-layer:snapshot`, then `npm run live-layer:launch-check`**: no warnings (it checks the prod copy for the logo, the primary colour and every catalogue field). Commit the snapshot, then build or deploy.

On a phone, test builds install as `com.clearsight.amore.v2` (Clearsight team), next to the UI Kit Amore build (`com.amorefashion.app`). `app.json` keeps `com.amorefashion.app`.

**After every `expo prebuild`, re-apply the test signing** (prebuild writes the real bundle back): set every `PRODUCT_BUNDLE_IDENTIFIER` to `com.clearsight.amore.v2` (and `…OneSignalNotificationServiceExtension`; prebuild may write the app's id in quotes), empty both `.entitlements` files (the test bundle has no Push or App Group), and set `CFBundleDisplayName` to "Amore v2". Then `pod install` and build. Push can't be tested on this bundle (see TASKS).

**Live native setup (2026-10-05, Head of Engineering):** `@tiledev/sdk-apptile-live-selling-native` 0.1.0 is a direct dependency (a nested copy can't be resolved as a config plugin) with its plugin in `app.json` (the `audio` background mode for system picture-in-picture, Amore's camera/microphone wording, Android capture permissions off: no Cohost), `expo-video` with `supportsPictureInPicture`, and `expo-keep-awake` as a direct dependency. All in the 2026-10-05 build.

## Run

```bash
npm install
tile preview --web   # the Tile preview (renders on every save)
tile check           # does it compile
npm run typecheck
```

The OTA channel in `app.json` (the `@tiledev/tile-updater` plugin) is the one environment switch: `production` reads the prod Live Layer, anything else reads dev. Store builds ship `production`.

## Layout

```
App.tsx                the provider tree + OTA wrap
app.json               the only config: native identity, plugins, and the store's runtime data under `extra`
                       (only the Tile app id differs from prod)
tile.json              Tile app id for tile-cli
plugins/               local Expo config plugins
src/
  core/                subfolders only (docs/ARCHITECTURE.md §4):
    providers/         the app contract (`@/core/providers`) and the app's own providers
    overlays/          drawn over every screen: the bubbles, the update screen, the debug panel
    services/          SDK clients and background jobs: cart hold, cart sync, store links
    hooks/ utils/ analytics/ layout/
  components/modules/  tiles (Home's 8 tiles)
  config/              typed runtime config imported from app.json
  navigation/          static React Navigation (default export), tabs, TabBar, linking, navigationRef
  screens/             HomeLayout (pinned header, floating banner + rewards), Home + 6 collection tabs, Placeholder
live-layer.schema.json PM fields: app settings + per-tile Basic/Settings/Style groups — generated: `npm run schema` (`schema:check` in CI)
scripts/               gen-live-layer-schema.mjs, upload-ota-sourcemaps.mjs (`npm run ota:deploy`)
```

## Provider order

```
TileUpdater.wrap                  OTA
  GestureHandlerRootView
    SafeAreaProvider
      ErrorBoundary
        LiveLayerProvider         remote config, one taxonomy file, 45 s foreground poll
          ThemeProvider           code tokens ⊕ Live Layer brand theme
            AnalyticsProvider     prod store builds on device only
              ShopifyProvider     @tiledev/sdk-shopify, AsyncStorage
                AppNavigator
```
