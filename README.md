# Amore v2

**A plain copy of amber-v2 (`JOB2/amber-v2`) running on Amore's store**, made 2026-10-05 (Head of Engineering) to test every path end to end on a test store and to prove amber-v2's code runs another store. It shares no history with amber-v2: a fix made there must be copied here by hand.

What differs from amber-v2:
- **Store and services:** Shopify `skandi-apparel.myshopify.com` (a **test store**: Cart Hold claims, test customers and real orders through the Bogus Gateway are all allowed), its Customer Account client, Apptile app `c6a46a39…`, live-selling company `cafaed78a1`, OneSignal and Segment, all in `app.json` `extra`.
- **Tile app:** `ed7b925eae1a0a72d76fb0ed` (the "UI Kit Amore" app), in `tile.json`.
- **Look:** Amore's colours, fonts, wordmark, icon and splash.
- **Home's tabs:** old Amore's six (Featured, Most Popular, Sale, Activewear, Tops, Shoes & More); see `docs/ARCHITECTURE.md` "Home today".
- **App links:** none (decided 2026-10-08): the store's https links open in the browser. Its website domain is `extra.shopify.webDomains`. **Every app made from this one decides and sets up its own** for its production domain: `docs/00-platform-context.md`, "App links: set up per app" (`npm run check:app-links` checks the setup).

The rest of the docs describe amber-v2 and still say Amber; read "Amber" as "this app" unless a section names Amber's store or client.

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
  core/providers/      the app contract (`@/core/providers`): ThemeProvider/, LiveLayerProvider, AnalyticsProvider, ErrorBoundaryProvider
  core/analytics/      events, install identity
  core/services/       live now + replays, notification unread count
  components/modules/  tiles (Home's 8 tiles)
  config/              typed runtime config imported from app.json, inline wordmark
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
