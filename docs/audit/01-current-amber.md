# 01 — Current Amber Marie & Company app: parity audit

> Source audited: `/Users/manasluthra/Work/JOB2/amber` (live production app, read-only). All paths below are relative to that folder unless noted.
> Audit date: 2026-09-25. Store version 6.1.1 (iOS build 601, Android versionCode 3). No secret values appear in this document; for credentials only the key NAME and its file:line are given.
> Purpose: this is the parity checklist for the Tile rebuild in `amber-v2`. The goal is the same design and every screen, with new internals.

## Executive summary

- **What it is.** An Expo 54 / RN 0.81 storefront (New Architecture, Hermes) for Amber Marie & Company.
  - **Commerce:** Shopify Storefront through `@apptile/sdk-shopify`, and Shopify new customer accounts (OAuth + PKCE).
  - **Live selling:** a full Apptile stack on Zego RTC, covering live rooms, auctions, giveaways, polls, co-hosting, replays and a custom native picture-in-picture module.
  - **Other features:** Cart Hold (stock reservations), Cart Assist (a shared cart across devices), push through OneSignal, and analytics (Apptile events-api + Segment + a OneSignal automations leg).
  - **Diagnostics and delivery:** LogRocket session replay, and Tile Push OTA with a fingerprint strategy.
- **Size.** About 45k lines. There are 30 routes: 23 real screens (2 of them deep-link only), 6 stubs and 1 redirect. There are 69 real tiles and 25 empty placeholder tile folders. Five files exceed 800 lines.
- **The biggest rebuild risks** are §8.1 (it is not Tile-shaped) and the must-migrate storage keys (§6).
- **Parity traps.** Some behaviours are bugs today, but users see them, so each needs a product call: §8.2 and §8.10.
- **Live Layer** (§7):
  - 271 screen-scoped keys, and only 1 of them is declared in the schema.
  - Production reads the **`dev`** Live Layer env from `cdn-demo.tile.dev`.
  - No polling, persistence or validation. The theme is not driven by the Live Layer.
- **Must-keep contracts for continuity:**
  - analytics wire names and payloads (§4.7)
  - `CART_SOURCE_NAME` (app-only discounts)
  - the storage keys in §6
  - the bundle ids and URL schemes (§1.4)
  - the `shop.<shopId>.app://callback` OAuth redirect
  - the OneSignal app group
  - room message wire names, misspellings included (§4.6.6)

## How to read this

- `file:line` references point into the prod repo.
- **LL** = Live Layer (`useLiveLayer`). **Tile** = a reusable component in `src/components/modules/*` (the "01/02" suffix names come from the Tile blueprint).
- The codebase describes itself as a port of a "freckledstaging" / "k-marie" blueprint, which in turn was ported from an older Apptile "engine" app. Many comments say "the source app" or "the engine". Treat those comments as history, not as a spec. Several are stale (listed in §8).
- Size: 290 files in `src/`, about 45k lines of TS/TSX/JS/Swift/Kotlin/JSON in total (`wc -l`). Of that, about 2.9k lines are base64 image blobs in `src/theme/auction*.ts`.

---

## 1. Stack & entry

### 1.1 Runtime / toolchain

| Item | Value | Where |
|---|---|---|
| Expo SDK | `expo ~54.0.37` | package.json:38 |
| React Native | `0.81.5`, New Architecture on | package.json:57, app.config.js:68, ios/Podfile.properties.json (`newArchEnabled: true`) |
| React | `19.1.0` (+ `react-dom 19.1.0` for web) | package.json:55-56 |
| JS engine | Hermes | ios/Podfile.properties.json (`expo.jsEngine: hermes`), tile-push.config.ts:13 |
| Node | 22 | .nvmrc:1 |
| TypeScript | `~5.9.2`, `strict: true`, aliases `@/*` → `src/*`, `@modules/*` → `modules/*`, plus a path alias for `expo-keep-awake` into `node_modules/expo/node_modules` | package.json:81, tsconfig.json:1-27 |
| Babel | `babel-preset-expo`, `module-resolver` (same aliases), `react-native-reanimated/plugin` | babel.config.js:1-19 |
| Entry | `"main": "node_modules/expo/AppEntry.js"`, so the root `App.tsx` default export is the app | package.json:4, App.tsx:219-223 |
| Package name | `tile-storefront` (generic, not branded) | package.json:2 |
| Lint | `eslint-config-expo/flat`, ignores `dist/*` | eslint.config.js:1-10 |
| Tests | `jest` + `jest-expo` preset are configured, but there are **zero test files** in the repo | package.json:12-16 |
| Web | `react-native-web ~0.21`, Metro bundler, `output: "single"` (SPA) | package.json:64, app.config.js:137 |

### 1.2 Dependencies (grouped)

Direct-import counts come from grepping `src/`, `App.tsx` and `modules/`. "0 imports" means the package is only a plugin, a peer, or unused.

**Expo / RN core**

| Package | Version | Used for / notes |
|---|---|---|
| expo | ~54.0.37 | runtime |
| react-native | 0.81.5 | — |
| react, react-dom | 19.1.0 | — |
| react-native-web | ~0.21.0 | web build (Tile preview) |
| @expo/metro-runtime | ~6.1.2 | web runtime (0 imports) |
| @expo/vector-icons | ^15.0.3 | **Ionicons** is used everywhere for icons. Its `.ttf` fonts ship in the OTA bundle (`.hot-updater/output/upload-artifacts/*.ttf`) |
| expo-application | ~7.0.8 | device id and native version (`src/core/services/deviceId.ts`, `src/core/analytics/installId.ts`) |
| expo-constants | ~18.0.14 | `extra.tile` env bridge (`src/config/appConfigFile.ts:241`) |
| expo-crypto | ~15.0.9 | random ids / PKCE (3 files) |
| expo-font | ~14.0.12 | config plugin only. No `useFonts` call anywhere (system fonts only) |
| expo-linear-gradient | ~15.0.8 | 5 live/auction tiles |
| expo-linking | ~8.0.12 | 1 import |
| expo-notifications | ~0.32.17 | **permission reads/requests only**. Its FCM service is removed on Android (plugins/withoutExpoNotificationsFcm.js) |
| expo-secure-store | ~15.0.8 | customer tokens (`src/core/services/customerAccountSession.ts`). Web stub: `src/shims/secureStore.web.ts` |
| expo-splash-screen | ~31.0.13 | config plugin only (app.config.js:163-196). No `preventAutoHideAsync` |
| expo-status-bar | ~3.0.9 | `src/theme/systemBars.tsx` |
| expo-system-ui | ~6.0.9 | 0 imports |
| expo-video | ~3.0.16 | PDP product video + replay player |
| expo-web-browser | ~15.0.11 | 0 direct imports (peer of expo-auth-session) |
| expo-build-properties | ~1.0.10 | Android `minSdkVersion 25` for LogRocket (app.config.js:223) |
| expo-keep-awake | (vendored from expo's own node_modules) | aliased in metro.config.js:46-49 and tsconfig.json:13-15. Deliberately NOT in package.json so the native fingerprint stays the same |
| react-native-gesture-handler | ~2.28.0 | root `GestureHandlerRootView` (App.tsx:62) |
| react-native-reanimated | ~4.1.1 | animations |
| react-native-worklets | 0.5.1 | reanimated 4 peer |
| react-native-worklets-core | ^1.6.2 (1.6.3) | **0 imports**, but it is a native module in the fingerprint |
| react-native-safe-area-context | ~5.6.0 | `SafeAreaProvider` (App.tsx:63) |
| react-native-screens | ~4.16.0 | native-stack |
| react-native-svg | 15.12.1 | 1 import |
| react-native-webview | 13.15.0 | Checkout (2 files) |
| @react-native-async-storage/async-storage | 2.2.0 | all non-secret persistence (§6) |
| @react-native-masked-view/masked-view | 0.3.2 | **0 imports** (native module in the fingerprint) |
| hls.js | ^1.6.17 | web-only HLS playback (`src/components/live/useHlsSource.web.ts`) |

**Navigation**

| Package | Version | Notes |
|---|---|---|
| @react-navigation/native | ^7.1.6 (7.3.15 installed in its own folder) | static API, `createStaticNavigation` |
| @react-navigation/native-stack | ^7.3.10 | root stack |
| @react-navigation/bottom-tabs | ^7.3.10 | 5 tabs with a custom tab bar |
| @react-navigation/elements | ^2.9.37 | 0 direct imports |

**@tiledev / @apptile (Tile platform)**

| Package | Declared | Installed | Role |
|---|---|---|---|
| @apptile/sdk-shopify | `npm:@tiledev/sdk-shopify@0.4.1` (npm alias) | 0.4.1 | Storefront client + `ShopifyProvider`, `useCart`, `useWishlist`, `useCustomer`, `useCheckout`, `useCollectionProducts`, `useTileCredit`, alerts. Persists cart id, customer token and wishlist (§6) |
| @apptile/types | ^0.2.0 | 0.2.0 | prop type vocabulary: `TText`, `TColor`, `TTypography`, `TSpacing`, `TBorder`, `TList`, `TNumber`, `TBoolean`, `TUrl`, `TEnum` |
| @apptile/tile-push-react-native | ^0.2.0 | 0.2.1 | OTA: `TilePush.wrap` (App.tsx:219). Also a config plugin that injects the fingerprint from `fingerprint.json` |
| @apptile/tile-push-cli (dev) | ^0.1.0 | 0.1.0 | `tilePushStorage` / `tilePushDatabase` for hot-updater (tile-push.config.ts:7) |
| @tiledev/sdk-analytics-core | ^0.2.1 | 0.2.1 | `DefaultEvents`, `AnalyticsAdapter` type |
| @tiledev/sdk-analytics-apptile | ^0.4.2 | 0.4.2 | Apptile events-api leg + Segment leg |
| @tiledev/sdk-apptile-cart-hold | ^0.3.0 | 0.3.0 | cart-hold guard (reservation claim/release) |
| @tiledev/sdk-tile-notification | ^0.1.0 | 0.1.0 | OneSignal wrapper (`onesignal`, provider) |

**Third-party integrations**

| Package | Version | Role |
|---|---|---|
| react-native-onesignal | ^5.5.3 (5.5.6) | push delivery |
| onesignal-expo-plugin (dev) | ^2.7.1 | notification service extension, APNs mode |
| @segment/analytics-react-native | ^2.24.0 | Segment leg. It is **active**: `analytics.segmentWriteKey` is set in app.config.json:135, even though comments at src/core/providers/AnalyticsProvider.tsx:70-72 and src/config/constants.ts:78 say it is blank |
| @segment/sovran-react-native | ^1.1.4 | Segment storage peer |
| @logrocket/react-native | ^3.10.1 (3.10.2) | session replay |
| zego-express-engine-reactnative | ^3.22.0 | live video (Zego RTC). Web stub: `src/shims/zegoExpressEngine.web.tsx` |
| @hot-updater/react-native, @hot-updater/core | ^0.32.0 | OTA engine under Tile Push |
| @hot-updater/expo (dev) | ^0.32.0 | build plugin for hot-updater |
| expo-auth-session | ~7.0.11 | Shopify Customer Account OAuth + PKCE |

**Transitive native module worth knowing:** `react-native-get-random-values` 2.0.0 is autolinked (it appears in `fingerprint.json`) but is not in package.json.

**`overrides`** (package.json:83-108) pin about 20 expo-* packages to SDK-54 versions, including `expo-updates ~29.0.20`, `expo-device`, `expo-file-system`, `expo-keep-awake`, `expo-manifests`, `expo-asset`.

### 1.3 `App.tsx`: provider tree, outermost first

Module-scope side effects run before render:
1. `initLogRocket()`, App.tsx:195. A no-op in `__DEV__` or when `logRocket.appId` is blank (`src/core/services/logrocket.ts:24`).
2. `primeCartHold()`, App.tsx:202. Pre-fetches the cart-hold duration.
3. The import of `@/config/app` runs `assertConfigured()` (`src/config/app.ts:18`). It throws at boot on missing config.

Default export: `TilePush.wrap({ appId: APP_CONFIG_FILE.identity.tileAppId, apiUrl: 'https://ota.tile.dev', updateStrategy: 'fingerprint' })(React.memo(TileApp))`, App.tsx:219-223.

`BaseApp` (App.tsx:51-181):
- `useEffect(() => void restoreSession(), [])`, App.tsx:57-59. Restores the customer session at launch (`src/core/hooks/useAccount.ts`).

The tree:

```
GestureHandlerRootView (flex:1)                          App.tsx:62
└ SafeAreaProvider                                        :63
  └ ErrorBoundaryProvider                                 :64   src/core/providers/ErrorBoundaryProvider.tsx
    └ LiveLayerProvider endpoint/appId/env                :71   src/core/providers/LiveLayerProvider.tsx
      └ ThemeProvider                                     :76   renders null until the theme is read from AsyncStorage
        ├ AppStatusBar                                    :82   src/theme/systemBars.tsx (.web.tsx on web)
        ├ ForceUpdateHost                                 :93   src/core/providers/ForceUpdateHost.tsx (modal gate)
        └ PushOptInProvider                               :105  soft-ask modal; mounts TileNotificationProvider (OneSignal) after a yes
          └ I18nProvider                                  :106  (strings are never consumed; see §4)
            └ AnalyticsProvider                           :107  adapters, launch event, screen views
              └ ShopifyProvider                           :108
                    config=APP_CONFIG.shopify
                    storage=AsyncStorage
                    cartGuard = cartHold.enabled ? cartHoldGuard : undefined    :114
                    wishlistKeepDeleted                                          :118
                    onEvent = toast via EVENT_TOAST + publishShopifyEvent()      :119-128
                ├ AnalyticsBridge                         :153  cart/wishlist/auth → analytics (renders null)
                ├ CartSourceStamp                         :160  stamps the cart attribute source_name (renders null)
                └ LiveSessionProvider viewerName={null}   :161  one Zego room for the whole app
                  └ ReplayPipProvider                     :162  one expo-video player for the whole app
                    └ DemoLiveProvider                    :163  src/demo-live
                      ├ AppNavigator ref=navigationRef    :164
                      ├ LivePipBubble                     :165  floating in-app PiP for live
                      ├ ReplayPipBubble                   :166  floating in-app PiP for replay
                      └ ToastHost                         :167
```

`EVENT_TOAST` (App.tsx:42-49) maps only `cart:add` → "Added to cart", `wishlist:add` → "Added to favorites", `wishlist:remove` → "Removed from favorites", and `cart:buyerIdentity` → null. The SDK's `ShopifyEventType` union has 15 members (node_modules/@apptile/sdk-shopify/dist/react/ShopifyProvider.d.ts:133). So:
- `tsc --noEmit` fails here (TS2740, App.tsx:42).
- At runtime, `cart:update`, `cart:remove`, `cart:limitExceeded`, `cart:outOfStock`, `auth:*` and `checkout:*` produce **no toast**.
- The replacement copy table in `src/config/alerts.ts:23-46` (`SHOPIFY_ALERTS`) is never passed to the provider, so it is dead code.

### 1.4 `app.config.js`, `app.config.json`, `app.json`

**Which file is authoritative.** `app.config.js` exports `() => ({...})` and ignores the incoming `app.json` config (app.config.js:39). So `app.json` is **dead but still on disk**, and it disagrees with the real config: slug `ambermarieandcompany` vs `ambermarieandco`, version 6.1.0 vs 6.1.1, OneSignal `mode: development` vs `production`, and splash/adaptive icon files that do not exist (app.json:5,12,22,37-40). The header comment "There is no app.json" (app.config.js:4) is false.

`app.config.json` is the per-store data file. `app.config.js` maps it onto the Expo config. `src/config/appConfigFile.ts` is the typed JS-side reader, with env overrides at :248-282 and boot validation at :293-411.

| Setting | Value | Where |
|---|---|---|
| Display name | "Amber Marie & Company" | app.config.json:14 → app.config.js:40 |
| Slug | `ambermarieandco` | app.config.json:15 |
| Version | 6.1.1 | app.config.json:16 |
| iOS buildNumber | "601" | app.config.json:28 → app.config.js:98 |
| Android versionCode | 3 | app.config.json:30 → app.config.js:123 |
| QA ref number | "0.0.1" (shown on Account and BuildInfo) | app.config.json:18 |
| **iOS bundle id** | `com.csambermarieandco.csambermarieandcoIOS` (`iosBundleId`) | app.config.json:23 → app.config.js:97 |
| **Android package** | `com.ambermarieandcompany.app` (`bundleId`) | app.config.json:21 → app.config.js:114 |
| Apple Team ID | present (key `identity.appleTeamId`) | app.config.json:27 → app.config.js:99 |
| **URL schemes** | `ambermarieandcompany` and `shop.68843864220.app` (Shopify's required customer-account redirect scheme, derived from `customerAccount.shopId`) | app.config.js:56; ios/AmberMarieCompany/Info.plist:28-31 |
| Orientation | portrait (Info.plist also allows PortraitUpsideDown) | app.config.js:58; Info.plist:76-84 |
| userInterfaceStyle | `features.userInterfaceStyle = "light"` (pinned light) | app.config.json:140 → app.config.js:67; Info.plist:88-89 |
| Android status bar | `barStyle: dark-content` (edge-to-edge fix, DEL-2358) | app.config.js:87 |
| iOS `UIBackgroundModes` | `audio` (config) plus `remote-notification` (added by the OneSignal plugin) | app.config.js:106; Info.plist:61-64 |
| iOS permission strings | `NSCameraUsageDescription` ← `permissions.cameraUsage`, `NSMicrophoneUsageDescription` ← `permissions.microphoneUsage`. `NSFaceIDUsageDescription` is added by expo-secure-store | app.config.js:108-109; app.config.json:255-256; Info.plist:53-58 |
| ATT string | `permissions.trackingUsage` exists (app.config.json:258) but is **not wired** into `infoPlist`. `NSUserTrackingUsageDescription` is absent from Info.plist | — |
| Android permissions | `CAMERA`, `RECORD_AUDIO` (needed because Zego links them) | app.config.js:126 |
| iPad | `supportsTablet: true` | app.config.js:100 |
| Entitlements (iOS) | `aps-environment=production`, app group `group.com.csambermarieandco.csambermarieandcoIOS.onesignal`. No associated domains, so **no universal links** | ios/AmberMarieCompany/AmberMarieCompany.entitlements |
| Web | `bundler: metro`, `output: single`, favicon | app.config.js:137 |
| `extra.tile` | `liveLayerEnv`, `liveLayerEndpoint`, `liveLayerAppId`, each from `TILE_LIVE_LAYER_*` env or the config file | app.config.js:226-232 |

**Plugins, in order** (app.config.js:139-224):
1. `@apptile/tile-push-react-native`: OTA wiring plus fingerprint injection from `fingerprint.json`.
2. `expo-font`.
3. `expo-secure-store`.
4. `./plugins/withLivePipAndroid`.
5. `./plugins/withAndroidNdkVersion`.
6. `./plugins/withoutExpoNotificationsFcm`.
7. `expo-video`.
8. `expo-splash-screen`: image `assets/splash.png`, bg `#FFFFFF`, `enableFullScreenImage_legacy`, Android image `assets/splash-android.png` at `imageWidth: 175`.
9. `onesignal-expo-plugin` with `mode: push.mode` (`production`).
10. `@logrocket/react-native`.
11. `./plugins/withLogRocketSPM`.
12. `expo-build-properties`: `android.minSdkVersion: 25`.

**Assets** (app.config.json:238-252): `assets/icon.png`, `assets/favicon.png`, `assets/splash.png`, `assets/splash-android.png`, and adaptive icon foreground/background/monochrome `assets/android-icon-*.png` with bg `#FFFFFF`.

**Native projects:** `ios/` is present locally but git-ignored as prebuild output (.gitignore:9-20). There is no `android/` folder in the checkout, so the Android manifest could not be inspected directly.

### 1.5 Native modules (`modules/`)

**`modules/live-pip`** is a local Expo module for **system** picture-in-picture of the Zego live stream.
- Config: `expo-module.config.json`. Platforms apple and android. iOS module `LivePipModule`, Android `expo.modules.livepip.LivePipModule`.
- JS API, `modules/live-pip/index.ts:13-63`. Loaded with `requireOptionalNativeModule('LivePip')` (:43), so it resolves to null on web or on old binaries.
  - `isLivePipSupported` (:53).
  - `LivePip.configure()`, `setStream(streamId|null)`, `setArmed(bool)`, `start()`, `stop()`, `addListener(event, fn)`.
  - Events: `onPipStart`, `onPipStop {restored}`, `onPipRestore`, `onPipError {message}` (:3-11).
- iOS: `ios/LivePipModule.swift`, `ios/LivePipController.swift` (327 lines). Feeds Zego custom-render frames into an `AVPictureInPictureController` sample-buffer source. Needs iOS 15.1+ and depends on the `ZegoExpressEngine` pod (`ios/LivePip.podspec:10,17`).
- Android: `android/src/main/java/expo/modules/livepip/LivePipModule.kt` (310 lines). Uses `androidx.activity:activity:1.9.3` PiP listeners and `react-android` (`android/build.gradle:26,32`). Its manifest is intentionally empty (`android/src/main/AndroidManifest.xml`).
- The native half is documented in detail by the live-selling section (§4.6).

### 1.6 Config plugins (`plugins/`)

| Plugin | What it does | Lines |
|---|---|---|
| `withLivePipAndroid.js` | Sets `android:supportsPictureInPicture="true"` on MainActivity and merges `configChanges` += `screenSize, smallestScreenSize, screenLayout, orientation` | plugins/withLivePipAndroid.js:25-47 |
| `withAndroidNdkVersion.js` | Appends a `subprojects { … ndkVersion = rootProject.ext.ndkVersion }` block to the root build.gradle (for `@hot-updater/react-native`'s externalNativeBuild). Idempotent via a marker | plugins/withAndroidNdkVersion.js:26-58 |
| `withoutExpoNotificationsFcm.js` | Adds `tools:node="remove"` for `expo.modules.notifications.service.ExpoFirebaseMessagingService`, so only OneSignal receives FCM (this fixed duplicate notifications) | plugins/withoutExpoNotificationsFcm.js:27-56 |
| `withLogRocketSPM.js` | Prepends `ENV['LOGROCKET_USE_SPM'] ||= '1'` to the Podfile, and adds a `post_install` step that strips `[LR] Embed LogRocket SPM Frameworks` from app-extension targets (the OneSignal NSE). Without it, App Store Connect rejects with 90685/90205/90206 | plugins/withLogRocketSPM.js:45-109 |

**iOS OneSignal Notification Service Extension** is a stock OneSignal template (`ios/OneSignalNotificationServiceExtension/NotificationService.swift:1-34`). It shares the app group with the main app.

### 1.7 Metro

`metro.config.js`:
- **Web-only stubs** (:18-26):
  - `zego-express-engine-reactnative` → `src/shims/zegoExpressEngine.web.tsx`.
  - `expo-secure-store` → `src/shims/secureStore.web.ts`. This is an in-memory Map that deliberately does not persist.
- **Vendored resolution** for `expo-keep-awake` (:46-49) on all platforms.
- A custom `resolveRequest` chains to Expo's resolver (:53-70).

### 1.8 OTA setup

| Piece | Details |
|---|---|
| Runtime | `TilePush.wrap({ appId: identity.tileAppId, apiUrl: 'https://ota.tile.dev', updateStrategy: 'fingerprint' })`, App.tsx:219-223 |
| Tile app id | `1d4490bac86b32e70c01e825`. This one value is used as `tile.json:2`, `app.config.json:31` (`identity.tileAppId`), `engineAppId` (:33) and `liveLayerAppId` (:37) |
| CLI config | `tile-push.config.ts`: `defineConfig({ build: expo({ enableHermes: true }), storage: tilePushStorage({appId}), database: tilePushDatabase({appId}), updateStrategy: 'fingerprint' })`. The appId comes from env `TILE_PUSH_APP_ID` via `dotenv/config` and throws if unset (:3-17). `enableHermes` is a TS error (TS2353 at :13) |
| Fingerprint | `fingerprint.json`: `ios.hash = cce851d1…`, `android.hash = 1ac9e0aa…`. Sources are `ios/`, `modules/live-pip/*` and 30 autolinked native packages (react-native-onesignal, zego, logrocket, segment, reanimated, worklets, worklets-core, masked-view, webview, get-random-values, expo-* …). **Adding or removing any native package changes the hash and needs a new binary.** metro.config.js:36-40 documents measured hashes for a keep-awake change |
| Channel | `HOT_UPDATER_CHANNEL = production` in Info.plist:38-39 |
| Tile manifest | `.tile/manifest.json` classifies every file as CODE or ASSET for platform sync (`appId` same as above, `savedFromSaveId`) |
| tile.json ↔ config guard | The check that tile.json's appId matches `identity.tileAppId` is **commented out** (app.config.js:31-37), yet App.tsx:212-214 says "app.config.js already refuses to build when … disagree" |
| Last OTA build artefacts | `dist/` holds an Android Hermes bundle (`index.android.bundle.hbc`, `dist/manifest.json` bundleId `01a0d1b9-…`). `.hot-updater/output/` holds the bundle zip plus assets (Ionicons ttf, react-navigation pngs). Both are git-ignored |


---

## 2. Navigation map

### 2.1 Structure

Navigation uses the React Navigation v7 **static API** (`createStaticNavigation`, src/navigation/AppNavigator.tsx:174-182). There is one root native stack with the bottom tabs nested inside it. There are **no native modals and no navigator-level sheets**. Every bottom sheet (filter, add-to-cart, clip buy, live shop, auction sheets, etc.) is an in-screen overlay tile, not a route.

```
RootStack  (createNativeStackNavigator, headerShown:false)        AppNavigator.tsx:64-152
├─ Tabs  → TabNavigator (createBottomTabNavigator, headerShown:false, custom tabBar)   :51-61, :67
│   ├─ Home        linking 'home'                                  :55
│   ├─ Shop                                                         :56
│   ├─ Clips                                                        :57
│   ├─ Waitlist                                                     :58
│   └─ Favorites                                                    :59
├─ Product         linking 'products/:handle'                       :70
├─ Collection      linking 'collections/:handle'                    :71
├─ Cart            animation slide_from_bottom, gestureDirection vertical (deliberately NOT presentation:'modal', so the live PiP bubble stays visible)   :72-80
├─ Checkout                                                         :81
├─ Search                                                           :82
├─ Account                                                          :85
├─ EditProfile                                                      :86
├─ OrderHistory                                                     :87
├─ Order                                                            :88
├─ OrderConfirmed  gestureEnabled:false                             :94
├─ StoreCredit     linking 'store-credit'                           :99
├─ Register        (StubScreen)                                     :109
├─ Wishlist        (StubScreen)                                     :112
├─ CollectionsList (StubScreen)                                     :113
├─ Menu            (StubScreen)                                     :114
├─ AboutUs         (StubScreen)                                     :117
├─ ContactUs       (StubScreen)                                     :118
├─ Live            linking 'live-selling/:streamId'                 :121
├─ Replay                                                           :122
├─ Cohost          linking 'cohost'                                 :128
├─ Notifications                                                    :131
├─ NotificationHistory                                              :132
├─ Accessibility                                                    :133
├─ BuildInfo       linking 'build-info' (deep-link only; no UI entry)  :148
└─ NotFound                                                         :150
```

- **Initial route:** `Tabs` → `Home`. Both are the first screen declared. There is no explicit `initialRouteName`.
- **Tab bar:** `ThemeTabBar` (src/navigation/TabBar.tsx:28-60).
  - Five tabs with Ionicons outline/filled pairs (TabBar.tsx:19-25): `home-outline`/`home`, `bag-handle-outline`/`bag-handle`, `play-outline`/`play`, `heart-outline`/`heart` (Waitlist), `star-outline`/`star` (Favorites).
  - Icons are 24px and labels 10px (TabBar.tsx:50,65). The row has a top hairline border and `paddingTop 8` (:63).
  - Active colour is `colors.primary`, inactive is `colors.muted`, background `colors.background`, border `colors.border` (:30-33).
  - A `CHROME` override object is present but all its values are null (:26).
  - There are **no badges on tabs** and no `accessibilityState.selected`.
- **Store header (not a navigator):** `StoreHeader` in src/theme/brandChrome.tsx:142-210.
  - Left side: Account (bordered) and Notifications bell with an unread badge.
  - Centre: the wordmark.
  - Right side: Search and Cart (bordered, with an item-count badge).
  - Used by Home (`<StoreHeader />`, Home:204), Shop (`showNotifications={false}`, Shop:72), Waitlist (`showSearch={false}`, Waitlist:221) and Favorites (Favorites:79).
  - A hidden icon leaves an empty `HeaderSlot01` in its place, so the layout never shifts.
- **Out-of-tree navigation:** `navigationRef` and `navigateOutsideTree(name, params)` (src/navigation/navigationRef.ts:18-27). They are used by the PiP bubbles, the live session provider, push handling and analytics. `navigateOutsideTree` does nothing until `navigationRef.isReady()` is true.
- **Dev hook:** `globalThis.__navigate` is set in `__DEV__` only (AppNavigator.tsx:168-171).

### 2.2 Routes, params, and inbound edges

"Inbound" lists where navigation to the route comes from. Found by grepping `navigate/push/replace` in `src/`.

| Route | Params | Inbound from | Notes |
|---|---|---|---|
| Tabs / Home | `{ screen: 'Home' \| 'Shop' \| 'Waitlist' … }` when navigating into Tabs | 23 call sites use it as the "go home" fallback (e.g. Product:177, Cart:439-441, Live:134,494) | — |
| Shop | — | tab bar; Collection:125 fallback | — |
| Clips | — | tab bar | — |
| Waitlist | — | tab bar; Product:233 | — |
| Favorites | — | tab bar | — |
| Product | `handle?: string`, `playVideo?: string` (Product:65) | 9 call sites (cards, search, clips, live, orders…) | Deep link `products/:handle` |
| Collection | `handle?: string` (Collection:39) | 3 (Shop menu, Home…) | Deep link `collections/:handle` |
| Cart | `initialTab?: 'auction'`, `expired?: boolean` (Cart:82-113) | 13 (StoreHeader, collection headers, live/replay video cart button, auction win…) | `initialTab:'auction'` opens the "Items You Won" tab |
| Checkout | `checkoutUrl?: string` (Checkout:94). Present = auction-wins checkout; absent = normal cart | `useCheckout.ts:109` (used by Cart, PDP sheet, Waitlist, Live, Replay); Cart:584 for auction wins with `checkoutUrl` | Replaces itself with OrderConfirmed |
| OrderConfirmed | none | Checkout:167 `navigation.replace("OrderConfirmed")` | Swipe-back disabled |
| Search | none | StoreHeader (brandChrome.tsx:184) | — |
| Account | none | 6 (StoreHeader, OrderHistory sign-in…) | — |
| EditProfile | none | Account | — |
| OrderHistory | none | 2 (Account) | — |
| Order | `id?: string` (Order:38) | OrderHistory | — |
| StoreCredit | none | Account:239 | Deep link `store-credit` |
| Notifications | none | Account | Push preference screen |
| NotificationHistory | none | StoreHeader bell (brandChrome.tsx:170) | — |
| Accessibility | none | Account | — |
| Live | `streamId?: string` (Live:127) | 5 (Home live card, PiP restore, push/deep link, liveTarget) | Deep link `live-selling/:streamId` |
| Replay | `feedId?: string` (Replay:71) | 5 (Home replay rail, liveTarget redirect when a stream ended) | — |
| Cohost | `inviteToken?`, `streamId?`, `slot?` (Cohost:14, 85-86) | **deep link only**: `ambermarieandcompany://cohost?streamId=…&slot=…&inviteToken=…` | With no params it shows an invite-code form |
| BuildInfo | none | **deep link only**: `ambermarieandcompany://build-info` | Diagnostics |
| Register | — | **none** | Stub |
| Wishlist | — | **none** | Stub |
| CollectionsList | — | **none** | Stub |
| Menu | — | **none** | Stub |
| AboutUs | — | **none** | Stub |
| ContactUs | — | **none** | Stub |
| NotFound | — | **none** (no `*` linking path either) | Unreachable |

### 2.3 Deep links / linking config

- `linking` object: src/navigation/linking.js:7-27.
  - `prefixes: ["ambermarieandcompany://", "shop.<customerAccount.shopId>.app://"]` (:19). The shop scheme is also what the OneSignal push proxy uses for notification deep links.
  - `filter: url => !url.includes("://callback")` (:26). This keeps the Shopify OAuth redirect `shop.<id>.app://callback` out of the navigator.
- Static config only generates paths for screens that declare `linking.path`. `enabled` is not `'auto'`, as confirmed in node_modules/@react-navigation/native/src/createStaticNavigation.tsx:53-88. So **only these 7 paths resolve**: `home`, `products/:handle`, `collections/:handle`, `store-credit`, `live-selling/:streamId`, `cohost`, `build-info`. The comment "Web deep-links auto-derive from screen names" (AppNavigator.tsx:4) is wrong.
- An unmatched URL falls through to the current or initial state. It does not go to NotFound.
- **No universal links / App Links.** There is no associated-domains entitlement (ios/AmberMarieCompany/AmberMarieCompany.entitlements). So `https://ambermarieandcompany.com/...` does not open the app.
- There is in-app routing of storefront URLs, which is separate from OS deep links:
  - `src/core/services/commentLinks.ts` (`APP_CONFIG.shopify.storefrontHosts` at :124) turns product/collection URLs posted in live comments into Product/Collection navigation.
  - `src/core/services/liveTarget.ts:25-84` resolves a `streamId` to `Live`, `Replay{feedId}` or `Home`, depending on stream status.
- Web: `pageParam()` reads `?page=` (src/config/app.ts:109-113), but it has **no callers**.

### 2.4 Auth gating

There is **no navigator-level auth guard**. The comment "Every one of these needs a signed-in customer" (AppNavigator.tsx:84) is enforced inside each screen:
- Signed-out empty states: OrderHistory "Sign in to view your orders", StoreCredit "Sign in to see your store credit.", the Cart auction tab "Sign in to see the items you've won.", and the Account signed-out card.
- Sign-in is **not a route**. `useAccount().signIn` opens Shopify's hosted OAuth page through expo-auth-session (AppNavigator.tsx:106-108; src/core/services/customerAccountSession.ts).
- Per-screen gating details are in §3.


---

## 3. Screen inventory

### 3.0 Screen list

There are 30 registered routes (5 tabs + 25 stack screens) backed by 30 `src/screens/*` folders.
- **23 are real screens.** Of those, 2 are deep-link only (Cohost, BuildInfo).
- **6 are stubs** that render `StubScreen`.
- **1 is a redirect** (NotFound).

The Live route also contains a disabled demo variant (`DemoLiveScreen`). "LL" is the number of `useLiveLayer` keys the screen reads.

| § | Route | File | Lines | Kind | Reachable from UI | LL keys |
|---|---|---|---|---|---|---|
| 3.2 | Home (tab) | src/screens/Home/index.tsx | 389 | real | tab, initial route | 20 |
| 3.3 | Shop (tab) | src/screens/Shop/index.tsx | 83 | real | tab | 27 |
| 3.4 | Clips (tab) | src/screens/Clips/index.tsx | 306 | real | tab | 11 |
| 3.5 | Waitlist (tab) | src/screens/Waitlist/index.tsx | 255 | real | tab, PDP | 10 |
| 3.6 | Favorites (tab) | src/screens/Favorites/index.tsx | 124 | real | tab | 11 |
| 3.7 | Collection | src/screens/Collection/index.tsx | 237 | real | Shop, notifications, comment links, deep link | 23 |
| 3.8 | Search | src/screens/Search/index.tsx | 309 | real | StoreHeader search | 17 |
| 3.9 | Product | src/screens/Product/index.tsx | 446 | real | cards, clips, orders, live, deep link | 17 |
| 3.10 | Cart | src/screens/Cart/index.tsx | 846 | real | headers, live, PDP, orders | 33 |
| 3.11 | Checkout | src/screens/Checkout/index.tsx | 285 | real | Cart / sheets via `useCheckout` | 4 |
| 3.12 | OrderConfirmed | src/screens/OrderConfirmed/index.tsx | 134 | real | Checkout (replace) | 8 |
| 3.13 | Order | src/screens/Order/index.tsx | 255 | real | OrderHistory | 7 |
| 3.14 | OrderHistory | src/screens/OrderHistory/index.tsx | 173 | real | Account | 11 |
| 3.15 | StoreCredit | src/screens/StoreCredit/index.tsx | 190 | real | Account, deep link | 8 |
| 3.16 | Account | src/screens/Account/index.tsx | 332 | real | StoreHeader | 21 |
| 3.17 | EditProfile | src/screens/EditProfile/index.tsx | 275 | real | Account | 9 |
| 3.18 | Live | src/screens/Live/index.tsx | 890 | real | Home card/banner, PiP, notifications, deep link | 0 |
| 3.19 | Replay | src/screens/Replay/index.tsx | 537 | real | Home rail, notifications, Live redirect, PiP | 12 |
| 3.20 | Cohost | src/screens/Cohost/index.tsx | 423 | real | **deep link only** | 0 |
| 3.21 | (DemoLiveScreen inside Live) | src/demo-live/DemoLiveScreen.tsx | 259 | disabled | no (`DEMO_LIVE.enabled=false`) | 0 |
| 3.22 | Notifications | src/screens/Notifications/index.tsx | 152 | real | Account | 10 |
| 3.23 | NotificationHistory | src/screens/NotificationHistory/index.tsx | 194 | real | StoreHeader bell | 6 |
| 3.24 | Accessibility | src/screens/Accessibility/index.tsx | 72 | real | Account | 6 |
| 3.25 | BuildInfo | src/screens/BuildInfo/index.tsx | 184 | real (diagnostics) | **deep link only** | 0 |
| 3.26 | NotFound | src/screens/NotFound/index.tsx | 36 | redirect → Home | no | 0 |
| 3.27 | Register, Wishlist, CollectionsList, Menu, AboutUs, ContactUs | src/screens/{…}/index.tsx | 11-12 each | stub (`StubScreen`) | no | 0 |

**App-level overlays that behave like screens.** These are not routes, but the rebuild must reproduce them:
- ForceUpdate01 modal (§4.15)
- NotificationOptIn01 soft-ask modal (§4.8)
- RewardsBubble01 WebView modal (on Home)
- LivePipBubble and ReplayPipBubble (§4.6)
- ErrorBoundary fallback (§4.14)
- Global toast (§4.9)

Each screen below comes from a line-by-line read of the source. Section numbering inside each screen follows the requested template: files, purpose, visual sections, data, state, Live Layer, analytics, navigation, states, platform, params, auth, hardcoded values, bugs.

### 3.1 Shared chrome and building blocks (used by many screens; build these first)

**Code conventions**
- Every tile declares `const REM = 14` (NativeWind's native rem), so `REM*1.25` = 17.5dp, `REM*0.875` = 12.25, `REM*0.75` = 10.5 and `REM*1.125` = 15.75.
- The app's `Text` (src/components/ui/Text.tsx:18) sets `allowFontScaling` from the Accessibility preference, which is off by default.
- Icons are Ionicons (`@expo/vector-icons`) throughout. One exception: the live PiP chip uses `MaterialIcons picture-in-picture-alt`.


**StoreHeader** (from src/theme/brandChrome.tsx)

It lives at `src/theme/brandChrome.tsx:141-200` (220 lines) and is not a module.
- **Container.** `SafeAreaView edges=["top"]`. Background is `BRAND_COLORS.white`, which is actually `THEME.colors.elevated.light` = **#FEF6F8 (pale pink)**, at `:51-52,156`. Row padding is h12 / v8. There is a hairline bottom border in `colors.border` #EBEBEB (`:203-211`).
- **Left group (gap 4).**
  - `HeaderIconButton01 icon="person-outline"`, bordered, navigates to `Account` (`:159-164`).
  - `notifications-outline` with `badge={unreadCount}`, navigates to `NotificationHistory` (`:165-174`). When hidden, a `HeaderSlot01` spacer takes its place.
- **Centre.** `BrandWordmark` (`:107-124`): a data-URI PNG, 44 tall × 44·(384/173) ≈ 97.7 wide, pink-tinted (`src/theme/wordmark.ts`). The fallback is the app name in 20/700, letterSpacing 0.5, in brand pink. It uses the raw RN `Text`, not the app `Text`, so the fallback ignores the font-scaling preference.
- **Right group.**
  - `search-outline`, navigates to `Search` (`:180-188`). A spacer takes its place when hidden.
  - `cart-outline`, bordered, `badge={itemCount}`, navigates to `Cart` (`:189-195`).
- **Data.**
  - `useNotificationHistory()` (`:151`): `GET https://cdn.apptile.io/assets/notification-history/spwxti-kd.myshopify.com.json` (`src/core/services/notificationHistory.ts:112`). The unread count compares against the `notifications.seenAt.v1` value in AsyncStorage.
  - `useCart().itemCount` (`:152`).
- **Flags.** `showSearch` / `showNotifications` / `hairline`, all default `true`.
  - Home and Favorites use the defaults.
  - Shop sets `showNotifications={false}`.
  - Waitlist sets `showSearch={false}`.
  - The comment at `:128-129` says "Home has search and no bell", but **Home actually renders the bell**.
- **Colors ignore dark mode.** `BRAND_COLORS` are light-mode values captured at module load (`:35-37`), so the header stays light even when the rest of the app goes dark.
- **HeaderIconButton01** (`src/components/modules/HeaderIconButton01/index.tsx`, 119 lines):
  - 40×40 box, icon 22 in `colors.icon` #4A4E4E, hitSlop 8, pressed opacity 0.5.
  - `bordered` adds a round 1px outline in `colors.control` #D9D9D9.
  - Badge: absolute top-right 0/0, height 18, minWidth 18, fill `colors.primary`, text 10/700 in `colors.onPrimary`, capped at "99+", hidden at 0 (`:77-83`).

**TabBar** (src/navigation/TabBar.tsx, 66 lines)

1. **Purpose.** The custom bottom tab bar (`ThemeTabBar`), passed to `createBottomTabNavigator` at `AppNavigator.tsx:53`.
2. **Tabs** (`:19-25`). Icons are Ionicons, outline when idle and filled when focused (`:49`):

   | Route | Idle icon | Focused icon | Label |
   |---|---|---|---|
   | Home | `home-outline` | `home` | "Home" |
   | Shop | `bag-handle-outline` | `bag-handle` | "Shop" |
   | Clips | `play-outline` | `play` | "Clips" |
   | Waitlist | `heart-outline` | `heart` | "Waitlist" |
   | Favorites | `star-outline` | `star` | "Favorites" |

   An unknown route falls back to `ellipse-outline`.
3. **Styling.**
   - `SafeAreaView edges=["bottom"]` with the theme background (`:35`).
   - Row: `flexDirection:row`, `borderTopWidth: hairline`, `paddingTop 8` (`:63`).
   - Each tab: `flex:1`, centred, `gap 3`. Icon size 24. Label 10/400 using the app `Text` (`:64-65`).
   - Colours (`:26-33`): active `colors.primary` #F599B4, inactive `colors.muted` #5F6363, background `colors.background` #FFF, border `colors.border` #EBEBEB. The `CHROME` constant at `:26` is all `null` placeholders, which looks like a generated editor override slot.
4. **Badges and live indicator.** **None.** There is no cart, waitlist or favourites badge and no live dot.
5. **Behaviour.**
   - `onPress` emits `tabPress`. It navigates only if the tab is not already focused and the event was not prevented (`:41-44`).
   - Re-tapping the active tab does nothing: no scroll-to-top, and it does not reset Shop's drill path.
   - There is no long-press handling.
   - Accessibility: `accessibilityRole="button"`, label `"<Label> tab"`. It has no `role="tab"` and no selected state.
   - The bar is visible on Clips too, and stays white over the black reel.
6. **Theme tokens:** `colors.primary`, `colors.muted`, `colors.background`, `colors.border`.
7. **Live Layer:** none. **Analytics:** none directly; page views come from the navigator.
8. **Hard-coded values to make configurable:** the TABS array (routes, icons, labels) and the sizes 24 / 10 / 8 / 3. The tab list is fixed even though the comment at `appConfigFile.ts:92-94` says the Clips surface is dropped when `liveSelling.enabled` is false.

**ProductGrid01 / ProductCard01** (the catalog grid used by Home, Favorites, Collection, Search and the Live shop sheet)

- **ProductGrid01** (`src/components/modules/ProductGrid01/index.tsx`, 138 lines).
  - A FlatList with `numColumns` (default 2) and `key={columns}`.
  - Column wrapper: `gap` (default 8), `paddingHorizontal gutter` (default 16), `paddingBottom gutter`. Content paddingBottom is 21.
  - The last row is padded with `flex:1` spacers (`:66-80`).
  - It passes through `ListHeader`/`Empty`/`Footer`, `refreshing`, `onRefresh`, `onEndReached` and `onEndReachedThreshold`.
  - Optional `badge` and `cardProps`.
- **ProductCard01** (`ProductCard01/index.tsx`, 363 lines).
  - `flex:1`, radius 8, 1px `colors.border`, fill **`colors.elevated` #FEF6F8**.
  - Square image with the `surface` placeholder. The image URL gets `?width=660` (`sizedImageUrl(url, 220)` at 3×, capped at 1600; `:65-75`).
  - **Image tap** calls `onPress(product, {playVideo:true})` and **text tap** calls `onPress(product, {playVideo:false})` (`:245-303`). Home, Collection, Search and Favorites translate `true` into the route param `playVideo:"1"`. Waitlist passes a boolean instead (B12).
  - Opaque star at top-right 7: a `star` in the card colour under a `star` / `star-outline` in `colors.primary`, size 22.
  - Video badge: a 30px `colors.overlay` circle with a white `play` 16, bottom-left 5.25, when `product.hasVideo` is true.
  - Flag badge at top-left 5.25: a pill in `colors.warning` #EF5D28 with a white dot 5 and 10/700 text. It shows "Being Auctioned" when the product has the tag `SEARCH-BLOCKED` (`:85-87,224`).
  - Body: padding 8, gap 3.5. Title 12.25/500, 2 lines. Price 12.25/700, with the compare-at price 12.25/500 struck-through in muted when it is greater than the price (`hasDiscount`, `:78-82`).
  - `formatMoney` uses a symbol map (USD, CAD and AUD to "$", EUR "€", GBP "£", INR "₹"), otherwise "CODE 0.00" (`:43-53`). It does not use the SDK's shop money format.

**Settings-style building blocks**

| Component | File | Visual spec |
|---|---|---|
| `SettingsHeader01` | `src/components/modules/SettingsHeader01/index.tsx` (117 lines) | Row with paddingH 12 and paddingV 8 (102-110). Left: `HeaderIconButton01`, icon `chevron-back` size 24, tint `titleColor ?? colors.text`, a11y label "Go back" (46,70-76). Title: REM*1.125 = 15.75px, weight 600, `colors.text`, single line, centred by default (`titleAlign` "center"/"left") (78-89,112). Optional subtitle 12.25px `colors.muted` (90-94). Right slot is always filled; when empty it renders `HeaderSlot01`, a 40×40 empty box (97). |
| `HeaderIconButton01` / `HeaderSlot01` | `src/components/modules/HeaderIconButton01/index.tsx` (119) | Fixed 40×40 box (`HEADER_BUTTON_SIZE` 23). Ionicon default size 22, tint `colors.icon`. hitSlop 8, pressed opacity 0.5. Optional `bordered`: circle outline, width 1, `colors.control`. Badge: 18px min pill at top-right, fill `colors.primary`, text 10px weight 700 `colors.onPrimary`, capped at "99+", hidden at 0 (62,77-83,105-116). |
| `SettingsSection01` | exported from `src/components/modules/PreferenceToggle01/index.tsx:78-84` | Text, paddingV 16, REM*1.5 = 21px, weight 700, `colors.text` (91). No header a11y role. |
| `PreferenceToggle01` | same file (94 lines) | Root paddingTop 16. Row: label and RN `Switch`, space-between. Label REM*1.25 = 17.5px weight 600 `colors.text`. Switch `trackColor {true: colors.primary #F599B4, false: colors.control #D9D9D9}`, a11y label `` `${label} toggle` ``, no `ios_backgroundColor`, no thumb colour. Description below: marginTop 8, 14px, lineHeight 26, `colors.muted` (52-66,86-90). |
| `StackedConfirmDialog01` | `src/components/modules/StackedConfirmDialog01/index.tsx` (144) | `Modal` transparent, fade. Pressable backdrop in `colors.backdrop` rgba(0,0,0,.33), paddingH 32; tapping it dismisses unless busy. Card: `colors.elevated` #FEF6F8, radius 16, padding 24, gap 20. Message centred, 15.75px, lineHeight 26, `colors.text`. Two stacked full-width buttons (gap 10, radius 8, paddingV 14): Confirm on `colors.primary` with label 14px/600 `colors.onPrimary`, spinner while busy; Cancel on `colors.surface` #F5F5F5 with `colors.muted` label. Pressed opacity 0.8 (confirm) / 0.7 (cancel); disabled 0.5 (66-142). Android back is a no-op while busy (80). |
| `EmptyState01` | `src/components/modules/EmptyState01/index.tsx` (150) | Centred column, paddingH 24. 134dp circle in `colors.surface` holding an Ionicon (size 58, `colors.emptyIcon` #9AA0A0), or an `iconAsset` image. Title marginTop 24, 17.5px, 700, `colors.text`. Message marginTop 10, 14px, lineHeight 22, `colors.muted`. Optional CTA: marginTop 28, height 46, radius 8, maxWidth 340, `colors.primary` with label 14/600 `onPrimary`. `align:"top"` variant with offsetTop 64 (62-70,139-148). Line 12 imports `type TextStyle`, which is unused. |
| `NotificationRow01` | `src/components/modules/NotificationRow01/index.tsx` (135) | Row with gap 12, paddingH 16, paddingV 12. Thumbnail 56×56, radius 8, bg `colors.surface`, `resizeMode cover`, shown only if `imageUrl` is present. Body column gap 2: title 14/600 `colors.text`; body 12.25px `colors.muted`, 3 lines; timestamp 10.5px `colors.muted` (89-110,126-133). Pressable only when `onPress` is set: role button, label `title || body`, pressed opacity 0.6 (112-123). `formatRelativeTime` produces "just now" / "N minute(s)/hour(s)/day(s) ago", with no weeks or months, computed at render and never ticking (27-43). Dead code: `Ionicons` import (11) and `IconName` type (16). Header comment line 2 says "plus the settings sub-screen header", which is stale. |
| `StubScreen` | `src/components/ui/StubScreen.tsx` (113) | See §4.21. |

**On-video convention (live, replay, clips).** The shared on-video convention is `ON_VIDEO '#ffffff'` with the `colors.scrim` fill (`rgba(0,0,0,0.45)`). Sheets are `Modal transparent animationType="slide"` with a `colors.backdrop` (`rgba(0,0,0,0.33)`) Pressable sibling and an `colors.elevated` (#FEF6F8) panel.

### 3.2 Home — `src/screens/Home/index.tsx` (389 lines)

**Related files:**
- `src/core/config/homeTabs.ts` (43 lines)
- `src/core/hooks/useCatalogFeed.ts` (168)
- `src/core/hooks/useCollectionFeed.ts` (121)
- `src/core/hooks/useReplays.ts` (82)
- `src/core/hooks/useOngoingLive.ts` (53)
- `src/core/hooks/useLiveStreams.ts` (154)
- `src/core/hooks/useCartAssist.ts` (114)
- `src/core/services/replays.ts` (311)
- `src/core/services/liveStreams.ts` (399)
- `src/demo-live/*`

1. **Purpose.** The landing tab: store header, announcement strip, a scrollable collection tab strip, and a paginated two-column product grid for the active tab. The "live tab" also shows a live-sale card and a replay rail. A floating live banner and a Smile.io rewards bubble sit on top.

2. **Home tabs.**
   - Defined in `app.config.json:147-190` and filtered in `homeTabs.ts:23-25`. A `product-groups` tab is dropped when `productGroups.enabled` is false, which it is for this store (`app.config.json:71`).
   - `DEFAULT_TAB_ID` is the first tab (`:27`). `LIVE_TAB_ID` is the tab marked `showLive`, else the first tab (`:42-43`). No tab is marked, so the live section shows on **New Arrivals**.
   - The seven tabs, in order:

     | Tab id | Label | Collection handle |
     |---|---|---|
     | new-arrivals | New Arrivals | `new-arrivals` |
     | home-gifts | Home & Gift | `home-gifts` |
     | fashion | Fashion | `new-arrivals-fashion` |
     | jewelry | Jewelry | `new-arrivals-jewelry` |
     | seasonal | Seasonal | `new-arrivals-seasonal` |
     | kitchen-food | Kitchen & Food | `kitchen-food` |
     | kids | Kids | `kids` |

   - The `HomeTab` type is at `homeTabs.ts:19-21`.
   - The whole list can be replaced through Live Layer `home.tabs.items` (`Home:129,147`).

3. **Visual sections, top to bottom.**
   1. **StoreHeader** (`:204`), all defaults: account, bell, wordmark, search, cart. see §3.1 (StoreHeader).
   2. **AnnouncementBar01** (`:205-211`; tile file 90 lines).
      - Full-width strip filled with `colors.primary` #F599B4. Text in `colors.onPrimary` white, 14/500, lineHeight 21, centred. Padding h14 / v10.5 (tile `:84-87`).
      - Copy comes from Live Layer or else `BRAND.announcement`: "Get exclusive deals — sign up for emails today!" (`app.config.json:115`).
      - No `onPress` is passed, so the strip is decorative. `numberOfLines 0` means no truncation. The tile returns null when `hide` is set or the message is empty.
   3. **TopTabs01** (`:212-219`; tile 130 lines).
      - Horizontal `ScrollView` with no indicator. White background and a 1px bottom border in `colors.border`.
      - Each tab: padding h12, top 10. Label 15.75, active `colors.primary` 600, inactive `colors.text` 500.
      - Underline: 3px, full radius, `marginTop 8`, filled in the accent only when active.
      - When the active tab changes, the strip scrolls it to x − 48 (`:60-65`), using widths measured with `onLayout`.
   4. **Body state** (`:221-337`): a spinner, an error box, or ProductGrid01 (see §3.1 (ProductGrid01 / ProductCard01)).
   5. **ProductGrid01** (`:238-336`), keyed by `activeTab.id` so it remounts on tab change. Its header (`:252-323`) contains:
      - **ReplayRow01** from `ReplayCard01/index.tsx:158-195`, shown only when `showLiveSection` (`:188`) is true, i.e. the active tab is `LIVE_TAB_ID` and `home.replays.hide` is not set.
        - Heading: a SectionHeader01 reading "Shop Live Sales".
        - A horizontal FlatList with padding h16 and gap 12.
        - It renders nothing when there are no replays and no live card (`:165`).
        - The **leading card** is **LiveSaleCard01** (`:263-293`), shown when there is a live stream or a demo.
      - **ReplayCard01** (per replay; `ReplayCard01/index.tsx:63-132`):
        - Width `round(windowWidth*0.42)`, computed once at module load (`:37-43`). Aspect 2:3, radius 8, background `colors.surface`.
        - Poster image with `resizeMode:cover`.
        - Bottom scrim: `LinearGradient` over the bottom 34%, `["transparent","rgba(0,0,0,.78)","#000"]` at `[0,.45,1]`.
        - Top pill row, gap 8:
          - "Replay" pill: white fill, `play-outline` 15, text 12.25 tinted `colors.replay` (**undefined**, see §8.1 P9).
          - Viewer pill: fill `colors.viewerPill` (**undefined**), `people` 14 in white, compact count ("1.4k" style, from `ClipPage01:35-39`).
          - Pill padding h12 / v6, radius full.
        - Bottom: title 17 / lineHeight 22 / 700 white, 2 lines. Relative time 12.25 white ("5 minutes ago" or "just now"; `NotificationRow01:27-43`).
        - Tapping opens `Replay`.
      - **LiveSaleCard01** (`LiveSaleCard01/index.tsx:52-112`):
        - Same geometry and scrim as ReplayCard01.
        - "Live" pill: red #f0323c with `radio-outline` 15 and the text "Live".
        - Viewer pill (fill undefined) with `people` icon and the count.
        - Title: `liveTitle || "Live now"` (Home `:264`). Relative time of `startedAt`.
        - `videoSurface` depends on state:
          - Demo, with the card owning the video: `<DemoVideoSurface/>`.
          - Real stream with `liveSession.pipMode === "none"`: `<LiveVideoSurface muted/>`.
          - Otherwise the thumbnail image (`:283-291`).
        - Tapping opens `Live`.
      - **SectionHeader01** (`:298-321`; tile 65 lines).
        - Title is `activeTab.label` in 17.5/600 `colors.text`. Padding h14 / v10.5, space-between.
        - Right-hand slot: a filter button 36×36, radius 8, 1px `colors.control` border, icon `options-outline` 20 in `colors.text`.
        - An 8px pink dot sits at −2/−2 when any filter is applied (`:303-317`, styles `:378-387`).
        - The filter button shows only when `showFilter` (`:175`) is true, i.e. the tab is a collection tab and `home.filter.hide` is not set. Hidden entirely by `home.sectionHeader.hide`.
      - **Grid cards:** ProductCard01, see §3.1 (ProductGrid01 / ProductCard01).
      - **Empty** (`:324-328`): "Nothing here yet." in muted 14, centred, padding 32.
      - **Pagination footer** (`:329-335`): an `ActivityIndicator` in the accent colour, paddingVertical 16.
   6. **FilterSheet01** (`:339-348`), a Modal sheet. See §3.1 (ProductGrid01 / ProductCard01). Home passes **no** Live Layer label props, unlike Collection.
   7. **LiveBanner01** (`:352-356`; `LiveSaleCard01/index.tsx:124-167`).
      - Positioned absolute, `bottom: 7`, full width with margin h12, radius 10.
      - Horizontal gradient `#c8202b` to `#e8555f`.
      - `videocam` 24 in white, then "We are live now!" 16/700 white and "Join us now for a live shopping experience." 14 white. Padding v12 / l12 / r36.
      - Dismiss control: a separate 24px circle filled #00000055 at top-right 6/6, with `close` 15.
      - Shown on **every** Home tab while a stream is live and not dismissed.
   8. **RewardsBubble01** (`:360-363`; tile 185 lines).
      - A 52px pink circle with a white `gift` 24 icon. Positioned absolute, right 14, bottom 21, lifted to bottom 70 while the banner is visible. Shadow opacity 0.2, radius 6, elevation 6.
      - Tapping opens a full-screen slide `Modal`:
        - Header "Rewards" 16.1/600 with a `close` 24 button and a bottom border in `colors.control`.
        - A `WebView` of the rewards URL with `sharedCookiesEnabled` and `thirdPartyCookiesEnabled`.
        - A spinner overlay until `onLoadEnd`.
      - Android back closes it through `onRequestClose`.

4. **Data sources.**
   - **Collection tabs:** `useCatalogFeed(activeTab, filters)` (`:157-168`) calls `useCollectionFeed(handle, filters)`, which calls `shopify.collections.products(handle, {first: visibleCount, filters})` (`useCollectionFeed.ts:69-72`).
     - Page size is 10, and it grows `first` by 10 on each `loadMore` rather than walking cursors (`:14,97-100`). **No `sortKey` is sent, so Shopify's COLLECTION_DEFAULT order applies.**
     - The GraphQL is `CollectionProducts` with the `ProductCardFields` fragment plus `media(first:250){mediaContentType}`, and `filters{id label type values{id label count input}}`, from the SDK's `dist/queries.js:229-247`.
   - **Product-groups tab** (dormant for this store): `fetchPushedProductIds()` from the CDN `${cdnUrl}${engineAppId}.json`, then `shopify.products.byIds(windowIds)` (`useCatalogFeed.ts:61,87`). Page size 10. It returns no facets.
   - **Replays:** `useReplays()` (`:62`) calls `fetchReplays(20,0)`, which is `GET https://live-selling.apptile.io/widget/plugin/shoppable-feeds/app?limit=20&offset=0&isClip=false` with headers `x-company-id: ‹liveSelling.companyId — redacted›` and `X-Request-Source: APPTILE` (`replays.ts:58-81,167-185`).
     - Results are filtered to `sf_type === "livestream_replay"` with a playable URL.
     - Fetched once and cached at module level. Only the first 20; there is no pagination.
   - **Live status:** `useOngoingLive()` (`:65-69`) uses `useLiveStreams()`: `GET /live-streaming/plugin/‹liveSelling.companyId — redacted›`, polled every 60 s, plus refreshes on app foreground and screen focus with a 3 s floor (`useLiveStreams.ts:19,49,92-115`; `useOngoingLive.ts:35-39`). A stream with `status==='live'` is picked (`streaming_status===2`).
   - **Live session:** `useLiveSession()` (`:64`) provides `viewerCount` and `pipMode`. The provider auto-joins the Zego room app-wide whenever a stream is live (`LiveSessionProvider.tsx:1050-1058`).
   - **Demo:** `useDemoLive()` (`:63`). It is off because `DEMO_LIVE.enabled=false` (`src/demo-live/config.ts:11`).
   - **Wishlist:** `useWishlist()` gives `items`/`toggle` (`:107`). Stars use `favoriteIds` (`:190`).
   - **Cart Assist:** `useCartAssistOnFocus()` (`:59`) runs `syncCartAssist` on every focus when signed in: POST `https://api.apptile.io/shopify-app-proxy/cart-sync/update` (plus merge) (`cartAssist.ts:119,163`).
   - **Header:** see §3.1 (StoreHeader).

5. **State.**
   - Local: `demoBannerDismissed` (`:88`), `activeTabId` (`:104`), `selected: string[]` of Shopify filter input JSON strings (`:105`), `filterVisible` (`:106`). `selected` resets when the tab changes (`:155`).
   - Global: the Shopify cart and wishlist contexts, `LiveSessionContext`, `DemoLive`, the module stores in `useReplays` and `useLiveStreams`, and the `useAccount` store. Banner dismissal lives in `useOngoingLive`'s `useState`, per stream id and in memory only.

6. **Live Layer keys** (`:117-145`).

   | Key | Fallback |
   |---|---|
   | `home.announcement.message` | `BRAND.announcement` |
   | `home.announcement.hide` | — |
   | `home.announcement.backgroundColor` | — |
   | `home.announcement.textColor` | — |
   | `home.announcement.typography` | — |
   | `home.tabs.items` | `HOME_TABS` |
   | `home.tabs.activeColor` | — |
   | `home.tabs.inactiveColor` | — |
   | `home.tabs.labelTypography` | — |
   | `home.replays.title` | "Shop Live Sales" |
   | `home.replays.hide` | — |
   | `home.sectionHeader.hide` | — |
   | `home.filter.icon` | "options-outline" |
   | `home.filter.hide` | — |
   | `home.grid.columns` | tile default 2 |
   | `home.grid.gutter` | tile default 16 |
   | `home.grid.gap` | tile default 8 |
   | `home.grid.emptyLabel` | "Nothing here yet." |
   | `home.error.label` | "Couldn't load products" |
   | `home.error.retryLabel` | "Retry" |

   **Theme tokens** in the screen itself: `colors.background`, `muted`, `text`, `control`, `primary`, `onPrimary` (`:109-114`). Plus the tile tokens in §3.1 (ProductGrid01 / ProductCard01).

7. **Analytics.** Nothing screen-specific. You get `pageView`/`screen` for "Home" and the bridge cart and wishlist events. No `selectProduct` fires on card taps, and nothing fires on tab change or filter apply.

8. **Navigation out.**

   | Trigger | Target and params | Location |
   |---|---|---|
   | Product card | `Product {handle, playVideo:"1"}` (image tap) or `{handle}` (text tap) | `:192-200` |
   | Live card or banner | `Live {streamId: demo?.streamId ?? liveStream?.streamingId ?? "ongoing"}` | `:92-95` |
   | Replay card | `Replay {feedId: id}` | `:260` |
   | Header | `Account`, `NotificationHistory`, `Search`, `Cart` | `brandChrome.tsx:153-194` |

   The rewards panel is a Modal WebView, not a route.

9. **Loading, empty and error states.**
   - Loading: a centred `ActivityIndicator` in the accent colour, in place of the grid (`:221-224`). The tab strip stays visible.
   - Error: "Couldn't load products" in muted 14, plus a pink "Retry" button (radius 8, padding 24/10, white 14/600) that calls `refresh` (`:225-236`).
   - Empty: "Nothing here yet." (`:324-328`).
   - Pull-to-refresh is supported (`:248-249`). The pagination footer spinner shows while paging (`:329-335`).
   - The replay rail is simply absent when there is no data. There is no loading placeholder for it.

10. **Platform differences.** None in the file. `LiveSessionProvider` never joins on web and sets "Live shopping is only available in the app." (`LiveSessionProvider.tsx:205-208`), so the web card shows the cover or thumbnail. RewardsBubble's WebView only works on native.

11. **Route params.** None. Deep link: `home`.

12. **Hard-coded values to move into Live Layer or theme:**
    - `REWARDS_URL = https://spwxti-kd.myshopify.com/#smile-home` (`:52`). It uses the myshopify domain, **not** `BRAND.rewardsUrl` (`https://ambermarieandcompany.com/#smile-home`). The comment at `:49-50` claiming that value is "blank" is stale.
    - `REM=14` and `REWARDS_BOTTOM_CLEAR=70` (`:43,55`). Banner offset `REM*0.5` (`:370`).
    - "Live now" (`:264`).
    - The "Filter products" accessibility label.
    - LiveBanner01 copy: "We are live now!" and "Join us now for a live shopping experience." Live red #f0323c and the banner gradient.
    - RewardsBubble01: "Rewards", the `gift` icon, 52px size.
    - ReplayCard width fraction 0.42 and the scrim stops.
    - The `DEMO_LIVE` config.

13. **Types, dead code and bugs.**
    - `useNavigation<any>()` (`:102`) and `ui.filterIcon as any` (`:313`).
    - `navigation` is referenced inside `openLive` (`:92-95`) before its declaration at `:102`. This works because it is a closure, but it is fragile.
    - An empty Live Layer `home.tabs.items` array makes `activeTab` undefined, which crashes at `activeTab.id` (`:147-155`).
    - Live Layer tabs that omit `LIVE_TAB_ID` hide the live section forever.
    - `useOngoingLive()` is called without `endedStreamId`.
    - `useCollectionFeed` double-fetches after a tab change once you have paginated: the fetch effect runs with the stale `visibleCount` before the reset lands (`useCollectionFeed.ts:52-95`).
    - Missing theme slots on the replay and live cards (§8.1 P9).
    - The demo scaffolding is dead code while disabled.
    - The comment about the header bell contradicts the code (§3.1 StoreHeader).


### 3.3 Shop — `src/screens/Shop/index.tsx` (83 lines)

**Related:** `src/core/config/shopMenu.ts` (19), `src/components/modules/ShopMenuList01/index.tsx` (299), `app.config.json:192-238`.

1. **Purpose.** A category drill-down list that opens collections.

2. **Visual sections.**
   1. **StoreHeader** with `showNotifications={false}` (`:72`). The bell slot is an empty spacer.
   2. **ShopMenuList01** (`:73-76`), which fills the rest of the screen:
      - The list background is `colors.background`.
      - **Rows** (tile `:252-276`, styles `:288-296`): space-between, padding h16 / v22. Title 18 in `colors.text`, 2 lines, `paddingRight 12`. Hairline bottom divider in `colors.border`. Pressed opacity 0.6. A `chevron-forward` 22 appears only on rows with children.
      - **Level header** (only when drilled in; `:218-243`): `arrow-back` 26 in a 36×36 box, level title 26/700 on 1 line, hairline bottom border, padding h12 / v16, gap 12.
      - A node with its own `handle` and children shows a "View All" row first (`submenuRows`, `:135-138`).
      - Android hardware back climbs one level (`:186-193`).
      - The FlatList is remounted per level (`key`, `:247`).
   - **The current store tree is flat**, 11 leaf rows with no children, so drilling never happens and there are no chevrons:

     | Row | Collection handle |
     |---|---|
     | New Arrivals | `new-arrivals` |
     | Home & Gift | `home-gifts` |
     | Fashion | `new-arrivals-fashion` |
     | Jewelry & Accessories | `new-arrivals-jewelry` |
     | Kitchen & Food | `kitchen-food` |
     | Seasonal | `new-arrivals-seasonal` |
     | MacKenzie-Childs | `mackenzie-childs-9` |
     | Rebecca Robeson | `rebecca-robeson` |
     | Kids | `kids` |
     | Ribbon | `ribbon` |
     | Blingo | `home-gifts-gifts-blingo` |

3. **Data sources.** No network calls. `SHOP_MENU` is `APP_CONFIG_FILE.shopMenu` (`shopMenu.ts:19`), overridable by Live Layer. The header data is as in §3.1 (StoreHeader).
4. **State.** Inside the tile: `path: MenuNode[]` (`:175`). It resets whenever the `menu` prop identity changes (`:196-198`).
5. **Live Layer keys** (`:40-68`), all under `shop.menu.*`:
   - `items`, with fallback `SHOP_MENU`.
   - All the rest have no fallback in the screen; the tile defaults apply (tile `:124-132`):
     - `viewAllLabel` (default "View All")
     - `margin`, `padding`, `backgroundColor`
     - `rowMargin`, `rowPadding`, `rowBackgroundColor`
     - `titleColor`, `titleTypography`, `titleNumLines` (default 2)
     - `dividerColor`, `dividerWidth` (default hairline), `hideDivider`
     - `chevronIcon` (default `chevron-forward`), `chevronSize` (default 22), `chevronColor`, `hideChevron`
     - `backIcon` (default `arrow-back`), `backIconSize` (default 26), `backIconColor`
     - `levelTitleColor`, `levelTitleTypography`
     - `levelHeaderPadding`, `levelHeaderBorderColor`, `levelHeaderBorder`, `hideLevelHeader`

   **Theme:** `colors.background` (`:33`). The tile also reads `background`, `text`, `border`.
6. **Analytics.** Page view "Shop" only.
7. **Navigation out.** `Collection {handle}` (`:75`), plus the header routes.
8. **Loading, empty and error.** None. `assertConfigured` throws at boot if `shopMenu` is empty (`appConfigFile.ts:398-403`).
9. **Platform.** Android `BackHandler` inside the tile.
10. **Route params.** None.
11. **Hard-coded values:** the tile's paddings and sizes (22/18/26), and the "Go back" accessibility label.
12. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:32`).
    - The tile's `onDepthChange` is unused.
    - `keyExtractor={node.title}` (`:249`) can collide, for example a "View All" row next to a child with the same title.
    - The header comments in the tile (`:9-16`), about 31 collections and three levels, are stale.
    - Re-tapping the Shop tab does not reset the drill path.


### 3.4 Clips — `src/screens/Clips/index.tsx` (306 lines)

**Related:**
- `src/core/hooks/useClipsFeed.ts` (136)
- `src/core/services/clips.ts` (100)
- `src/core/config/staticClips.ts` (59)
- `src/data/clips/sistersInStyle.json` (about 10 KB; 24 clips, only 3 with `shopifyProductId`)
- Modules: `ClipPage01` (396), `ClipBuySheet01` (310), `ClipCommentsSheet01` (214), `VideoCartButton01` (94), `VariantSelector01` (162), `ProductDescription01` (84), `PdpFooter01` (224)

1. **Purpose.** A full-screen vertical reel of shoppable video clips, with like, share and buy through a compact product sheet.

2. **Visual sections.**
   1. `DarkSurfaceStatusBar` (`:212`) gives light status-bar glyphs (`src/theme/systemBars.tsx:35-37`). On web it is a no-op (`systemBars.web.tsx`). The root background is #000000 (`:298`).
   2. **Reel FlatList** (`:213-262`).
      - `pagingEnabled`, `snapToInterval=pageHeight`, where `pageHeight = windowHeight − useBottomTabBarHeight()` (`:85`).
      - `decelerationRate="fast"`, `disableIntervalMomentum`, `initialNumToRender 1`, `maxToRenderPerBatch 2`, `windowSize 3`, `removeClippedSubviews`.
      - The active index comes from `round(offsetY/pageHeight)` (`:129-135`).
   3. **ClipPage01**, one per clip (tile `:174-358`):
      - Poster image underneath, then an expo-video `VideoView` with `contentFit="cover"` and no native controls.
      - A full-page tap target: a double tap within 300 ms likes (never unlikes) and plays a heart burst (Ionicons `heart` 120 in the accent colour; scale 0.4→1.15, 220 ms in, 420 ms out after a 180 ms delay) (`:50-87,223-232`).
      - **Right rail** (`:289-324`): absolute, bottom 16, right 12, gap 8. Buttons are 56×56, radius 8, filled `colors.scrim` rgba(0,0,0,.45), icons 26 white:
        - `volume-mute` / `volume-high`
        - `heart` / `heart-outline`, with the count; pink when liked
        - `chatbubble-ellipses-outline` with a count. **Hidden**, because `COMMENTS_ENABLED=false` (`Clips:57,247`).
        - `share-social-outline`

        Counts are 10.5/600 white.
      - **Product bar** (`:326-355`): absolute, bottom 16, left 16, right 84. Row, gap 12, padding 8, 1px border in `colors.onDarkBorder` (**undefined**), radius 8, fill scrim.
        - Thumbnail 56×72, radius 4.
        - Title 14/600 / lineHeight 20 white, 2 lines. Price 14/700 white, formatted with `formatMoney`.
        - A 52px circular "Buy" button in `colors.primary`, label 12.25/700 white.
      - Playback: plays when `isActive = isFocused && index===activeIndex`. Otherwise it pauses and rewinds to `startMs` (`:254-261`).
      - Seeks to `startMs` on `sourceLoad` (`:242-244`). Loops the window through `timeUpdate` at 0.25 s ticks when `currentTime >= endMs` (`:247-252`). `loop` is native only when there is no trim window (`:213-219`).
      - Mute is a single feed-wide flag, starting muted (`Clips:76`).
   4. **VideoCartButton01** (`:267-269`).
      - Absolute at top `insets.top+6`, right 12.
      - A 36px white circle with `cart-outline` 19 in `colors.text`.
      - Badge at −4/−4: 18px pink, 10/700 white, "99+" cap (tile `:42-92`).
   5. **ClipBuySheet01** (`:271-281`).
      - A transparent slide `Modal`. The area above the sheet is a clear, tappable close region with no scrim.
      - The sheet is 50% of the height, filled `colors.elevated`, top radius 16.
      - Close button: a 36px circle in `colors.surface` at top-right 12/12 with `close` 22. No back arrow, because Clips does not pass `onBack`.
      - Scroll body:
        - Head row: thumbnail 64×80 radius 6, title 17.5/600 lineHeight 26. This uses an unsized `images[0]`.
        - `VariantSelector01` (details in §3.1 (ProductGrid01 / ProductCard01)).
        - `ProductDescription01`, plus a "Brand: " line in bold with the vendor.
        - A horizontal gallery of 135×180 images, radius 8, gap 8, also unsized.
      - Footer, border-top in `colors.border`, bottom padding from `useSheetBottomInset` (max(inset,16)):
        - **In stock:** a star (`star` / `star-outline` 30, accent) on the left; on the right a compare-at price 14 struck-through and muted, then the price 21/700. Below that, `AddToCartButton01`: outlined pink, 52 tall, radius 26, fill `colors.elevated`, `cart-outline` 20, "Add to Cart" 14/600, with a spinner while adding.
        - **Sold out** (`isWaitlist(variant)`): `VariantOutOfStock01` with "Variant Out Of Stock" 17.5/700, "Be the first to know when it's back—waitlist it!", a rule, and an outlined `heart-outline` button reading "Add to Waitlist" or "Login to Waitlist".
      - The sheet has its own `<ToastHost/>` (tile `:267`).
   6. **ClipCommentsSheet01** (`:283-292`).
      - Unreachable, because the comments button is hidden.
      - Design: a dark panel at 50% height with a handle bar 44×4, the title "Comments" 17.5/700 white centred, a rule, and a FlatList of comments (avatar initials 40px, author 14/600, body 14/22).
      - Composer: an avatar, then a pill field 48 tall with `paper-plane-outline` 22.
      - Every colour comes from missing theme slots (§8.1 P9). There is no keyboard avoidance.

3. **Data sources.**
   - `useClipsFeed()` (`:70`) calls `fetchClips()` (`clips.ts:71-100`):
     - When `clips.source === "static"`, it returns `staticClips()`. The file is keyed by the slug `sistersinstyle` (`staticClips.ts:36-38`), which does **not** match this store's slug `ambermarieandco`, so a static fallback would be empty.
     - Otherwise `GET https://live-selling.apptile.io/widget/plugin/video-collections/6a903c14ead1ac1d03702c0e` (`clips.ts:86-88`). Items without a `url` are dropped. `start` and `end` ms are parsed off the URL query with a regex (`:55-62`), and ids come from `shoppable_feed_id` or `clip-<i>`.
   - Then, for each clip, `shopify.products.byId(productIds[0])` runs in parallel (`useClipsFeed.ts:89-93`), using the full `ProductFields`: 100 variants, 20 images and 250 media. Clips whose product does not resolve are dropped.
   - `likes` come from `SEEDED_LIKES` keyed by product GID (`useClipsFeed.ts:28-39`). These ids look like another store's, so for Amber every count is 0.
   - Other hooks:
     - `useCart()`: `addLine`, `itemCount` (`:71`)
     - `useWishlist()`: `has`, `toggle` (`:72`)
     - `useAccount()`: `isLoggedIn`, `signIn` (`:65`)
     - `useWaitlist()`: `isWaitlisted`, `add` (`:66`). This is a local AsyncStorage store under the key `waitlist.entries`.

4. **State** (`:74-83`).
   - `activeIndex`, `isMuted` (starts true), `likedIds` (local, not persisted), `buyProduct`, `addingToCart`, `commentsClipId`, `posted` (local comments keyed by clip id).
   - Global: the cart, wishlist and account stores, and the waitlist module store.

5. **Live Layer keys** (`:93-105`).

   | Key | Fallback |
   |---|---|
   | `clips.page.buyLabel` | tile "Buy" |
   | `clips.page.chromeColor` | tile uses `colors.scrim` |
   | `clips.page.hideProductBar` | — |
   | `clips.page.hideRail` | — |
   | `clips.comments.title` | tile "Comments" |
   | `clips.comments.placeholder` | tile "Add a comment…" |
   | `clips.comments.emptyLabel` | tile "No comments yet. Be the first!" |
   | `clips.buySheet.addToCartLabel` | tile "Add to Cart" |
   | `clips.empty.label` | "No clips yet." |
   | `clips.error.label` | "Couldn't load clips" |
   | `clips.error.retryLabel` | "Retry" |

   **Theme:** `colors.background`, `primary`, `muted`, `onPrimary` (`:87-90`). Tiles add `scrim`, `primary`, `elevated`, `text`, `muted`, `border`, `surface`, `control`, `onPrimary`, plus the missing slots in §8.1 P9.

6. **Analytics.** Page view "Clips". Add to cart goes through the bridge (`addToCart`, `updateCart`, and so on). The favourite star sends `addToWishlist` / `removeFromWishlist`. There are no clip view, like or share events, and **no** `backInStockSubscription` on waitlist add.

7. **Navigation out.**
   - `Cart` (`:268`).
   - Sign-in opens hosted Shopify OAuth through `signIn()` (`:152`), not a route.
   - The system share sheet opens with `product.onlineStoreUrl ?? https://spwxti-kd.myshopify.com/products/<handle>` (`:137-146`).
   - Clips cannot open the PDP.

8. **Buy flow.**
   - `addToCart`: `addLine({merchandiseId, quantity:1})`, then **always** closes the sheet in `finally` (`:164-177`).
   - `handleWaitlist`: if signed out, calls `signIn()`. Otherwise it adds `{variantId, productId}` unless already present, then closes (`:149-162`).

9. **Loading, empty and error.**
   - Loading: a full-screen centred spinner on the **theme background, which is white** (`:184-190`).
   - Error or empty: centred muted text ("Couldn't load clips" or "No clips yet."), plus a pink "Retry" button in both cases (`:192-208`).
   - The dark status bar is not mounted in these states.
   - Add-to-cart failures are silently swallowed (`:169-171`).

10. **Platform differences.**
    - Share uses `{url}` on iOS and `{message:url}` elsewhere (`:142`).
    - `DarkSurfaceStatusBar` has a `.web.tsx` no-op.
    - expo-video handles HLS natively. On web, other screens use `useHlsSource.web.ts`, but ClipPage01 uses expo-video directly.

11. **Route params.** None.

12. **Hard-coded values:**
    - `COMMENTS_ENABLED=false` (`:57`) and `CART_TOP_GAP=6` (`:43`).
    - Root background #000.
    - The "You" comment author (`:114`).
    - The share URL fallback domain (it should be the primary storefront domain).
    - `SEEDED_LIKES`.
    - Tile values: `DOUBLE_TAP_MS 300`, `WINDOW_TICK_S 0.25`, many `#ffffff` literals, rail and bar geometry, "Brand: ", sheet height "50%", `GALLERY 180×3/4`.
    - Copy: "Variant Out Of Stock", "Login to Waitlist".

13. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:67`); `height as any` (`ClipBuySheet01:146`, `ClipCommentsSheet01:126`).
    - **The Cart Hold veto is ignored.** `addLine` returns `CartWriteResult{ok:false}` on a guard refusal (SDK `types.d.ts:337-345`), but Clips never checks it and closes the sheet regardless. That contradicts the tile's own documented intent at `ClipBuySheet01:49-53`, and `cartHold.enabled` is true.
    - A single failed `byId` rejects the whole `Promise.all`, so the entire reel shows the error state (`useClipsFeed.ts:89`).
    - The spinner hangs forever if the Shopify `ready` flag never flips.
    - **Likely bug:** `DarkSurfaceStatusBar` stays mounted after leaving the tab, because tabs are not unmounted, so the light glyphs may persist on white tabs. Verify on a device.
    - The comments feature is dead code with a broken theme and no keyboard handling.
    - The static clips are dead for this brand because of the slug mismatch.
    - `onToggleLike` and `onLike` duplicate logic.


### 3.5 Waitlist — `src/screens/Waitlist/index.tsx` (255 lines)

**Related:** `src/core/hooks/useWaitlist.ts` (113), `src/core/hooks/useWaitlistFeed.ts` (84), `src/core/hooks/useCheckout.ts` (114), `WaitlistCard01` (288), `AddToCartSheet01` (220), `EmptyState01` (150), `SectionHeader01`.

1. **Purpose.** A grid of the variants the shopper is waiting on. Pre-order-eligible variants can be pre-authorised, which adds them to the cart on their selling plan and then offers checkout.

2. **Visual sections.**
   1. **StoreHeader** with `showSearch={false}` (`:221`).
   2. **Body** (`:145-216`). Either:
      - an EmptyState01, or
      - a spinner, or
      - a 2-column FlatList (`numColumns 2`, padded with `null` spacers). The column wrapper uses `alignItems:flex-start`, gap 8, padding h16, paddingBottom 16. Content paddingBottom is `insets.bottom+24`.
   3. **List header:** SectionHeader01 with the title "Waitlist" and a right-hand "`{count} waiting`" in muted 12.25 (`:180-189`).
   4. **WaitlistCard01** (tile `:92-255`):
      - Radius 16, 1px `colors.border`, fill `colors.elevated`.
      - Image at 4:5 aspect, 660px sized URL, placeholder in `colors.surface`.
      - Video badge: a 30px `colors.overlay` circle with a white `play` 16, bottom-left.
      - Opaque star, 22, top-right (white fill in `card` colour with a pink outline or fill).
      - Body (padding h12, t12, b14, gap 10):
        - A title row with the title (17/23, 2 lines) and a `trash-outline` 20 in `colors.logout` #B3341A.
        - Price 17.5/700.
        - Variant label 17, hidden when it is "Default Title".
        - "Added on Jul 27, 2026" at 15 (`formatShortDate`).
      - Full-bleed footer, 50 tall:
        - If `canPreOrder`: a pink "Preauthorize Now" button, 14/600 in `onPrimary`, with a spinner and 0.6 opacity while busy.
        - Otherwise: a `colors.surface` block reading "Waiting for restock" in muted 400.
   5. **AddToCartSheet01** (`:224-245`), shown after a successful pre-authorise.
      - Slide Modal with `colors.backdrop` over an `elevated` sheet with radius 16.
      - Header "Success!" 17.5/600 centred, with a 32px close button (`close` 18, muted, `surface` fill).
      - A rule, then the line: 96×96 thumbnail radius 8, title 14 on 2 lines, price 14/700. Another rule.
      - Buttons: "Proceed to Checkout" (pink, 52 tall, radius 26, spinner while checking out) and "Continue Shopping" (outlined pink).
      - Uses `statusBarTranslucent` and has its own `ToastHost`.

3. **Data sources.**
   - `useWaitlistFeed()` (`:45`) reads `useWaitlist().entries` (AsyncStorage key `waitlist.entries`, `useWaitlist.ts:18`) and calls `shopify.variants.byIds(ids)`, which returns a `StandaloneVariant` with `product{id,title,handle,featuredImage,hasVideo}` and `sellingPlan` (`useWaitlistFeed.ts:60`; SDK `types.d.ts:108-124`). Rows are joined in entry order, newest first, and unresolved variants are dropped.
   - `canPreOrder`: `quantityAvailable<=0 && availableForSale && !!sellingPlan` (`useWaitlistFeed.ts:25-29`).
   - It refetches on every focus (`:98-104`) and whenever the ids change.
   - `useCart().addLine({merchandiseId, quantity:1, sellingPlanId})` (`:136`).
   - `useWishlist()` gives `items`, `toggle`, `refresh` (`:47`). The star toggles by the bare product id, then refreshes the wishlist after an add (`:57-63`).
   - `useCheckout().openCheckout()` (`:71,239`):
     - It first re-reads the cart. If the cart is empty, it shows the toast "Your reservation expired and the item was released." and returns false.
     - If a hold has lapsed, it navigates to `Cart {expired:true}`.
     - Otherwise it attaches the buyer identity (customer access token plus email) and navigates to `Checkout` (`useCheckout.ts:80-111`).

4. **State.**
   - Local: `sheetRow` (`:64`), `preauthorizing` (the variant id, `:69`), `checkingOut` (`:70`).
   - Global: the waitlist module store, the cart, the wishlist, and the account (through `useCheckout`).

5. **Live Layer keys** (`:78-96`).

   | Key | Fallback |
   |---|---|
   | `waitlist.header.title` | "Waitlist" |
   | `waitlist.header.countSuffix` | "waiting" |
   | `waitlist.header.hideCount` | — |
   | `waitlist.header.countColor` | `colors.muted` |
   | `waitlist.empty.title` | "There's nothing in your waitlist." |
   | `waitlist.empty.message` | "If a product is unavailable, you can add it to your waitlist and be notified when it's restocked." |
   | `waitlist.empty.actionLabel` | "Explore Products" |
   | `waitlist.empty.icon` | tile default `cube-outline` |
   | `waitlist.grid.gutter` | 16 |
   | `waitlist.grid.gap` | 8 |

   **Theme:** `colors.background`, `primary`, `muted` (`:73-75`). Tiles add `text`, `border`, `elevated`, `surface`, `muted`, `primary`, `onPrimary`, `overlay`, `logout`, `backdrop`, `emptyIcon`.

6. **Analytics.** Page view "Waitlist". The pre-authorise add goes through the bridge (`addToCart`, and so on). Wishlist toggles send the wishlist events. **No** waitlist, remove or back-in-stock events; `BACK_IN_STOCK` is never fired.

7. **Navigation out.**

   | Trigger | Target and params | Location |
   |---|---|---|
   | Card | `Product {handle, playVideo: true}` | `:119-124` |
   | Empty-state CTA | `Tabs {screen:"Home"}` | `:153` |
   | Checkout | `Checkout` or `Cart {expired:true}` via `useCheckout` | — |
   | Header | `Account`, `NotificationHistory`, `Cart` | — |

   Note: the card passes **a boolean** `playVideo: true`, not "1".

8. **Loading, empty and error.**
   - Empty: EmptyState01, centred (`:146-156`). Details: a 134px `surface` circle with `cube-outline` 58 in `emptyIcon`; title 17.5/700; message muted 14/22; a pink 46-tall "Explore Products" button (radius 8, max width 340).
   - Loading: a centred spinner (`:158-164`).
   - The feed's `error` is **ignored**.

9. **Platform.** None.
10. **Route params.** None.
11. **Hard-coded values:** `COLUMNS=2` (`:35`) and the tile copy "Preauthorize Now", "Waiting for restock", "Added on", "Success!", "Proceed to Checkout", "Continue Shopping". Also the aspect ratio 4/5, radius 16 and font sizes 17/15.

12. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:43`).
    - **The PDP video never auto-plays from Waitlist.** It passes `playVideo: true` (`:122`), but Product checks `=== "1"` (`Product/index.tsx:66`).
    - **Every focus flashes a full spinner and loses scroll position.** `load()` sets `isLoading=true` on every refetch (`useWaitlistFeed.ts:58`), and the grid is replaced (`:158-164`).
    - **A network error shows the empty state** ("There's nothing in your waitlist"), because `error` is never read.
    - The empty state can flash before the AsyncStorage waitlist has loaded: entries start empty, so `load()` sets `isLoading=false` (`useWaitlistFeed.ts:52-56`). This contradicts the comment at `:33`.
    - The pre-authorise flow ignores `CartWriteResult.ok===false` from a Cart Hold veto, so the "Success!" sheet shows even when nothing was added (`:136-137`).
    - Remove happens with no confirmation.
    - Content padding double-counts the bottom inset, which the tab bar already handles (`:177`).
    - `WaitlistCard01`'s comment at `:43` says prices use "the shop's money format", but it uses ProductCard01's symbol map.


### 3.6 Favorites — `src/screens/Favorites/index.tsx` (124 lines)

1. **Purpose.** A grid of saved products from the SDK's local wishlist, persisted in AsyncStorage. It is configured with `wishlistKeepDeleted` (`App.tsx:118`).

2. **Visual sections.**
   1. **StoreHeader** with defaults (`:79`).
   2. Either:
      - EmptyState01 (`:82-88`), or
      - a spinner (`:89-92`), or
      - ProductGrid01 (`:94-114`), with a SectionHeader01 header reading "Favorites" and a right-hand "`{n} saved`" in muted 12.25 (`:102-113`). The cards are ProductCard01, see §3.1 (ProductGrid01 / ProductCard01).
   - There is no pull-to-refresh, no pagination and no `ListEmptyComponent`.

3. **Data sources.**
   - `useWishlist().items` and `toggle` (`:31`). The SDK hydrates products through a `nodes` batch.
   - `useShopify().ready` (`:30`).
   - Products are the items whose `product` resolved (`:61-63`).

4. **State.** No local state. Global: the wishlist context.

5. **Live Layer keys** (`:38-55`).

   | Key | Fallback |
   |---|---|
   | `favorites.header.title` | "Favorites" |
   | `favorites.header.countSuffix` | "saved" |
   | `favorites.header.hideCount` | — |
   | `favorites.header.countColor` | `colors.muted` |
   | `favorites.empty.title` | "There's nothing in your favorites." |
   | `favorites.empty.message` | "If there's a product you like, tap the star, and it will show up in the list here!" |
   | `favorites.empty.actionLabel` | "Explore Products" |
   | `favorites.empty.icon` | tile default `cube-outline` |
   | `favorites.grid.columns` | tile default |
   | `favorites.grid.gutter` | tile default |
   | `favorites.grid.gap` | tile default |

   **Theme:** `colors.background`, `muted`, `primary` (`:33-35`).

6. **Analytics.** Page view "Favorites". The star sends `removeFromWishlist` / `addToWishlist` through the bridge, and the toast "Removed from favorites".

7. **Navigation out.**
   - `Product {handle, playVideo?:"1"}` (`:70-75`).
   - Empty-state CTA: `Tabs {screen:"Home"}` (`:87`).
   - Header routes.

8. **Loading, empty and error.**
   - `showEmptyState = ready && items.length===0` (`:68`).
   - `isHydrating = (!ready || products.length===0) && items.length>0` shows a spinner (`:67`).
   - No error UI.

9. **Platform.** None.
10. **Route params.** None.
11. **Hard-coded values:** the copy above and `REM`.

12. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:28`).
    - **Perpetual spinner.** If every stored favourite resolves to `null` (deleted or unpublished, and kept because of `wishlistKeepDeleted`), then `products.length===0 && items.length>0` is true forever. `isHydrating` does not distinguish `undefined` (still loading) from `null` (gone) (`:67`; SDK `types.d.ts:739-743`).
    - The SDK's `item.basic` snapshot (title, image, price) could render before hydration but is not used.


### 3.7 Collection — `src/screens/Collection/index.tsx` (237 lines)

**Related:** `useCollectionFeed` (121 lines; Collection does **not** use `useCatalogFeed`), `FilterSheet01` (317), `ProductGrid01` (138), `ProductCard01` (363), `SettingsHeader01` (117), `HeaderIconButton01`.

**`PLPFilterSort01` is an empty 0-byte file (along with its `parity.json`) and is not used. There is no sort UI anywhere in the app.**

1. **Purpose.** A paginated product grid for one collection. Every Shop row lands here, as does `collections/:handle`.

2. **Visual sections.**
   1. **Header** (`:129-148`): a `SafeAreaView` top edge on the theme background, with **SettingsHeader01** (tile `:48-100`).
      - Row padding h12 / v8.
      - Back: a HeaderIconButton01 with `chevron-back` 24 in the title colour.
      - Centred title: the collection title in 15.75/600, 1 line, or " " while loading.
      - Right: a HeaderIconButton01 with `cart-outline`, bordered, `badge=itemCount`, going to `Cart`. An empty 40px slot takes its place if `hideCart` is set.
      - There is **no** hairline under this header.
   2. **Filter row** as the list header (`:180-191`):
      - Right-aligned, padding h16, t12, b8.
      - A 44×44 button, radius 8, 1px `colors.control` border, `options-outline` 22 in `colors.text`.
      - **No applied-filter dot**, unlike Home and Search.
      - Shown even when the collection has no facets.
   3. **ProductGrid01** (`:167-205`): 2 columns, pull-to-refresh, `onEndReached` threshold 0.4, and a footer spinner while paging.
   4. **FilterSheet01** (`:208-218`), with Live Layer label props.
      - Slide Modal over `colors.backdropStrong` (rgba .5).
      - Sheet in `colors.elevated`, top radius 16, max height 80%.
      - Header "Filters" 17.5/700 with `close` 22.
      - A "Show In Stock Only" checkbox (22px, radius 4, accent border; filled accent with a `checkmark` 16 when on), taken from `filter.v.availability` where `available:true`.
      - One chip group per LIST facet except availability. Group label 15.75/700. Chips: padding h16 / v9, radius 20, 1px border (`control`, or accent when on), fill accent when on, text 12.25 (`onPrimary`/600 when on).
      - PRICE_RANGE facets are ignored.
      - Empty copy: "No filters available for this collection."
      - Footer: "Clear All" (outlined accent, radius 24, padding v14) and "Apply" (filled accent). Edits are a draft until Apply. Bottom spacer from `useSheetBottomInset`.

3. **Data sources.**
   - `useCollectionFeed(handle, toProductFilters(selected))` (`:48-49`) calls `shopify.collections.products(handle,{first: 10·n, filters})`. There is no `sortKey`, so COLLECTION_DEFAULT order applies. The query also returns the collection title and facets.
   - `useWishlist()` (`:53`) and `useCart().itemCount` (`:54`).

4. **State.**
   - Local: `selected` (`:41`, reset when the handle changes at `:46`), `filterVisible` (`:42`), and the ref `viewedCollection` (`:68`).
   - Global: the cart and wishlist.

5. **Live Layer keys.**
   - Screen (`:88-102`):

     | Key | Fallback |
     |---|---|
     | `collection.header.backIcon` | "chevron-back" |
     | `collection.header.cartIcon` | "cart-outline" |
     | `collection.header.titleColor` | `colors.text` |
     | `collection.header.titleTypography` | — |
     | `collection.header.hideCart` | — |
     | `collection.filter.icon` | "options-outline" |
     | `collection.filter.hide` | — |
     | `collection.grid.columns` | tile default |
     | `collection.grid.gutter` | tile default |
     | `collection.grid.gap` | tile default |
     | `collection.grid.emptyLabel` | "Nothing here yet." |
     | `collection.error.label` | "Couldn't load products" |
     | `collection.error.retryLabel` | "Retry" |

   - Filter sheet (`:104-115`), all falling back to tile defaults: `collection.filterSheet.title`, `inStockLabel`, `clearLabel`, `applyLabel`, `emptyLabel`, `accentColor`, `chipBorderColor`, `chipRadius`, `backgroundColor`, `backdropColor`.
   - **Theme:** `colors.background`, `text`, `muted`, `primary`, `onPrimary`, `control` (`:80-85`).

6. **Analytics.**
   - Page view "Collection".
   - `track(Events.COLLECTION_VIEW, {listId: handle, listName: title ?? handle, currency, items: products.map(productParams)})`, once per handle after the first page loads (`:68-78`).
   - Bridge cart and wishlist events.

7. **Navigation out.**
   - `Product {handle, playVideo?:"1"}` (`:117-122`).
   - Back: `goBack()`, or `Tabs {screen:"Shop"}` if there is nothing to go back to (`:124-125`).
   - `Cart` (`:143`).

8. **Loading, empty and error.**
   - Loading: a centred spinner in place of the grid (`:150-153`).
   - Error: "Couldn't load products" plus a "Retry" pill (`:154-165`).
   - Empty: "Nothing here yet." in muted 14, padding 32 (`:193-197`).
   - An unresolved handle gives an empty grid with the title " ". There is no "not found" state.

9. **Platform.** None.
10. **Route params.** `{ handle?: string }` (`:39`). Deep link `collections/:handle` (`AppNavigator.tsx:71`).
11. **Hard-coded values:** filter button 44px, retry styles, `REM`, and the "Filter products" / "Cart" accessibility labels.

12. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:36`); `ui.filterIcon as any` (`:188`).
    - `listName: title ?? handle` never falls back, because `title` is always a string, possibly empty (`:74`).
    - The filter button shows without facets and has no applied indicator.
    - The same double-fetch after reset as on Home (`useCollectionFeed.ts:52-95`).


### 3.8 Search — `src/screens/Search/index.tsx` (309 lines)

**Related:** `src/core/hooks/useSearchFeed.ts` (126), `SearchHeader01` (171), `EmptyState01`, `ProductGrid01`, `FilterSheet01`.

1. **Purpose.** Debounced product search with a count, facets, pagination, and a no-results fallback grid.

2. **Visual sections.**
   1. **SearchHeader01** (`:253-262`; tile `:46-133`).
      - `SafeAreaView` top edge on the theme background. Row gap 8, padding h12, bottom 8.
      - `chevron-back` 26 in a 32×40 box.
      - A pill field: 48 tall, radius full, 1px `colors.control` border, padding h16, gap 10. It holds `search-outline` 22, a `TextInput` (14 in the body font; `autoFocus`, `autoCorrect` off, `autoCapitalize` none, `returnKeyType` search), and a `close-circle` 20 clear button in muted when there is text.
      - A cart button: 40px circle, 1px `control` border, `cart-outline` 20, pink badge at −2/−2.
      - It does **not** reuse HeaderIconButton01.
   2. **Body** (`:153-249`):
      - **Prompt** (empty term): EmptyState01 with `search-outline`, a 160px circle, a 72px icon, the title "Looking for something? Start searching!" in `typography.display` (30/400), and an empty message (`:154-165`).
      - **Loading:** a centred spinner (`:167-173`).
      - **Error:** "Couldn't load results" plus "Retry" (`:175-189`).
      - **No match** (`:191-208`): a ProductGrid01 of 10 fallback products. Its header is EmptyState01 `align="top"` (paddingTop 64) with `close-circle-outline`, the title `We couldn’t find any results for "<term>"`, and the message "But don’t worry! Check out our products to discover something new!".
      - **Results** (`:211-248`): a ProductGrid01 with a header row (padding h16, t16, b8):
        - `Showing Results for "<term>"` in 21/700.
        - `found {totalCount} items` in muted 14.
        - A 44px filter button with `options-outline` 22 and an 8px applied dot.
        - The pagination footer spinner.
   3. **FilterSheet01** (`:265-274`), with default copy.

3. **Data sources.**
   - `useDebouncedValue(term, 350)` (`:48`).
   - `useSearchFeed(trimmed, filters)` calls `shopify.products.search(query,{first:10·n, filters})` (`useSearchFeed.ts:79-82`). That is the SDK's `SearchProducts` GraphQL: `search(query, types:[PRODUCT], productFilters, sortKey, reverse)` returning `totalCount`, `nodes`, `pageInfo` and `productFilters` (`queries.js:248-282`). No `sortKey` is sent, so RELEVANCE applies.
   - Fallback: `shopify.products.list({first:10})` with no sort (`:82`).
   - `useCart().itemCount` and `useWishlist()`.

4. **State.**
   - Local: `term`, `selected` (reset when the trimmed term changes, `:53`), `filterVisible`, `fallback` (`:43-46`), and the ref `reportedQuery` (`:69`).
   - Inside the hook: `products`, `filters`, `totalCount`, `hasMore`, `visibleCount`, `isFetching`, `error`, `reloadToken`.

5. **Live Layer keys** (`:107-130`).

   | Key | Fallback |
   |---|---|
   | `search.header.placeholder` | tile "Search" |
   | `search.prompt.title` | "Looking for something? Start searching!" |
   | `search.prompt.icon` | "search-outline" |
   | `search.noMatch.icon` | "close-circle-outline" |
   | `search.noMatch.subtitle` | "But don’t worry! Check out our products to discover something new!" |
   | `search.results.prefix` | "Showing Results for" |
   | `search.results.foundPrefix` | "found" |
   | `search.results.foundSuffix` | "items" |
   | `search.filter.icon` | "options-outline" |
   | `search.filter.hide` | — |
   | `search.error.label` | "Couldn't load results" |
   | `search.error.retryLabel` | "Retry" |
   | `search.placeholder.circleSize` | 160 |
   | `search.placeholder.iconSize` | 72 |
   | `search.grid.columns` | tile default |
   | `search.grid.gutter` | tile default |
   | `search.grid.gap` | tile default |

   **Theme:** `colors.background`, `text`, `muted`, `primary`, `onPrimary`, `control`, `typography.display` (`:93-104`). SearchHeader01 also reads `typography.body`.

6. **Analytics.**
   - Page view "Search".
   - `track(Events.SEARCH, {term, totalItemsSearch: totalCount})`, once per debounced term (`:69-74`).
   - **BUG:** on the render where `trimmed` changes, `isLoading` is still false, because the fetch effect's `setIsFetching(true)` has not landed yet. So the event fires immediately with the **previous term's `totalCount`**, which is 0 on the first search, and then the ref blocks the correct report.

7. **Navigation out.**
   - `Product {handle, playVideo?:"1"}` (`:134-142`).
   - Back: `goBack()`, or `Tabs {screen:"Home"}` (`:258-260`).
   - `Cart` (`:261`).

8. **Loading, empty and error.** As listed under visual sections above. There is no pull-to-refresh.
9. **Platform.** None.
10. **Route params.** None; it takes no initial query.
11. **Hard-coded values:**
    - `DEBOUNCE_MS=350`, `FALLBACK_COUNT=10` (`:32-33`).
    - The no-match title template (`:200`), which is not in Live Layer.
    - The filter sheet's "No filters available for this collection." copy is wrong on Search.
    - `&quot;` quoting (`:221`).

12. **Types, dead code and bugs.**
    - `useNavigation<any>` (`:37`); `ui.filterIcon as any` (`:234`).
    - The stale-count analytics bug above.
    - A one-render flash of the previous results, or the fallback, when the term changes, because the state reset happens in an effect.
    - SearchHeader01 duplicates the cart button instead of using HeaderIconButton01.


### 3.9 Product (PDP) — `src/screens/Product/index.tsx` (446 lines)

**1. Files**
- `src/screens/Product/index.tsx` (446 lines).
- Tiles:
  - ProductMediaSlider01 (550)
  - ProductZoom01 (284)
  - VariantSelector01 (162)
  - ProductDescription01 (84)
  - PdpOverlayControls01 (185)
  - AddToCartSheet01 (220)
  - PdpFooter01 (224), which contains AddToCartButton01, VariantOutOfStock01 and PdpPriceRow01
- Utils:
  - `src/core/utils/variants.ts` (97)
  - `stock.ts` (62)
  - `description.ts` (123)
  - `share.ts` (50). **The PDP does not use share.ts.**
- **WishlistButton, RecommendedProductsCarousel01 and AddToCartButton are 0-byte placeholder files and are not used anywhere.**

**2. Purpose.** Loads a product by handle. Shows the media pager, title, variant chips and rich description, with a pinned footer that is either price + Add to Cart or Variant Out Of Stock + waitlist. After an add it opens a "Success!" sheet that can go straight to checkout.

**3. Visual sections, top to bottom**
1. Top spacer of `insets.top + 20` (:284).
2. **ProductMediaSlider01** (:286-293). A full-width square pager (height = measured width).
   - Paged horizontal FlatList (Slider :389-434).
   - Image slide: `Image` with cover fit, bg `surface`, URL from `sizedImageUrl(posterUrl, width)` (adds `?width=` capped at 1600 with pixelRatio 3; `ProductCard01/index.tsx:65-75`). A tap opens zoom (:131-170).
   - Video slide: expo-video `useVideoPlayer` with loop, starts muted, plays only on the active slide, `contentFit="contain"` on `elevated` bg, native controls only in fullscreen (:172-225). An external video with no `videoUrl` shows its poster instead.
   - Overlays:
     - Caption "Featured live" (:437-441): rgba(255,255,255,0.85), 15.75 semibold, bottom 56 / left 14.
     - Mute button (:443-454): 40px circle bottom-left 12, `volume-mute-outline` / `volume-high-outline`.
     - Dots pill (:456-465, MediaDots :228-294): centred bottom 12, height 32, `elevated` bg. Dots are 8px (active 10), gap 6, active `primary`, inactive `dotInactive`. At most 7 are visible and the pill scrolls itself.
     - "Play Videos" pill (:467-481): bottom-right, 26h radius 13, text 10.5 semibold in `primary` + `play` icon 11. Shown only when an image is active and the product has a video.
     - Zoom button (:486-497): `expand-outline`.
     - Video controls (:499-518): `play`/`pause` and `resize-outline` (fullscreen).
     - Controls are 48px circles, `elevated` fill, hairline border in `hairline`, icon `videoIcon` (:94-129).
   - No media: an empty `surface` square (:382-384).
3. A 30dp gap (:295) and a 2px rule in `border` (:296).
4. Body (:298-332), paddingH 16, top 20, gap 16:
   - Title row (:299-320). Title 17.5 / lineHeight 24.5 in LL colour/typography.
   - Auction badge (:304-308): `primary` pill radius 6, "This item is being auctioned" 12.25/600 in `onPrimary`. Shown when the product has the `SEARCH-BLOCKED` tag (`ProductCard01:85-87`).
   - Share button (:310-319): 44px circle with a 1px border in ink, `share-outline` 20.
   - Low-stock line (:322): `destructive`, 14.
   - **VariantSelector01** (:324-329).
   - **ProductDescription01** (:331).
5. **PdpOverlayControls01**, absolutely positioned at `top=insets.top` outside the ScrollView (:336-343).
6. Pinned footer (:345-374): border-top 1 in `border`, `paddingBottom: insets.bottom||16`.
   - If the variant is out of stock or the product is auctioned: **VariantOutOfStock01** (:347-353).
   - Otherwise: **PdpPriceRow01** (:356-361), a 1px rule, and **AddToCartButton01** with padding 16 (:363-371).
7. **AddToCartSheet01** modal (:376-395).
8. **ProductZoom01** modal (:398-404).

**4. Data sources**
- `useShopify().ready` (:64).
- `shopify.products.byHandle(handle)` inside an effect on `[handle, ready]` (:85-105). There is no refetch on focus.
- `useCart()` → `addLine`, `cart`, `itemCount` (:79).
- `useWishlist()` → `has`, `toggle` (:80).
- `useAccount()` → `isLoggedIn`, `signIn` (:81).
- `useWaitlist()` → `isWaitlisted`, `add` (:82). The waitlist is local AsyncStorage `waitlist.entries` (`useWaitlist.ts:18-38`); `add` toasts "Added to waitlist" (:92).
- `useCheckout().openCheckout` (:83). This is the app hook, not the SDK's.
- Cart Hold "held-out" memory via `useSyncExternalStore(subscribeHeldOut, () => isHeldOut(activeVariant?.id))` (:165; `cartHold.ts:72-102`, 60s window).
- Stock ceiling: `canTakeMore(activeVariant, quantityInCart(cart, id))` (:244; `stock.ts:28-62`).

**5. State**
- Local: `product`, `isLoading`, `error`, `selection`, `sheetVisible`, `zoomUrl`, `adding`, `checkingOut` (:68-77).
- Derived: `defaultSelection = initialSelection(variants)`, which picks the first `availableForSale` variant (`variants.ts:37-41`). Also `activeVariant = findVariant` (:156).
- Options: Title/"Default Title" is filtered out and options are sorted Color → Colour → Size → rest (`variants.ts:59-81`).
- Global: SDK cart and wishlist contexts, `useAccount` module store, waitlist module store, cartHold `heldOut` Map.

**6. Live Layer keys** (:130-148), fallback in parentheses:
- `product.lowStock.message` ("Hurry! Only a few pieces left.")
- `product.lowStock.hide`
- `product.title.color` (`colors.text`)
- `product.title.typography`
- `product.share.hide`
- `product.zoom.hide`
- `product.zoom.closeLabel` ("Close")
- `product.addToCart.label`
- `product.addToCart.soldOutLabel`
- `product.price.selectionPrefix`
- `product.media.playVideosLabel`
- `product.media.videoCaption`
- `product.media.hideVideoCaption`
- `product.outOfStock.title`
- `product.outOfStock.message`
- `product.error.label` ("Couldn't load this product")
- `product.error.backLabel` ("Go back")

Theme tokens read by the screen (:121-127): `background`, `text`, `muted`, `primary`, `onPrimary`, `border`, `destructive`. Tile tokens are listed under each tile below.

**7. Analytics**
- `productView` with `productParams(product)`, deliberately without a variant, once per `product.id` (:116-119; `events.ts:147-160`).
- Indirect, through the SDK event bus (`AnalyticsBridge.tsx:83-146`):
  - An add → `updateCart` + `addToCart` + `updateCartQuantity` + `customUpdateCart`.
  - The favourite star → `addToWishlist` / `removeFromWishlist` (:149-163).
- `pageView` / `screen` come from `AnalyticsProvider.tsx:146-174`.
- **Not fired:**
  - `initiateCheckout` when checking out from the sheet.
  - `selectProduct`.
  - `backInStockSubscription` on a waitlist add (declared at `events.ts:79` but never used).

**8. Navigation out**
- Back: `goBack()`, or if there is no history `navigate("Tabs",{screen:"Home"})` (:176-177; also the error button :194 and the overlay back :340).
- Waitlist add → `navigate("Tabs",{screen:"Waitlist"})` (:233).
- Cart icon → `navigate("Cart")` (:342).
- Sheet checkout through `useCheckout`:
  - `navigate("Cart",{expired:true})` (`useCheckout.ts:104`), or
  - `navigate("Checkout")` (`useCheckout.ts:109`).

**9. Loading / empty / error**
- Loading: centred `ActivityIndicator` in `primary` on `background` (:179-185).
- Error or no product: muted text `ui.errorLabel` plus a "Go back" button (`primary` fill, radius 8, padding 24×10, text 14/600) (:187-201).
- Stock ceiling reached: toast "No more stock available" (:245).
- A Cart Hold refusal toasts the SDK message (`cartHold.ts:149-152`), e.g. "That just sold out — someone else is holding the last of it." or "Could not reserve that — please try again." After a sold-out refusal the footer flips to out-of-stock for 60s.

**10. Platform**
- Share (:274): iOS gets `{url}`, Android gets `{message:url}`.
- ProductZoom01 is a Modal with `statusBarTranslucent`; Android hardware back closes it (Zoom :239-248).
- AddToCartSheet01 is a Modal with `statusBarTranslucent`, needed for Android (:108-110).
- The slider syncs on `onScroll` because react-native-web never fires the momentum events (:353-380).
- Video fullscreen uses `VideoView.enterFullscreen`.

**11. Route params.** `{ handle?: string; playVideo?: string }`, where `playVideo === "1"` opens on the first video (:65-66; `variants.ts:90-97`). Deep link `products/:handle` (`AppNavigator.tsx:70`). Home and Collection pass `playVideo:"1"` when the card image is tapped.

**12. Auth gating.** Viewing needs no sign-in. The waitlist needs a customer: when signed out the button reads "Login to Waitlist" (`PdpFooter01:128`) and tapping it calls `signIn()` (:223-226).

**13. Hardcoded values that should move to config**
- `LOW_STOCK_MESSAGE` (:56).
- "This item is being auctioned" and "This product is currently unavailable as it is part of an active auction." (:306, :349-350).
- Toast "No more stock available" (:245).
- Accessibility label "Share" (:313).
- `LOW_STOCK_THRESHOLD=10` (`variants.ts:51`) and `OPTION_ORDER` (`variants.ts:59`).
- Share fallback `https://${APP_CONFIG.shopify.storeDomain}/products/${handle}` (:272), which is the myshopify domain.
- Sizes: 44 share button, 30 media gap, 2px rule.

**14. Bugs, `any`, dead code**
- **The waitlist button is given the add-to-cart label.** `waitlistLabel={ui.addToCartLabel}` (:352). If `product.addToCart.label` is set, the waitlist CTA shows that text instead of "Add to Waitlist".
- The LL title typography is passed raw (`ui.titleTypography as any`, :301) instead of through `toTextStyle`. A unitless lineHeight would collapse the text (see `typography.ts:1-13`).
- Price row and sheet always show `product.priceRange.min` (:203-205, :357, :380), never `activeVariant.price`. Picking a variant with a different price does not change the price. The sheet thumbnail is the product's first image, not the variant's (:381).
- A missing `handle` (or `ready` never becoming true) spins forever, because `isLoading` starts true and the effect returns early (:69, :86).
- `handleAddToCart` uses try/finally with no catch (:248-256). The SDK throws when Shopify refuses a line, which becomes an unhandled rejection.
- A `limit` result (`ok:false`) is silent: `EVENT_TOAST` has no `cart:limitExceeded` / `cart:outOfStock` entries, and `result.message` is ignored.
- `EVENT_TOAST` is typed `Record<ShopifyEvent['type'],…>` but lists 4 of 15 keys (`App.tsx:42-49`), which is a TypeScript error.
- **Auctioned products show a dead button.** `VariantOutOfStock01` still renders the heart CTA with `onAddToWaitlist={undefined}` (:351), so it does nothing.
- An impossible option combination shows out-of-stock, and its waitlist tap returns early because `!activeVariant` (:229): another dead tap.
- `AddToCartButton01 soldOut={!activeVariant}` can never be true, because a null variant is already routed to the out-of-stock branch (:210, :365). The `soldOutLabel` LL key is therefore dead.
- Low stock uses the product's `totalInventory`, not the variant's (:206).
- Share duplicates `utils/share.ts` but falls back to the myshopify host. Live and Replay use `productShareUrl` → the public host `ambermarieandcompany.com` (`share.ts:28-50`), so links are inconsistent.
- `useNavigation<any>()` (:61); `eslint-disable` on exhaustive-deps (:118).

**PDP tiles**
- **VariantSelector01.** Per option:
  - Prompt "Size: M" or "Select a size" (14, `text`) (:87-91).
  - Horizontal chip ScrollView with gap 10.
  - Chip: min 44, height 44, radius 9999, border 1, paddingH 14. Selected = `primary` fill + `onPrimary` text, weight 600. Unselected = transparent + `control` border (:108-128).
  - Under each chip, 10.5 `muted`: "Waitlist" when sold out, else "N Left" from `quantityAvailable` (:131-139).
  - The PDP never passes `waitlistLabel`, `leftSuffix` or `hideStockCounts`.
- **ProductDescription01.**
  - Blocks with gap 10; body 14/21 in `text`.
  - Bold spans use `typography.display.fontFamily` + 700.
  - Bullet rows: "•", gap 8, paddingLeft 4 (:51-75).
  - Parsing (`description.ts:88-123`) handles `<strong>`/`<b>`, block tags, `<br>`, entities, and `**x**` / `***x***` emphasis.
- **PdpOverlayControls01.**
  - Row absolute at left/right 12.
  - Buttons: 40px circles, `scrim` bg, icon 22 in `onPrimary`.
  - Icons: `chevron-back`; `star` / `star-outline` (filled star in `primary`); `cart-outline` with badge (18px, `primary`, 10/700, capped at "99+") (:48-157).
  - Hardcoded accessibility labels: "Go back", "Add to favorites" / "Remove from favorites", "Cart".
- **AddToCartSheet01.**
  - Slide Modal; `backdrop` scrim closes on tap.
  - Sheet in `elevated`, top radius 16.
  - Header: 32 spacer, "Success!" 17.5/600, close button 32px `surface` circle with `close` 18 in `muted`. Then a rule.
  - Line: 96 thumbnail radius 8, title 2 lines 14/21, price 14/700. Then a rule.
  - Buttons: "Proceed to Checkout" (`primary` fill, 52h radius 26, spinner while `checkingOut`) and "Continue Shopping" (outlined in `primary`).
  - Bottom padding from `useSheetBottomInset` (at least 16).
  - Has its own `ToastHost` inside the Modal (:195).
- **PdpFooter01.**
  - AddToCartButton01 (:45-92): outlined, fill `elevated`, border `primary` (`control` when sold out), 52h radius 26, `cart-outline` 20 + 14/600 label. Defaults "Add to Cart" / "Sold out"; spinner while loading.
  - VariantOutOfStock01 (:110-153): "Variant Out Of Stock" 17.5/700; "Be the first to know when it's back—waitlist it!" 14/21 `muted`; rule; outlined CTA with `heart-outline` + "Add to Waitlist" / "Login to Waitlist".
  - PdpPriceRow01 (:169-199): padding 16. Left: "Your Selection: Ivory / L" 14. Right: price 21/700 + compare-at 14 `muted` struck through.
- **ProductZoom01.**
  - Fade Modal on a black backdrop.
  - Pinch 1–4×, double-tap to 2.5×, pan clamped to image edges, drag down >120 dismisses when at 1× (:54-196).
  - Image width = window width × PixelRatio × 2, capped at 2048.
  - Close button top 48 / right 16, 40×40 rgba(0,0,0,0.4) with white `close` 24.
  - Declares its own `GestureHandlerRootView` inside the Modal; uses `DarkSurfaceStatusBar`.


### 3.10 Cart — `src/screens/Cart/index.tsx` (846 lines)

**1. Files**
- `src/screens/Cart/index.tsx` (846 lines).
- Tiles: CartLineRow01 (468), CartSummaryBar01 + CartEmpty01 (335), CartOrderNote01 (240), CartStoreCredit01 (92), AuctionWins01 (313), SettingsHeader01 (117), TopTabs01 (130), ConfirmDialog01 (175).
- Services/hooks: `cartAssist.ts` (407), `useCartAssist.ts` (114), `cartLinePlans.ts` (105), `auctionCheckout.ts` (181), `auction.ts` (253), `useAuctionWins.ts` (158), `cartHold.ts` (203).
- `CartSourceStamp.tsx` (71) is mounted app-wide (`App.tsx:160`), not by the Cart screen.
- `productGroups.ts` is **not used by Cart**. It is only used by `useCatalogFeed` on Home, and it is disabled in config (`productGroups.enabled:false`).

**2. Purpose.** The shopping cart plus an "Items You Won" auction tab, both behind one tab strip. Handles quantity edits, the order note, a read-only store-credit panel, the automatic app discount code, Cart Hold expiry, giveaway prizes and checkout.

**3. Visual sections**
1. **SettingsHeader01** in a top SafeArea (:626-636).
   - Title `"{title} (qty)"`, left-aligned; the count is `cart.totalQuantity`.
   - Back icon from LL (`chevron-back`); the right slot is an empty `HeaderSlot01`.
   - Header: paddingH 12 / V 8, 40px back box with icon 24, title 15.75/600 (`SettingsHeader01:69-115`).
2. **TopTabs01** (:638-645) with tabs "Cart" and "Items You Won". Labels 15.75 (active `primary`/600 with a 3px underline, inactive `text`/500), `background` bg, bottom border.
3. **Auction tab** (:647-683):
   - Signed out: `CartEmpty01` with `trophy-outline`, "Sign in to see the items you've won.", action "Sign In" (spinner) (:651-657).
   - Loading: spinner (:658-661).
   - Empty: `CartEmpty01` with trophy, "There are currently no items you've won!", "Continue Shopping" → Home (:662-668).
   - Otherwise **AuctionWins01** (:670-682).
4. **Cart tab**:
   - `loading && isEmpty`: spinner (:684-687).
   - Empty: **CartEmpty01** (`cart-outline` 48 in `control`, "Your cart is empty." 14 `muted`, "Start shopping" pill 48h radius 24 in `primary`) (:688-693; `CartSummaryBar01:253-294`).
   - Otherwise a FlatList of **CartLineRow01** (:695-780), with **CartOrderNote01** as the list footer (:712-730).
5. Pinned footer, cart tab with lines only (:783-817), `paddingBottom insets.bottom||16`: **CartStoreCredit01** (:428-436, :787) above **CartSummaryBar01** (:788-815).
6. Auction tab bottom-inset spacer (:819-821).
7. **ConfirmDialog01** "Expired items in your cart": `time-outline`, single "Got it" button (:827-836).

**CartLineRow01** (row padding 16, gap 12, bottom border in `border`):
- 96 thumbnail, radius 8, on `surface`.
- Title 12.25/17.5, 2 lines.
- `"Size {variantTitle}"` 10.5 `muted`, hidden for "Default Title". The "Size" prefix is applied to any variant title.
- Price 12.25/700. This is the **variant** price, not `cost.totalAmount`; `free` renders 0 (:280).
- Pre-order pill (:365-375): `brandSoft` fill, `primary` ink, `time-outline`, "Pre-order" 9.6/700, plus a note "Charged today, shipped when it arrives" or "{now} today, {later} on fulfilment".
- Hold line (:382-391): "Reserved till 9:30 PM" 10.5/600 in `primary`, switching to "Reservation expired" in `muted` via a one-shot timer (:38-59).
- Controls (:393-431):
  - `remove` / `add` steppers: 32px circles, `control` border, icon 16.
  - Quantity 14.
  - `trash-outline` 18 in `muted`, pushed right.
  - The `+` is disabled once quantity reaches `quantityAvailable`, unless the line is a pre-order (:268, :410).

**CartSummaryBar01** (border-top 1):
- Single row "Subtotal" 14 `muted` / amount 17.5/700 (:195-198).
- Breakdown mode when a discount is present (:161-193):
  - Subtotal row.
  - `Discount (CODES)` row with `-$x` in `success`.
  - Hairline, then "Total" 17.5/700.
- "Checkout" button: 52h radius 26 `primary`, dimmed to 0.6 when disabled, spinner while loading.
- Footnote "Shipping and taxes calculated at checkout" 10.5 `muted`, centred.

**CartOrderNote01** (card on `surface`, border, radius 12, margins 16/16/8):
- `create-outline` 20 + "Order Note" 14/600.
- 2-line preview of the note when collapsed.
- Action: outlined pill "Add" / "Edit" (radius 18, `primary`), or "Done" text, or a spinner.
- Expanded: multiline TextInput (autoFocus, maxLength 500, radius 8, min height 70) with "Saved" and an "n/500" counter.

**CartStoreCredit01** (card on `surface`, radius 12, marginH 16 / bottom 12): `wallet-outline` 20 + "Store Credit" 14/600, balance 14.9/700 on the right.

**AuctionWins01**:
- Banner "🏆 ITEMS YOU WON 🏆" 15.75/700 + "Claim it before they're gone".
- Rows styled like cart rows: title 12.25/600, variant, "Your Bid: $x".
- Giveaway row: `brandSoft` wash, "Price:" + retail price struck through + "FREE", `gift-outline` 26 in `primary`.
- Footer on `elevated`: credit slot, "Subtotal" + sum of bids, 52h Checkout button, footnote, error text in `destructive` (:115-244).

**4. Data sources**
- `useCart()` → `cart`, `loading`, `addLine`, `updateLine`, `removeLine`, `refresh`, `updateNote`, `applyDiscountCodes` (:52-53); `moneyToCents` (:19).
- `useAccount()` → `isLoggedIn`, `signIn`, `storeCreditAmount`, `storeCreditCurrency` (:54, :138).
- `useAuctionWins()` (:55):
  - `fetchAuctionWins` reads the Customer Account API metafield `auction.winner` (`auction.ts:130-138, 168-174, 224-242`).
  - Then `shopify.products.byIds` (`useAuctionWins.ts:86-88`).
  - Loads on mount **and** on focus (:116-124).
- Wins checkout → `createAuctionCheckout`, a raw Storefront `cartCreate` POST to `https://{storeDomain}/api/{apiVersion}/graphql.json` (`auctionCheckout.ts:34-72, 109-181`).
- `useCartAssistOnFocus()` (:142) → `syncCartAssist` (`cartAssist.ts:326-400`):
  - Customer Account API metafields `Apptile-CartAssist.smart_cart_id` and `smart_cart_checkedout_ids` (:189-239).
  - POST `{cartAssist.apiUrl}/update` (:114-132).
  - POST `mergeApiUrl` (:161-177).
  - SDK `adopt` / `refresh` / `reset`.
- `fetchCartLinePlans(cartId)` (:218-230): raw Storefront query for `sellingPlanAllocation`, keyed on cart id plus a line signature (`cartLinePlans.ts:33-105`).
- Cart Hold helpers `holdExpiresAt`, `isHeld`, `nextHoldExpiry` (:25). A timer refreshes the cart at 1s/30s/60s/90s/120s/150s after the next expiry (:232-243).
- LL `settings.cart.appDiscountCode` → `applyDiscountCodes([...existing, code])` once per cart+code, on focus (:162-191).
- Giveaway branding: `updateLine(id, qty, [...attrs, {_giveawayItem:"true"}])` (:519-534).

**5. State**
- Local: `activeTab` (:83), `expiredOpen` (:102), `isMutating` (:125), `checkingOut` (:131), `signingIn` (:132), `linePlans` (:216), `noteDraft` / `savingNote` / `noteSaved` (:254-256).
- Refs: `discountLatest`, `discountAttempted`, `knownNote`, `cartRef`, `brandedPrizes`.
- Global: SDK cart context, `useAccount` store, Cart Assist module variables (`inFlight`, `lastReported`, `lastAnnounced`), AsyncStorage `cartAssist:spent:v1`.

**6. Live Layer keys** (:162, :332-371), fallback in parentheses:
- `settings.cart.appDiscountCode`
- `cart.header.title` ("Your Cart"), `.titleColor` (`text`), `.titleTypography`, `.backIcon` ("chevron-back")
- `cart.line.variantPrefix`, `.hideRemove`, `.reservedPrefix`, `.preOrderLabel`, `.preOrderPaidNowLabel`, `.preOrderSplitLabel`, `.reservedExpiredLabel`
- `cart.orderNote.hide`, `.title`, `.addLabel`, `.editLabel`, `.placeholder`
- `cart.summary.subtotalLabel`, `.discountLabel`, `.totalLabel`, `.checkoutLabel`, `.footnote`, `.hideFootnote`
- `cart.empty.message`, `.actionLabel`
- `cart.tabs.cartLabel` ("Cart"), `.auctionLabel` ("Items You Won")
- `cart.auction.emptyMessage`, `.signInMessage`
- `cart.expired.title`, `.message`, `.confirmLabel` ("Got it")
- `cart.storeCredit.title`

Theme tokens: `background`, `text`, `primary` (:326-328), plus each tile's (see above).

**7. Analytics**
- `viewCart` with `checkoutParams(cartRef.current)` on every focus (:318-324).
- `initiateCheckout` with `checkoutParams(cart)` (:606).
- Auction `initiateCheckout` `{currency, totalItems, totalValue: totalBids, source:"auctionWins"}` (:577-582).
- Through the bridge:
  - `cart:update` (quantity change) → only `updateCartQuantity` + `customUpdateCart`.
  - `cart:remove` → `removeFromCart` + the same two.
  - `cart:add` (add another, held increase) → `updateCart` + `addToCart` + the same two.

**8. Navigation out**
- Back: `goBack()` or `navigate("Tabs",{screen:"Home"})` (:438-439).
- `goHome` → `navigate("Tabs",{screen:"Home"})` (:441).
- `navigate("Product",{handle})` from a row (:776) and from a win (:680).
- Wins checkout → `navigate("Checkout",{checkoutUrl})` (:584).
- `navigation.setParams({expired:undefined})` (:118).
- `openCheckout` → `navigate("Checkout")`, or `setParams` via `navigate("Cart",{expired:true})`.

**9. Loading / empty / error**
- States as listed under visual sections above.
- Note save failure: toast "Your note wasn't saved. Tap Edit and try again." (:304).
- A discount-code failure is only logged with `captureError` (console only, `log.ts:8`).
- Wins errors, shown under the button: "Could not load your auction wins" and "Could not start checkout. Please try again." (`useAuctionWins.ts:110, 140`).
- `openCheckout` on an empty re-read: toast "Your reservation expired and the item was released." (`useCheckout.ts:93`).
- Cart Assist toasts: "We found your saved cart and synced it." and "That cart was already checked out. Started a fresh one." (`cartAssist.ts:47-48`).

**10. Platform**
- `automaticallyAdjustKeyboardInsets` on iOS only (:706).
- Cart is a stack route with `animation:'slide_from_bottom', gestureDirection:'vertical'`, deliberately not a modal (`AppNavigator.tsx:72-80`).

**11. Route params.** `initialTab?: "auction"` (:84, :90-92) and `expired?: boolean` (:103-113). The dialog opens after `SHEET_HANDOFF_MS = 380` (`useAuctionBidGate.ts:45`).

**12. Auth.** The cart tab works for guests. The auction tab needs a customer. Cart Assist only runs when signed in.

**13. Hardcoded**
- "Sign In" (:655).
- "USD" fallbacks (:401, :432, :622).
- Composed label `"Discount (A, B)"` (:416).
- Hold re-read delays (:239).
- Attribute keys `_addedAt` (:500) and `_giveawayItem` (:474, :529).
- `SPENT_LIMIT` 5 and 8s timeout in cartAssist.

**14. Bugs and dead code**
- **The credit panel never shows on the auction tab.** `creditPanel` is null whenever `onAuctionTab` (:428), yet it is passed as `AuctionWins01 creditSlot` (:676).
- **Any $0 line is treated as a giveaway prize.** `isGiveawayLine` treats any line with `cost.totalAmount === 0` as a giveaway (:471), e.g. a line zeroed by a 100% code. Such a line loses its `−` and bin and gets stamped `_giveawayItem`.
- **`useCartAssist()`, the "mount once" app-wide trigger (sign-in, cart id change, foreground), is never mounted anywhere** (`useCartAssist.ts:62-86`). Only the focus triggers on Home and Cart run.
- A stale comment says checkout is guest-only (:809-813); `openCheckout` does attach the buyer.
- `+` on a held line calls `addLine`, creating a second row with its own countdown (:541-542). This is intended, but it looks like a duplicate row.
- A giveaway line stamped with a hold by an earlier build still blocks checkout through `hasLapsedHold` (`useCheckout.ts:103`), even though the row shows no countdown (:769).
- `CartSummaryBar01`'s `creditApplied` / `creditLabel` props are never passed (dead code).
- There is no field for the shopper to enter a discount code.
- Unused: `Text` import (:16), `REM` (:44), `styles.rule` / `styles.pressed` (:843, :845).
- `useNavigation<any>` (:49), `useRoute<any>` (:82); `eslint-disable` (:242, :533).
- On each focus Cart Assist also calls `refresh()` (`cartAssist.ts:375`), and the wins ledger reloads even on the cart tab.


### 3.11 Checkout — `src/screens/Checkout/index.tsx` (285 lines)

**1. File.** `src/screens/Checkout/index.tsx` (285 lines). Also `src/core/utils/checkoutUrl.ts` (25) and `src/core/hooks/useCheckout.ts` (114).

**2. Purpose.** Shows Shopify's hosted checkout in a WebView, detects the thank-you page, records the conversion, resets the cart and replaces itself with OrderConfirmed.

**3. Visual sections**
1. **SettingsHeader01** (:221-235):
   - Back icon `close`, accessibility label "Close checkout", title left-aligned "Checkout".
   - Right slot: a "Secure" badge with `lock-closed` 14 + label 10.5 in `muted`, paddingRight 8 (:229-232).
2. A 1px divider in `border` (:238).
3. The WebView (:242-251), with a full overlay of `background` + spinner until the first `onLoadEnd` (:252-256).
4. Otherwise an empty state: "Your cart is empty." 14 `muted`, centred (:259-261).

**4. Data**
- `useCart()` → `cart`, `reset` (:71).
- `route.params.checkoutUrl` overrides the cart's URL (:94, :123).
- `useCartAssistCheckedOut()` (:74) → `markCheckedOut`: AsyncStorage spent list, then GET `{apiUrl}/clear?cid=…&shop=…` (`cartAssist.ts:143-151, 257-275`).
- WebView props: `sharedCookiesEnabled`, `thirdPartyCookiesEnabled`, `startInLoadingState`, `injectedJavaScript=URL_PROBE` (:42-64). The probe patches `history.pushState` / `replaceState` and listens to `popstate` / `hashchange`, posting `{kind,url}`.

**5. State.** `isLoading` (:72); refs `hasHandled` (:73), `cartRef` (:86), `wasStocked` (:179).

**6. Live Layer.** `checkout.header.title` ("Checkout"), `checkout.header.secureLabel` ("Secure"), `checkout.header.hideSecure`, `checkout.empty.message` ("Your cart is empty.") (:102-108). Theme tokens: `background`, `muted`, `primary`, `border`.

**7. Analytics.** `purchase` with `purchaseParams(cart)` (`orderId` = cart gid), or `{source:"auctionWins"}` for an override checkout (:155-158; `events.ts:179-190`).

**8. Navigation**
- Close: `goBack()` or `navigate("Tabs",{screen:"Home"})` (:125-126).
- On order: `navigation.replace("OrderConfirmed")` (:167).

**9. Completion detection and states**
- `isOrderPlacedUrl` matches `/\/thank[-_]you\b/i` (`checkoutUrl.ts:21-25`).
- It is checked on both `onNavigationStateChange` (:191-197) and probe messages (:201-214).
- `onOrderPlaced` (:135-170): ref guard → `track(PURCHASE)` → `recordCheckedOut(cart?.id)` → `reset()` unless there is an override URL → `replace("OrderConfirmed")`.
- If the shared cart empties while the screen is open: toast "Your reservation expired and the item was released." (:179-189).

**10. Platform**
- There is no web implementation (react-native-webview does not support web).
- `sharedCookiesEnabled` only matters on iOS; `thirdPartyCookiesEnabled` only on Android.
- No `onShouldStartLoadWithRequest` or `setSupportMultipleWindows`.
- Android hardware back pops the screen rather than going back in the WebView.

**11. Params.** `checkoutUrl?: string` (auction wins).

**12. Auth.** None required. The buyer is attached before navigation (`useCheckout.ts:46-59`). `sso=silent` is deliberately not used (`checkoutUrl.ts:1-10`).

**13. Hardcoded.** The reservation-expired toast text, "Close checkout", `NAV_LOG_TAG`.

**14. Bugs**
- **An auction checkout marks the shopper's real cart as spent.** `recordCheckedOut(cart?.id)` runs for override (auction) checkouts too (:162). It marks the untouched browsing cart as spent both locally and remotely. The next Cart Assist sync then `reset()`s it and toasts "That cart was already checked out…" (`cartAssist.ts:357-361`), so the shopper loses their browsing cart.
- No `onError` / `onHttpError`, so a network failure leaves a blank page.
- The SDK's `useCheckout().reportOrderPlaced` is never called, so `checkout:orderPlaced` never fires.
- `styles.pressed` is unused (:284); `useNavigation<any>` / `useRoute<any>`.


### 3.12 OrderConfirmed — `src/screens/OrderConfirmed/index.tsx` (134 lines)

**1. File.** `src/screens/OrderConfirmed/index.tsx` (134 lines).

**2. Purpose.** The app's own thank-you screen, replacing Shopify's.

**3. Visual** (centred column, padded by the insets, paddingH 24):
- Circle 134 in `brandSoft` holding `checkmark-circle` 82 in `primary` (:78-80).
- Title "Thank you for your order!" 17.5/700, margin-top 24 (:82).
- "Order #1234" 14/600 `muted` (:84-89).
- Message 14 / lineHeight 22 `muted` (:91-93).
- "Continue Shopping" button: 46h, radius 8, `primary`, max width 340, margin-top 28 (:95-106).

**4. Data.** `useAccount()` → `isLoggedIn`, `email` (:31). `fetchLatestOrderNumber()` (:60-69) runs the Customer Account API query `LatestOrder` (`orders.ts:234-260`) and returns null on any error.

**5. State.** `orderNumber` (:32).

**6. Live Layer** (:42-57), fallback in parentheses:
- `orderConfirmed.title`
- `orderConfirmed.orderPrefix` ("Order #")
- `orderConfirmed.messageWithEmail` ("We've sent your confirmation to {email}. It's on its way!")
- `orderConfirmed.messageWithoutEmail`
- `orderConfirmed.actionLabel`
- `orderConfirmed.icon` (`checkmark-circle`)
- `orderConfirmed.iconSize` (82)
- `orderConfirmed.hideOrderNumber`

Theme tokens: `background`, `text`, `muted`, `primary`, `onPrimary`, `brandSoft`.

**7. Analytics.** Page view only.

**8. Navigation.** `navigation.replace("Tabs",{screen:"Home"})` (:98).

**9. States.** No loading state; the order number simply appears when it resolves.

**10. Platform.** `gestureEnabled:false` (`AppNavigator.tsx:94`). Android hardware back is not intercepted, even though the header comment says it is disabled.

**11. Params.** None.

**12. Auth.** Works signed out. The order number and email only appear for signed-in customers; a guest's checkout email is unknown here.

**14. Bugs**
- "Latest order" may be the previous order if Shopify has not indexed the new one yet; it is not matched against the cart.
- `ui.icon as never`.


### 3.13 Order (detail) — `src/screens/Order/index.tsx` (255 lines)

**1. Files**
- `src/screens/Order/index.tsx` (255 lines).
- Tiles: OrderStatusCard01 + OrderCard01 (163), OrderLineRow01 (128), OrderTotals01 (172), OrderAddressCard01 (121).
- `services/orders.ts` (472), `hooks/useOrders.ts` (100).

**2. Purpose.** One order in full: status, tracking, line items, money, contact and addresses, plus "Buy again".

**3. Visual** (screen bg `surface`, :43):
- **Header**: SettingsHeader01, title `Order #1001`, subtitle `"{statusTitle} {date}"`, back icon `arrow-back`, left-aligned (:225-231).
- **Buy again**: right-aligned pill in `primary`, radius 999, min width 110, padding 20×9, label 12.25/600, spinner while working (:150-170).
- **OrderStatusCard01** (:172-179):
  - Uses OrderCard01: marginH 16, bottom 12, radius 16, padding 16, `elevated` (:33-43, :144).
  - Icon `checkmark` in ink, or `close-circle-outline` in `destructive` when cancelled (size 22).
  - Title 14/700, caption 14 / lineHeight 22, date 12.25 `muted`.
  - Tracking rows: `brandSoft`, radius 12, padding 14×12, label 14 + `open-outline` 18 in `primary`.
- **OrderCard01 with line items and totals** (:181-206):
  - OrderLineRow01: 64 thumbnail radius 12, placeholder `image-outline` in `dotInactive`. Quantity badge overhangs at -6/-6: 22h, border 2 in `elevated`, `text` fill, 10.5/600 `onPrimary`. Title 14; meta 12.25 `muted` (variant, "Key: value" attributes, "$x/ea"); line total 14 on the right.
  - OrderTotals01: hairline top border; 14-size rows:
    - "Subtotal · N items"
    - "Order discount -$x" + codes with `pricetag-outline`
    - Shipping ("Free"), Tax, Refunded
    - Total 17.5/700 with the currency code 12.25 `muted`
    - "TOTAL SAVINGS $x" with `pricetags-outline` 16 in `primary`
- **OrderCard01 with OrderAddressCard01** (:208-216): 120-wide label column in `muted` (Contact / Shipping address / Billing address); lines 14 / lineHeight 24; hairline dividers.

**4. Data**
- `useOrder(id)` (:39) → `fetchOrder`, Customer Account API `OrderDetail` (`orders.ts:50-145, 388-472`): lineItems first 50, fulfillments first 10, discountApplications first 10.
- Refetch on focus (:65-69).
- `useCart()` → `cart`, `addLines` (:40); `Linking.openURL` for tracking (:102-110).

**5. State.** `isReordering` (:41).

**6. Live Layer** (:49-61), fallback in parentheses:
- `order.header.fallbackTitle` ("Order")
- `order.buyAgain.label` ("Buy again")
- `order.buyAgain.hide`
- `order.buyAgain.unavailableTitle` ("Unavailable")
- `order.buyAgain.unavailableMessage`
- `order.error.message` ("Couldn't load this order")
- `order.error.retry` ("Retry")

Theme tokens: `surface`, `muted`, `primary`, `onPrimary`.

**7. Analytics.** Buy again goes through `cart:add` → bridge events.

**8. Navigation.** Back: `goBack()` or `navigate("OrderHistory")` (:71-72). `navigate("Cart")` after a successful reorder (:91).

**9. States.** Spinner (:113-119). Error or missing order → muted text + Retry (:123-141). A failed reorder shows a native `Alert.alert(unavailableTitle, unavailableMessage)` (:94, :96).

**11. Params.** `id?: string` (order GID) (:38).

**12. Auth.** Needs a customer. Signed out, `useOrder` sets error "Not signed in", which renders the **error/Retry** state rather than a sign-in prompt (`useOrders.ts:77-82`).

**13. Hardcoded.** Status titles and captions in `orders.ts:371-386` ("Confirmed", "Fulfilled", "Partially fulfilled", "Cancelled", …), "/ea", "Track shipment", "Free".

**14. Bugs**
- `isCancelled` compares the display string `"Cancelled"` (:177).
- Buy again ignores the stock ceiling.
- `discount` and `totalSavings` are the same number, so it is shown twice (`orders.ts:463, 465`).
- Double fetch on mount (effect + focus).
- The subtitle concatenates status and date with no separator.


### 3.14 OrderHistory — `src/screens/OrderHistory/index.tsx` (173 lines)

**1. Files.** `src/screens/OrderHistory/index.tsx` (173 lines) and OrderRow01 (120).

**2. Purpose.** The customer's past orders.

**3. Visual**
- SettingsHeader01, centred title "Order History" (:158).
- Body, one of:
  - Spinner (:77-83).
  - Signed out: EmptyState01 (134 circle in `surface`, icon 58 in `emptyIcon`, title 17.5/700, message 14/22 `muted`, button 46h radius 8 max width 340 in `primary`; `EmptyState01:101-136`) (:85-95).
  - Error: text + Retry (:97-115).
  - Empty: EmptyState01 (:117-133).
  - A FlatList of OrderRow01 (:135-151). Each row: padding 16×18, bottom border; name 14/600, date 12.25 `muted`, status 10.5 `muted`, total 14/600, `chevron-forward` 20.

**4. Data.** `useAccount()` → `isLoggedIn`, `isResolving`, `signIn` (:32). `useOrders()` → `fetchOrders(25)` (`orders.ts:21-48, 194-224`). Refresh on focus (:63-67). Status text: "Cancelled", or "Paid • Fulfilled" via `toLabel`.

**6. Live Layer** (:41-60), fallback in parentheses:
- `orderHistory.header.title` ("Order History")
- `orderHistory.signedOut.title`, `.message`, `.action` ("Sign In")
- `orderHistory.empty.title` ("No orders yet"), `.message`, `.action` ("Start Shopping"), `.icon` (`cube-outline`)
- `orderHistory.error.message`, `.retry`
- `orderHistory.list.dividerColor`

**8. Navigation**
- Back: `goBack()` or `navigate("Account")` (:69-70).
- `navigate("Order",{id})` (:73).
- Empty CTA → `navigate("Tabs",{screen:"Home"})` (:130).
- Signed-out CTA → `signIn()` (:92).

**12. Auth.** Signed out shows a sign-in prompt, not an error.

**14. Bugs**
- No pagination; `hasNextPage` is ignored.
- The list is replaced by a spinner on every focus refresh (`useOrders.ts:44`).
- Double fetch on mount.


### 3.15 StoreCredit — `src/screens/StoreCredit/index.tsx` (190 lines)

**1. Files.** `src/screens/StoreCredit/index.tsx` (190 lines) and StoreCreditBalance01 (98).

**2. Purpose.** Shows Shopify store-credit balance, read-only.

**3. Visual**
- SettingsHeader01, centred "Store Credit", with a right `HeaderIconButton01` (`cart-outline`, bordered in `control`, badge = `itemCount`) (:100-121).
- Signed out: spinner while resolving, else `CartEmpty01` with `wallet-outline`, "Sign in to see your store credit.", "Sign In" (:124-152).
- Signed in: first-load spinner (:159-167), else **StoreCreditBalance01** (card on `surface`, border, radius 16, margin 16, padding 20, centred; "Available store credit" 12.25 `muted`; balance 35/700) plus a `muted` error line (:169-179).

**4. Where the wallet comes from.** `useAccount().storeCreditAmount` / `storeCreditCurrency`, which comes from `fetchCustomer` → Customer Account API `customer.storeCreditAccounts(first:10)`, summed across accounts (`customerAccount.ts:42-64, 173-179`). It refreshes on focus (:61-67). Currency falls back to the account's, then the cart subtotal's, then "USD" (:95). `tileCredit` config exists (`app.ts:62`) but is unused.

**6. Live Layer** (:75-88), fallback in parentheses:
- `storeCredit.header.title`, `.titleColor`, `.titleTypography`, `.backIcon`, `.hideCart`
- `storeCredit.balance.label`
- `storeCredit.signedOut.message`
- `storeCredit.error.title` ("Couldn't load your store credit")

**8. Navigation.** Back: `goBack()` or Tabs→Home (:97-98). `navigate("Cart")` (:115). Deep link `store-credit` (`AppNavigator.tsx:99`).

**12. Auth.** Needs a customer; signed out shows the sign-in prompt.

**14. Bugs**
- `firstLoad` keys on `storeCreditCurrency === null` (:159). A zero-balance customer never has a currency, so the spinner blanks the card on every focus.
- The comment at :64 is wrong: `refresh` is a stable `useCallback([])`.
- "Sign In" is hardcoded (:146).
- `expiring` / `expiringLabel` props are unused.
- `error` is the shared account error, which could come from sign-in.


### 3.16 Account — `src/screens/Account/index.tsx` (332 lines)

**1. Files**
- `src/screens/Account/index.tsx` (332 lines).
- AccountRow01 + AccountSection01 (128), `core/config/accountLinks.ts` (98), ConfirmDialog01, HeaderIconButton01.
- **AuctionWins01 and useAuctionWins are not used here.** They are only used by the Cart auction tab.

**2. Purpose.** The settings hub: profile and sign-in/out, account rows, settings, external links, version.

**3. Visual**
- Header: centred "My Account" + cart button (:137-153).
- Profile block (:160-214), centred, gap 10, top 24:
  - Spinner while resolving.
  - Signed in: name (17.5/700; falls back to email, then "Welcome") + "Edit Profile" button (`primary`, radius 8, padding 20×12).
  - Signed out: "You are not signed in." + "Sign In" (paddingH 24, spinner).
- AccountSection01 "Account" (15.75/700, padding 16/24/8). AccountRow01: padding 16×18, gap 16, bottom border, icon 22, label 14, chip = outlined pill in `primary` radius 12, `chevron-forward` 20.
  - Order History, `cube-outline` (:217-221).
  - Store Credit, `wallet-outline`, chip = balance, signed in only (:230-241).
- "Settings" section:
  - Notifications, `notifications-outline`, chip "Enabled"/"Disabled" (:244-249).
  - Accessibility, `options-outline` (:250-254).
- "Links" section: `ACCOUNT_LINKS` rows (:256-264). For this store's config: "App Policy", "Contact Us", "Shipping", "Returns", "WIN A CAR!", all with `document-text-outline`. "Share & Earn Credit" and "Join Our Customer VIP Group" are dropped because their config is blank (`accountLinks.ts:37-87`).
- Logout row: `log-out-outline` 22 + label in `logout` colour, signed in only (:266-276).
- "App Ver: 6.1.1" / "Ref Number: 0.0.1", 10.5 `muted` (:278-286).
- ConfirmDialog01 logout (:289-310): `log-out-outline`, busy spinner.

**4. Data**
- `useCart().itemCount` (:57).
- `useAccount()` (:67-77), refreshed on focus (:84).
- `usePushPermission()` (:78; OS permission and preference, re-checked on foreground).
- `Linking.openURL` or `Share.share({message: referralMessage()})` (:40-50).

**5. State.** `logoutVisible`, `signingIn`, `loggingOut` (:58-65).

**6. Live Layer** (:95-121), fallback in parentheses:
- `account.header.title` ("My Account"), `.titleColor`, `.titleTypography`, `.hideCart`
- `account.profile.signedOutTitle`, `.signInLabel`, `.editProfileLabel`
- `account.sections.account`, `.settings`, `.links`
- `account.rows.orderHistory`, `.storeCredit`, `.hideStoreCredit`, `.notifications`, `.accessibility`, `.enabledChip`, `.disabledChip`
- `account.logout.label`, `.dialogTitle` ("Confirm Logout"), `.dialogMessage`
- `account.version.hide`

Theme tokens: `background`, `text`, `muted`, `primary`, `onPrimary`, `logout`.

**7. Analytics.** Through `AnalyticsBridge.tsx:205-298` on session transitions:
- Sign-in: `login` with `authParams` and `customerLogIn {method:"email"}`.
- Sign-out: `logout`, plus identity reset and LogRocket reset.

**8. Navigation**
- Back: `goBack()` or Tabs→Home (:130-131).
- Cart (:149), EditProfile (:171), OrderHistory (:220), StoreCredit (:239), Notifications (:248), Accessibility (:253).

**12. Auth.** Both states render. Logout only appears when signed in.

**13. Hardcoded**
- "App Ver:", "Ref Number:", "Welcome".
- All link labels and icons (`accountLinks.ts:37-71`).
- Referral message "10% off" (`accountLinks.ts:97`).
- "USD" chip fallback (:236).

**14. Bugs.** Unused `centsToMoney` import (:18) and `styles.disabled` (:325). Sign-in errors are stored in `useAccount.error` but never shown here.


### 3.17 EditProfile — `src/screens/EditProfile/index.tsx` (275 lines)

**1. Files.** `src/screens/EditProfile/index.tsx` (275 lines), ProfileField01 (109), SettingsSection01 (`PreferenceToggle01/index.tsx:78-84`).

**2. Purpose.** Edit first and last name and toggle email marketing consent. Email is read-only.

**3. Visual**
- KeyboardAvoidingView (:146-149).
- Centred header "Edit Profile" (:150-152).
- Scroll body, paddingH 16:
  - SettingsSection01 "Information" 21/700, paddingV 16 (:159).
  - Fields, gap 16 (:161-183). ProfileField01 layout: 44 icon gutter with icon 26 in `primary`; box radius 8, border, padding 14×8; label 10.5 `muted`; input 14 in the body font family. A locked field uses a `surface` fill and `muted` text.
    - First Name (`person-outline`)
    - Last Name (no icon)
    - Email (`mail-outline`, read-only)
  - Consent card (:185-193): `surface`, radius 8, padding 16, text 14/22, Switch with `primary` / `control` track.
  - Error text 12.25 in `logout` colour (:195).
- Pinned footer (:198-242), border-top:
  - "Update Profile", 52h radius 8. `primary` fill when there are changes, otherwise `surface` fill with `muted` text.
  - Delete row (`trash-outline` + "I want to delete my account" in `logout` colour). Hidden for this store because `deletionFormUrl` is blank.

**4. Data**
- `useAccount()` (:45).
- `updateCustomerName` → Customer Account API `customerUpdate` (`customerAccount.ts:66-80, 198-210`).
- `setEmailMarketing` → `customerEmailMarketingSubscribe` / `Unsubscribe` (:87-113, 216-225). Applied immediately and reverted on failure (:96-107).

**5. State.** `first`, `last`, `promoConsent`, `isSaving`, `error` (:47-51), re-seeded from the account (:55-57).

**6. Live Layer** (:70-86), fallback in parentheses:
- `editProfile.header.title`
- `editProfile.section.title` ("Information")
- `editProfile.fields.firstName`, `.lastName`, `.email`
- `editProfile.consent.label`
- `editProfile.save.label` ("Update Profile")
- `editProfile.delete.label`, `.hide`

**8. Navigation.** After save: `goBack()` or `navigate("Account")` (:125-126). Back does the same (:134-135). `Linking.openURL(deletionFormUrl)` (:115).

**10. Platform.** `behavior="padding"` on iOS only (:148).

**12. Auth.** Not gated. Signed out, the fields are empty and save fails with "Not signed in".

**14. Bugs.** No success feedback. Accessibility label "Promotional email consent toggle" is hardcoded.


### 3.18 Live — `src/screens/Live/index.tsx` (890 lines)

#### Purpose
Full-screen viewer for whichever stream is on air, auction or not. It reads the app-wide session and does not join the room itself. When `stream.isAuction` (the record's `allow_auction`) is true, the same screen adds the auction UI. Lines 1-20 and 238-239 set this up.

- `export default Live()` (104-107) chooses `<DemoLiveScreen/>` when `useDemoLive()` is non-null, otherwise `<LiveScreen/>`.
- The screen code itself is `LiveScreen` (109-883).

#### Visual sections, top to bottom (tiles)
The root is a `View flex:1` with `backgroundColor = getThemeValue("colors.sheetDark")` (216, 519). **That token does not exist in THEME** (see Bugs), so the root has no background colour. `<DarkSurfaceStatusBar/>` is at 520 and sets light glyphs.

1. **Video**: `LiveVideoSurface style={{flex:1}} showStatusLabel` (528). It uses an explicit `flex:1`, not absoluteFill, because of how Zego measures the canvas (521-527). See §4.6.26.
2. **Status cover**: `LiveStatusOverlay01` (530-542).
   - `status = shownStatus`.
   - Thumbnail is the stream's thumbnail.
   - `endedTitle` is "The auction has ended" when `canBid`, otherwise "The live show has ended".
   - `errorMessage = session.error`.
3. **LiveOverlay01** (544-734), slot by slot:
   - `reactions`: `FloatingReactions01` fed by `session.reactions`. `reactionStyle = stream.reactionStyle ?? 'single'` (547-551).
   - `header`: `LiveHeader01` (554-574).
     - Shows elapsed time, viewer count, mute state and `cartCount = itemCount`.
     - The LIVE badge, viewer count and clock are hidden when `shownStatus === "ended"` (562-564).
     - `onBack` is `enterPip` when PiP is possible, otherwise `goBack` (568).
     - Mute toggle, cart and the PiP button (only when `canPip`) are also wired here.
   - `productCard`:
     - When `canShop && activeProduct`: `ActiveProductCard01` (579-594). On an auction the subtitle reads `Starting Bid: {formatMoney}`. Tapping opens the ClipBuySheet; favourite and share are wired. `AuctionLeaderChip01` sits under it on auctions (595-600).
     - When there is no active product on an auction: `AuctionLotPlaceholder01` (604).
   - `pollChip`: `LivePollChip01`, shown only while a poll is open (607-611).
   - `soldChips`: `SoldChips01 cards={session.sold}` (612).
   - `comments`: `CommentList01` (613-627). Props are comments, `hostName = stream.hostName`, `onMentionUser` (only if `canComment`), `onOpenLink` and `linkCards`.
   - `commentsToggle`: `HideCommentsToggle01`, drawn only if there are comments or they are hidden (628-636).
   - `auctionPanel` (637-662): only when `canBid && auction.biddingOpen`. It is a `View gap:10` containing `AuctionInfo01` and `AuctionBidBar01`. The bid bar is `disabled` when `timeLeftMs <= 0`.
   - `sideNudge`: `GiveawayNudge01` when `canEnterGiveaway && giveaway.active && !giveaway.result` (663-670).
   - `announcements` (671-700):
     - Auction: `FinalCountdown01 seconds=5`, `BiddingWarBanner01 active={auction.extended && !warShown}`, `AuctionWinCelebration01` and `GiveawayCelebration01`.
     - Non-auction: `GiveawayCelebration01` only.
   - `bottomBar`: `LiveBottomBar01` (702-721).
     - `canComment = capabilities.canComment && (!canBid || isLoggedIn)`, so an auction requires sign-in to comment.
     - Opening the shop calls `actions.refreshProducts()` first if the product list is empty (716).
   - `reactionTray`: `ReactionPicker01`. Selecting one calls `sendReaction(reaction.reactionUrl)` and closes the tray (723-732).
4. **Modals** (sibling sheets, in render order):
   - `CommentAsSheet01`, visible when `pendingComment !== null` (738-747). Dismissing it puts the text back in the composer.
   - `LivePollSheet01`, logo = stream thumbnail (749-757).
   - Auction: `AuctionLotsSheet01 lots` (762-770). Otherwise `LiveShopSheet01` (772-780).
   - `CustomBidSheet01` (783-801). It closes itself, then after `setTimeout(SHEET_HANDOFF_MS = 380)` calls `gate.requestBid(amount)`.
   - `GiveawaySheet01` (803-812).
   - `AuctionTermsSheet01`, visible when `blocker === 'terms'`. `shopName = stream.hostName ?? APP_CONFIG.app.name` (816-821).
   - `BiddingBlockedSheet01` for `blocker === 'unpaidWins'` (823-840). Checkout dismisses the gate, enters PiP and navigates to `Cart {initialTab:'auction'}`.
   - `BidVariantSheet01`, product = biddingProduct when `blocker === 'variant'` (842-846).
   - `ClipBuySheet01`, a compact PDP with its own back button that returns to the shop sheet (848-861).
   - `AddToCartSheet01` post-add confirmation (863-880). Checkout awaits `openCheckout()`.

Styles are at 885-890: `root flex1`, `video flex1`, `auctionPanel gap 10`.

#### Data sources
- **Deep-link resolution**: `resolveLiveTarget(streamId)` (131). It calls `GET {apiUrl}/live-streaming/plugin/stream-info/{id}`. If the result is not "Live" the screen does `navigation.replace('Replay', {feedId})` or `replace('Tabs', {screen:'Home'})` (133-134).
- **Session** (`useLiveSession()`, 141): all Zego and REST traffic lives in the provider (§4.6).
- **Shopify SDK**:
  - `useCart()` for `addLine`, `itemCount` and `cart` (160).
  - `useWishlist()` for `has`, `toggle` and `items` (161).
  - `useCheckout().openCheckout` (162). This re-reads the cart, attaches buyer identity and navigates to `Checkout`.
- **Other hooks**:
  - `useAccount()` for `isLoggedIn` and `signIn` (163). Sign-in is Shopify OAuth.
  - `useWaitlist()`, which is local only (164).
  - `useLiveCompanyFlags()` (167). It calls `GET /conferenceUsers/getCompanyInfo?company_id=`.
  - `useCommentLinkCards(comments, commentUrlCard)` (168). It sends Storefront GraphQL POSTs (§4.6.9).
- **Share**: `shareLink(productShareUrl(activeProduct))` (445), from src/core/utils/share.ts:12,48.
- **Room writes** go through session actions:
  - `sendComment` (364)
  - `sendReaction` (727)
  - `announceAddToCart(title)` after a line lands (422)
  - `voteInPoll` (756)
  - `enterGiveaway(cart.id)` (354)
  - `placeBid` via the bid gate (310)
  - `chooseViewerName` (393)
  - `refreshProducts` (716)

#### State
- **Local state** (199-214, 236, 184): `shopOpen`, `pollOpen`, `sending`, `commentsHidden`, `reactionsOpen`, `buyProduct`, `added`, `customBidOpen`, `giveawayOpen`, `entering`, `addingToCart`, `checkingOut`, `warShown`, `pendingComment`, `settledOffAir`, plus the `composerRef` and `reportedStream` refs.
- **Session context fields read**: `status`, `stream` (fields `streamingId`, `status`, `thumbnailUrl`, `hostName`, `reactionStyle`, `products[].baseBidPrice`, `winnerCount`, `storeProductId`), `viewerCount`, `muted`, `elapsedMs`, `comments`, `reactions`, `sold`, `poll`, `activeProduct`, `products`, `pipMode`, `viewerName`, `error`, `auction.*`, `giveaway.*`, `actions.*`.
- **Derived values**:
  - `capabilitiesFor(stream)` (239).
  - `canPip = capabilities.canPip && isLivePipSupported` (246).
  - `currencyCode`: active product, else first product, else **"USD"** (251-254).
  - `biddingProduct`, preferring `auction.storeProductId` (263-267).
  - `featuredStartingBid` (270-276).
  - `lots`, each with status `live`, `closed` (winnerCount > 0) or `upcoming` (330-343).
- **Bid gate**: `useAuctionBidGate({streamingId, isLoggedIn, biddingOpen, variantCount, soleVariantId, placeBid})` (302-311). A `blocker === 'signIn'` result dismisses the gate and calls `signIn()` (319-323).

#### Live Layer keys and theme tokens
- **Live Layer: none.** Every piece of copy on this screen is a hardcoded tile default.
- **Theme tokens used on this screen**: `colors.sheetDark` (missing from THEME, see Bugs). The tiles themselves use `scrim`, `primary`, `text`, `surface`, `backdrop`, `elevated`, `muted`, `border`, `onPrimary`, `secondary`, `brandSoft`, `destructive` and `onDarkBorder` (the last is missing).

#### Analytics
- `track(Events.VIEW_STREAM = "viewStream", {streamId: streamingId, count: viewerCount, streamType:"live-stream", streamFrom:"broadcaster-app"})` at 294-299. It fires once per `streamingId` per component instance, tracked through a ref (289-300).
- Global `pageView` for route `Live` comes from AnalyticsProvider.tsx:153-162.
- `addToCart` comes from the Shopify event bus in AnalyticsBridge.tsx:110.
- `streamAddToCart`, `streamCheckout` and `streamPurchase` are **never fired** (see §4.6.23).

#### Navigation out
| Trigger | Action | Line |
|---|---|---|
| Deep link id resolves to a replay | `replace('Replay',{feedId})` | 133 |
| Deep link id has no id / Home verdict | `replace('Tabs',{screen:'Home'})` | 134 |
| Comment link (product) | `enterPip()` if canPip, then `navigate('Product',{handle})` | 474-477 |
| Comment link (collection) | `enterPip()` if canPip, then `navigate('Collection',{handle})` | 479-481 |
| Comment link (external) | `Linking.openURL(url)`. Failures go to captureError `live.openCommentLink` | 485-487 |
| Back / PiP button | `actions.enterPip()` then `goBack()`, or `navigate('Tabs',{screen:'Home'})` when there is no history | 492-501, 568, 571 |
| Cart button | `enterPip()` if canPip, then `navigate('Cart', canBid ? {initialTab:'auction'} : undefined)` | 511-514 |
| Blocked sheet "Checkout now" | `dismiss`, `enterPip`, then `navigate('Cart',{initialTab:'auction'})` | 834-838 |
| AddToCart "Proceed to Checkout" | `useCheckout().openCheckout()` → `navigate('Checkout')`, or `Cart {expired:true}` if a hold lapsed. **No PiP is entered on this path.** | 870-879; useCheckout.ts:80-111 |
| Sign-in (waitlist, giveaway, bid) | `useAccount().signIn()` (OAuth browser) | 322, 347, 435 |
| Focus | `actions.exitPip()` on every focus (bubble tap, deep link, back stack) | 450-454 |

Re-entry into this screen from outside the tree uses `navigateOutsideTree('Live', {streamId: stream?.streamingId ?? 'ongoing'})`. The callers are LivePipBubble.tsx:61, LiveSessionProvider.tsx:342 (system PiP restore) and Home/index.tsx:93-95.

#### Loading, empty, error and ended states
Status comes from the provider's `deriveStatus` (§4.6.7), overridden by `settledOffAir`.

- If there is no stream, or the stream is not live, and the status is not `connecting`, a 4 s timer (`NOTHING_ON_AIR_MS=4000`, 98, 184-197) forces `ended`.
- `loading` shows the poster and a spinner with **no copy** (LiveOverlay01.tsx:319-323 has no `loading` entry).
- `connecting` shows "Joining the live show" / "One moment" with a spinner.
- `waitingForHost` shows only the video cover pill "Waiting for the host to present" (LiveVideoCover.tsx:34, 55-62).
- `ended` shows "The live show has ended" or "The auction has ended" (536), subtitle "Explore and shop the featured products". There is no CTA. The LIVE badge, viewer count and clock are hidden.
- `error` shows "Could not join the live show" with subtitle = `session.error`. The possible errors are:
  - "Could not join the live stream" (LiveSessionProvider.tsx:237)
  - "Live shopping is only available in the app." on web (213)
- Empty shop list: `LiveShopSheet01` "No products added to this stream yet." or `AuctionLotsSheet01` "No lots added to this auction yet."
- Poll vote failure: toast "Could not register your vote. Please try again." (LiveSessionProvider.tsx:665).

#### Platform behaviour
- **Keep-awake**: `useKeepScreenAwake(isFocused && pipMode==='none' && status==='playing', 'live')` (155-159).
- **PiP**: gated on `isLivePipSupported`, which is false on web. On web the back button falls back to a plain pop. System PiP is armed only while the in-app bubble is up (§4.6.16), so minimising the app from the full-screen Live screen does **not** enter system PiP.
- **Web**: the provider refuses to join (LiveSessionProvider.tsx:212-215) and `NativeVideoView` renders a plain View.
- **Keyboard**: `useKeyboardInset()` feeds LiveOverlay01's `keyboardInset` (165). iOS also pre-warms the keyboard (LiveBottomBar01.tsx:94-102).
- **Orientation**: app-wide portrait (app.config.js:58). Nothing live-specific.

#### Route params
`streamId?: string` (127). Real values: a streamingId, `'ongoing'` (Home fallback, PiP fallback) or `'demo-live'`.

#### Hardcoded values that should be config
- `COUNTDOWN_SECONDS=5` (89)
- `NOTHING_ON_AIR_MS=4000` (98)
- `"USD"` fallback currency (254)
- Ended copy (536)
- `"Starting Bid: "` (586)
- Auction bid bar disabled at `timeLeftMs<=0` (656)

#### `any` types, dead code and bugs (screen-local)
- `useNavigation<any>()` (111) and `useRoute<any>()` (126).
- Unused imports: `Platform`, `Share` (22) and `LIVE_CAPABILITIES` (30).
- Header comment line 18 is a "TEMPORARY demo hook-up".
- Bugs are in §8.10, notably L1, L4, L5, L6, L10 and L11.


### 3.19 Replay — `src/screens/Replay/index.tsx` (537 lines)

#### Purpose
Plays a recorded show (HLS plus stored product windows and chat) in the same LiveOverlay01 chrome. Zego is not involved. The player belongs to `ReplayPipProvider` and the screen only borrows it (1-16, 116-123).

#### Visual sections
The root is a View with `bg = colors.sheetDark`, which is missing from THEME (91).

**Missing state** (381-399), shown when the list has settled and there is no replay or no `videoUrl`:
- `SafeAreaView edges=['top']` containing `SettingsHeader01 title=ui.missingHeader ("Replay") onBack=goBack`.
- `EmptyState01`: icon `videocam-off-outline`, title "This show has gone", message "There is no recording of this show to watch. Everything the host featured is still in the shop.", action "Keep Shopping" → `navigate('Tabs',{screen:'Home'})`.
- Default EmptyState01 look: 134 px circle filled `surface`, 58 px icon tinted `emptyIcon`, title in `text`, message in `muted`, 46 px button filled `primary`.

**Normal state**, top to bottom:
1. `DarkSurfaceStatusBar` (403).
2. `ReplayVideoSurface` (unarmed), rendered **only while `videoOwner==='screen'`** (406).
3. `LiveStatusOverlay01` (408-414): status is `session.status` (loading, playing or ended). Copy is the `ui.endedTitle` / `ui.endedMessage` / `ui.errorTitle` Live Layer values.
4. `LiveOverlay01` (416-481):
   - `header`: `LiveHeader01` (418-428). `elapsedMs = positionMs`. No LIVE badge and no viewer count (REPLAY_CAPABILITIES), so it shows the clock pill only. Mute uses `applyMuted`, cart uses `openCart`, the PiP button is always present because `REPLAY_CAPABILITIES.canPip` is true.
   - `productCard`: `ActiveProductCard01` for the product whose segment contains the playhead (431-442). Opening it sets `buyProduct`.
   - `transportControls`: `ReplayControls01` (445-454) with `positionMs = scrub ?? position`, `onScrub`, `onSeek = seekTo`, `onSkip` and `skipSeconds = ui.skipSeconds`.
   - `bottomBar`: `LiveBottomBar01` with only Shop enabled (`shopLabel = ui.shopLabel`) and no-op comment/react handlers (457-465).
   - `comments`: `CommentList01 comments={session.comments}` with no mention and no links (470).
   - `commentsToggle` (474-479).
5. `LiveShopSheet01` (483-493) with `title = ui.shopTitle` and `activeBadgeLabel = ui.activeBadge`. Selecting a product calls `jumpToProduct`, which seeks to the product's first segment, plays if paused, and opens the buy sheet (318-331).
6. `ClipBuySheet01` with `addToCartLabel = ui.addToCartLabel` and a back button to the shop sheet (495-511).
7. `AddToCartSheet01` (513-530).

#### Data sources
- **Replay list**: `useReplay(feedId)` searches the shared `useReplays()` cache (73). That cache is `GET {apiUrl}/widget/plugin/shoppable-feeds/app?limit=20&offset=0&isClip=false` (replays.ts:167-185). **Only the first page is ever read.**
- **Segments**: `GET {apiUrl}/live-streaming/product/time/{feedId}` (200; replays.ts:201-220).
- **Products**: `shopify.products.byIds(replay.productIds)`, run once `useShopify().ready` is true (211-223).
- **View counter**: `incrementReplayViews(replay.id)` sends `POST {apiUrl}/event-count/view-count {shoppable_feed_id}`, fire-and-forget (226-228; replays.ts:297-311).
- **Chat**: `GET https://cdn.apptile.io/assets/live-replay-comments/{streaming_id}.json`. A 403 or 404 means no comments (231-243; replays.ts:249, 265-291).
- **Player events** via `useEventListener(player, …)`:
  - `playToEnd` sets `hasFinished` (133).
  - `playingChange` sets `isPlaying` (134).
  - `sourceLoad` sets duration (147).
  - `timeUpdate` sets position (173-175).
- **Player writes**: `player.currentTime` in `seekTo` (270), `play()` / `pause()` (280-281, 325), `player.muted` (260).
- **Shopify**: `useCart`, `useWishlist`, `useCheckout`, `useWaitlist`, `useAccount` (85-89).

#### State
- **Local**: `products`, `segments`, `comments`, `commentsHidden`, `shopOpen`, `buyProduct`, `added`, `addingToCart`, `checkingOut`, `positionMs`, `scrubMs`, `durationMs`, `isPlaying`, `muted`, `hasFinished` (74-83, 125-131).
- **From ReplayPip context**: `player`, `videoOwner`, `openReplay`, `enterPip`, `exitPip`, `pauseUnlessPip` (122-123).
- **Session**: `useReplaySession({...})` (249-262) returns a `LiveSessionState` shape with `status` = loading / ended / playing, playhead-windowed comments (the last 40) and the active product derived from segments (§4.6.17).

#### Live Layer keys (94-114) and theme tokens
All keys are resolved with `useLiveLayer(cats, [...])`, and `useCats()` returns `["",""]`.

| Key | Default |
|---|---|
| `replay.shop.label` | "Shop" |
| `replay.shop.title` | "All Products" |
| `replay.shop.activeBadge` | "LIVE" |
| `replay.ended.title` | "That's the end of the replay" |
| `replay.ended.message` | "Explore and shop the featured products" |
| `replay.error.title` | "Could not load this replay" (unreachable) |
| `replay.missing.title` | "This show has gone" |
| `replay.missing.message` | as quoted in §3.19 |
| `replay.missing.action` | "Keep Shopping" |
| `replay.missing.header` | "Replay" |
| `replay.controls.skipSeconds` | TNumber, no default here; the tile uses 10 s |
| `replay.buySheet.addToCartLabel` | no default here; the tile uses "Add to Cart" |

None of these keys exist in `live-layer.schema.json`, which contains only `settings.cart.rules`.

Theme: `colors.sheetDark` (missing).

#### Analytics
- Only the automatic `pageView` for route `Replay`.
- **No `viewStream`**, even though Live/index.tsx:286-287 claims the replay reports one with `streamType:"replay"`.
- `addToCart` still fires from AnalyticsBridge.

#### Navigation out
- `goBack`, or `navigate('Tabs',{screen:'Home'})` when there is no history (289-290).
- PiP button: `startPip()` then `goBack()` (293-298).
- Cart: `startPip()` then `navigate('Cart')` with no initialTab (305-308).
- Missing state CTA: `navigate('Tabs',{screen:'Home'})` (395).
- Checkout: `openCheckout()` (524).
- **Focus effect** (187-194): `exitPip()` on focus. On blur it calls `pauseUnlessPip(feedId)`.
- Re-entry: `navigateOutsideTree('Replay',{feedId})` from ReplayPipBubble.tsx:40 and ReplayVideoSurface.tsx:84.

#### States and copy
- `loading` is shown only while the replay **list** loads: poster plus spinner, no copy. HLS buffering has no state and plays into a black frame.
- `ended` (on `playToEnd`) uses the Live Layer copy.
- The missing state is described in §3.19.
- An `error` status is impossible from `useReplaySession`, so `errorTitle` is dead.

#### Platform behaviour
- Keep-awake: `useKeepScreenAwake(isFocused && isPlaying, 'replay')` (144-145).
- Web plays HLS through hls.js (`useHlsSource.web`). The provider skips `replaceAsync` on web.
- iOS: `staysActiveInBackground` is set in the provider.
- System PiP is available only from the bubble; the full-screen surface is not armed.

#### Route params
`feedId?: string` (71). There is no linking path, so the screen is reachable only from inside the app: Home rail, NotificationHistory, the Live screen's replace, and the PiP bubble.

#### Hardcoded values
- `"LIVE"` badge on a replay (97).
- Seek clamp `durationMs - 500` for un-finishing (274).
- The "Keep Shopping" target, `Tabs/Home` (395).

#### Dead code and bugs
- `useNavigation<any>()` (67).
- Unused imports: `Platform`, `Share` (19) and `LiveShopBar01` (52).
- Dangling doc comment with no constant (63).
- Bugs L2, L7, L8 and L9 are in §8.


### 3.20 Cohost — `src/screens/Cohost/index.tsx` (423 lines)

#### Purpose
Lets a shopper appear on air as the host's guest. The screen publishes the camera as `{streamingId}_g{slot}`, a server-side mixer composites host and guests, and viewers switch to `mixed_stream_id` (1-15).

#### Visual sections
Hardcoded values: `ON_VIDEO='#ffffff'` (39), `REM=14` (40), root `bg '#000000'` (373).

**A. Code form**, shown when there is no `inviteToken` and phase is not `onair` (193-230):
- `paddingTop = insets.top + 24`, `paddingHorizontal 24`, `gap 12`.
- Title "Join as a guest", 22.4 px (1.6×REM), weight 700, white.
- Body "Enter the invite code the host sent you." in `colors.muted`.
- TextInput placeholder "Invite code": 48 h, radius 10, `bg colors.surface`, text `colors.text`.
- Error text in `colors.primary` (for example "That invite has expired or has already been used.").
- CTA "Join" / "Joining…": 50 h, radius 25, `bg primary`, text `onPrimary`, 0.5 opacity when empty.
- "Cancel" text button in muted.

**B. Error screen**, `phase==='error'` with an invite token (234-258):
- Title "Could not join".
- The error text, falling back to "Something went wrong joining as a guest.".
- "Invites are single-use and expire, so ask the host for a fresh one if this keeps happening."
- CTA "Try again" re-joins. "Close" leaves.

**C. On-air layout** (260-339):
- Full-bleed `NativeVideoView` for the local preview (268-272). `onLayout` calls `bindGuestPreview(tag)`.
- Camera-off overlay (274-281): `rgba(0,0,0,0.8)`, `videocam-off-outline` 26 white, text "The host turned your camera off" or "Your camera is off".
- Chrome at top (283-303), `paddingTop insets.top + 8`:
  - Status pill: `bg primary` when admitted, else `colors.scrim`. It has a spinner while joining.
  - Pill text, in priority order: "The host ended your turn", "You're on air", "Joining…", "Waiting for the host to bring you on".
  - Hint while waiting: "Your camera is on, but the audience cannot see you until the host adds you." (13/18 white, maxWidth 85%).
- Host tile (307-313): absolute, `top insets.top + 76`, `right 16`, 104×185 (9:16), radius 12, border `scrim`, `bg #111111`. It holds a `NativeVideoView` whose `onLayout` calls `bindGuestHostView`.
- Controls row (315-337): absolute bottom, `paddingBottom insets.bottom + 16`, gap 14. Four 52 px round `ControlButton`s:
  - `mic` / `mic-off`, disabled when `mutedByHost`
  - `videocam` / `videocam-off`, disabled when `cameraOffByHost`
  - `camera-reverse-outline`
  - `exit-outline` "Leave" on `bg primary`
  - Other buttons use `bg scrim`. Icons are 22 white. Disabled opacity is 0.45 (351-368).

#### Data sources
- Android runtime permissions: `PermissionsAndroid.requestMultiple([CAMERA, RECORD_AUDIO])` (51-63). iOS prompts through NSCamera/NSMicrophone usage strings in app.config.js:108-109.
- Session actions:
  - `joinAsGuest({inviteToken, streamingId, userName, previewTag})` (108-114). This calls REST `POST /live-streaming/{streamingId}/accept-invite` or `POST /live-streaming/invites/{token}/accept`, then Zego login and publish (§4.6.8).
  - `leaveGuest` on unmount (137-141). This is the Zego leave followed by `POST /live-streaming/invites/{token}/leave`.
  - `setGuestMicMuted`, `setGuestCameraOff`, `flipGuestCamera`, `bindGuestPreview`, `bindGuestHostView`.
- Session fields: `guest.status`, `guest.mutedByHost`, `guest.cameraOffByHost`.
- `useAccount().name` supplies the display name, falling back to 'Guest' (97).

#### State
`phase` ('idle' | 'joining' | 'onair' | 'error'), `error`, `micMuted`, `cameraOff`, `frontCamera`, `typedToken`, and the `joinedOnce` ref (73-83).

#### Live Layer and theme
- No Live Layer keys.
- Tokens: `colors.text`, `primary`, `onPrimary`, `scrim`, `surface`, `muted` (88-93).

#### Analytics
Only the automatic `pageView` for `Cohost`.

#### Navigation out
- Leave / Cancel / Close: `goBack`, or `navigate('Tabs',{screen:'Home'})` (185-188).
- When the host removes the guest, the screen auto-closes after `REMOVED_LINGER_MS=2500` (43, 144-151).

#### States
Covered in §3.20. Invite failure copy comes from liveGuest.ts:121-126:
- 404: "That invite is not valid. Ask the host for a new one."
- 410: "That invite has expired or has already been used."
- 400: "That show is not accepting guests right now."
- other: "Could not join as a guest. Please try again."

#### Platform
- Android asks for permissions explicitly.
- **There is no keep-awake on this screen**, so the phone can sleep while publishing.
- On web the join path is never reached: the viewer side errors first, and the shim resolves every call.

#### Route params
- `inviteToken?`, `streamId?` (85-86).
- `slot` arrives through the link `cohost?streamId&slot&inviteToken` but is **ignored**.

#### Hardcoded values
`REMOVED_LINGER_MS`, `HOST_TILE_WIDTH=104` (370), `'Guest'` fallback name, and all copy.

#### Dead code and bugs
- `useNavigation<any>`, `useRoute<any>` (66-67).
- Bugs L1 (guest dropped every 30 s poll), L12 (host tile never binds on the deep-link path) and L13 (no keep-awake).


### 3.21 Demo live — `src/demo-live/*` (disabled)

#### Reachability in production
**Not reachable.**
- `DEMO_LIVE.enabled: false` (config.ts:12).
- `DemoLiveProvider` returns `children` untouched when disabled (DemoLiveProvider.tsx:69-72), so `useDemoLive()` is null everywhere.
- It is still bundled and imported from App.tsx:29,163, Home, Live/index.tsx:82,105 and LivePipBubble.tsx:7,24.
- Enabling it requires a code change and an OTA.
- Even when enabled, it yields to any real live stream and while the list has not loaded yet (`demoMustYield`, 88-89).
- The README (1-53) lists the deletion steps.

#### config.ts
- `DEMO_LIVE`: `enabled`, `feedId` ('' means the newest replay), `title` 'Friday Night New Arrivals', `startedMinutesAgo` 18, `baseViewerCount` 412.
- `DEMO_COMMENTS`: 25 scripted comments (47-73).

#### DemoLiveProvider.tsx
- Owns its own `useVideoPlayer(replay.videoUrl)` with `loop` on and iOS `staysActiveInBackground` (125-131).
- Samples position with a 500 ms interval (138-140).
- Builds a fake `LiveStream`: `streamingId` 'demo-live', `reactionStyle` 'multiple', not an auction (210-240).
- Viewer count drifts on two sines (243-247).
- Own reactions and comments echo locally only (254-273).
- Audio gate (168-183): the player is muted unless the Live screen is focused or PiP is up. `audioMixingMode` is 'doNotMix' when audio is allowed.
- `videoOwner` is 'card', 'live' or 'bubble' (292).

#### DemoLiveScreen.tsx
A reduced copy of LiveScreen with no auction, no poll, no link cards and no off-air logic.
- Surface `DemoVideoSurface armPictureInPicture` when `videoOwner==='live'` (138).
- Header uses LIVE_CAPABILITIES. The cart button navigates to `Cart` **without PiP** (153).
- `addToCart` closes the sheet before the line lands, so there is no spinner (101-110).
- AddToCartSheet checkout does not show `checkingOut` (248-251).
- Focus effect calls `exitPip()` and `setLiveFocused(true/false)` (78-84).

#### DemoVideoSurface.tsx
- `VideoView contentFit=cover`, `nativeControls={false}`, `allowsPictureInPicture` and `startsPictureInPictureAutomatically` both follow `armPictureInPicture` (47-55).
- On PiP stop while the app is active it navigates with `navigateOutsideTree('Live',{streamId:'demo-live'})` (37-43).

#### Stale references
- "demo-live.config.ts" (DemoVideoSurface.tsx:20, DemoLiveProvider.tsx:64).
- "features/live/demo/demo-live.config.ts" (LivePipBubble.tsx:22).
- `useGetReplayCommentsQuery` (config.ts:45).


### 3.22 Notifications — `src/screens/Notifications/index.tsx` (152 lines)

**Purpose:** the push opt-in settings screen. The switch shows the app preference AND the OS grant together (1-12).

**Reachable from UI:** yes. Account → "Notifications" row, `navigation.navigate("Notifications")` at `src/screens/Account/index.tsx:248`. That row's chip reads "Enabled"/"Disabled" from the same `usePushPermission`, and is withheld while permission is `null` (`Account/index.tsx:78,117-118,127-128,244-249`). No deep-link path. **Route params:** none.

**Visual sections, top to bottom**
1. Root `View`, flex 1, bg `colors.background` #FFFFFF (108,150).
2. `SafeAreaView` (top edge, bg background) containing `SettingsHeader01` titled "Notifications", with back (109-111).
3. Body `View`, paddingH 16 (113,151):
   - `SettingsSection01` "Notification Preference" (114).
   - `PreferenceToggle01`: label "General", description "Push notifications about your orders,\ndeliveries, and account on your device." (hard line break), `value = isEnabled`, **disabled while `permission === null`** (115-123).
4. `StackedConfirmDialog01`, shown only when turning OFF. Message "Do you want to disable general notifications?", confirm "Disable General Notifications", cancel "Cancel", `busy` spinner (126-144).
5. Native `Alert.alert` when the permission is `denied`. Title "Notifications are off", message "Notifications are turned off for this app in your device settings. Turn them on there to receive updates.", buttons [Cancel (style cancel), "Open Settings" → `Linking.openSettings()`] (83-88,68-71).

**Logic**
- `toggle(next)`: turning on calls `enable()`; turning off opens the confirm dialog (99-102).
- `enable()` (78-97):
  - granted → `setNotificationsEnabled(true)`.
  - denied → the Alert above.
  - undetermined → `requestPushPermission()`, then `setNotificationsEnabled(next === "granted")`, then `refresh()` in a `finally`.
- Confirm OFF: `setDisabling(true)`, `await setNotificationsEnabled(false)`, then close (133-143).

**Data sources and state**
- `usePushPermission()` (`src/core/hooks/usePushPermission.ts`, 47 lines) returns `{permission: PushPermission|null, isEnabled, refresh}`. It runs `getPushPermission()` on mount and on every AppState "active" (25-40). A rejected check is treated as `"denied"` (30). `isEnabled = notificationsEnabled && permission === "granted"` (44).
- `src/core/services/pushPermission.ts` (41 lines), via expo-notifications:
  - `getPushPermission`: `status === "granted"` → granted; else `canAskAgain` → "undetermined"; else "denied" (17-35). Android never reports undetermined; the explanation is at 20-32.
  - `requestPushPermission` maps to granted/denied (38-41).
- `usePreferences` (`src/core/hooks/usePreferences.ts`, 109 lines) is a module-level store persisted in AsyncStorage:
  - Keys `prefs.notificationsEnabled` and `prefs.dynamicFontSize` (14-15).
  - Defaults `{notificationsEnabled: true, dynamicFontSize: false}` (29).
  - Loaded once via `multiGet` at import (46-76).
  - Setters publish then persist (78-86).
- Local state: `confirmVisible`, `disabling` (34,66).

**Live Layer keys** (all `TText`, cats `["",""]`) — key: fallback:
- `notificationSettings.header.title`: "Notifications" (40)
- `notificationSettings.section.title`: "Notification Preference" (41-43)
- `notificationSettings.general.label`: "General" (44)
- `notificationSettings.general.description`: "Push notifications about your orders,\ndeliveries, and account on your device." (45-47)
- `notificationSettings.denied.title`: "Notifications are off" (48-50)
- `notificationSettings.denied.message`: long string above (51-53)
- `notificationSettings.denied.action`: "Open Settings" (54-55)
- `notificationSettings.denied.cancel`: "Cancel". This key is shared by the denied Alert AND the confirm dialog's cancel button (56).
- `notificationSettings.disable.message`: "Do you want to disable general notifications?" (57-59)
- `notificationSettings.disable.confirm`: "Disable General Notifications" (60-62)

None of these keys are declared in `live-layer.schema.json`, which declares only `settings.cart.appDiscountCode`.

**Theme tokens:** `colors.background` (screen). Via tiles: `text`, `muted`, `primary`, `control`, `elevated`, `backdrop`, `onPrimary`, `surface`, `icon`.

**Analytics:** none on the screen. The automatic `pageView`/`screen` "Notifications" comes from `AnalyticsProvider.tsx:146-175`.

**Navigation out:** `goBack()` if possible, else `navigate("Account")` (104-105).

**Loading / empty / error:** the switch is disabled until the first permission check (121). A failed check reads as denied. There is no other error UI; an `enable()` rejection is unhandled apart from the `finally`.

**Platform:**
- The Android `canAskAgain` semantics described above.
- `Linking.openSettings()` rejections are swallowed (70).
- `Alert` is native on both platforms.
- On web, expo-notifications' permission calls behave differently; not guarded here.

**Hardcoded values that could become config:** none beyond Live Layer copy. The "remote" disable behaviour needs a product decision (see bug below).

**Bugs, dead code, `any`**
- `useNavigation<any>()` (31).
- B1: OFF is local only; it needs `OneSignal.User.pushSubscription.optOut()` or similar.
- B2: ON does not mount or register OneSignal.
- Comment at 65 is false.
- Two screens are both titled "Notifications" (this one and NotificationHistory).

---


### 3.23 NotificationHistory — `src/screens/NotificationHistory/index.tsx` (194 lines)

**Purpose:** a list of what the shop has sent. The data is a static CDN JSON per shop written by apptile-one-signal-proxy, not an API (1-11).

**Reachable:** yes. The bell in `StoreHeader` does `go("NotificationHistory")` (`src/theme/brandChrome.tsx:165-171`). The bell appears on Home (`Home/index.tsx:204`), Waitlist (`Waitlist/index.tsx:221`, `showSearch={false}`) and Favorites (`Favorites/index.tsx:79`). It is hidden on Shop (`Shop/index.tsx:72`, `showNotifications={false}`). The bell badge is `unreadCount`. No deep link. **Route params:** none.

**Visual sections, top to bottom**
1. Root, bg `colors.background` (181).
2. `SafeAreaView` top with `SettingsHeader01` "Notifications" (182-184).
3. Body (`renderBody`, 132-178):
   - **Loading** (`!loaded && isLoading`): centred `ActivityIndicator` in `colors.primary` (135-141).
   - **Empty or error** (identical on purpose): `EmptyState01` with icon `notifications-outline`, title "No notifications yet", message "Offers, live sale reminders and product drops will show up here.", no CTA (145-153).
   - **List:** `FlatList` of `NotificationRow01` (title, body, sentAt, imageUrl; `onPress` only if the entry has a target) (155-177):
     - separators: hairline height, marginH 16, colour LL `separatorColor ?? colors.hairline` #F2F2F2, can be hidden via LL (168-172,193);
     - content paddingBottom `insets.bottom + 16`;
     - pull-to-refresh uses local `pulling` state; the RefreshControl tint is not themed (173-175).

**Data flow**
- `useNotificationHistory()` (`src/core/hooks/useNotificationHistory.ts`, 139 lines) is a module store `{notifications, loaded, isLoading, error, seenAt}` (23-38).
  - `loadNotificationHistory()` is deduped via `inFlight`. `NoNotificationHistory` settles as loaded and empty; any other error sets `error` and keeps the old list (50-72).
  - `seenAt` is persisted at `notifications.seenAt.v1` (21,76-85).
  - `unreadCount`: everything counts if `seenAt` was never set; otherwise items with `sentAt > seenAt` (116-118).
  - `markAllSeen` stores the newest `sentAt` (122-128).
- Service `src/core/services/notificationHistory.ts` (136 lines):
  - URL `${APP_CONFIG.notifications.historyCdnUrl}${storeDomain}.json`, i.e. `https://cdn.apptile.io/assets/notification-history/spwxti-kd.myshopify.com.json` (112; `app.config.json:84-87`).
  - Headers `Cache-Control: no-cache` and `Pragma: no-cache` work around an iOS URL-cache issue (114-125).
  - 403/404 → `NoNotificationHistory` (132); any other non-OK → Error (133).
  - Mapping (81-106): title = `headings.en` → first locale → `name`; body = `contents.en` → first; image = `big_picture || large_icon || ios_attachments.id1`. Entries with no title and no body are dropped. Sorted newest first.
  - `toNotificationTarget(app_url)`: takes the part after `://`; `products/<h>` → product, `collections/<h>` → collection, `live-selling/<id>` → live; anything else → null, so the row is inert (53-72). **Bug:** query strings and fragments are not stripped, so `products/foo?variant=1` becomes handle `foo?variant=1`.
- `useReplays()` is used to resolve a live target from memory (33,42-45). Mounting it triggers a replay-feed fetch if none is cached.
- `resolveLiveTarget` (`src/core/services/liveTarget.ts:47-85`): known replay → Replay; cached verdict; else `fetchStreamInfo` (`liveStreams.ts:379-384`); `status === "live"` → Live; ended with `replayFeedId` → Replay (cached); otherwise → Live; empty id → Home.
- Effects:
  - `markAllSeen()` whenever the list is non-empty (71-73).
  - Focus refetch (77-81) — this is **B3**, the infinite loop.
- Local state: `pulling`, `resolving` (tap guard for live targets) (30-32).

**Live Layer keys:**
- `notificationHistory.header.title`: "Notifications" (53)
- `.empty.title`: "No notifications yet"
- `.empty.message`: "Offers, live sale reminders and product drops will show up here."
- `.empty.icon`: "notifications-outline"
- `.list.separatorColor` (TColor): fallback `colors.hairline`
- `.list.hideSeparator` (TBoolean): no fallback (52-64)

**Theme tokens:** `background`, `primary`, `hairline`; via tiles `text`, `muted`, `surface`, `emptyIcon`, `onPrimary`, `icon`.

**Analytics:** none; automatic pageView only.

**Navigation out** (90-127):
- product → `navigate("Product", {handle})` (93)
- collection → `navigate("Collection", {handle})` (96)
- live → `navigate("Replay", {feedId})` (118), `navigate("Live", {streamId})` (120), or `navigate("Tabs", {screen:"Home"})` (122)
- back → `goBack` or `navigate("Account")` (129-130). This fallback is odd, since the screen is reached from the storefront header rather than Account.

Note: a Live destination is resolved again inside Live (`Live/index.tsx:127-139`), which means a second `stream-info` request.

**Other issues**
- `error` is destructured and unused (29).
- One-frame empty-state flash if the store is not yet loaded: the first render has `isLoading=false`.
- `item.target!` non-null assertion (165).
- `useNavigation<any>` (27).
- The history is shop-wide broadcast data, not per-user. On a fresh install every entry counts as unread ("99+" cap).
- Hardcoded values that could become config: route segment names (`notificationHistory.ts:62-71`), preferred locale `en` (78), relative-time strings (`NotificationRow01:27-43`).

---


### 3.24 Accessibility — `src/screens/Accessibility/index.tsx` (72 lines)

**Purpose:** the **only** setting is "Dynamic Font Size", which controls whether text follows the OS font scale. There is **no** theme/dark-mode toggle, **no** reduce-motion setting and no text-size slider. `src/theme/systemBars.tsx:15-16` says the shopper "picks dark mode on the Accessibility screen"; that is false.

**Reachable:** Account → "Accessibility" row, icon `options-outline`, `navigate("Accessibility")` at `Account/index.tsx:253`. **Params:** none.

**Visual, top to bottom**
1. Root bg `colors.background`.
2. SafeArea with `SettingsHeader01` "Accessibility".
3. Body paddingH 16:
   - `SettingsSection01` "Font Preferences";
   - `PreferenceToggle01`: label "Dynamic Font Size", description "Uses your device settings to show bigger,\neasier-to-read text.", `value = dynamicFontSize` (50-66).
4. Every toggle, in both directions: `setDynamicFontSize(next)` then `Alert.alert("Alert", "To fully apply accessibility changes, please close the app from your app switcher and open it again.")` (42-45).

**Persistence:** AsyncStorage key `prefs.dynamicFontSize`, default `false` (`usePreferences.ts:15,29,83-86`). Consumed only by `src/components/ui/Text.tsx:19` as `allowFontScaling={getDynamicFontSize()}`.

**Live Layer keys:**
- `accessibility.header.title`: "Accessibility"
- `accessibility.section.title`: "Font Preferences"
- `accessibility.dynamicFont.label`: "Dynamic Font Size"
- `accessibility.dynamicFont.description`: as above
- `accessibility.notice.title`: "Alert"
- `accessibility.notice.message`: as above (27-40)

**Theme tokens:** `colors.background`, plus the tile tokens.

**Other details**
- Analytics: automatic pageView only.
- Nav out: `goBack` or `navigate("Account")` (47-48).
- States: none; there is no disabled or loading state.
- Platform: identical on both.
- Bugs: B30 (the preference race). TextInputs, and the RN `Text` used in `brandChrome.tsx`, `FloatingReactions01`, `ReactionPicker01`, `Button` and `Input`, ignore the preference (RN default is `allowFontScaling=true`). `maxFontSizeMultiplier` is not set anywhere.

---


### 3.25 BuildInfo — `src/screens/BuildInfo/index.tsx` (184 lines)

**Purpose:** OTA/fingerprint diagnostics for support and QA. It deliberately has no Live Layer and no clipboard (1-27).

**Reachable:** **deep link only**: `ambermarieandcompany://build-info` or `shop.68843864220.app://build-info` (`AppNavigator.tsx:134-148`, `linking: {path:'build-info'}`; prefixes in `src/navigation/linking.js:19`). A grep confirms nothing in the UI navigates to it. It is registered outside `__DEV__`. **Params:** none.

**Data** (all from `@apptile/tile-push-react-native` `TilePush`, wrapped by `read()`, which returns null when unsupported, empty or throwing; 47-55):
- `getFingerprintHash`, `getBundleId`, `getMinBundleId`, `getChannel`, `getDefaultChannel`, `getCohort`, `getAppVersion` (84-90)
- `isChannelSwitched` (96-102)
- `APP_VERSION` ("6.1.1") and `REF_NUMBER` ("0.0.1") from `app.config.json` via `src/config/constants.ts:20,27`
- `Platform.OS` and `Platform.Version`

For reference, the iOS binary's fingerprint is `cce851d1fb8898033dc394b29af7c1983b28be91` (`ios/AmberMarieCompany/Info.plist:40-41`).

**Visual, top to bottom** (112-173)
1. Root bg `colors.background`.
2. SafeArea with `SettingsHeader01` title "Build Info" (hardcoded).
3. `ScrollView` with paddingH 16 and paddingBottom 32:
   - web only: muted paragraph "Running on web. The values below live in the native module… open the app on a device to read them." (14px, lineHeight 22, paddingTop 16);
   - `SettingsSection01` "Native build";
   - InfoRows: "Native fingerprint" (+note), "Native app version" (+note), "JS app version" (+note), "QA reference", "Platform" (e.g. `ios 18.2`);
   - `SettingsSection01` "Over the air";
   - InfoRows: "Bundle in use" (+note about all zeroes), "Oldest allowed bundle" (+note), "Channel" (note only when switched: `Switched at runtime. The binary was built for "<default>"…`), "Rollout cohort" (+note).
- `InfoRow` (57-75): paddingV 12, hairline bottom border in `colors.hairline`. Label 12.25px/600 `colors.muted`. Value is `selectable`, monospace (`Menlo` on iOS, `monospace` elsewhere; 40), 14px, `colors.text`, or "—" in muted. Note 10.5px, lineHeight 17, muted (176-184). Full note strings are at 131, 136, 141, 150, 155, 162, 169.

**Other details**
- Theme tokens: `background`, `muted`, `text`, `hairline`.
- Live Layer: none, by design. Analytics: automatic pageView.
- Nav out: `goBack` or `navigate("Tabs", {screen:"Home"})` (109-110).
- Platform: web shows the banner and "—" for every value.
- Issues: `useNavigation<any>` (79). No other bugs found. All labels are intentionally hardcoded.

---


### 3.26 NotFound — `src/screens/NotFound/index.tsx` (36 lines)
On mount it calls `navigation.replace("Tabs", {screen:"Home"})` (25-27) and renders an empty View in `colors.background` for one frame (31). **Not reachable:** there is no `navigate('NotFound')`, and the route (`AppNavigator.tsx:150`) has no `linking: {path:'*'}`. The comment at 12-14 says there is no linking config, which is stale: `AppNavigator.tsx:178-182` passes `linking`. In RN7 an unmatched URL produces `undefined` state and the link is ignored. To keep the documented intent (unknown push paths land on Home), the rebuild should add a `'*'` path. `useNavigation<any>` (22).


### 3.27 Stub screens: Register, Wishlist, CollectionsList, Menu, AboutUs, ContactUs

| Screen | File | Lines |
|---|---|---|
| Wishlist | `src/screens/Wishlist/index.tsx` | 11 |
| Menu | `src/screens/Menu/index.tsx` | 11 |
| CollectionsList | `src/screens/CollectionsList/index.tsx` | 11 |

1. **Content.** Each renders `<StubScreen/>` (`src/components/ui/StubScreen.tsx:27-95`, 113 lines):
   - A top safe-area bar 40 tall. A `chevron-back` 26 appears only when the screen was pushed on a stack and can go back; it calls `goBack()`.
   - The centred route name in `typography.heading` (28), then each param as "key: value", or "no params", in body type (muted).
2. **Theme tokens:** `colors.background`, `text`, `muted`, `typography.heading`, `typography.body`.
3. **Everything else:** no data, Live Layer, analytics (beyond the page view), platform differences or route params.
4. **Reachability.** They are registered at `AppNavigator.tsx:112-114`, but **nothing in `src` navigates to them** (grepped for `"Wishlist"`, `"Menu"` and `"CollectionsList"`). They have no `linking.path`, so they are likely unreachable except through the dev-only `__navigate`. The Favorites tab replaces Wishlist (see the comment at `AppNavigator.tsx:111`). They are dead routes; decide whether the rebuild drops them.

**Register** (`src/screens/Register/index.tsx`, 12 lines): Renders `StubScreen` (route name and params; `components/ui/StubScreen.tsx`). No screen navigates to "Register" — the route is dead (`AppNavigator.tsx:101-109`). The `Register02` module is 0 bytes. Sign-up happens through Shopify's hosted OAuth.

**AboutUs**: Renders `<StubScreen />` only (9-11). It shows the route name "AboutUs" and "no params". **Not reachable.** `AppNavigator.tsx:116` says "Static content, linked from Account", but nothing navigates here, there is no linking path, and Account has no About row. No Live Layer, analytics or data. **Parity:** production has no real content here. Either decide on a content source or drop the route.

**ContactUs**: `<StubScreen />` only. **Not reachable.** "Contact Us" in Account is a **system-browser link** to `BRAND.contactUrl` = `https://ambermarieandcompany.com/pages/contact` (`src/core/config/accountLinks.ts:46-50`; opened by `Account/index.tsx:40-50` via `Linking.openURL`), not this route. **`ContactUs01`** (`src/components/modules/ContactUs01/index.tsx` and `parity.json`) are **both 0-byte files** and are not exported from `src/components/modules/index.ts`, so the module is dead.

---

## 4. Global features

For each feature: where it lives and how it works. Cross-references to §3 give the per-screen detail.


### 4.1 Auth / customer session (Shopify new customer accounts, OAuth2 + PKCE)

- **No login screen.** `useAccount().signIn` opens Shopify's hosted, passwordless sign-in through expo-auth-session. The `Register` route is a stub.
- `useAccount` (src/core/hooks/useAccount.ts, 208 lines) is a module-level store. `AuthStatus = "unknown" | "signedIn" | "signedOut"` (useAccount.ts:23). `unknown` means the keychain has not been read yet, and it is exposed as `isResolving`. The store also holds the customer profile, `isLoadingCustomer`, `error` and the store-credit balance (:26-32, 119-202). `restoreSession()` runs at launch (App.tsx:57-59).
- Customer data comes from the Customer Account GraphQL API (src/core/services/customerAccount.ts, 225 lines): profile, `storeCreditAccounts`, name update, and email-marketing subscribe/unsubscribe. Orders come from src/core/services/orders.ts; auction wins from the `auction.winner` metafield; Cart Assist pointers from metafields.
- The Storefront SDK customer session (`auth:*` events, `shopify:customer-token:v1`) is **not used**.

**Sign-in** (expo-auth-session ~7.0.11, PKCE, public client)
1. `useAccount.handleSignIn` (:150-159) → `customerAccountSession.signIn` (:88-123).
2. `AuthSession.loadAsync`:
   - Scopes `openid email customer-account-api:full`.
   - Redirect `shop.68843864220.app://callback`.
   - Endpoints `https://shopify.com/authentication/68843864220/oauth/{authorize,token}` (`config/app.ts:98-106`).
3. `promptAsync({preferEphemeralSession:true})`.
4. `exchangeCodeAsync` with `code_verifier`.
5. `persist` to SecureStore keys `auth.token`, `auth.refreshToken`, `auth.expiresAt`, `auth.idToken` (:22-56).
6. `linking.filter` keeps `://callback` out of the navigator (`linking.js:26`).
7. Then status `signedIn` → `loadCustomer` → `fetchCustomer`. Customer Account API endpoint `https://shopify.com/68843864220/account/customer/api/2026-07/graphql` with a bare `Authorization` token, no "Bearer" (`customerAccount.ts:119-140`). Then `syncPushIdentity`.

**Session restore and refresh**
- `restoreSession()` runs at launch (`App.tsx:57-59`; `useAccount:55-65`) and calls `hasSession` → `getAccessToken` (`customerAccountSession.ts:184-205`).
- Refresh happens when within 60s of expiry, using one shared in-flight `AuthSession.refreshAsync`. A failed refresh clears the session.

**Sign-out**
- `handleSignOut` (`useAccount:167-181`) → `signOut` (`customerAccountSession.ts:149-155`).
- Reads the id token, clears SecureStore, then fire-and-forget GET `…/logout?id_token_hint=` (:142-147).
- Status `signedOut`, `clearPushIdentity`.
- On web, SecureStore is an in-memory shim (`src/shims/secureStore.web.ts`) and the OAuth redirect cannot complete.

### 4.2 Cart (lines, Cart Hold, Cart Assist sync, discounts, store credit, order note)

The cart is the SDK cart (`useCart()`): `addLine`, `addLines`, `updateLine`, `removeLine`, `updateNote`, `applyDiscountCodes`, `setBuyerIdentity`, `refresh`, `reset`, `adopt`. The cart id is persisted in `shopify:cart-id:v1`. The screen itself is §3.10.

**Add to cart from the PDP**
1. `handleAddToCart` (`Product:242-257`) checks the stock ceiling (`stock.ts:41-62`).
2. It calls `useCart().addLine` (SDK `ShopifyProvider.js` cartAddLine).
3. Cart Hold is enabled (`app.config.json cartHold.enabled:true`), so the guard is installed (`App.tsx:114`) and warmed at launch (`App.tsx:202`). The stale comment at `App.tsx:111-113` says it is disabled.
4. `cartHoldGuard.beforeAdd` (`cartHold.ts:181-188`) → SDK guard:
   - GET `{managerUrl}/users/{apptileAppId}` for the hold duration.
   - POST `{reservationUrl}/claim`.
   - On refusal: toast and `markHeldOut` for 60s.
   - On approval: stamp `_cart_hold_expiry_time`.
5. `cartLinesAdd` → emits `cart:add` → toast "Added to cart" and analytics bridge.
6. `onLanded` → `report` POST `{managerUrl}/cart/update` (ADD).
7. `result.ok` → the sheet opens. From the sheet: `openCheckout` (`Product:385-394`).

**Line update / remove** (`Cart:536-556`)
- Quantity ≤ 0 → `removeLine` → `onReleased` → release + REMOVE report.
- Held line going up → `addLine(delta)`, which creates a new held line.
- Otherwise `updateLine` → `beforeIncrease` claims the difference for held lines. A decrease → release + DECREASE report.
- Giveaway `+` → `addLine` with an `_addedAt` attribute (:494-505).
- Holds that expire are re-read by timers (:232-243). A lapsed hold blocks checkout (`useCheckout:103-106`), which shows the Cart dialog (:103-119).

**Discount**
- The LL app code is merged into existing codes on focus (`Cart:173-191`).
- The discount row is derived as subtotal − total when there is no tax (:395-417).
- App-only discounts depend on the `source_name = "apptile-mobile-app-builder"` stamp (`CartSourceStamp.tsx:43-66`, `constants.ts:97`).
- Auction carts pass `discountCodes` at creation (`auctionCheckout.ts:154-158`).

**Store credit.** Never applied in the app. Shopify applies it at its own checkout; the app only displays it (`CartStoreCredit01`, `Cart:428-436`).

**Order note.** Draft → `commitNote` (`Cart:284-308`) on blur, on Done, and before checkout (:598). Calls `updateNote(text|null)`.

#### Cart Hold mechanics (src/core/services/cartHold.ts, `@tiledev/sdk-apptile-cart-hold` 0.3.0)

- **Enabled for this store** (`cartHold.enabled: true`, app.config.json:57).
- The SDK client is built at cartHold.ts:129-160 with:
  - `enabled`, `appId` = the Apptile UUID, `managerUrl`, `reservationUrl`
  - `shop {storeDomain, country, language}`
  - `storage: AsyncStorage` (caches `cartHold:seconds:v1`)
  - `resolveCustomer` from `useAccount`'s current customer
  - `onRefusal`: an error toast with the SDK's `DEFAULT_MESSAGES`
  - `onError`: `captureError`
- `primeCartHold()` runs at module scope in App.tsx:202 to pre-fetch the hold duration.
- `cartHoldGuard` (cartHold.ts:164-203) wraps the SDK guard and is installed as `ShopifyProvider cartGuard` (App.tsx:114):
  - `beforeAdd` / `beforeIncrease` claim a reservation. A `null` return is a **veto**.
  - A `SOLD_OUT` refusal marks the variant "held out" for 60 s (`HELD_OUT_WINDOW_MS`, :72). PDP reads this through `isHeldOut` / `subscribeHeldOut` to flip its footer to out-of-stock.
  - `onLanded` / `onReleased` report to the manager ledger.
- Held lines carry a `_cart_hold_expiry_time` attribute.
  - Cart shows "Reserved till …" and re-reads the cart after expiry (Cart:232-243).
  - `useCheckout` blocks checkout on a lapsed hold and routes to `Cart {expired:true}` (useCheckout.ts:103-106).
- Increasing the quantity of a held line adds a **new** line with its own hold (Cart:541-542).

#### Cart Assist / cart sync mechanics (src/core/services/cartAssist.ts, src/core/hooks/useCartAssist.ts)

- **Purpose:** the shopper's cart is shared with a support agent and with the web store. Apptile stores a pointer on the customer, in metafields `Apptile-CartAssist.smart_cart_id` and `smart_cart_checkedout_ids`.
- **Runs only when signed in**, from `useCartAssistOnFocus()` on Home (Home:59) and Cart (Cart:142). The app-wide `useCartAssist()` is never mounted (B11).
- **Sync** (`syncCartAssist`, cartAssist.ts:326-400):
  1. Read the pointer via the Customer Account API.
  2. Report the local cart with `POST {apiUrl}/update`.
  3. If the device cart differs from the shared one, either `POST mergeApiUrl` or SDK `adopt` / `refresh` / `reset`.
  4. Toasts: "We found your saved cart and synced it." / "That cart was already checked out. Started a fresh one." (:47-48).
- **On checkout:** `markCheckedOut` adds the cart to AsyncStorage `cartAssist:spent:v1` (max 5) and calls `GET {apiUrl}/clear?cid=…&shop=…` (:143-151, 257-275).
- **Headers:** `x-shopify-app-id` (the Apptile UUID) and `x-shopify-customer-access-token`. 8 s timeout.
- **Platform note:** `@tiledev/sdk-apptile-cart-sync` exists (00-platform-context.md) and should replace this hand-rolled code.

#### `source_name` stamp (src/core/providers/CartSourceStamp.tsx)

- Mounted app-wide inside ShopifyProvider (App.tsx:160).
- Writes cart attribute `source_name = "apptile-mobile-app-builder"` (`CART_SOURCE_NAME`, constants.ts:97) on every new cart (CartSourceStamp.tsx:43-66).
- The `app-only-discounts` Shopify Function gates app-only discounts on this value. Auction carts stamp it themselves (auctionCheckout.ts:21,31-32).
- **The value must stay the same in the rebuild.**


### 4.3 Wishlist (shown to shoppers as "Favorites")

- **Storage and behaviour:** the SDK's local wishlist (`useWishlist()`), persisted by `@apptile/sdk-shopify` under AsyncStorage `tile:shopify:wishlist:v1` (§6). It is **local to the device**, not synced to the customer account.
- **`wishlistKeepDeleted`** (App.tsx:118): a product that stops resolving is kept rather than pruned. This causes the Favorites perpetual-spinner bug (B14).
- **Where it is toggled:**
  - the star on ProductCard01 (Home, Collection, Search, Favorites)
  - PdpOverlayControls01 (PDP)
  - the ClipBuySheet01 star
  - ActiveProductCard01 heart (Live, Replay)
  - AuctionLotsSheet01 heart
  - WaitlistCard01 star
- **Feedback:** toasts "Added to favorites" / "Removed from favorites" (App.tsx:47-48). Analytics `addToWishlist` / `removeFromWishlist` fire through AnalyticsBridge.
- **Screens:** the Favorites **tab** (§3.6) is the real screen. The `Wishlist` stack route is a stub (§3.27).

### 4.4 Waitlist (back-in-stock / pre-order list)

- **Storage:** local only, in AsyncStorage `waitlist.entries` (useWaitlist.ts:18-43). Adding needs a signed-in customer (PDP "Login to Waitlist"), but nothing is sent to any server.
- **Analytics gap:** `backInStockSubscription` is never tracked, so the platform's back-in-stock push automations never fire for this app (§8.3).
- **Screen:** the Waitlist tab (§3.5) resolves entries with `shopify.variants.byIds`. It offers **Preauthorize Now** for variants that are sold out, `availableForSale`, and have a selling plan: this adds the line on its selling plan, then offers checkout.



### 4.5 Checkout handoff and order confirmation

**Checkout handoff**
1. `Cart.checkout` (:587-611): note → `initiateCheckout` → `openCheckout`.
2. `openCheckout` (`useCheckout.ts:80-111`):
   - `refresh()`; an empty cart → toast and return false.
   - A lapsed hold → go to Cart with `expired`.
   - `attachBuyerIdentity`: `getAccessToken` → `fetchCustomer` → `setBuyerIdentity({customerAccessToken, email})`. Errors are swallowed and fall back to guest checkout.
   - `navigate("Checkout")`.
3. The WebView loads `cart.checkoutUrl` unmodified; no URL is built. It is in-app, not the system browser.
4. Completion is detected by the thank-you regex (native navigation event + history probe), then Cart Assist `markCheckedOut`, `reset()`, and `replace("OrderConfirmed")`.
5. Auction path: `checkoutWins` (`Cart:569-585`) → `createAuctionCheckout`. The cart is created with a buyerIdentity and attributes `source_name` / `source_type:auction` / `auction_id`; lines carry `_winningBid` or `_giveawayItem` plus `_winIndex`. Then Checkout with the `checkoutUrl` param.

**Order confirmation.** `fetchLatestOrderNumber` (`orders.ts:250-260`) for signed-in customers.

- `useCheckout` (src/core/hooks/useCheckout.ts, 114 lines) is the single entry point, used by Cart, PDP sheet, Waitlist, Live, Replay and Demo. It is the app's own hook, not the SDK `useCheckout`.
- `src/core/utils/checkoutUrl.ts:21-25` holds the thank-you URL regex. It deliberately does not use `sso=silent` (:1-10).
- The SDK's `reportOrderPlaced` / `checkout:orderPlaced` is never used.


### 4.6 Live selling (rooms, auctions, giveaways, polls, PiP, replays)

This is the largest subsystem, about 5k lines of app code plus the native `live-pip` module. `@tiledev/sdk-apptile-live-selling(-native)` exists on the platform (00-platform-context.md), and this code is what it should replace. The screens are §3.18-3.21.

#### 4.6.0 File inventory

| Area | File | Lines |
|---|---|---|
| Screen | src/screens/Live/index.tsx | 890 |
| Screen | src/screens/Replay/index.tsx | 537 |
| Screen | src/screens/Cohost/index.tsx | 423 |
| Demo | src/demo-live/DemoLiveProvider.tsx 330 · DemoLiveScreen.tsx 259 · DemoVideoSurface.tsx 58 · config.ts 73 · README.md 53 · index.ts 15 | |
| Live comps | src/components/live/: LivePipBubble 76 · LiveVideoCover 88 · LiveVideoSurface 130 · NativeVideoView 44 · PipBubbleFrame 293 · ReplayPipBubble 48 · ReplayVideoSurface 105 · useHlsSource.ts 9 · useHlsSource.web.ts 45 | |
| Providers | LiveSessionProvider.tsx 1059 · ReplayPipProvider.tsx 273 | |
| Services | liveStreamService 1087 · liveSessionReducer 655 · liveStreams 399 · liveTypes 358 · liveEvents 168 · liveGuest 164 · livePolls 192 · liveTarget 85 · liveCompanyFlags 99 · auction 253 · auctionCheckout 181 · commentLinks 192 · commentLinkCards 253 · replays 311 · viewerIdentity 29 · viewerName 53 · deviceId 69 | |
| Hooks | useAuctionBidGate 222 · useAuctionWins 158 · useCommentLinkCards 83 · useKeepScreenAwake 70 · useKeyboardInset 41 · useLiveStreams 154 · useOngoingLive 53 · useReplaySession 167 · useReplays 82 · useSheetBottomInset 19 | |
| Modules | LiveOverlay01 658 · CommentList01 420 · LiveBottomBar01 243 · LiveShopSheet01 186 · LivePoll01 272 · CommentAsSheet01 177 · VideoCartButton01 94 · ReplayCard01 226 · ReplayControls01 231 · FloatingReactions01 257 · ReactionPicker01 59 · LiveSaleCard01 213 · AuctionInfo01 258 · AuctionLeaderChip01 91 · AuctionBidBar01 319 · CustomBidSheet01 373 · AuctionLotsSheet01 260 · BidVariantSheet01 186 · AuctionTermsSheet01 198 · BiddingBlockedSheet01 153 · FinalCountdown01 216 · BiddingWarBanner01 322 · AuctionWinCelebration01 267 · GiveawayNudge01 121 · GiveawaySheet01 250 · GiveawayCelebration01 469 · Confetti01 212 · AuctionWins01 313 · **VideoBanner02 0 bytes (empty file)** | |
| Also used by these screens (outside the requested module list) | ClipBuySheet01 310 · AddToCartSheet01 220 · EmptyState01 150 · SettingsHeader01 117 | |
| Native | modules/live-pip/index.ts 63 · ios/LivePipModule.swift 35 · ios/LivePipController.swift 327 · ios/LivePip.podspec 20 · android/…/LivePipModule.kt 310 · android/build.gradle 33 · AndroidManifest.xml (empty by design) · expo-module.config.json · plugins/withLivePipAndroid.js 49 | |
| Other | src/core/config/liveReactions.ts 61 · src/shims/zegoExpressEngine.web.tsx 119 · src/theme/auction{Crown,Flame,Flare,Gavel,Stars}.ts (about 334 KB in total) | |

Routes (src/navigation/AppNavigator.tsx):
- `Live`, path `live-selling/:streamId` (line 121).
- `Replay` has **no linking path** (line 122).
- `Cohost`, path `cohost` (line 128).
- Prefixes are in src/navigation/linking.js:19: `ambermarieandcompany://` and `shop.<shopId>.app://`. The filter at linking.js:26 drops `://callback`.

Provider tree (App.tsx:161-170):
```
LiveSessionProvider viewerName={null}
  └ ReplayPipProvider
      └ DemoLiveProvider
          ├ AppNavigator
          ├ LivePipBubble
          ├ ReplayPipBubble
          └ ToastHost
```
All of these sit inside ShopifyProvider, AnalyticsProvider, ThemeProvider and LiveLayerProvider.

#### 4.6.1 Ownership
- **`LiveSessionProvider`** sits above the navigator (App.tsx:161).
  - It picks `liveId` = the first stream with `status==='live'` from the polled list (LiveSessionProvider.tsx:1050-1059).
  - It runs `useSessionValue(liveId, viewerName=null)` (103-1043).
  - It holds the single Zego room through the singleton `liveStreamService` (liveStreamService.ts:1087).
  - Surfaces bind themselves as render targets.
- **`ReplayPipProvider`** holds a single `expo-video` player for the whole app (ReplayPipProvider.tsx:68-273).
- **`DemoLiveProvider`** is inert (§3.21).

#### 4.6.2 Config keys (names only)
| Key | Defined | Read at |
|---|---|---|
| `liveSelling.apiUrl` | app.config.json (typed at appConfigFile.ts:99) | replays.ts:14, used by every gateway call |
| `liveSelling.companyId` | same | replays.ts:14 (`x-company-id` header, liveStreams path), liveCompanyFlags.ts:64, livePolls.ts:140, auction.ts:23, useLiveStreams.ts:53 |
| `liveSelling.enabled` | same | **only** the boot validator (appConfigFile.ts:335-338). Nothing gates runtime on it |
| `liveSelling.videoCollectionId` | same | clips.ts only |
| `live.zegoAppId` | app.config.json (`live` block, typed appConfigFile.ts:106) | app.ts:116 → `LIVE_CONFIG`, liveStreamService.ts:27, 136 |
| Zego `appSign` | none: an empty string is hardcoded (liveStreamService.ts:137, token auth) | |
| Zego token | fetched per join from `POST /live-streaming/token` (liveStreams.ts:390-399) and carried on `ZegoRoomConfig(0,true,token)` (liveStreamService.ts:679) | |
| Guest token / appId | returned by the accept-invite response (`data.token`, `data.app_id`, liveGuest.ts:90-106). **`appId` is unused**: the engine always uses `live.zegoAppId` | |
| `live.reactionsCdn` | app.config.json | liveReactions.ts:11 |
| `shopify.storeDomain` / `storefrontAccessToken` / `apiVersion` | app.config.json | auctionCheckout.ts:27,57-67; commentLinkCards.ts:107-114 |
| `shopify.storefrontHosts` | app.config.json | commentLinks.ts:124 (our-domain test), share.ts:29 |
| `APP_CONFIG.app.name` | | Live terms `shopName` fallback (Live:818) |
| `customerAccount.shopId` | | linking prefix (linking.js:19) |

Native config:
- `UIBackgroundModes ['audio']` (app.config.js:106).
- Camera and microphone usage strings (108-109).
- Android `CAMERA` and `RECORD_AUDIO` permissions (126).
- Plugin `./plugins/withLivePipAndroid` (149) and the `expo-video` plugin with no options (162).

#### 4.6.3 HTTP endpoints
Every gateway call goes through `liveSellingRequest` (replays.ts:58-81). Headers are `x-company-id: companyId` and `X-Request-Source: APPTILE`, plus JSON content type when there is a body. There is no bearer token. A non-2xx response throws `LiveSellingError(status)`.

| # | Method | Path | Caller (file:line) | Purpose |
|---|---|---|---|---|
| 1 | GET | `/live-streaming/plugin/{companyId}` | liveStreams.ts:372 via useLiveStreams.ts:53 | All streams (list) |
| 2 | GET | `/live-streaming/plugin/stream-info/{streamingId}` | liveStreams.ts:380; useStreamInfo; liveTarget.ts:61 | One stream record |
| 3 | POST | `/live-streaming/token` `{user_id, streaming_id}` → `{data: token}` | liveStreams.ts:394; LiveSessionProvider.tsx:223 | Zego room token |
| 4 | GET | `/conferenceUsers/getCompanyInfo?company_id=` | liveCompanyFlags.ts:63 | Flags at `data.company_details[0].meta` |
| 5 | POST | `/live-streaming/poll/vote` `{streaming_id, company_id, poll_uuid, viewer_id, option_id}` | livePolls.ts:136 | Poll vote |
| 6 | POST | `/live-streaming/bid/vote` `{streaming_id, company_id, bidding_price, viewer_id(customer numeric), viewer_name, meta:{product_id}}` | auction.ts:38 | Durable bid ledger |
| 7 | POST | `/live-streaming/giveaway/register` `{streaming_id, product_id, user_id(customer GID), display_name, zego_user_id, cart_id?}` → `data.user_id` | auction.ts:75 | Giveaway entry |
| 8 | POST | `/live-streaming/{streamingId}/accept-invite` `{user_id, user_name, invite_token}` | liveGuest.ts:141 | Guest accept (deep link) |
| 9 | POST | `/live-streaming/invites/{token}/accept` `{user_id, user_name}` | liveGuest.ts:144 | Guest accept (typed code) |
| 10 | POST | `/live-streaming/invites/{token}/leave` | liveGuest.ts:163 | Guest leave |
| 11 | GET | `/widget/plugin/shoppable-feeds/app?limit=20&offset=0&isClip=false` | replays.ts:173 | Replay list, filtered to `sf_type==='livestream_replay'`, non-clip, with a video URL |
| 12 | GET | `/live-streaming/product/time/{feedId}` | replays.ts:204 | Replay product windows |
| 13 | POST | `/event-count/view-count` `{shoppable_feed_id}` | replays.ts:299 | Replay view count, fire-and-forget |
| 14 | GET | `https://cdn.apptile.io/assets/live-replay-comments/{streamingId}.json` | replays.ts:249,267 | Replay chat (403 or 404 means empty) |
| 15 | POST | Storefront `https://{storeDomain}/api/{apiVersion}/graphql.json` (`CommentProductCard`, `CommentVariantCard`, `CommentCollectionCard`) | commentLinkCards.ts:108 | Link cards |
| 16 | POST | Storefront `cartCreate` (`AuctionCartCreate`) with `buyerIdentity` and `discountCodes` | auctionCheckout.ts:57,146 | Auction checkout cart |
| 17 | Customer Account GraphQL | `customer.metafield(namespace:"auction", key:"winner")` | auction.ts:130-174 | Unpaid wins, bid gate |
| — | SDK | `shopify.products.byIds` | LiveSessionProvider.tsx:491; Replay:215; DemoLiveProvider:114; useAuctionWins:86 | Product resolve |

`/live-streaming/unfurl` is mentioned only in a comment (liveEvents.ts:18). It is host-only and not called.

#### 4.6.4 Discovery and polling (useLiveStreams.ts)
- **List**: a module-level cache, loaded on hook mount.
  - Polled every `LIST_POLL_MS=60000` (19, 104).
  - Reloaded on AppState `active` through `refreshLiveStreamsIfStale` with `MIN_REFRESH_GAP_MS=3000` (49, 92-95, 107-109).
  - Reloaded on Home focus through `useOngoingLive` (useOngoingLive.ts:35-39).
  - Reloaded by `refreshLiveStreams()` when a `STREAM_ENDED` status arrives (LiveSessionProvider.tsx:293).
  - In-flight requests are coalesced. A failure keeps the previous cache. A `loaded` flag is set after the first attempt.
  - Sort is by `scheduledAtMs` (liveStreams.ts:365). Status `2`=live, `1`=scheduled, anything else=ended (220-224).
- **Stream info**: `useStreamInfo(liveId)` polls `INFO_POLL_MS=30000` (20, 143-151) and exposes `refresh`.
- **Home**:
  - `useOngoingLive` (card and banner; banner dismissal is per stream).
  - `LiveSaleCard01` leads `ReplayRow01`, with a muted `LiveVideoSurface` when there is no PiP (Home/index.tsx:257-293).
  - `LiveBanner01` (354).
  - Replays come from `useReplays` (61).
- **Notifications**: `live-selling:<id>` → `resolveLiveTarget(id, {knownReplayFeedId})` (NotificationHistory/index.tsx:42-45, 113-127).
- **Deep link**: the Live screen resolves the id itself (§3.18).
- `resolveLiveTarget` (liveTarget.ts:47-85):
  - Known replay → Replay.
  - No record → Live.
  - `live` → Live.
  - `ended` with `shoppable_feed_id` → Replay (this verdict is cached in memory, line 37).
  - Otherwise → Live.

#### 4.6.5 Joining a room (LiveSessionProvider.tsx:199-256, liveStreamService.ts)
1. Preconditions: `stream.status==='live'` and not `state.guestMode`. On web: `setError('Live shopping is only available in the app.')`.
2. `getViewerId()` returns a persistent 16-hex id (viewerIdentity.ts:16-29), which is used as the Zego userID.
3. `fetchZegoToken(viewerId, streamingId)`.
4. `liveStreamService.join({streamingId, roomId, mixedStreamId, viewerId, viewerName, token, mutedDeviceIds})`, which is queued (653-655).
5. `ensureEngine()`:
   - Adopts `ZegoExpressEngine.instance()` if one exists, otherwise `createEngineWithProfile({appID, appSign:'', scenario: Default})` (122-157).
   - Then `LivePip.configure()`, `attachListeners()` and `muteSpeaker(mutedWanted)`.
6. `joinNow`: leaves any other room, seeds `mutedDeviceIds`, then `loginRoom(roomId, ZegoUser(viewerId, viewerName), ZegoRoomConfig(0, true, token))`. A non-zero `errorCode` throws (665-684).
7. On `roomStateUpdate` state 2: emits `roomState connected` and sends the custom command `USER_JOINED {userName}` (199-202, 635-644).
8. Video starts when a surface calls `bindView(tag, force)`, which leads to `playStream`:
   - If the stream id or view changed, `stopPlayingStream(prev)`.
   - `startPlayingStream(id, ZegoView(tag, 1 /*AspectFill*/, 0), ZegoPlayerConfig())`.
   - `LivePip.setStream(id)` and emit `videoBound`.
   - Relevant lines: 701-721, 764-786.
9. The target stream is `mixedStreamId` while `MIXER_STATE active`, otherwise `streamingId` (620-633).
10. The effect cleanup calls `leave()` (a no-op while a guest holds the room), then `stopPlayingStream` and `logoutRoom`.
11. `destroy()` is never called.
12. Zego listeners (182-260): `roomStateUpdate`, `roomStreamUpdate` (host publish add/remove), `roomOnlineUserCountUpdate`, `playerMediaEvent` (4/6 video break/resume, 5/7 audio), `playerQualityUpdate` (`videoRecvFPS > 0`), `roomStreamExtraInfoUpdate`, `IMRecvBarrageMessage`, `IMRecvCustomCommand`, `IMRecvBroadcastMessage` (uses `sendTime`).

`zego-express-engine-reactnative` surface used:
- Default export: `createEngineWithProfile`, `instance`, `destroyEngine`.
- Enums: `ZegoOrientation.PortraitUp`, `ZegoPublishChannel.Main`, `ZegoScenario.Default`, `ZegoUpdateType.Add`.
- Classes: `ZegoPlayerConfig`, `ZegoRoomConfig`, `ZegoUser`, `ZegoView`.
- Component: `ZegoTextureView`.
- Engine methods: `on`, `off`, `muteSpeaker`, `callExperimentalAPI('liveroom.video.enable_ios_multitask')`, `loginRoom`, `logoutRoom`, `startPlayingStream`, `stopPlayingStream`, `sendBarrageMessage`, `sendCustomCommand`, `setAppOrientation`, `useFrontCamera`, `startPreview`, `stopPreview`, `startPublishingStream`, `stopPublishingStream`, `muteMicrophone`, `mutePublishStreamAudio`, `enableCamera`, `mutePublishStreamVideo`.

#### 4.6.6 Room message catalogue (wire names are exact, misspellings included)
**Inbound, stream extra info** (272-298):
- `PRODUCT_CHANGE {data.store_product_id|product_id}` → `productChange`
- `DELETE_PRODUCT` → `productRemoved`
- `MULTIPLIER_CHANGE {count}` → `viewerMultiplier`

**Inbound, barrage** (300-326): the payload is `{name, comment, source, urlPreview, muted, deviceId, isBanned}`.
- `muted:true` is dropped.
- The author is `payload.name ?? fromUser.userName ?? 'Anonymous'`.

**Inbound, custom command** (350-424):
- `REACTION_ANNOUCEMENT {reactionUrl, userName}`
- `CART_ANNOUCEMENT {productTitle, userName}`
- `DONATION_ANNOUCEMENT` → comment "Sent a tip" with `tipAmount`
- `PRODUCT_SOLD_ANNOUNCEMENT {productName, variantLabel, qty, productImage}` → `sold`
- `START_POLL {poll | data.poll}` (late-joiner unicast)
- `MUTE_USER {mutedUsers[].deviceId}`
- `START_BIDDING {data.endTimeStamp, timeStamp, selectedProductId, moderatorInCharge}`
- `BROADCAST_BID_INFO {data.newHighestBid, nextBid, newEndTimeStamp, user{userId,userName}}, serverSentTime`
- `giveaway_start {eventData.productId, variantId, userCount}`
- `giveaway_end {eventData.productId, winner.displayName | "null"}`
- `user_registered {eventData.usersCount}`

**Inbound, broadcast** (505-599):
- `START_BIDDING`, `CLOSE_BIDDING`
- `BID_WINNER_ANNOUNCEMENT {data.bidWinner.meta.user.userName, meta.winningBid, data.auctionedProduct.store_product_id}`
- `START_POLL {data.poll}`, `BROADCAST_POLL_RESULTS {data.pollResults}`
- `REACTION_ANNOUCEMENT` (data or top level), `END_POLL`, `MUTE_USER {data.mutedUsers}`, `STREAM_ENDED`, `MIXER_STATE {active}`
- Slot-filtered: `COHOST_ADMITTED {slot, mixerLayout}`, `COHOST_REMOVED`, `COHOST_MUTE_AUDIO {muted}`, `COHOST_CAM_OFF {off}`
- `LAYOUT_CHANGED {mixerLayout}`
- `GUESTS_CHANGED` is ignored
- Anything unrecognised becomes `unknown`

**Outbound**:
| Channel | Payload | Lines |
|---|---|---|
| barrage | `{name, comment, source:'USER', deviceId, muted, isBanned:false}` | 968-983 |
| custom command | `REACTION_ANNOUCEMENT {reactionUrl, userName, roomId}` to the room | 990-1004 |
| custom command | `CART_ANNOUCEMENT {productTitle, userName, roomId}` | 1046-1060 |
| custom command | `USER_JOINED` | 635-644 |
| custom command | `BID_PLACED {data:{bidAmount, user:{userId, userName, email}, timeStamp, userOptedVariantId}}` **to the moderator only**, as `[ZegoUser(moderatorId)]` | 1017-1044 |

#### 4.6.7 Status derivation (liveSessionReducer.ts:636-655)
In priority order:
1. `error` → **error**
2. no stream → **loading**
3. `state.ended` (from `STREAM_ENDED`) or the record says not live → **ended**
4. joining or not connected → **connecting**
5. not publishing, or video broken, or ≥2 idle quality samples → **waitingForHost**
6. otherwise → **playing**

Side effects in the provider:
- ended or error closes PiP (278-281).
- ended calls `stopPlayback` and `refreshLiveStreams` (288-294).

#### 4.6.8 Viewer identity, name and guest
- **viewerId**: AsyncStorage `live.viewerId`, a 16-hex UUID slice (viewerIdentity.ts:4, 16-29). Used as the Zego user id, the poll `viewer_id`, the comment `deviceId` (for moderator mutes) and the giveaway `zego_user_id`.
- **viewerName** precedence (LiveSessionProvider.tsx:163-164): the prop (always null), then the typed name, then the customer's name, then 'Anonymous'.
  - The typed name is AsyncStorage `live.viewerName`, normalised, max 24 characters (viewerName.ts:14-53).
  - It is pushed into the service override through `setViewerName(namedBy)` (179-181, liveStreamService.ts:953-960).
  - The join uses the name at join time only.
- **Asking for a name**: when the viewer sends a comment with no name, the Live screen opens CommentAsSheet01 (Live:372-397).
- **Guest id**: AsyncStorage `live.guestUserId` = `guest_` + 12 hex (liveGuest.ts:67-88).
- **Guest flow** (liveStreamService.ts:799-930):
  1. Accept via REST.
  2. `joinAsGuestNow`: leave the viewer session, set `this.guest`, emit `guestMode:true` (the reducer sets status `waiting`).
  3. `setAppOrientation(PortraitUp)`, `useFrontCamera(true)`, `loginRoom` with the guest token, `startPreview`, `startPublishingStream(guestStreamId)`.
  4. `COHOST_ADMITTED` → `live`. `COHOST_REMOVED` → `removed`.
  5. `leaveGuest`: stop publishing, stop preview, stop playing, logout, emit `guestMode:false`. The provider then does the REST leave (688-701) and the viewer rejoins.
- The host view plays the raw `streamingId`, not the mix (857-866).

#### 4.6.9 Comments, moderation and link cards
- **Receive**: barrage → `comment` event → reducer `append`, max 300 (liveSessionReducer.ts:16, 361-362).
- **Send**: `sendComment` returns a local copy with `isOwn:true`, which is dispatched as `ownComment` (LiveSessionProvider.tsx:608-618).
- **Moderation (shadow mute)**:
  - `mutedDeviceIds` are seeded from `meta.mutedUsers[].deviceId` (liveStreams.ts:307-313).
  - They are re-synced on every poll through `setMutedDeviceIds` (LiveSessionProvider.tsx:265-272; liveStreamService.ts:943-950).
  - `MUTE_USER` updates them live.
  - A muted sender's own client stamps `muted:true` on its barrage, and every other client drops it (300-304, 970). The sender still sees their own comment.
  - The reducer's `mutedDeviceIds` field is stored but never read.
- **Links**:
  - `toCommentSegments` splits on the URL regex (commentLinks.ts:19, 85-106).
  - `classifyCommentLink`: a product path when the host is one of our `storefrontHosts` (checked before collection), then a collection path, otherwise external (120-143).
  - `?variant=` becomes a ProductVariant GID (177-183).
  - The host's `urlPreview` rides on the barrage (`toUrlPreview`, 152-163; http upgraded to https).
- **Our cards**: `useCommentLinkCards(comments, flags.commentUrlCard)`. It memoises on `comments.length` plus the last id and resolves uncached links (useCommentLinkCards.ts:25-83). Cards are cached for the process, including nulls (commentLinkCards.ts:215-253). Thumbnails are 120 px.

#### 4.6.10 Reactions
- Picker set: `LIVE_REACTIONS` from the `live.reactionsCdn` base plus hardcoded asset UUID paths (liveReactions.ts:31-56). There is a TODO about another app's CDN namespace (7-9).
- Sending: a custom command, echoed locally.
- Receiving: on either channel.
- Reducer: max 30, pruned after `REACTION_MS=4000` by the 1 s tick (liveSessionReducer.ts:18, 180, 259-266; LiveSessionProvider.tsx:370-378).
- Burst size: `stream.reactionStyle` from `meta.reactionType`, where an absent value means `multiple` (liveStreams.ts:346).

#### 4.6.11 Polls (livePolls.ts, reducer 228-257, 395-429; provider 529-667)
- `toLivePoll` normalises option ids to strings and keeps `wireOptionIds` to echo the original type back.
- `toLivePollResults` takes the max of `total_votes` and the sum of the options.
- The tally embedded in `START_POLL` is used unless it is zero.
- The reducer keeps a high-water mark per option (`mergeResults`).
- View: the percent comes from raw counts; `totalVotes` is multiplied by the viewer multiplier (529-546).
- Vote:
  - Guarded by `submittedPollRef` (one vote per install).
  - Optimistic `vote` dispatch, then REST, then `rememberVote`.
  - On failure: `voteFailed`, `forgetVote` and a toast.
- Remembered votes: AsyncStorage `live.pollVotes` holds the last 20 `[pollUuid, optionId]` pairs (161-192). They are restored when the poll reappears (583-600).
- The poll sheet closes whenever `pollUuid` changes (Live:225-227).

#### 4.6.12 Products, featured product, sold and cart announcements
- **Product ids**: the record's `product_info` order, plus mid-stream `PRODUCT_CHANGE` additions, minus `DELETE_PRODUCT`s, as GIDs (445-455).
- **Resolve**: `shopify.products.byIds`, retried after 1, 3, 8 and 20 s (`PRODUCT_RETRY_MS`, 60, 477-510). `refreshProducts` bumps a nonce.
- **Featured product**: `state.activeStoreProductId` (from `PRODUCT_CHANGE`), else the record's `is_current`, else the first product (512-520).
- **Sold**: `PRODUCT_SOLD_ANNOUNCEMENT` → a card that lives 6 s (`SOLD_CARD_MS=6000`), max 4.
- **Cart announcements**: sent after a successful `addLine`, but the reducer **ignores** `cartAnnouncement` (liveSessionReducer.ts:568). This app has **no UI for "X added to cart"**.

#### 4.6.13 Auctions
**Round state** (reducer 73-91, 165-176, 474-523):
- `START_BIDDING` opens the round once. It stores `endsAtMs`, `openedEndsAtMs`, `serverOffsetMs = serverNow - at`, `biddingStoreProductId` and `moderatorId`, and clears `lastWin`.
- `bidInfo`:
  - Opens the round if it was not open.
  - Moves the deadline only forward (re-syncing the offset when it does).
  - Sets `highestBid`, `nextBid` and `bidLeader`.
  - `auctionExtended` latches once `endsAtMs > openedEndsAtMs`.
- `CLOSE_BIDDING` → `CLOSED_ROUND`. `BID_WINNER_ANNOUNCEMENT` → closed round plus `lastWin`.
- Fallback: the provider's 200 ms auction tick dispatches `auctionExtended` expiry once 1 s past the deadline (`AUCTION_TICK_MS`, `AUCTION_GRACE_MS`, LiveSessionProvider.tsx:68, 77, 386-399).

**Derived `AuctionState`** (801-834):
- `highestBid` falls back to the record's `auction_data[lot].winner[].bid_amount` maximum (liveStreams.ts:206-218).
- `nextBid` falls back to that recorded high plus `meta.minimumBidIncrement`, then to the lot's `base_bid_price`.
- `isLeading` means `bidLeader.userId === customer numeric id`.
- `bidCap` comes from `meta.biddingCap`; `extendedBiddingMs` from `ext_bidding_duration`.

**Bid gate** (useAuctionBidGate.ts), in order:
1. Signed in. Otherwise `signIn`, and the held bid is dropped.
2. Not blocked by unpaid wins.
   - Customer metafield `auction.winner` lists streams with outstanding wins (auction.ts:176-200).
   - Bidding is blocked only when those are other streams (249-253).
   - Re-read on mount and on focus.
3. Terms accepted: AsyncStorage `auction.termsAccepted='true'` (auction.ts:98-112).
4. A variant chosen when the lot has more than one variant, remembered per round. A single-variant lot passes its only variant id (DEL-2575, lines 68, 174).
- Sheets hand off with a 380 ms delay (`SHEET_HANDOFF_MS`) to avoid the iOS "already presenting" crash (45, 117-132).

**placeBid** (LiveSessionProvider.tsx:890-925):
- `amount` is the given value or `round.nextBid`.
- It sends the Zego `BID_PLACED` to the moderator, with `placedAtMs` = server now clamped to the deadline, and **then** the REST `/bid/vote`. Both are fire-and-forget; errors are logged.
- Nothing optimistic happens; the UI waits for `BROADCAST_BID_INFO`.

**UI pieces**: AuctionInfo01, AuctionBidBar01 (slide), CustomBidSheet01, AuctionLeaderChip01, FinalCountdown01 (5 s), BiddingWarBanner01 (once per round, `warShown`), AuctionWinCelebration01, AuctionLotsSheet01, AuctionLotPlaceholder01.

**Auction checkout and cart**:
- `Cart {initialTab:'auction'}` shows the "Items You Won" tab (Cart/index.tsx:77-92, 647-686).
- `useAuctionWins`:
  - Reads the metafield (all streams' items flattened).
  - Resolves products with `byIds`, falling back to the first variant.
  - `checkout()` calls `createAuctionCheckout(lines, streamingId=first key)` (useAuctionWins.ts:62-158).
- `createAuctionCheckout` (auctionCheckout.ts:109-181):
  - Cart attributes `source_name` (`CART_SOURCE_NAME`), `source_type:'auction'`, `auction_id`.
  - Each line is quantity 1 with `_winningBid` (or `_giveawayItem:'true'`) plus `_winIndex`.
  - Giveaway discount codes are applied on create. `buyerIdentity` uses the customer access token and email.
  - Codes that come back not applicable are logged.
- The Cart then fires `INITIATE_CHECKOUT {currency, totalItems, totalValue, source:'auctionWins'}` and navigates to `Checkout {checkoutUrl}` (Cart/index.tsx:568-585).

#### 4.6.14 Giveaways
- **Start**: `giveaway_start` → `giveawayStarted` (the same lot does not reset `registered`) (reducer 527-548). If the record does not yet know the lot, the provider forces a one-off `refreshStreamInfo` (422-431).
- **Polled record**: `meta.giveawayProducts[]` combined with entry keys `giveaway_<storeProductId>_<n>` (liveStreams.ts:260-297). These feed the `giveawaySynced` count and self-registration (433-442).
- **Nudge**: `canEnterGiveaway && active && !result`. `canEnterGiveaway` is true on every live stream (liveTypes.ts:238-252).
- **Enter**: requires sign-in. `registerForGiveaway({…, customerGid, cartId})`; `registered` is set only when the host echoes `user_id` back (LiveSessionProvider.tsx:927-946).
- **Count**: from `user_registered usersCount`.
- **End**: `giveaway_end` → `giveawayResult` when a winner exists. The celebration uses entrant names from the record's `users` for the ended lot (836-857).
- Won giveaways later appear in the wins tab with a discount code.

#### 4.6.15 Company flags
`fetchLiveCompanyFlags` returns `{commentUrlCard, cohost, shadowComments}` from `data.company_details[0].meta` (liveCompanyFlags.ts:17-99).
- Cached for the process on success; failures are not cached.
- **Only `commentUrlCard` is used** (Live:167). `cohost` and `shadowComments` are unused.

#### 4.6.16 Picture-in-picture
**In-app bubble**
- `pipMode` is 'none', 'inapp' or 'system' (liveTypes.ts:54).
- `enterPip()` sets it to 'inapp'. The caller then navigates away. The bubble renders above the navigator.
- Tapping the bubble navigates back to the screen through `navigateOutsideTree` (navigationRef.ts:24-27, guarded on `isReady`). The screen's focus effect calls `exitPip()`.
- Closing the bubble calls `exitPip({stopVideo:true})`: Live does `stopPlayback` while staying in the room; Replay pauses and clears the feed.

**System PiP, live (Zego)**
- The provider arms while `pipMode !== 'none'`: `LivePip.setArmed(armed)`, plus iOS `setBackgroundVideoEnabled` (the experimental multitask API) (301-308).
- Listeners (310-355):
  - `onPipStart` moves inapp → system.
  - `onPipStop` with `restored:false` moves system → none and calls `stopPlayback`.
  - `onPipRestore` moves system → none and calls `navigateOutsideTree('Live', …)`.
  - `onPipError` is logged.
- AppState `active` calls `refreshPlayback` to re-issue `startPlayingStream` (360-368).

**Native module API** (`modules/live-pip/index.ts`):
- Methods: `configure()`, `setStream(id|null)`, `setArmed(bool)`, `start()`, `stop()`, `addListener(event)`.
- Events: `onPipStart`, `onPipStop {restored}`, `onPipRestore`, `onPipError {message}`.
- `isLivePipSupported` is true when the native module is present (`requireOptionalNativeModule('LivePip')`).
- `start()` and `stop()` are **never called** from JS.

**iOS** (LivePipController.swift):
- `configure`: `enableCustomVideoRender(true, config{cvPixelBuffer, RGB, enableEngineRender:true})` plus a render handler (42-57).
- `setStream` toggles `enableRemoteVideoCustomVideoRender(armed, streamID)`.
- `setArmed` builds or tears down an `AVPictureInPictureController` backed by an `AVSampleBufferDisplayLayer` hosted in a 1×1 view in the key window, with `canStartPictureInPictureAutomaticallyFromInline=true` (83-164).
- Each frame is converted to a `CMSampleBuffer` flagged DisplayImmediately and enqueued (184-248).
- Restore is detected through the `restoring` flag (268-285).
- The time range is infinite (live controls), and play/pause is a no-op.
- The podspec requires iOS 15.1.

**Android** (LivePipModule.kt):
- `configure` and `setStream` are no-ops.
- `setArmed`: `setPictureInPictureParams(aspect 9:16, autoEnter, seamlessResize false)` on API 31+. Below API 31, `OnUserLeavesActivity` calls `start()`.
- Availability requires API ≥26 and `FEATURE_PICTURE_IN_PICTURE`.
- Transitions come from `addOnPictureInPictureModeChangedListener`. Restored vs closed is decided by the lifecycle being at least STARTED.
- It forces `ReactContext.onHostResume` while in PiP so Fabric keeps mounting (288-298).
- `leavePip` re-fronts the activity with `REORDER_TO_FRONT | SINGLE_TOP`.
- `plugins/withLivePipAndroid.js` sets `android:supportsPictureInPicture="true"` and merges `configChanges` with `screenSize|smallestScreenSize|screenLayout|orientation`.
- On Android the system window **is** the activity, so `LivePipBubble` renders full-bleed (LivePipBubble.tsx:28-31; PipBubbleFrame `fullBleed`).

**Replay system PiP**
- Uses expo-video: only the bubble's `ReplayVideoSurface` is armed.
- `ReplayPipProvider` pauses the player 1200 ms after the app backgrounds unless `systemPip` is true (`SYSTEM_PIP_GRANT_MS`, 16, 208-234).
- `playToEnd` closes the bubble (238-242).

#### 4.6.17 Replays
- **List**: `useReplays`, a module cache fetched once (first page only) (useReplays.ts:11-70). `useReplay(feedId)` does a find in that list (73-82).
- **Mapping**: `toReplay` (replays.ts:149-160).
  - Thumbnail falls back through `thumbnail`, `thumbnail_image`, `streaming_thumbnail_image`, then the first product's thumbnail.
  - `videoUrl = streaming_url || url`.
  - `viewCount = watched`.
- **Player** (ReplayPipProvider.tsx:95-123): created once with a null source, `timeUpdateEventInterval 0.5`, iOS `staysActiveInBackground`, `audioMixingMode 'doNotMix'`. It is loaded with `replaceAsync({uri})` and then `play()` (146-164); web skips this.
- **Session** (useReplaySession.ts):
  - The active product is the segment containing the playhead, else the last segment shown, else the first segment's product, else `products[0]` (62-81).
  - Comments shown are `atMs <= position`, windowed to the last 40 (14, 90-95).
  - `findProductStartMs` supports the shop sheet's jump (23-27).
  - All actions are no-ops except mute (97-132).

#### 4.6.18 Keep-awake (useKeepScreenAwake.ts)
- `expo-keep-awake` is aliased from Expo's own copy through `metro.config.js` `VENDORED` (47-66).
- Tags (37-42) and their conditions:
  - `live`: focused, no PiP, and playing (Live:156).
  - `replay`: focused and playing (Replay:145).
  - `live-pip`: in-app PiP and playing.
  - `replay-pip`: in-app PiP with a feed, and playing.
- Deactivation waits for activation to finish (59-66).
- The Cohost screen has none.

#### 4.6.19 Reconnect, backoff and retry
- There is **no explicit room reconnect or backoff**. Zego's own reconnect is relied on. `roomState` disconnected shows as `connecting` (deriveStatus 649).
- A join failure is **sticky**: `setError` persists until the `streamingId`, `status` or `guestMode` dependency changes. There is no retry (235-238).
- Foreground calls `refreshPlayback`.
- Product reads retry after 1, 3, 8 and 20 s, then stop; `refreshProducts` is available on demand.
- The list polls every 60 s and stream info every 30 s. List failures keep the cache.
- `STREAM_ENDED` forces a list refresh.
- All join, leave and bind operations are serialised through `enqueue` (647-651).

#### 4.6.20 Reducer (`liveSessionReducer.ts`)
**State shape `SessionReducerState`** (20-101; initial state at 103-147):
- connection: `connected`, `ended`, `publishing`, `videoBroken`, `audioBroken`, `videoIdleSamples`
- audience: `rawViewerCount`, `multiplierOverride`
- `comments[]`
- products: `activeStoreProductId`, `extraStoreProductIds[]`, `removedStoreProductIds[]`
- `sold[]`, `reactions[]`
- poll: `poll`, `pollResults`, `votedOptionId`
- `mutedDeviceIds[]`
- guest: `guestMode`, `guestStatus` ('idle'|'waiting'|'live'|'removed'), `guestSlot`, `guestMutedByHost`, `guestCameraOffByHost`, `mixerLayout` ('SPLIT'|'PIP_HOST_MAIN'|'PIP_GUEST_MAIN')
- `videoTag`, `seq`
- auction: `biddingOpen`, `endsAtMs`, `openedEndsAtMs`, `serverOffsetMs`, `highestBid`, `nextBid`, `bidLeader`, `auctionExtended`, `biddingStoreProductId`, `moderatorId`, `lastWin`
- giveaway: `giveawayStoreProductId`, `giveawayEntryCount`, `giveawayRegistered`, `giveawayResult`

**Actions `SessionAction`** (182-215):
`event{event,at}`, `ownComment`, `vote`, `voteFailed`, `restoreVote`, `prune{now}`, `auctionExpired`, `giveawayRegistered`, `giveawaySynced{storeProductId, entryCount, registered}`, `dismissWin`, `dismissGiveawayResult`, `reset`.

**Event types handled by `applyEvent`** (307-572; defined in liveEvents.ts:68-166):
roomState, streamEnded, publisher, hostMedia, hostVideo, viewers, viewerMultiplier, productChange, productRemoved, comment, reaction, sold, pollStarted, pollResults, pollEnded, mutedUsers, guestMode, guestAdmitted, guestRemoved, guestMutedByHost, guestCameraOffByHost, mixerLayout, videoBound, biddingStarted, bidInfo, biddingClosed, auctionWon, giveawayStarted, giveawayEnded, giveawayEntries. The no-ops are mixer, cartAnnouncement and unknown.

**Limits and constants**: `MAX_COMMENTS 300`, `MAX_SOLD_CARDS 4`, `MAX_REACTIONS 30`, `IDLE_SAMPLES_BEFORE_STALLED 2`, `SOLD_CARD_MS 6000`, `REACTION_MS 4000`.

**Helpers**: `remainingMs`, `timeLeftMs`, `append`, `addVote`, `mergeResults`, `deriveStatus`.

**Public contract** (liveTypes.ts):
- `LiveSessionState` (151-187)
- `LiveSessionActions` (271-358)
- Capabilities (205-269):
  - REPLAY: shop and PiP only.
  - LIVE: comment, react, shop, badge, viewers, PiP, giveaway.
  - AUCTION: LIVE plus bid.
- `IDLE_AUCTION`, `IDLE_GIVEAWAY`, `NO_AUCTION_ACTIONS`.

#### 4.6.21 AsyncStorage and SecureStore keys used by live code
| Key | File:line | Stores |
|---|---|---|
| `live.viewerId` | viewerIdentity.ts:4 | Per-install viewer/Zego user id (16 hex) |
| `live.viewerName` | viewerName.ts:14 | Typed comment name (≤24 characters) |
| `live.pollVotes` | livePolls.ts:161 | JSON array of the last 20 `[pollUuid, optionId]` |
| `live.guestUserId` | liveGuest.ts:67 | Guest id `guest_xxxxxxxxxxxx` |
| `auction.termsAccepted` | auction.ts:98 | `'true'` once the bidding rules are accepted |

No SecureStore is used by live code. The customer access token for auction checkout comes from `customerAccountSession.getAccessToken()` (auctionCheckout.ts:134). `deviceId.ts` keeps only an in-memory cache and is used by analytics, not live.

#### 4.6.22 In-memory caches
- `useLiveStreams` cache and `loaded` flag (22-31).
- `useReplays` cache (11).
- `liveTarget` resolved Map (37).
- `liveCompanyFlags` cached (48).
- `commentLinkCards` cards and inFlight Maps (215-216).
- `viewerIdentity`, `viewerName` and `liveGuest` cached values.

#### 4.6.23 Analytics fired from live code
- `viewStream` (Live/index.tsx:294-299). This is the only live-specific event.
- Automatic `pageView` / `screen` with `pageName` = `Live`, `Replay` or `Cohost` (AnalyticsProvider.tsx:153-162).
- `addToCart`, `updateCart` and `customUpdateCart` from the SDK cart bus when a live or replay add lands (AnalyticsBridge.tsx:107-143).
- `initiateCheckout` with `source:'auctionWins'` from the Cart wins tab (Cart/index.tsx:576-582). Regular checkout and purchase events fire from the Cart and Checkout screens.
- **Defined but never fired**: `streamAddToCart`, `streamCheckout`, `streamPurchase` (events.ts:61-63). The `streamItemParams` builder (events.ts:231-249) is dead.
- The Replay `viewStream` that the Live comment claims exists is not implemented.

#### 4.6.24 `src/theme/auction*.ts`
These are **base64 PNG data-URI string constants**, not Lottie or SVG. They are inlined because the Tile web preview cannot `require()` PNGs.

| File | Constant | Size | Used by |
|---|---|---|---|
| auctionCrown.ts | `AUCTION_CROWN_URI` | 400×259 | AuctionWinCelebration01 |
| auctionStars.ts | `AUCTION_STARS_URI` | 776×800 starburst | AuctionWinCelebration01 |
| auctionFlame.ts | `AUCTION_FLAME_URI` | 240×240 | AuctionBidBar01 lead sweep |
| auctionFlare.ts | `AUCTION_FLARE_URI` | 564×112 | BiddingWarBanner01 |
| auctionGavel.ts | `AUCTION_GAVEL_URI` | 200×151 | BiddingWarBanner01 |

- The comments say the editable originals are in `assets/auction-*.png`, but **no such files exist** in `assets/`.
- auctionCrown's header says it is also used by the BidBar; the BidBar actually uses the flame.

#### 4.6.25 Web shim (`src/shims/zegoExpressEngine.web.tsx`)
- `metro.config.js` `WEB_STUBS` maps `zego-express-engine-reactnative` to this file for `platform==='web'` (18-22, 55-58).
- It provides mirrored enums, inert classes, a Proxy engine whose every method resolves `undefined` (91-96), a non-null `instance()`, and `ZegoTextureView` / `ZegoSurfaceView` as black Views.
- The Tile web preview does not use Metro, which is why `NativeVideoView` also guards with `Platform.OS`.

#### 4.6.26 Live video components (`src/components/live/*`)
##### LiveVideoSurface.tsx
**`LiveVideoTarget({active, muted?, showStatusLabel?, style?})`** (43-92).
- `claim()` calls `actions.bindVideoView(tag, force=true)` when `active` and the status is `playing` or `connecting` (47-57). It runs on effect and on `onLayout`.
- A separate effect calls `actions.setOutputMuted(muted ?? shopperMuted)` while active (75-78).
- Renders `NativeVideoView` plus a `LiveVideoCover` (80-91).

**`LiveVideoSurface`** (118-130) sets `active = isFocused && pipMode==='none'`.

Callers:
- Live screen: `showStatusLabel`.
- Home card: `muted` (Home/index.tsx:289).
- PiP bubble: uses `LiveVideoTarget active`.

##### LiveVideoCover.tsx
- Renders only for `waitingForHost`, `connecting` and `error` (45).
- Poster image (cover), then scrim `rgba(0,0,0,0.45)`.
- Optional pill (label only for `waitingForHost`): `rgba(0,0,0,0.55)`, radius 9999, `videocam-off-outline` 14 white, text "Waiting for the host to present" 13/600 white.
- `pointerEvents` none.

##### NativeVideoView.tsx
- On web: a plain `View`.
- Otherwise: `require('zego-express-engine-reactnative').ZegoTextureView`, lazily required (27-31, 41-44).
- `isNativeVideoSupported` is exported and **unused** (34).

##### PipBubbleFrame.tsx
- Size and placement: 128×228 (9:16), margin 12, drag slop 6, `TAB_BAR_CLEARANCE=56` (8-15). It starts bottom-right above the tab bar.
- Bounds come from the root's own `onLayout`, not from `Dimensions` (87-101). The bubble is re-placed when the frame changes size (127-134).
- Dragging uses a PanResponder with a spring snap to the nearer side (friction 8, tension 70) (136-169).
- Look: black fill, radius 12, shadow 0.35/12/offset 4, elevation 8 (255-266). The poster image sits under the video (198-203).
- The whole bubble is a Pressable that expands (205-218). The video wrapper has `pointerEvents` none.
- Close button top-right: 22×22, `rgba(0,0,0,0.55)`, `close` icon 14 in `BRAND_COLORS.white` (= `elevated` #FEF6F8, not pure white) (222-235).
- Expand hint at bottom-right, not interactive, `expand` icon 13 (241-245).
- `fullBleed` mode (Android system PiP) turns the frame into a black full-window stage with no chrome and `pointerEvents` none (175-193, 254).

##### LivePipBubble.tsx
Returns null when:
- `pipMode === 'none'`, or
- `pipMode === 'system'` on any platform other than Android (on iOS the OS window draws from the sample buffer), or
- the status is not `playing`, `connecting` or `waitingForHost` (27-29).

Otherwise:
- Keep-awake: `pipMode==='inapp' && status==='playing'`, tag `live-pip` (48).
- Labels "Back to the live stream" and "Leave the live sale" (52-53).
- Expand: `navigateOutsideTree('Live',{streamId: stream?.streamingId ?? 'ongoing'})`.
- Close: `actions.exitPip({stopVideo:true})` (60-63).
- Child: `LiveVideoTarget active`, or the demo surface.

##### ReplayPipBubble.tsx
- Tracks `isPlaying` from `playingChange` (20-21).
- Keep-awake tag `replay-pip` (30).
- Rendered only while `pipMode==='inapp'` and a feedId is set (32).
- Labels "Back to the replay" and "Close the replay".
- Expand: `navigateOutsideTree('Replay',{feedId})`. Close: `exitPip({stopVideo:true})`.
- Child: `ReplayVideoSurface armPictureInPicture`.

##### ReplayVideoSurface.tsx
- `VideoView player contentFit=cover nativeControls={false}`, with `allowsPictureInPicture=arm` and `startsPictureInPictureAutomatically=armed` (89-102).
- Re-asserts arming (false, then true on the next frame) at 0, 250, 600, 1200 and 2000 ms, because expo-video clears auto-enter when any view detaches (51-68).
- `onPictureInPictureStart` calls `setSystemPip(true)`.
- `onPictureInPictureStop` calls `setSystemPip(false)`. If the app is backgrounded it then calls `exitPip({stopVideo:true})`; otherwise `exitPip()` plus `navigateOutsideTree('Replay',{feedId})` (75-85).
- `useHlsSource(viewRef, videoUrl)` (28).

##### useHlsSource.ts / useHlsSource.web.ts
- Native: a no-op (9).
- Web: uses the `VideoView.nativeRef` video element.
  - If `!Hls.isSupported()` (Safari): sets `video.src` and plays on `loadedmetadata`.
  - Otherwise: `new Hls()`, plays on `MANIFEST_PARSED`, `loadSource`, `attachMedia`, and `destroy` on cleanup (21-45).


#### 4.6.27 Live, auction and giveaway tiles (visual specs)
The shared on-video convention is `ON_VIDEO '#ffffff'` with the `colors.scrim` fill (`rgba(0,0,0,0.45)`). Sheets are `Modal transparent animationType="slide"` with a `colors.backdrop` (`rgba(0,0,0,0.33)`) Pressable sibling and an `colors.elevated` (#FEF6F8) panel.

##### LiveOverlay01 (658 lines)
It exports `LiveHeader01`, `ActiveProductCard01`, `AuctionLotPlaceholder01`, `LiveStatusOverlay01`, `LiveOverlayStatus` and the default wrapper.

**Constants**
- `TOP_SCRIM` `rgba(0,0,0,0.55)`→transparent, height 130.
- `BOTTOM_SCRIM` transparent→`rgba(0,0,0,0.55)`, height 220 (30-31, 546-547).
- `LIVE_RED '#f0323c'` (34). Thumb 66×92 (36-37). `BAR_HEIGHT 44`, `TRAY_GAP 8` (40-41).

**LiveHeader01** (80-170): a row with gap 8 and paddingH 12.
- Back: `arrow-back` 26 white, label "Close live stream".
- LIVE pill: a white pill containing a red tag (white 8 px dot plus "LIVE" 13/700 white, padding 4/8/12), followed by the clock `HH:MM:SS` 13/500 in `colors.text`.
- Otherwise a white clock pill, paddingH 10, V 4.
- `showClock` false hides both.
- Viewer chip on scrim: `people` 15 plus the count 13/500.
- Mute chip: padding 7, `volume-high` / `volume-mute` 16, label "Mute stream" / "Unmute stream".
- PiP chip: `MaterialIcons picture-in-picture-alt` 16, label "Shrink to mini player".
- Spacer, then `VideoCartButton01` with `badgeColor = primary`.
- `formatElapsed` is zero-padded (44-48).

**ActiveProductCard01** (199-270)
- Pressable card: marginH 12, radius 12, padding 8, `bg scrim`.
- Thumb 66×92, radius 8, `bg surface`, with a white "Buy" strip at the bottom (13/700 in `colors.text`).
- Title 15/20/500 white, 2 lines. Price 15/600 white. Optional subtitle 13 white at 0.85.
- Two 36×36 white action squares, radius 8: heart (`primary` when favourited) and `share-outline` 19.
- Image through `sizedImageUrl(…,66)`.

**AuctionLotPlaceholder01** (284-296): a scrim card, radius 12, paddingV 16, "Waiting for the next lot…" 14/500 white.

**LiveStatusOverlay01** (329-370)
- Returns null for `playing` and `waitingForHost`.
- Otherwise: full poster, a `colors.backdrop` scrim, a spinner for loading and connecting, title 24/30/700 and subtitle 14 white, centred, paddingH 32.
- `STATUS_COPY` (319-323) has entries for connecting, ended and error only.

**Wrapper** (426-542): the slot order is in §3.18. `bottomInset = (keyboardInset || insets.bottom) + 8` (444). The reaction tray is positioned at `bottom = bottomInset + 44 + 8`, right 12, with a transparent full-screen Pressable that dismisses it (503-514). The safe-area padding goes on whichever of the bar or the auction panel is last (520-536).

##### CommentList01 (420 lines)
Exports `CommentList01`, `HideCommentsToggle01`, `SoldChips01`.
- Pane is a ScrollView with `maxHeight = window.h × 0.34` (34, 93). It auto-scrolls to the end 80 ms after each new comment (82-86).
- Bubbles: `bg scrim`, radius 10, padding 10/6, maxWidth 60% (82% with a card). Own comments are right-aligned (`isOwn`) (116-126).
- Author 14/19/700 white, tappable as "Reply to X" to mention. "You" is replaced with `hostName` (99-105).
- Body 14/19 white. Links are `#8ec5ff` underlined. A tip shows the suffix ` · amount`.
- When a card is present, the URL text is hidden (139, 184).
- Cards, in priority order: our StorefrontCard, then the host's `urlPreview` LinkPreview (145-149).
  - Card box: minWidth 210, radius 8, `bg rgba(0,0,0,0.45)`, padding 6.
  - Image 44×44, radius 6.
  - Title 13/17/600. Caption `variant · price`, or "Collection".
  - "Sold out" 11/700 `#ffb4b4`. Host line 11 `rgba(255,255,255,0.65)`.
- **HideCommentsToggle01**: pill with marginLeft 12, `bg scrim`, chevron up/down 15, "Show Comments" / "Hide Comments" 13/600.
- **SoldChips01**: stack paddingH 12, gap 6. Each chip maxWidth 75%, pill, scrim, showing "`{qty} SOLD `" in gold `#f5c451` 13/700 followed by the product name 13/600, one line (28, 338-363).
- The comment `source` (HOST, MODERATOR, TIP) is **not visually differentiated**.

##### LiveBottomBar01 (243 lines)
A forwardRef that exposes `LiveComposerHandle {mention, restore}` (30-40, 104-114).
- Row gap 8, paddingH 12.
- Shop pill: 44 h, white, `bag-handle-outline` 20 in `colors.text`, "Shop" 15/600.
- Field pill: 44 h, flex, `bg scrim`, paddingH 16. TextInput 15 white with placeholder "Add a Comment ..." in `rgba(255,255,255,0.65)`, `returnKeyType=send`, and the `typography.body` fontFamily. Send icon 19 white at 0.45 when disabled. The whole pill focuses the input on `onPressIn`.
- Reactions button: 44 round, `happy` / `happy-outline` 26, `bg rgba(255,255,255,0.22)` when open.
- iOS keyboard pre-warm: a hidden zero-size TextInput focused and blurred after interactions (94-102).

##### LiveShopSheet01 (186 lines)
- Sheet height 52%, radius 16 top.
- Title "All Products" 17.5/700 with a close icon 26.
- `ProductGrid01 columns=2` with badge `{productId: active, label: "LIVE"}`. Empty state "No products added to this stream yet.".
- Its own `ToastHost`.
- Also exports `LiveShopBar01` ("Shop All" pill), which is **unused** (134-155).

##### LivePoll01 (272 lines)
- **LivePollChip01**: radius 8, padding 10/6, scrim. `stats-chart` 14 plus "Poll" 15/600, then "N Votes" 13.
- **LivePollSheet01**:
  - Visible only when there is a poll. `maxHeight 70%`, radius 20.
  - Title "Poll" 18.2/700.
  - Body row padding 24: a 50 px logo ring (thumbnail, or a `stats-chart` icon).
  - Question 16.1/600.
  - Options: `bg surface`, radius 8, with a result bar at `percent%` width in `brandSoft` if picked, otherwise `border` colour. Option text is `primary` when picked. Percent is shown only after voting. Options are disabled after voting.
  - Footer "Vote to see results  •  N votes".
  - Bottom spacer from `useSheetBottomInset`.

##### CommentAsSheet01 (177 lines)
- KeyboardAvoidingView with `behavior="padding"` on both platforms.
- Radius 20, gap 14, padding 20/24.
- Title "Commenting As:" 17.5/700.
- Input 52 h, border 1, radius 10, `autoCapitalize=words`, `maxLength 24` (`MAX_VIEWER_NAME`), `autoFocus`.
- CTA "Save": 54 h, radius 10, `bg colors.secondary` (#1B1E20), 0.4 opacity when empty.
- The header comment says dismissing drops the comment; the Live screen actually restores it to the composer.

##### VideoCartButton01 (94 lines)
- 36 px white circle, `cart-outline` 19 in `colors.text`.
- Badge 18 px min, offset -4/-4, `bg primary`, text 10/700 white, capped at "99+".
- Exports `VIDEO_CART_BUTTON_SIZE`.

##### ReplayCard01 (226 lines)
- Width `window.w × 0.42` (computed at module load), aspect 2:3, radius 8, `bg surface`.
- Poster, then a gradient on the bottom 34%: `[transparent, rgba(0,0,0,.78), #000]` at `[0, .45, 1]`.
- Pills:
  - White "Replay" pill: `play-outline` 15 plus the label at 12.25 in `colors.replay` (**token missing**).
  - Viewer pill: `bg colors.viewerPill` (**token missing**), `people` 14 plus a compact count in white.
- Title 17/22/700 white, 2 lines. Relative time 12.25.
- **ReplayRow01**: `SectionHeader01 "Shop Live Sales"` plus a horizontal FlatList (paddingH 16, gap 12) with `leadingCard` as the header. It renders nothing when empty.

##### ReplayControls01 (231 lines)
- Row of buttons: gap 20, marginBottom 8.
  - Skip buttons 40 px on scrim, `play-back` / `play-forward` 17.
  - Play button 48 px, `play` / `pause` 22. The play glyph is nudged right by 2.
- Track row, gap 10:
  - Clock labels 12/500, minWidth 52.
  - Track 4 h on `rgba(255,255,255,0.3)` with a white fill and a 13 px knob.
  - Hit padding 12.
- A PanResponder calls `onScrub` continuously and `onSeek` on release.
- Default skip `SKIP_MS=10000`. `formatClock` gives `M:SS` or `H:MM:SS`.

##### FloatingReactions01 (257 lines)
- Reanimated layer covering top 0 to bottom 104, `pointerEvents` none.
- Particles per reaction: `min(10, floor(70 / inFlight))`, or 1 in `single` mode. At most 30 reactions are shown.
- Duration 2.4–3.2 s, stagger 70 ms, glyph 30×(0.75–1.25).
- Left position 6–84%, horizontal drift `sin` 10–36 px, tilt 5–15°.
- Keyframes: opacity `[0, .12, .65, 1] → [0, 1, .85, 0]`, scale `0.3 → 1 → 1 → .85 → .45`.
- Known URLs draw an emoji glyph; unknown URLs draw the image.

##### ReactionPicker01 (59 lines)
- Vertical tray, width 44, radius 22, `bg rgba(0,0,0,0.55)`, paddingV 6, gap 2.
- Four emoji at 26 pt, from `LIVE_REACTIONS` (liveReactions.ts:31-56): ❤️ "Love it", 🔥 "Fire", 😍 "Heart eyes", 🤯 "Mind blown".
- `FadeInDown` 140 ms / `FadeOutDown` 120 ms. Pressed scale 1.25.

##### LiveSaleCard01 (213 lines)
- Home's live card, same geometry as ReplayCard01.
- Red pill `#f0323c` with `radio-outline` 15 and "Live".
- Viewer pill `bg viewerPill` (missing).
- Shows `videoSurface`, or the poster.
- **LiveBanner01**:
  - marginH 12, radius 10.
  - Horizontal gradient `#c8202b`→`#e8555f`, `videocam` 24.
  - Title "We are live now!" 16/700, message "Join us now for a live shopping experience." 14.
  - Dismiss button: 24 px circle `#00000055`, top/right 6.

##### AuctionInfo01 (258 lines)
- Row, space-between.
- Left: "Highest Bid:" 13/500 in `rgba(255,255,255,0.78)` (or muted on the sheet), then the amount 15/700 in `BID_GREEN '#3DDC64'`.
- Before the first bid (`emptyState='baseBid'`) it shows `nextBid`, otherwise "Yet to bid".
- Timer chip: `bg scrim` (or `surface` on the sheet), radius 4, text 13/600, `HHh : MMm : SSs` with ceil seconds.
- Extended (bidding-war) mode:
  - Chip turns `#FF5050` with a `+ ` prefix and a `timer-outline` 18 icon.
  - A `+{ext}s` label drops 30 px and scales 0.5→1 over 1000 ms, while the chip pulses 1.2× three times at 180 ms each.
- The `onSheet` variant adds border 1, radius 6, padding 14/16.

##### AuctionLeaderChip01 (91 lines)
- Chip paddingH 12, marginTop 8. Inner: radius 4, padding 8/4, scrim.
- `flame` 15 in `primary`, then "{name} is winning!" (name in `primary`, suffix white 12) or "You are winning!".
- Hidden when there is no leader.

##### AuctionBidBar01 (319 lines)
- Row gap 10.
- "Custom" button: flex 0.3, 44 h pill, border 1 in `colors.onDarkBorder` (**missing**, so RN defaults to black), fill scrim.
- Track: flex 0.7, 44 h, padding 3.
  - The green knob is 70% wide and labelled "Bid {amount}". Three chevrons follow at opacity .33/.66/1.
  - Only a drag commits: a release with `dx >= travel` calls `onPlaceBid`, otherwise the knob springs back (107-129).
- When leading, the track becomes a green panel with "You are in the lead". A flame PNG (`AUCTION_FLAME_URI`) sized `track.height × 1.3` sweeps across it in 1000 ms and the label fades in.
- Disabled opacity is 0.5.

##### CustomBidSheet01 (373 lines)
- Contains an `AuctionInfo01 onSheet`.
- Header "Place a Custom Bid" 16/700 with a "Skip" text button.
- Numeric input: 44 h pill, digits and dot only, autofocus off on web.
- Chip row: `ceil(next)+5`, `next+20`, `next+60`, `next+100`, with chips above the effective cap filtered out.
- CTA "Bid {amount}", or "You are leading" when leading: 46 h pill, accent `primary`.
- Verdict line:
  - "Oops! You can't bid more than {cap}"
  - "Very high chance of winning" when ≥ +50 or ≥ 100% over
  - "Good chance of winning" when ≥ +20 or ≥ 50% over
  - "Medium chance of winning" when ≥ 0 over
  - "Oops! You need to bid higher than the next bid"
- `canBid` means not leading, `amount >= nextBid`, and not over the cap.
- The cap only applies while `bidCap > nextBid` (144).

##### AuctionLotsSheet01 (260 lines)
- Height 52%, title "All Products".
- Rows: border 1, radius 6, min height 100. Thumb 80×100. Title 14/600, "Starting Bid: {x}" in muted.
- Heart button absolute top-right.
- Status line below each row:
  - "Bidding Live" in `#005BE4` with a gavel icon
  - "Bidding Closed" in ink
  - "Upcoming" in muted
- Empty state "No lots added to this auction yet.".

##### BidVariantSheet01 (186 lines)
- Title "Choose an option to bid on" 16.1/700, subtitle "Your bid commits you to this one, so pick before you bid."
- `VariantSelector01` with stock counts hidden.
- "That combination is unavailable" in `destructive`.
- CTA "Confirm and bid" 48 h pill in `primary`. It is enabled only when the chosen variant is `availableForSale`.

##### AuctionTermsSheet01 (198 lines)
- Title "Terms of Service (Bidding Rules)" 17/700 in `primary`, centred.
- Three default paragraphs with `{shopName}` substitution and bold phrases "final sale" and "not responsible" (53-76).
- CTA "Agree and Continue" 48 h pill.
- Tapping the scrim closes the sheet **without** accepting. `maxHeight 82%`.

##### BiddingBlockedSheet01 (153 lines)
- 100 px well in `brandSoft` with `cart-outline` 56 in `primary`.
- Message "Oops! It looks like you've forgotten to check out items from the previous auction".
- Buttons "Checkout now" (filled) and "Continue watching" (outlined).
- Tapping the scrim counts as continue.

##### FinalCountdown01 (216 lines)
- Visible while `biddingOpen` and `1 ≤ ceil(timeLeft/1000) ≤ seconds` (the Live screen passes 5).
- 120 px dial with an SVG ring (r 45, width 6, square cap, rotated -90°) that depletes over 1000 ms linearly. It is driven through a listener into state, not an animated component.
- Digit 60/700 white. Spring pulse 0.5→1.1 (friction 3, tension 100) then →1 (friction 5).
- `hapticTick` each second, Android only.
- Centred on the screen but shifted up 100 px (`paddingBottom 200`).

##### BiddingWarBanner01 (322 lines)
- Plays on the false→true edge of `active`.
- Title "BIDDING WAR" 36/900 gold `#F8DF7A` with a text shadow, sliding in from `-width` over 800 ms.
- `hapticImpact`.
- Then gavels (80 px, the left one mirrored) drop 50 px over 600 ms, back-eased, together with the subtitle "STARTS NOW!" 24/900 white.
- Two flare PNGs, 240×48, at the top-right and bottom-left, over 700 ms.
- Hold 1000 ms, then exit flares 500 → gavels 400 → title 600, then `onDone`.
- `zIndex 2`, shifted up 100.

##### AuctionWinCelebration01 (267 lines)
- Background scrim `rgba(0,0,0,0.1)`.
- Disc: 130 px, gradient `#FFF`→`#DCDCDC`, border 3 in gold `#EBAE06`, the winner's initial 70/700 `#111`. It spins 720° on rotateY over 800 ms while scaling (200 ms delay, 800 ms duration).
- Crown PNG 200×130 springs in from -100 (tension 40), `top -57`.
- Starburst PNG 260 px scales in.
- Caption: name 20/700 white, "won the auction for {amount}" 12.
- Confetti at 3 s. Hold 4 s, exit 500 ms. Haptic at 1 s.
- The stage is offset `top -120`.
- It plays for **every viewer**, with no "you won" variant.

##### GiveawayNudge01 (121 lines)
- Pill on the left edge: only the right corners are rounded (12), `bg primary`, padding 10/8.
- `gift-outline` 22, "Giveaway" 12/700, then the count 12/700 plus "Entries" 10/600.
- Springs in once from `-window.width` (friction 8, tension 60).
- The overlay slot places it at left 0, top 34%.

##### GiveawaySheet01 (250 lines)
- Title row: gift 20 in `primary`, "GIVEAWAY" 16/700, gift 20. Subtitle "Join now for your chance to win big!".
- Lot card: `bg brandSoft`, border `primary+'55'`, radius 8, padding 10. Thumb 70×100. Name 14/19/600. Variant title. "Price:" followed by the retail price struck through, then "FREE" 13/700.
- Entries row `people-outline`.
- CTA "Enter Giveaway" 48 h, with a spinner while entering. Once registered it is replaced by "You're officially part of the giveaway, good luck!" in `primary`.

##### GiveawayCelebration01 (469 lines)
- Full-screen `rgba(0,0,0,0.75)`.
- Header "SELECTING WINNER" changes to "CONGRATS" (16/700).
- Card: min/max width 280–320, radius 20. Gradient built from `primary` ramps `[+.55, base, -.22, -.22, +.55]`.
- A 46 px window shows a strip of 60 names with the winner last. The fast leg runs at 75 ms per name; the last 16 run at 175 ms per name. Haptic ticks on both legs.
- At the stop, the card height animates 46→122 over 400 ms and a gift icon plus "won the giveaway" fade in.
- Confetti after 1 s. Hold 6 s, fade out over 500 ms, then `onDone`.
- There is a stray `// force-retranspile` comment (127).

##### Confetti01 (212 lines)
- 80 pieces driven by one Animated.Value going 0→1 (350 ms, easeOutQuad) then →2 (3000 ms, quad).
- Colours `#eb0004`, `#fef308`, `#0674cb`, `#a50308`. Size 8–16 × 6–12, some rounded.
- Rotations X/Y/Z, swing ±30. Optional fade out. Android perspective 100.

##### AuctionWins01 (313 lines)
Used by the Cart screen's "Items You Won" tab (Cart/index.tsx:647-686).
- Banner "🏆 ITEMS YOU WON 🏆" / "Claim it before they're gone".
- Rows styled like cart lines: 96 px thumb. Title 12.25/600, variant 10.5, "Your Bid: {amt}" 12.25/700. Giveaway rows have a `brandSoft` wash with "Price: ~~retail~~ FREE" and a `gift-outline` 26.
- Footer: optional `creditSlot`, "Subtotal" plus the total 17.5/700, "Checkout" 52 h radius 26, footnote "Shipping and taxes calculated at checkout", and the error in `destructive`.

##### VideoBanner02
`src/components/modules/VideoBanner02/index.tsx` is a **0-byte file**. It is not exported and not referenced anywhere.

##### Other sheets these screens use
- **ClipBuySheet01**:
  - A Modal, always visible while `product` is set. Height 50%, radius 16, `bg elevated`.
  - Optional back and close buttons: 36 px circles filled `surface`.
  - Head row: 64×80 thumbnail plus title 17.5/600. Then `VariantSelector01`, `ProductDescription01`, a "Brand:" vendor line and a 135×180 image strip.
  - Footer: a star-outline favourite 30 in `primary`, compare-at and price 21/700, and `AddToCartButton01` with a loading state. A sold-out variant swaps the footer for `VariantOutOfStock01` (waitlist).
  - Own ToastHost.
- **AddToCartSheet01**: "Success!" 17.5/600, close button 32 px, the line (96 px thumbnail, title, price), "Proceed to Checkout" filled (spinner while `checkingOut`) and "Continue Shopping" outlined. `statusBarTranslucent`.


#### 4.6.28 Live hardcoded values (consolidated)
- **Timing**:
  - `NOTHING_ON_AIR_MS 4000`, `COUNTDOWN_SECONDS 5` (Live)
  - `PRODUCT_RETRY_MS`, `TICK_MS 1000`, `AUCTION_TICK_MS 200`, `AUCTION_GRACE_MS 1000` (provider)
  - `LIST_POLL_MS 60000`, `INFO_POLL_MS 30000`, `MIN_REFRESH_GAP_MS 3000`
  - `SYSTEM_PIP_GRANT_MS 1200`
  - `SHEET_HANDOFF_MS 380`
  - `REMOVED_LINGER_MS 2500`
  - reducer limits and lifetimes
  - replay re-arm timers `[250, 600, 1200, 2000]`
- **Strings and endpoints**:
  - `CAPTIONS_BASE https://cdn.apptile.io/assets/live-replay-comments` (replays.ts:249)
  - `WIDGET_PLACEHOLDER 'app'`, `REPLAY_SF_TYPE`
  - replay page size 20
  - reaction asset UUID paths (liveReactions.ts:36-54, under another app's namespace per the TODO)
  - `X-Request-Source: APPTILE`
- **Colours not in the theme**:
  - `LIVE_RED #f0323c`, banner gradient `#c8202b→#e8555f`
  - `BID_GREEN #3DDC64`, `EXTENDED_RED #FF5050`, `BIDDING_BLUE #005BE4`
  - `TITLE_GOLD #F8DF7A`, win `GOLD #EBAE06`, `SOLD_GOLD #f5c451`
  - link `#8ec5ff`, sold-out `#ffb4b4`
  - confetti palette
  - the many rgba scrims
- **Fallbacks and copy**:
  - `"USD"` fallback currency
  - the 'Anonymous' and 'Guest' names
  - all tile copy: only the Replay screen and the Cart auction tab use Live Layer; Live, Cohost and every auction or giveaway tile are hardcoded, and none of these keys are in `live-layer.schema.json`
  - the auction terms paragraphs (AuctionTermsSheet01.tsx:53-76)
  - custom-bid chip offsets `+5/+20/+60/+100` and the thresholds 50 and 20
  - giveaway roll parameters (60 names, 16 slow, 75/175 ms)
  - particle budget 70 and 10 per burst

### 4.7 Analytics (event catalogue and where each event fires)

**Pipeline**
- `AnalyticsService` (src/core/services/analytics.ts:67-209) fans out to adapters.
- `withCommon` stamps every event with `customerId` and `cartId`, set by AnalyticsBridge (:30-61).
- Adapters are registered in AnalyticsProvider.tsx:61-82:
  1. `createApptileAnalyticsAdapter({appId: APPTILE_APP_ID, oneSignalAppId, getOneSignalUserId, getDeviceId, writeKey: SEGMENT_WRITE_KEY})`. This is the Apptile events-api leg plus the Segment leg.
  2. `createOneSignalAutomationsAdapter()`. It forwards `pageView`, `updateCartQuantity` and `purchase` only.
- Identity is the install id `apptile_user_identifier` (installId.ts). Customer traits are added on sign-in (AnalyticsBridge.tsx:241-249). Sign-out calls `reset()` and re-identifies with the install id (:282-283).
- Master switch: `features.analytics` (constants.ts:108).

**Events actually fired**

| Event (wire name) | Constant | Fired at | Payload builder |
|---|---|---|---|
| `apptile_first_open` / `apptile_app_open` / `apptile_app_update` | FIRST_OPEN / APP_OPEN / APP_UPDATE | AnalyticsProvider.tsx:125-134 (once per launch; mutually exclusive via `launchKind()`) | `{source, medium, campaign, dynamicLink:false}` read from the launch URL's `utm_*`, plus `previousVersion` on an update |
| `pageView` + `screen()` | PAGE_VIEW | AnalyticsProvider.tsx:161-162 on every navigator state change (route name de-duped) | `{pageName, pageId}` = the route name (events.ts:110-112) |
| `productView` | PRODUCT_VIEW | Product:117 (once per product id) | `productParams(product)` events.ts:147-160 |
| `collectionView` | COLLECTION_VIEW | Collection:72 (once per handle, after the first page) | `{listId, listName, currency, items[productParams]}` |
| `search` | SEARCH | Search:73 (once per debounced term; has the stale-count bug B15) | `{term, totalItemsSearch}` |
| `viewCart` | VIEW_CART | Cart:322 (every focus) | `checkoutParams(cart)` events.ts:163-171 |
| `initiateCheckout` | INITIATE_CHECKOUT | Cart:606 (cart), Cart:577 (auction wins, `source:"auctionWins"`) | `checkoutParams` / `{currency,totalItems,totalValue,source}` |
| `purchase` | PURCHASE | Checkout:156 on thank-you detection | `purchaseParams(cart)`. Note that `orderId` = the **cart gid** (events.ts:179-190), or `{source:"auctionWins"}` |
| `updateCart` + `addToCart` | UPDATE_CART, ADD_TO_CART | AnalyticsBridge.tsx:107,110 on SDK `cart:add` (cart diff after 50 ms) | `lineItem(line)` events.ts:124-136 |
| `removeFromCart` | REMOVE_FROM_CART | AnalyticsBridge.tsx:132 on `cart:remove` | `lineItem` + removed quantity |
| `updateCartQuantity` | UPDATE_CART_QUANTITY | AnalyticsBridge.tsx:141 on every cart write (drives the OneSignal `cart_update` tag) | `{totalQuantity, numberOfProducts}` |
| `customUpdateCart` | CUSTOM_UPDATE_CART | AnalyticsBridge.tsx:143 on every cart write (abandoned-cart automations) | `{lineItems[{merchandiseId,quantity,productId,title}], actionType, cartId}` |
| `addToWishlist` / `removeFromWishlist` | ADD/REMOVE_TO_WISHLIST | AnalyticsBridge.tsx:158-161 | `{productId}` |
| `login` + `customerLogIn` | LOGIN, CUSTOMER_LOGIN | AnalyticsBridge.tsx:252-266 on the signed-out→signed-in transition | `authParams` (engine spelling `emailId`, `contactNumber`) + `{method:"email", customerId}` |
| `logout` | LOGOUT | AnalyticsBridge.tsx:279 | `{}` |
| `viewStream` | VIEW_STREAM | Live:294 | see §3 Live |

**Defined but never fired:** `selectProduct`, `streamAddToCart`, `streamCheckout`, `streamPurchase`, `apptile_notification_open`, `apptile_notification_foreground`, `backInStockSubscription`, `cartHoldWaitlistSubscription` (events.ts:36,61-67,79-80).

**Parity note.** The warehouse and QuickSight dashboards key on these **exact wire names and payload keys**, including the misspellings and "orderId = cart id" (events.ts:1-24). The rebuild must emit the same names, or it starts a second series.

**Also sent**
- LogRocket `identify(customerId, {name,email,firstName,lastName,customerId,acceptsMarketing})` (AnalyticsBridge.tsx:232-239), and `resetLogRocket()` on sign-out (:285).
- OneSignal identity is **not** sent by analytics. It goes through `pushIdentity.ts` from `useAccount`, with external_id = the customer email.


### 4.8 Push notifications

**Stack:** `react-native-onesignal` ^5.5.3 (delivery) through `@tiledev/sdk-tile-notification` 0.1.0 (a wrapper), plus `expo-notifications` ~0.32.17 (permission read/request only), plus `onesignal-expo-plugin` (`app.config.js:198`, mode from `app.config.json:107` = `"production"`). App id `‹push.oneSignalAppId — redacted›` (`app.config.json:106`), overridable with `EXPO_PUBLIC_ONESIGNAL_APP_ID` (`src/config/appConfigFile.ts` ENV_OVERRIDES; `constants.ts:39`). `@apptile/tile-push-react-native` is **OTA**, not push (`App.tsx:219-223`, `apiUrl https://ota.tile.dev`, strategy fingerprint).

**Launch sequence** (`App.tsx:93-106`): `ForceUpdateHost` → `PushOptInProvider` (wraps the rest of the app; renders children plus the gate). Inside `src/core/providers/PushOptInProvider.tsx` (155 lines):
1. If `updateRequired()` → do nothing (79).
2. `getPushPermission()`; if not `undetermined` → `setInitPush(true)`, which mounts `TileNotificationProvider` (81-86).
3. Snooze check on key `push.optIn.remindAfter` (epoch ms, 7 days; 37-38,47-59).
4. `await ensureTrackingPermission()` (a stub, always "undetermined"; 99).
5. After `ASK_DELAY_MS` 1200 → show `NotificationOptIn01` (45,102).
   - "Turn on notifications" → `requestPushPermission()`, then `initPush=true` (133-138).
   - "Remind Me Later" or Android back → snooze 7 days (140-146).
6. Renders `{children}`, `{initPush && <TileNotificationProvider>{null}</…>}` and the opt-in modal (148-154).

**`NotificationOptIn01`** (`src/components/modules/NotificationOptIn01/index.tsx`, 165 lines). Receives no Live Layer or copy props, so everything is hardcoded:
- Modal fade over `colors.backdrop`, padding 24. Panel `colors.elevated`, radius 16, paddingH 24, top 32, bottom 16.
- Bell `notifications-outline` size 56 in `colors.text`.
- Title "Don't Miss Out" 28px/700. Message "Enable notifications to stay up to date, including:" 15.75px, lineHeight 24.5.
- Three benefit rows (Ionicon 24 plus 15.75px label, gap 16, list gap 20, marginTop 28): `radio-outline` "Never miss a live sale", `ribbon-outline` "Exclusive offers and coupons", `shirt-outline` "Alerts for new product drops".
- Primary button: height 56, radius 10, `colors.primary`, "Turn on notifications" 15.75/700 `onPrimary`, marginTop 32.
- Text button: height 48, "Remind Me Later" 15.75 in `colors.text` (55-68,94-163).

**`TileNotificationProvider`** (`src/core/providers/TileNotificationProvider.tsx`, 58 lines; generated marker v4):
- Returns early if the app id is blank (23).
- `onesignal.init({appId, storage: AsyncStorage, reOptInPeriodDays: 7, onDeeplink: url => Linking.openURL(url)})` inside try/catch, logging with `console.warn` (28-43).
- In the SDK (`node_modules/@tiledev/sdk-tile-notification/dist/provider.native.js`), `init` does: lazy `require('react-native-onesignal')`, `Debug.setLogLevel(none)`, `initialize(appId)`, add the `click` listener, mark ready, then `requestPermission` (`Notifications.requestPermission(true)`, throttled by the `tiledev.onesignal.permissionDeniedAt` key).
- The click handler reads `notification.launchURL ?? launchUrl` and calls `onDeeplink`. `additionalData` is ignored.
- There is no foreground-display handler, so OneSignal's defaults apply.

**Deep-link routing after a tap:** the OS re-opens the app via the scheme. `src/navigation/linking.js` sets prefixes `ambermarieandcompany://` and `shop.68843864220.app://` (19) and filters out `://callback` (26). Paths (`AppNavigator.tsx`):
- `home` (55)
- `products/:handle` (70)
- `collections/:handle` (71)
- `store-credit` (99)
- `live-selling/:streamId` (121). The Live screen resolves an ended stream to Replay on arrival (`Live/index.tsx:127-139`).
- `cohost` (128)
- `build-info` (148)

Unmatched paths are ignored. iOS URL schemes are declared at `ios/AmberMarieCompany/Info.plist:25-35`.

**Identity, tags and outcomes**
- `src/core/services/pushIdentity.ts` (73):
  - `syncPushIdentity` → `onesignal.trackEvent("login", {email, firstName, lastName, shopifyCustomerId})`. The external id is the **email** (`sdk.login(email)`), `addEmail`, and `first_name`/`last_name` tags. `shopifyCustomerId` is dropped: B16 (42-58).
  - `clearPushIdentity` → `trackEvent("logout")` → `sdk.logout()` (67-73).
  - Called from `useAccount.ts:83-88` (after `loadCustomer`) and `:179` (sign-out).
- `src/core/analytics/onesignalAdapter.ts` (48) is an `AnalyticsAdapter` that forwards only `pageView`, `updateCartQuantity` and `purchase` (29) to `onesignal.trackEvent`. It is registered in `AnalyticsProvider.tsx:81`. SDK `effectsForEvent`:
  - `updateCartQuantity` → tag `cart_update` = epoch seconds, or removed at quantity 0 (fired at `AnalyticsBridge.tsx:141`);
  - `purchase` → removes `cart_update` and adds outcome `Purchase` (value) (fired at `Checkout/index.tsx:156`);
  - `pageView` Home → tag `store`, but never fires because `storeName` is missing (B16).
- The Apptile analytics adapter receives `oneSignalAppId` and `getOneSignalUserId: () => onesignal.getSubscriptionId()` (`AnalyticsProvider.tsx:62-74`).
- `Events.NOTIFICATION_OPEN` / `NOTIFICATION_FOREGROUND` (`events.ts:66-67`) are **never fired**, so there is no open attribution.

**iOS Notification Service Extension** (`ios/OneSignalNotificationServiceExtension/`):
- `NotificationService.swift` is the stock OneSignal template: `didReceive` → `OneSignalExtension.didReceiveNotificationExtensionRequest` (11-23); `serviceExtensionTimeWillExpire` → best attempt (25-31). Commented debug lines at 17-19.
- Its Info.plist hardcodes version 6.1.1 / build 601 (20-22), so it must move with the app.
- Entitlement app group `group.com.csambermarieandco.csambermarieandcoIOS.onesignal` (entitlements:7). The main app has the same group and `aps-environment production` (`ios/AmberMarieCompany/AmberMarieCompany.entitlements`).
- `UIBackgroundModes` includes `remote-notification` (Info.plist:61-65).
- `plugins/withLogRocketSPM` strips LogRocket's embed from the extension (`app.config.js:210-217`).

**`plugins/withoutExpoNotificationsFcm.js`** (58): adds `<service android:name="expo.modules.notifications.service.ExpoFirebaseMessagingService" tools:node="remove">` to the manifest (27,35-56). This stops duplicate Android notifications (OneSignal's `FCMBroadcastReceiver` plus Expo's FCM service). It is ordered in `app.config.js:160`. There is no `android/` folder in the repo (continuous native generation).

**Stale comments:** `app.config.js:16` ("No OneSignal plugin yet"), `PushOptInProvider.tsx:124-125` ("blank app id … this store today"), `pushPermission.ts:5`.


### 4.9 Toasts and alerts
- **`src/core/providers/ToastProvider/index.tsx`** (130):
  - `showToast(message, kind="success"|"info"|"error")` broadcasts to every mounted `ToastHost` (33-41).
  - `ToastHost` is a single slot; a new toast replaces the current one (67-76).
  - Animation: opacity 0→1 over 180ms and translateY 20→0 over 220ms (`Easing.out(cubic)`); auto-hide after 2200ms; exit 180ms (53-65,78-83).
  - Style (102-130): absolute, bottom **96** (not safe-area aware), centred, zIndex 9999, `pointerEvents="none"`. Pill with maxWidth 88%, bg **#1F2937** (error **#B42318**), radius 26, paddingV 12 / H 18, gap 10, shadow (opacity .25, radius 12, offset 0/4, elevation 6). White Ionicon 20 (`checkmark-circle` / `information-circle` / `alert-circle`). Text white 14/600, 2 lines.
  - Colours are hardcoded, not theme tokens. success and info look identical apart from the icon. There is no screen-reader announcement.
  - Hosts: root `App.tsx:167`, plus inside `LiveShopSheet01:116`, `AddToCartSheet01:195`, `ClipBuySheet01:267`.
- **Toast sources:**
  - `App.tsx:42-49,119-121`: `cart:add` "Added to cart", `wishlist:add` "Added to favorites", `wishlist:remove` "Removed from favorites". See B6.
  - `LiveSessionProvider.tsx:665` "Could not register your vote. Please try again." (info)
  - `cartHold.ts:151` (error, SDK DEFAULT_MESSAGES)
  - `useWaitlist.ts:92` "Added to waitlist"
  - `useCheckout.ts:93` and `Checkout/index.tsx:188` "Your reservation expired and the item was released." (error)
  - `useCartAssist.ts:55` (info)
  - `Product/index.tsx:245` "No more stock available" (error)
  - `Cart/index.tsx:304` "Your note wasn't saved. Tap Edit and try again." (error)
- **`src/config/alerts.ts`** (46): `SHOPIFY_ALERTS` holds cart.added, cart.removed, cart.limitExceeded "You can't add any more items to your cart", wishlist.added/removed, auth.loggedOut "Signed out successfully". It is **unused** (dead).
- **`ConfirmDialog01`** (`src/components/modules/ConfirmDialog01/index.tsx`, 175):
  - Modal fade, Pressable backdrop in `colors.backdrop`, paddingH 32. Panel `colors.elevated`, radius 16, padding 24, gap 12, centred.
  - Optional 56px circle in `brandSoft` #FDEFF3 (or `surface` when destructive) holding an Ionicon 26 in accent. Default icon `alert-circle-outline`.
  - Title 17.5/700 `text`. Message 14px, lineHeight 21, `muted`, centred.
  - Side-by-side buttons (gap 12, flex 1, radius 8, paddingV 14): Cancel on `surface` with `muted` label; Confirm on `primary` (or `destructive`) with `onPrimary` label 14/600. `busy` shows a spinner.
  - Props `hideCancel`, `hideIcon`, `destructive`. Line 11 imports `TextStyle`, unused.
  - Used by Account logout (`Account/index.tsx:289`: icon `log-out-outline`, "Confirm Logout" / "Are you sure you want to log out? Sign in again to access your orders and waitlist." / "Logout") and `Cart/index.tsx:827`.
- **`StackedConfirmDialog01`:** specs above; used only in Notifications (126).
- **Native `Alert.alert`:** `Notifications:84`, `Accessibility:44`, `Order/index.tsx:94,96`.


### 4.10 i18n
- `src/core/i18n/translations.ts` (70): **27 keys**. common.* ×10, auth.* ×8, settings.* ×6, error.network, error.generic, greeting. `{{param}}` interpolation.
  - Languages `en`, `es`; `fr` and `de` are aliases of `en` (62-67).
  - `src/config/constants.ts:112-118` lists `SUPPORTED_LOCALES` {en, es}; `DEFAULT_LOCALE` comes from `features.defaultLocale` "en". `features.locales` ["en","es"] is unused.
- `src/core/providers/I18nProvider.tsx` (106):
  - locale persisted at `user_language` (38-52);
  - `t()` falls back locale → defaultLocale → key, then substitutes params (54-70);
  - `formatNumber`, `formatDate`, `formatCurrency` via `Intl`;
  - **renders `null` until AsyncStorage resolves** (89), so it gates first paint;
  - mounted at `App.tsx:106`.
- **Not used anywhere:** `useI18n` has zero call sites. All UI copy is hardcoded English or Live Layer fallbacks. Unconditional `console.log` at 41 and 49.


### 4.11 Accessibility
- **Coverage** (grep over `src`): `accessibilityLabel` ×195, `accessibilityRole` ×147 for 154 `<Pressable>`, `accessibilityState` ×27, `accessibilityHint` ×0, `accessible` ×5, `accessibilityViewIsModal` ×1 (`ForceUpdate01:131`), `accessibilityLiveRegion` ×1 (`CartLineRow01:386`), `importantForAccessibility` ×2 (`FinalCountdown01:140`, `LiveBottomBar01:133`). No `role=` or `aria-` props.
- **Pattern:** every Pressable gets `accessibilityRole="button"` and a label. The wordmark uses `accessibilityRole="header"` (`brandChrome.tsx:110`); the tab bar uses `"<Label> tab"` (`TabBar.tsx:46-47`).
- **Gaps:** the dialog modals (StackedConfirm, ConfirmDialog, NotificationOptIn) lack `accessibilityViewIsModal`; `SettingsSection01` and header titles have no header role; toasts are not announced.
- **Font scaling:** `src/components/ui/Text.tsx:18-20` sets `allowFontScaling={getDynamicFontSize()}` (default off). No `maxFontSizeMultiplier` anywhere. `adjustsFontSizeToFit` only at `GiveawaySheet01:131`. The 13 `<TextInput>`s and the direct RN `Text` users (`brandChrome.tsx`, `FloatingReactions01`, `ReactionPicker01`, `ui/Button`, `ui/Input`) always scale.
- **Reduce motion:** not implemented. No `AccessibilityInfo`, `isReduceMotionEnabled` or `useReducedMotion` anywhere.
- **`src/core/utils/typography.ts`** (42): `resolveLineHeight` treats a value ≤4 as a multiplier of fontSize (rounded) and larger values as points (18-28). `toTextStyle(TTypography)` maps fontFamily, fontWeight, fontStyle, fontSize, letterSpacing, lineHeight, textTransform and textDecorationLine (30-42).


### 4.12 Fonts
- `app.config.js:141` lists the `"expo-font"` plugin **with no fonts**. There is no `useFonts` or `Font.loadAsync` anywhere, and `assets/` contains no font files (only icon, favicon, splash, splash-android and the three android-icon PNGs).
- Every theme typography entry is `fontFamily: 'System'` (`themeConstants.tsx:216-220`). The brand's serif faces (Cardo headings, "New York" body) are **not wired** (180-209).
- BuildInfo uses `Menlo` / `monospace` (`BuildInfo:40`).
- Icons are `@expo/vector-icons` Ionicons throughout.
- Components mostly hardcode `REM * n` sizes and weights instead of reading theme typography. Only `Search/index.tsx:104` (display), `StubScreen:35-36` (heading, body) and several TextInputs (`typography.body.fontFamily`) read it.


### 4.13 Theme and brand tokens
**Source:** a static file, `src/core/providers/ThemeProvider/themeConstants.tsx` (227). It does not come from Live Layer or `app.config.json`. The only config inputs are `features.darkMode` (true) and `features.userInterfaceStyle` ("light") (`app.config.json:137-146`). Every colour is `{light, dark}`:

| token | light | dark |
|---|---|---|
| primary | #F599B4 | #F8A8BF |
| secondary | #1B1E20 | #E9E9E9 |
| accent | #AEB1A8 | #B9BCB3 |
| background | #FFFFFF | #121212 |
| surface | #F5F5F5 | #1B1B1B |
| elevated | #FEF6F8 | #2A2124 |
| border | #EBEBEB | #2E2E2E |
| text | #000000 | #F2F2F2 |
| muted | #5F6363 | #A0A4A4 |
| onPrimary | #FFFFFF | #1B1E20 |
| success | #3E7D63 | #6FBF9A |
| warning | #EF5D28 | #FF8A5C |
| destructive | #B3341A | #F0785A |
| info | #5A7A8A | #8FB0C0 |
| brandSoft | #FDEFF3 | #2E2026 |
| icon | #4A4E4E | #C9CCCC |
| control | #D9D9D9 | #3A3A3A |
| hairline | #F2F2F2 | #242424 |
| emptyIcon | #9AA0A0 | #6A7070 |
| dotInactive | #D5D5D5 | #565656 |
| logout | #B3341A | #F0785A |
| scrim | rgba(0,0,0,0.45) | same |
| backdrop | rgba(0,0,0,0.33) | same |
| backdropStrong | rgba(0,0,0,0.5) | same |
| overlay | rgba(0,0,0,0.3) | same |
| videoIcon | #5F6363 | #A0A4A4 |

**Typography** (210-221), as fontFamily / fontSize / fontWeight / lineHeight multiplier:
- display: System / 30 / 400 / 1.2
- heading: System / 28 / 400 / 1.2
- subheading: System / 20 / 600 / 1.3
- body: System / 15 / 400 / 1.6
- caption: System / 12 / 400 / 1.4

**There are no spacing or radius tokens.** The de-facto values are: REM 14, page gutter 16, header padding 12/8, buttons radius 8, dialogs radius 16, opt-in and force-update buttons radius 10, circles 9999. `THEME_STORAGE_KEY '@tile/theme:v1'` (227) is unused.

**`ThemeProvider`** (`index.tsx`, 172):
- `PINNED_SCHEME` comes from `features.userInterfaceStyle`: "light" or "dark", or null for "automatic" (42-44).
- `theme` defaults to "system" (79). The saved theme is read from AsyncStorage `user_theme` when dark mode is enabled (86-102).
- `effectiveTheme = theme === "system" ? (PINNED ?? OS ?? "light") : theme` (106-107).
- `getThemeValue(path)` walks a dot path into THEME and returns `value[effectiveTheme]` when the leaf has both `light` and `dark` keys, otherwise the raw value (122-135).
- Also exposes `resolvedTheme` (140-146), and **returns null until the storage read completes** (148).
- `setTheme` and `toggleTheme` have **no call sites**, so dark mode is unreachable and the app is always light.
- Unconditional `console.log` at 96 and 110. The doc example at 53 cites a stale "#1060E0".
- Undefined tokens: §8.1 P9.

**`src/theme/brandChrome.tsx`** (220):
- `BRAND_COLORS` holds the light values read directly from THEME via `c(slot)`, falling back to #000000 (35-37). It also hardcodes on-video colours: onDarkMuted rgba(255,255,255,.6), sheetDark rgba(0,0,0,.8), onDarkFill .2, onDarkLine .15, onDarkBorder .3, onDarkHandle .4 (39-81).
- `BrandWordmark` renders an image 44 tall × (44 × 384/173) wide, with a name-text fallback (20px/700, letterSpacing .5, primary, RN `Text`) (105-124).
- `StoreHeader({showSearch, showNotifications, hairline})` (141-200):
  - bg `elevated` #FEF6F8, paddingH 12 / V 8, optional bottom hairline in `border`;
  - left: Account (`person-outline`, bordered) and bell (`notifications-outline`, badge = unread);
  - centre: wordmark;
  - right: Search (`search-outline`) and Cart (`cart-outline`, bordered, badge = itemCount);
  - a hidden action leaves a `HeaderSlot01`; side gap 4.
- **`src/theme/wordmark.ts`** (51): `WORDMARK_ASPECT = 384/173` (43); `WORDMARK_URI` is a base64 PNG data URI tinted #F599B4 (50-51).
- **`systemBars.tsx`** (37): `AppStatusBar` → `<StatusBar style={dark ? "light" : "dark"}/>` (29-32); `DarkSurfaceStatusBar` → "light" (35-37).
- **`systemBars.web.tsx`** (10): both render fragments.
- `app.config.js:87` sets `androidStatusBar.barStyle: "dark-content"`. iOS Info.plist has `UIUserInterfaceStyle Light` (88-89).


**Theme slots requested but not defined** (they resolve to `undefined`; see §8.1 P9):
  | Slot | Requested at |
  |---|---|
  | `colors.replay` | `ReplayCard01/index.tsx:75` |
  | `colors.viewerPill` | `ReplayCard01:76`, `LiveSaleCard01:65` |
  | `colors.onDarkBorder` | `ClipPage01:207`, `ClipCommentsSheet01:92` |
  | `colors.sheetDark`, `onDarkFill`, `onDarkLine`, `onDarkHandle`, `onDarkMuted` | `ClipCommentsSheet01:89-94` |

  Effects: the replay-card "Replay" pill text and icon lose their tint, the viewer pill has no background, the clip product-bar border colour is unset, and the comments panel background would be transparent. The intended values exist only as literals in `BRAND_COLORS` (`brandChrome.tsx:65-70`).

### 4.14 Error handling
- **`ErrorBoundaryProvider`** (`src/core/providers/ErrorBoundaryProvider.tsx`, 106), mounted at `App.tsx:64`, outside ThemeProvider:
  - `componentDidCatch` logs with `console.error` and calls an optional `onError`, which is **never passed** (30-34);
  - fallback: emoji "😵" 64px, "Oops!" 28 bold #1a1a1a, "Something went wrong" 18 #666, raw `error.message` 14 #999, and a **"Try Again"** button (#007AFF iOS blue, radius 12, white 16/600) that resets state (46-58,65-106);
  - hardcoded, off-brand, and it exposes raw error text to shoppers.
- **`src/core/utils/log.ts`** (10): `captureError(error, context)` is `console.error` only; 56 call sites.
- **Sentry, Bugsnag, Crashlytics: absent** (not in deps, src or config). There is no global `ErrorUtils.setGlobalHandler` and no unhandled-rejection handler.
- **LogRocket** does exist:
  - `@logrocket/react-native`, plugin at `app.config.js:209`, SPM fix plugin `withLogRocketSPM`;
  - `initLogRocket()` runs at module scope (`App.tsx:195`), is enabled only when `logRocket.appId` ("‹logRocket.appId — redacted›", `app.config.json:130-132`) is set **and** `!__DEV__`, and uses a lazy require (`src/core/services/logrocket.ts:24-44`);
  - `identifyLogRocket` is called at `AnalyticsBridge.tsx:232`, `resetLogRocket` at `:285`.
- `assertConfigured()` throws at import time (`src/config/app.ts:18`), before any boundary exists.


### 4.15 Force update
- Policy in `app.config.json:77-83`: `ios: 601`, `android: 3`, `iosStoreUrl https://apps.apple.com/us/app/amber-marie-and-company/id6480218275`, `androidStoreUrl https://play.google.com/store/apps/details?id=com.ambermarieandcompany.app`. Current binaries are iOS 601 / Android 3, so **every older build is walled today**. Passed through at `src/config/app.ts:69`. The store URLs become required once a floor is >0 (appConfigFile `requiredKeys`).
- **`src/core/services/appUpdate.ts`** (186):
  - `isUpdateRequired` fails open (56-66);
  - `parseBuild` accepts digits only (80-87);
  - `storeUrls` tries `itms-apps://…` / `market://…` first, then the https URL (107-128);
  - `runningBuild()` reads `expo-application`'s `nativeBuildVersion` (137-139);
  - `requiredBuild()` returns 0 on web (142-146);
  - `updateRequired()` (155-157);
  - `openStore()` tries each URL with `openURL` and catches failures (166-186).
- **`ForceUpdateHost`** (`src/core/providers/ForceUpdateHost.tsx`, 40): returns `null` unless required; otherwise renders `ForceUpdate01` with `onUpdate → openStore()` (25-38). Mounted at `App.tsx:93`, above `PushOptInProvider`, which also skips its ask when gated (`PushOptInProvider.tsx:79`).
- **`ForceUpdate01`** (186), with no Live Layer or i18n:
  - Modal always visible, fade, `statusBarTranslucent`, no-op `onRequestClose`, non-pressable backdrop in `backdropStrong` (119-129);
  - panel `elevated`, radius 16, padding 24/32, `accessibilityViewIsModal`;
  - 88px `primary` disc with `cloud-download-outline` 44 in `onPrimary`;
  - title "Update required" 24.5/700 `text`; message "This version of the app is out of date. Install the latest update to keep shopping." 15.75, lineHeight 24.5, `muted`;
  - CTA "Update now": height 56, radius 10, `primary`, label 15.75/700 (87-95,163-184).


### 4.16 Debug overlays and dev-only code
- `__DEV__` checks:
  - `src/navigation/AppNavigator.tsx:168-171` exposes `globalThis.__navigate`;
  - `logrocket.ts:24` disables replay in dev;
  - `cartAssist.ts:367-369,394` logs;
  - `Checkout/index.tsx:139,193,210` logs.
- Unguarded `console.log`: `ThemeProvider/index.tsx:96,110`, `I18nProvider.tsx:41,49`.
- `console.warn`: `TileNotificationProvider:41`, `AnalyticsProvider:84`, `analytics.ts:93`, `logrocket.ts:41,63,76`.
- `console.error`: `analytics.ts` (×8), `shopifyEventBus.ts:24`, `ErrorBoundary:31-32`, `log.ts:9`.
- Totals: 10 `console.log`, 6 `console.warn`, 12 `console.error`.
- Flags and commented-out code:
  - `src/demo-live/config.ts` has `DEMO_LIVE.enabled: false` (wired at `App.tsx:163`, `Live/index.tsx:104-107`, Home and LivePipBubble);
  - commented debug lines at `LiveLayerProvider.tsx:98-99` and `NotificationService.swift:17-19`;
  - the commented-out tile.json guard at `app.config.js:31-37`, although `App.tsx:212-214` claims it is enforced.
- SDK OneSignal log level is `none`.
- BuildInfo is not dev-gated, by design.


### 4.17 Rewards and loyalty
- **`RewardsBubble01`** (`src/components/modules/RewardsBubble01/index.tsx`, 185), a floating Smile.io launcher:
  - 52dp circle in `colors.primary`, Ionicon `gift` 24 in `onPrimary`, absolute `right: 14`, `bottom` default 21 (REM*1.5), shadow in `colors.text` (opacity .2, radius 6, offset 0/3, elevation 6), pressed .8, a11y label "Rewards" (64-104,144-159);
  - tap opens a full-screen slide `Modal`: header with title "Rewards" 16.1px/600, close `close` 24, bottom border `colors.control`; below it a `WebView` (`sharedCookiesEnabled`, `thirdPartyCookiesEnabled`) with a loading overlay (spinner in `primary`) until `onLoadEnd` (106-139);
  - props `url`, `icon`, `title`, `closeLabel`, `bottom`, `style`; no Live Layer.
- Used only on Home: `src/screens/Home/index.tsx:360-363` with `REWARDS_URL = https://${storeDomain}/#smile-home`, which resolves to `https://spwxti-kd.myshopify.com/#smile-home` (52). `bottom` is REM*5 = 70 while the live banner is visible (55).
- The Account "Links" row **"WIN A CAR!"** points to `BRAND.rewardsUrl = https://ambermarieandcompany.com/#smile-home` in the system browser (`accountLinks.ts:66-70`, `app.config.json:120`). This contradicts `Home/index.tsx:49-50` ("this store leaves blank") and the brand `$comment` in `app.config.json:114` ("there is no rewards page").
- "Share & Earn Credit" is hidden because `brand.referral` and `linksUrl` are blank (`accountLinks.ts:33-38,85-87`).
- **No** Yotpo, Okendo or native points integration. `grep -i loyalty|yotpo|okendo` finds nothing beyond this.


### 4.18 Reviews
**None.** No Judge.me, Yotpo, Stamped, Okendo, or star ratings anywhere in `src` (every "review" match is "preview"). If production shows PDP reviews, that is net-new work.


### 4.19 Haptics, share, keep-awake
- **`src/core/utils/haptics.ts`** (51): uses RN `Vibration` (no expo-haptics, to avoid native fingerprint drift).
  - `hapticTick` is 12ms and **Android only** (`TICKS_ENABLED`, 25,43-46); `hapticImpact` is 40ms (49-51); both are wrapped in try/catch.
  - Call sites: `FinalCountdown01:121`, `BiddingWarBanner01:169`, `AuctionWinCelebration01:133`, `GiveawayCelebration01:238,255,273`.
- **`src/core/utils/share.ts`** (50):
  - `shareLink(url)`: iOS `{url}`, Android `{message}` (12-18);
  - `storefrontOrigin()` picks the non-myshopify host, i.e. `https://ambermarieandcompany.com` (28-34);
  - `productShareUrl` returns `onlineStoreUrl ?? origin/products/<handle>` (48-50).
  - Used by Live:445, Replay:365 and DemoLive:123. `Product/index.tsx:274` and `Clips/index.tsx:142` duplicate the logic inline. Account referral uses `Share.share({message})` (`Account/index.tsx:43`).
- **`src/core/hooks/useKeepScreenAwake.ts`** (70): tags `live`, `replay`, `live-pip`, `replay-pip` (37-42); the release waits on the activation (48-68).
  - `expo-keep-awake` is resolved through the metro `VENDORED` alias (`metro.config.js:47-49,61-64`).
  - Used at `Live/index.tsx:156-159`, `Replay/index.tsx:145`, `LivePipBubble.tsx:48`, `ReplayPipBubble.tsx:30`.


### 4.20 App Tracking Transparency
- `src/core/services/trackingPermission.ts` (30): `ensureTrackingPermission()` always resolves `"undetermined"` (28-30). `expo-tracking-transparency` is not installed.
- Only `PushOptInProvider.tsx:99` awaits it. App does not call it, despite comments at 9-10 and PushOptInProvider:95.
- `permissions.trackingUsage` (`app.config.json:257-258`) is not consumed by `app.config.js`, and `NSUserTrackingUsageDescription` is **absent** from `ios/AmberMarieCompany/Info.plist`, contrary to the comment at 18-19.
- Net effect: no ATT prompt anywhere.


### 4.21 UI primitives (`src/components/ui/*`)
- **`Text.tsx`** (22): the RN Text wrapper that sets `allowFontScaling` from the preference (18-20). Used app-wide.
- **`Button.tsx`** (126): variants primary (`primary` / `onPrimary`), secondary (`secondary` / `onPrimary`), outline (`border` / `text`), ghost; sizes sm 12/8/14px, md 16/12/16px, lg 24/16/18px; radius 8; weight 500; disabled opacity .5; `isLoading` spinner (31-69,113-126). Uses RN Text. **Zero consumers (dead).**
- **`Input.tsx`** (88): label 14/500, field paddingH 16 / V 12, radius 8, border 1 (`border`, or `destructive` on error), bg `background`, text `text`, placeholder `muted`, error 14 `destructive` (19-88). **Zero consumers (dead).**
- **`StubScreen.tsx`** (113): bg `background`; top SafeArea with a 40px bar; back chevron (26, `text`) only when `navigation.getState().type === "stack" && canGoBack()` (41,47-56); centred route name in `typography.heading` family and size; then "no params" or `key: value` lines in `typography.body`, `muted` (60-92).
  - **Used by:** AboutUs, ContactUs, CollectionsList, Register, Menu, Wishlist (`src/screens/*/index.tsx`). None of them is reachable from the UI (no `navigate(...)` to any of them).
- `index.ts` exports all four; `src/components/index.ts` re-exports `ui` and `modules`.


### 4.22 Search

See §3.8.
- Query: SDK `shopify.products.search(query, {first: 10·n, filters})`, relevance sort, debounced 350 ms.
- Filters: facet filters via FilterSheet01.
- No results: a fallback grid from `products.list({first:10})`.
- Analytics: the `search` event (stale-count bug, B15).
- Not supported: no search history, suggestions or predictive search.


---

## 5. Integrations & config

**Rule for this section: names and locations only. No values are printed for tokens, keys or passwords.** Non-secret identifiers such as bundle ids and hostnames are shown where they help the rebuild.

### 5.1 How config flows

1. `app.config.json` is the per-store data file.
2. `app.config.js` (Node, build time) produces the native config and `extra.tile`.
3. `src/config/appConfigFile.ts` is the typed JS reader. It applies env overrides (:248-282) and validates at boot (`assertConfigured`, :370-411, called from src/config/app.ts:18).
4. `src/config/app.ts` builds `APP_CONFIG`, `BRAND`, `customerAccountUrls` and `LIVE_CONFIG`.
5. `src/config/constants.ts` exports convenience values such as `ONESIGNAL_APP_ID`, `SEGMENT_WRITE_KEY` and `LOGROCKET`.

**Env overrides:**

| Env var | Overrides | Where read |
|---|---|---|
| `TILE_LIVE_LAYER_ENV` | `liveLayer.env` | app.config.js:228 → `extra.tile.liveLayerEnv` → appConfigFile.ts:250 |
| `TILE_LIVE_LAYER_ENDPOINT` | `liveLayer.endpoint` | app.config.js:229 → appConfigFile.ts:249 |
| `TILE_LIVE_LAYER_APP_ID` | `identity.liveLayerAppId` | app.config.js:230 → appConfigFile.ts:251 |
| `EXPO_PUBLIC_ONESIGNAL_APP_ID` | `push.oneSignalAppId` | appConfigFile.ts:252 |
| `EXPO_PUBLIC_SEGMENT_WRITE_KEY` | `analytics.segmentWriteKey` | appConfigFile.ts:255 |
| `TILE_PUSH_APP_ID` | OTA CLI app id (CLI only, loaded through `.env`) | tile-push.config.ts:9 |

### 5.2 Integration inventory (config key names → file:line → consumers)

#### Shopify Storefront (via `@apptile/sdk-shopify` 0.4.1)

| Key | Location | Consumers |
|---|---|---|
| `shopify.storeDomain` | app.config.json:41 | App.tsx:109 (ShopifyProvider), cartHold.ts:137, cartAssist.ts:145,169, notificationHistory.ts:112, share.ts:32, Home:52, Clips:140, Product:272 |
| `shopify.storefrontAccessToken` 🔒 (public Storefront token; value not shown) | app.config.json:42 | App.tsx:109; also sent **directly** in raw GraphQL fetches that bypass the SDK: auctionCheckout.ts:27,63, cartLinePlans.ts:81,86, commentLinkCards.ts:107,112 |
| `shopify.apiVersion` (`2026-07`) | app.config.json:43 | SDK and the raw fetches above; Customer Account GraphQL URL (src/config/app.ts:104) |
| `shopify.country` / `shopify.language` | app.config.json:44-45 | SDK; cartHold.ts:138-139 |
| `shopify.storefrontHosts` | app.config.json:46-49 | commentLinks.ts:124, share.ts:29 |

- Boot guard: a `shpat_` Admin token placed in the Storefront slot throws at startup (appConfigFile.ts:405-410).
- The SDK persists the cart id, the customer token and the wishlist (see §6).

#### Shopify Customer Account API (new customer accounts, OAuth2 + PKCE)

| Key | Location | Consumers |
|---|---|---|
| `customerAccount.shopId` | app.config.json:53 | app.config.js:56 (scheme), src/config/app.ts:98-105 (all endpoint URLs), linking.js:19 |
| `customerAccount.clientId` (public client id, no secret) | app.config.json:54 | customerAccountSession.ts:91,113,168 |

Derived URLs (src/config/app.ts:98-106):
- `authorization` = `https://shopify.com/authentication/<shopId>/oauth/authorize`
- `token` = `…/oauth/token`
- `logout` = `…/logout`
- `graphql` = `https://shopify.com/<shopId>/account/customer/api/<apiVersion>/graphql`
- `redirectUri` = `shop.<shopId>.app://callback`

Tokens are stored in SecureStore (§6).

#### OneSignal (push)

| Key | Location | Consumers |
|---|---|---|
| `push.oneSignalAppId` (public app id; value not shown) | app.config.json:106 | constants.ts:39 → TileNotificationProvider.tsx:23,31; AnalyticsProvider.tsx:64 |
| `push.mode` (`production`, the APNs environment, NATIVE) | app.config.json:107 | app.config.js:198 (onesignal-expo-plugin) |
| App group `group.com.csambermarieandco.csambermarieandcoIOS.onesignal` | ios/AmberMarieCompany/AmberMarieCompany.entitlements | NSE |

- Init: `onesignal.init({ appId, storage: AsyncStorage, reOptInPeriodDays: 7, onDeeplink: url => Linking.openURL(url) })` at TileNotificationProvider.tsx:30-39. It is mounted only behind the soft-ask gate `PushOptInProvider`.
- The OneSignal REST key is server-side only. It is not in the app.

#### Apptile analytics (`@tiledev/sdk-analytics-apptile`) + Segment

| Key | Location | Consumers |
|---|---|---|
| `features.analytics` (master switch, `true`) | app.config.json:138 | constants.ts:108 `FEATURES.ENABLE_ANALYTICS` → AnalyticsProvider.tsx:47,147,179,187,195; events.ts:95,100 |
| `identity.apptileAppId` (Apptile app UUID) | app.config.json:35 | constants.ts:71 → AnalyticsProvider.tsx:63; also Cart Hold `x-shopify-app-id` (app.ts:49 → cartHold.ts:132, cartAssist.ts:97) |
| `analytics.segmentWriteKey` 🔒 (Segment source write key; value not shown). **It is set**, so the Segment leg is active | app.config.json:135 | constants.ts:84 → AnalyticsProvider.tsx:73 |

- Adapters are registered at AnalyticsProvider.tsx:61-82: the Apptile+Segment adapter, plus `createOneSignalAutomationsAdapter()` (src/core/analytics/onesignalAdapter.ts:31-48). The latter forwards only `pageView`, `updateCartQuantity` and `purchase` to `onesignal.trackEvent`.

#### LogRocket (session replay)

| Key | Location | Consumers |
|---|---|---|
| `logRocket.appId` (org/project slug; shared Apptile project `tile-mobile`) | app.config.json:131 | constants.ts:58-60 → logrocket.ts:24,39 |

- Enabled only when the appId is non-blank and `!__DEV__` (logrocket.ts:24).
- Loaded with a lazy `require` (:37).
- `identifyLogRocket` / `resetLogRocket` are called from AnalyticsBridge.tsx:232,285.
- Native setup: `@logrocket/react-native` plugin (app.config.js:209), `withLogRocketSPM` (app.config.js:217), `minSdkVersion 25` (app.config.js:223).

#### Sentry / crash reporting

**None.** There is no Sentry, Bugsnag or Crashlytics package or code. `captureError(error, ctx)` is just `console.error` (src/core/utils/log.ts:8-10). Errors reach a server only if LogRocket's console capture happens to pick them up.

#### Zego (live video RTC)

| Key | Location | Consumers |
|---|---|---|
| `live.zegoAppId` (platform-level Zego app id, numeric) | app.config.json:101 | src/config/app.ts:116 `LIVE_CONFIG` → liveStreamService.ts:27 |
| Zego `appSign` | intentionally empty. The room token comes from the live-selling gateway at runtime (src/config/app.ts:115) | liveStreamService.ts |
| `live.reactionsCdn` | app.config.json:102 | liveReactions.ts:11. The TODO at :7 says it points at **another Apptile app's CDN namespace** |

#### Apptile live-selling gateway (streams, replays, clips, auctions, polls, company flags)

| Key | Location | Consumers |
|---|---|---|
| `liveSelling.apiUrl` (`https://live-selling.apptile.io`) | app.config.json:91 | replays.ts:14,69,299; liveStreams.ts (request helper); clips.ts:22 |
| `liveSelling.companyId` (Apptile "brand id". This is the only credential the viewer endpoints take; it goes in the `x-company-id` header or the `company_id` param) | app.config.json:92 | useLiveStreams.ts:53, liveStreams.ts:371-372 (`/live-streaming/plugin/<companyId>`), replays.ts:72,302, auction.ts:23,42, livePolls.ts:140, liveCompanyFlags.ts:64 |
| `liveSelling.videoCollectionId` | app.config.json:93 | clips.ts:22,84,88 (`/widget/plugin/video-collections/<id>`) |
| `liveSelling.enabled` (`true`) | app.config.json:90 | **Only used for boot validation** (appConfigFile.ts:335). No runtime code reads it, so `false` would NOT hide Live/Replay/Clips, although the type comment says it would (appConfigFile.ts:92) |
| `clips.source` (`video-collection` \| `static`) | app.config.json:97 | clips.ts:76. `static` would play `src/data/clips/sistersInStyle.json`, **another brand's** CommentSold reel, which ships in this bundle |
| Replay captions CDN | **hardcoded** `https://cdn.apptile.io/assets/live-replay-comments` | replays.ts:249 (`CAPTIONS_BASE`), fetched at :267 |

#### Cart Hold (`@tiledev/sdk-apptile-cart-hold`)

| Key | Location | Consumers |
|---|---|---|
| `cartHold.enabled` (**`true`**) | app.config.json:57 | App.tsx:114 installs `cartHoldGuard`; cartHold.ts:131 |
| `cartHold.managerUrl` (`https://api.apptile.io/carthold`) | app.config.json:58 | cartHold.ts:133 |
| `cartHold.reservationUrl` (Cloud Run host) | app.config.json:59 | cartHold.ts:134 |
| appId sent as `x-shopify-app-id` | `identity.apptileAppId` app.config.json:35 | app.ts:49 |

Stale comments claim Cart Hold is **disabled** for this store (App.tsx:111-113, appConfigFile.ts:312-313, App.tsx:200). The config has it **enabled**, so the guard is installed.

#### Cart Assist / cart sync (shared cart across devices / web / support agent)

| Key | Location | Consumers |
|---|---|---|
| `cartAssist.enabled` (`true`) | app.config.json:62 | cartAssist.ts:273,327 |
| `cartAssist.apiUrl` (apptile-server app-proxy `…/shopify-app-proxy/cart-sync`) | app.config.json:63 | cartAssist.ts:51 |
| `cartAssist.mergeApiUrl` (Cloud Run merge service) | app.config.json:65 | cartAssist.ts |

Headers: `x-shopify-app-id` (cartAssist.ts:97) and `x-shopify-customer-access-token` (:103), which carries the customer's own token.

#### Tile Credit (store-credit wallet)

| Key | Location | Consumers |
|---|---|---|
| `tileCredit.enabled` (`true`), `tileCredit.baseUrl` | app.config.json:68-69 | **No runtime consumer.** Only boot validation reads it (appConfigFile.ts:341). The balance now comes from Customer Account `storeCreditAccounts(first: 10)` (customerAccount.ts:32,53,173-189). The SDK's `useTileCredit` is not used. The App.tsx:136 comment about a store-credit provider above the navigator is stale; no such provider is mounted |

#### Product Groups (Product Assist "push to app" Home feed)

| Key | Location | Consumers |
|---|---|---|
| `productGroups.enabled` (`false`), `productGroups.cdnUrl` (blank) | app.config.json:73-74 | productGroups.ts:39,52; homeTabs.ts:24 |
| appId = `identity.engineAppId` | app.config.json:33 | app.ts:33 |

#### Notification history (sent-push feed)

| Key | Location | Consumers |
|---|---|---|
| `notifications.historyCdnUrl` (`https://cdn.apptile.io/assets/notification-history/`) | app.config.json:86 | notificationHistory.ts:112 → `<historyCdnUrl><storeDomain>.json` |

#### Force update

| Key | Location | Consumers |
|---|---|---|
| `forceUpdate.ios` (601), `forceUpdate.android` (3) | app.config.json:78-79 | appUpdate.ts:143-144 |
| `forceUpdate.iosStoreUrl`, `forceUpdate.androidStoreUrl` | app.config.json:81-82 | appUpdate.ts:167 |

The floors are equal to the current build numbers, so no current build is gated.

#### Live Layer

| Key | Location | Consumers |
|---|---|---|
| `liveLayer.endpoint` (`https://cdn-demo.tile.dev`) | app.config.json:110 | App.tsx:72 |
| `liveLayer.env` (**`dev`**, in the production binary) | app.config.json:111 | App.tsx:74 |
| `identity.liveLayerAppId` | app.config.json:37 | App.tsx:73 |

#### Brand links / rewards / referral

| Key | Location | Consumers |
|---|---|---|
| `brand.announcement` | app.config.json:115 | Home:123 (LL fallback) |
| `brand.privacyPolicyUrl`, `refundPolicyUrl`, `shippingPolicyUrl`, `contactUrl` | app.config.json:116-119 | accountLinks.ts:44,59,54,49 |
| `brand.rewardsUrl` (`…/#smile-home`, the **Smile.io** rewards page on the web store) | app.config.json:120 | accountLinks.ts:69, Home:49 (RewardsBubble01) |
| `brand.linksUrl`, `facebookGroupUrl`, `deletionFormUrl`, `referral.{code,referrerId}` (all blank) | app.config.json:121-127 | accountLinks.ts:18,34,64,95-96 |

- Rewards and loyalty are **web links only**. There is no Smile/Yotpo SDK.
- **No product reviews integration** was found (see §4).

#### Other identities

| Key | Location | Notes |
|---|---|---|
| `identity.tileAppId` | app.config.json:31 | OTA (App.tsx:220); must equal tile.json:2 |
| `identity.engineAppId` | app.config.json:33 | Product Groups CDN key |
| `identity.appleTeamId` | app.config.json:27 | native signing |
| `CART_SOURCE_NAME = "apptile-mobile-app-builder"` (code constant) | src/config/constants.ts:97 | CartSourceStamp.tsx:25,59, auctionCheckout.ts:21,31-32. The `app-only-discounts` Shopify Function keys on it. **Changing it breaks app-only discounts** |
| `permissions.cameraUsage`, `microphoneUsage`, `trackingUsage` | app.config.json:255-258 | app.config.js:108-109 (tracking is not wired) |

### 5.3 Direct HTTP endpoints called by the app

- `${liveLayer.endpoint}/live-layer/${appId}/${env}/manifest.json`, then `${endpoint}/${blobKey}` (LiveLayerProvider.tsx:71,155).
- Storefront GraphQL `https://${storeDomain}/api/${apiVersion}/graphql.json`, raw, outside the SDK (cartLinePlans.ts:82, commentLinkCards.ts:108, auctionCheckout.ts:57).
- Customer Account GraphQL (customerAccount.ts:126) and logout (customerAccountSession.ts:146).
- Live-selling gateway (replays.ts:69,299; liveStreams.ts via `liveSellingRequest`; auction/polls/company flags). §4.6 has the full list.
- Replay captions CDN (replays.ts:267), notification history CDN (notificationHistory.ts:123), Product Groups CDN (productGroups.ts:53), Cart Assist (cartAssist.ts:88).
- Cart Hold is called through its SDK. OTA goes to `https://ota.tile.dev` (App.tsx:221).


---

## 6. Persisted data (user-data migration list)

The app uses **AsyncStorage** for everything that is not a secret and **expo-secure-store** (Keychain/Keystore) for auth tokens. There is **no MMKV**. `localStorage` is never used; on web, SecureStore is an in-memory Map (src/shims/secureStore.web.ts:31-41). Native SDKs (OneSignal, Segment/sovran, LogRocket, hot-updater) keep their own native stores, which are listed at the end.

**If the rebuild keeps the same bundle id / package, it inherits these stores. To preserve the user's session, cart, favorites and waitlist, the new app must read these exact keys or migrate them.**

### 6.1 App-owned keys

| Key | Store | What it holds | Read / write | Migrate? |
|---|---|---|---|---|
| `auth.token` | SecureStore | Customer Account API access token | write customerAccountSession.ts:47; read :60; delete :79 (key const :22) | **Yes** (keeps shopper signed in) |
| `auth.refreshToken` | SecureStore | OAuth refresh token | write :49; read :61 (const :23) | **Yes** |
| `auth.expiresAt` | SecureStore | access token expiry (epoch ms as a string) | write :51; read :62 (const :25) | **Yes** |
| `auth.idToken` | SecureStore | OIDC id_token (used as the logout `id_token_hint`) | write :54; read :152 (const :30) | **Yes** |
| `user_theme` (`STORAGE_KEYS.THEME`) | AsyncStorage | `"light" \| "dark" \| "system"` | ThemeProvider/index.tsx:93,112 (const constants.ts:122) | Optional |
| `user_language` (`STORAGE_KEYS.LANGUAGE`) | AsyncStorage | locale code (`en`/`es`) | I18nProvider.tsx:39,51 (const constants.ts:123) | Optional (i18n is not consumed) |
| `push.optIn.remindAfter` | AsyncStorage | epoch ms before which the soft push ask stays hidden | PushOptInProvider.tsx:49,143 (const :38) | Yes (so the shopper is not re-asked) |
| `prefs.notificationsEnabled` | AsyncStorage | `"true"/"false"`, the General notifications toggle | usePreferences.ts:54,80 (const :14) | Yes |
| `prefs.dynamicFontSize` | AsyncStorage | `"true"/"false"`, the Accessibility dynamic font toggle | usePreferences.ts:54,85 (const :15) | Yes |
| `waitlist.entries` | AsyncStorage | JSON array of waitlisted products/variants (**local only, not synced to any server**) | useWaitlist.ts:37,43 (const :18) | **Yes** (user data) |
| `notifications.seenAt.v1` | AsyncStorage | ISO `sentAt` of the newest notification seen (drives the bell badge) | useNotificationHistory.ts:80,125 (const :21) | Yes |
| `cartAssist:spent:v1` | AsyncStorage | JSON array (max 5, `SPENT_LIMIT`) of already-checked-out shared-cart tokens, so a paid cart is not re-adopted | cartAssist.ts:245,263 (consts :43,45) | **Yes** (prevents adopting a paid cart) |
| `live.viewerId` | AsyncStorage | random viewer id for live rooms | viewerIdentity.ts:19,26 (const :4) | Yes (live identity continuity) |
| `live.guestUserId` | AsyncStorage | guest user id for live-selling (comments/bids as a guest) | liveGuest.ts:79,85 (const :67) | Yes |
| `live.viewerName` | AsyncStorage | display name chosen in "Comment as" | viewerName.ts:29,48 (const :14) | Yes |
| `live.pollVotes` | AsyncStorage | JSON array (last 20, `MAX_REMEMBERED`) of poll votes cast | livePolls.ts:168,185,191 (consts :161-162) | Nice to have |
| `auction.termsAccepted` | AsyncStorage | `"true"` once auction terms were accepted | auction.ts:107,111 (const :98) | Yes (otherwise terms show again) |
| `apptile_user_identifier` | AsyncStorage | install id used as the analytics identity (mirrors the old engine's key) | installId.ts:42,53,72 (const :27) | **Yes** (analytics continuity: new-user counts and attribution) |
| `apptile_last_app_version` | AsyncStorage | last-seen native version (decides `apptile_app_update` vs `apptile_app_open`) | installId.ts:101,107 (const :82) | Yes |

**Declared but never used** (dead constants): `onboarding_complete`, `shopify_cart_id`, `shopify_customer_token`, `shopify_customer_token_expires` (src/config/constants.ts:124-127), and `@tile/theme:v1` (`THEME_STORAGE_KEY`, src/core/providers/ThemeProvider/themeConstants.tsx:227).

### 6.2 Keys owned by SDKs (the app passes `AsyncStorage` in)

| Key | Owner | What it holds | Where |
|---|---|---|---|
| `shopify:cart-id:v1` | `@apptile/sdk-shopify` ShopifyProvider (storage prop App.tsx:110) | current Storefront cart gid | node_modules/@apptile/sdk-shopify/dist/react/ShopifyProvider.js:39,227,238,373,375 |
| `shopify:customer-token:v1` | same | the SDK's own customer token. This store's sign-in does not use the SDK session, so the key should normally be empty | ShopifyProvider.js:40,262,270,671,673 |
| `tile:shopify:wishlist:v1` | same (wishlist, `wishlistKeepDeleted`) | **Favorites** list (product ids/handles) | node_modules/@apptile/sdk-shopify/dist/wishlist.js:9,30,47,185 |
| `cartHold:seconds:v1` | `@tiledev/sdk-apptile-cart-hold` (storage passed at src/core/services/cartHold.ts:143) | cached hold duration in seconds | node_modules/@tiledev/sdk-apptile-cart-hold/dist/client.js:14,94,101 |
| `tiledev.onesignal.permissionDeniedAt` | `@tiledev/sdk-tile-notification` (storage at TileNotificationProvider.tsx:34) | when the OS push permission was declined (for `reOptInPeriodDays: 7`) | node_modules/@tiledev/sdk-tile-notification/dist/provider.native.js:43,71,95,97 |

### 6.3 Native/SDK-managed stores (not keyed by app code)

- **OneSignal:** subscription id, external id and tags (native SDK storage, plus the iOS app group `group.com.csambermarieandco.csambermarieandcoIOS.onesignal`).
- **Segment** (`@segment/sovran-react-native`): anonymousId, userId, traits and the event queue.
- **LogRocket:** its session queue.
- **hot-updater / Tile Push:** the downloaded OTA bundle and its metadata.
- **Keychain:** anything `expo-secure-store` writes. This survives reinstall on iOS.

**Migration must-haves** (these lose visible user data if dropped):
- `tile:shopify:wishlist:v1` (Favorites)
- `waitlist.entries` (Waitlist)
- `shopify:cart-id:v1` (cart)
- `auth.*` in SecureStore (signed-in session)
- `apptile_user_identifier` (analytics identity)
- `cartAssist:spent:v1`
- `auction.termsAccepted`
- `live.guestUserId`, `live.viewerId`, `live.viewerName`


---

## 7. Live Layer usage today

### 7.1 `live-layer.schema.json`

`live-layer.schema.json:1-16` declares **one** field:

```json
[{ "type": "app", "category": "Cart Settings", "id": "settings.cart.rules", "label": "Cart",
   "fields": [{ "id": "settings.cart.appDiscountCode", "label": "App Discount Code", "type": "text", "advanced": false }] }]
```

- It has no `llPath`, no tile entries, and no theme keys.
- The code reads **271 Live Layer keys across 20 screens**. The table in §7.6 lists all of them. **270 of those are not in the schema**, so a PM cannot see or edit them in the dashboard.
- The one key that is in the schema is `settings.cart.appDiscountCode`, read at src/screens/Cart/index.tsx:162. It is auto-applied to the cart on focus (Cart:173-191), merged with any existing codes, and attempted once per cart+code.

### 7.2 Provider and hook (src/core/providers/LiveLayerProvider.tsx)

**Mounting.** `<LiveLayerProvider endpoint appId env>` sits near the root, inside ErrorBoundary and outside Theme (App.tsx:71-75). Its inputs are:
- `endpoint = https://cdn-demo.tile.dev`
- `appId = 1d4490bac86b32e70c01e825`
- `env = "dev"`, **in the production app**

All three come from app.config.json:37,110-111, and can be overridden by `TILE_LIVE_LAYER_*` env vars at build time.

**Manifest fetch.** One fetch of `${endpoint}/live-layer/${appId}/${env}/manifest.json` at mount, with an **800 ms abort** (`coldLaunchBudgetMs`, :61, :68-82).
- On failure or timeout the manifest becomes `{layers:{}}` for the rest of the session. There is no retry (:76).
- `r.ok` is not checked.
- There is **no polling and no resume refresh**. `resumeRefreshAfterMs` is accepted and ignored (`_resumeRefreshAfterMs`, :62), although the header comment (:1-2) promises "on resume after >5 min".
- Nothing is persisted locally. Every cold start fetches again, and a slow network means defaults are shown.

**Editor preview bridge.** A `window.message` listener for `{type:'LL_DIRTY_BODY', body}` replaces the `dirty` override tree (:84-106). This is the dashboard's live-edit path, and it is web-only in practice.

**`useLiveLayer<T>(cats, getIn: string[]): T | undefined`** (:125-172) resolves in this order:
1. The `dirty` tree at `getIn`.
2. The manifest layer chain `"${c1}/${c2}"` → `c1` → `""`. This **walks and merges across tiers**: the first layer that has the key wins.
3. For each layer, the blob `${endpoint}/${layer.blobKey}` is read from an in-memory `Map` cache. On a miss, it fires a `fetch` **during render**, has no in-flight dedupe, and calls `force()` to re-render when the blob arrives (:152-162).

**Return values.** The hook returns the raw value cast `as T`, with **no runtime type validation**. Each call also allocates a `useState` (:130). Screens have 4 to 34 calls each.

### 7.3 Taxonomy / `cats`

- `useCats()` always returns `["", ""]` (src/core/providers/index.ts:30-36: "this app has no geo or segment targeting").
- So the chain degenerates to `"/"`, `""`, `""`, and only the base layer (`layers[""]`) is ever used.
- No code sets a taxonomy.

### 7.4 Theme via Live Layer

- **None.** `ThemeProvider` reads `THEME` from `themeConstants.tsx` (compiled in) and resolves `{light, dark}` leaves by mode (ThemeProvider/index.tsx:122-135). No brand-theme key is read from the Live Layer.
- About 26 per-screen `TColor` keys exist (e.g. `home.announcement.backgroundColor`, `cart.header.titleColor`, `collection.filterSheet.accentColor`).
  - They are passed straight through as colour strings.
  - A **token reference** such as `"colors.primary"` would not be resolved. It would reach RN as an invalid colour.
  - Fallbacks are usually a `getThemeValue(...)` result captured in the screen (e.g. `ink`, `muted`, `hairline`).
- `TTypography` values (9 keys) go through `toTextStyle` in most places (src/core/utils/typography.ts). One exception: `product.title.typography` is passed raw (`as any`, Product:301).

### 7.5 How call sites use it (pattern)

Every screen builds a `ui` object at the top of render, for example:

```ts
const cats = useCats();
const ui = {
  title: useLiveLayer<TText>(cats, ["cart","header","title"]) ?? "Your Cart",
  hideRemove: useLiveLayer<TBoolean>(cats, ["cart","line","hideRemove"]),
  // ...
};
```

- Keys are **screen-scoped paths** such as `home.grid.columns` and `cart.summary.checkoutLabel`, **not per-tile-instance `llPath`s**. If a tile appeared twice on a screen, both instances would share one key.
- 126 of the 271 calls have no inline fallback. For those, the tile's internal `DEFAULTS` object supplies the value when the prop is `undefined`.
- Types used:
  - `TText` 175
  - `TBoolean` 30 (all `hide*` flags)
  - `TColor` 26
  - `TNumber` 23
  - `TTypography` 9
  - `TSpacing` 5
  - `TBorder` 1
  - `TList<HomeTab>` 1 (`home.tabs.items`)
  - `TList<MenuNode>` 1 (`shop.menu.items`)
- **Structure in the Live Layer.** Two keys replace app structure: `home.tabs.items` (Home:129) swaps the whole Home tab strip, and `shop.menu.items` (Shop:41) swaps the whole Shop category tree. The platform rule says structure should come from code, not the Live Layer. An empty `home.tabs.items` array crashes Home (`activeTab.id` of undefined, Home:147-155).
- Live, Cohost, BuildInfo, NotFound, AboutUs/ContactUs/Menu/Wishlist/CollectionsList/Register, TabBar, StoreHeader and all live/auction tiles read **no** Live Layer keys. Their copy is hardcoded.
- Global toasts are **not** in the Live Layer. The SDK alert copy is hardcoded in App.tsx:42-49, and `src/config/alerts.ts` is unused.

### 7.6 Full key inventory (key → file:line → type → inline fallback)

Generated from source by regex over `useLiveLayer<…>(cats, [...])`. The totals match `grep -c useLiveLayer` per file. Fallbacks shown are the `?? …` literal on the call line. "—" means the value falls through to the tile's `DEFAULTS`.

**Accessibility** (`src/screens/Accessibility/index.tsx`, 6 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 28 | `TText` | `accessibility.header.title` | `"Accessibility"` |
| 30 | `TText` | `accessibility.section.title` | `"Font Preferences"` |
| 32 | `TText` | `accessibility.dynamicFont.label` | `"Dynamic Font Size"` |
| 34 | `TText` | `accessibility.dynamicFont.description` | `"Uses your device settings to show bigger` |
| 36 | `TText` | `accessibility.notice.title` | `"Alert"` |
| 38 | `TText` | `accessibility.notice.message` | `"To fully apply accessibility changes` |

**Account** (`src/screens/Account/index.tsx`, 21 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 96 | `TText` | `account.header.title` | `"My Account"` |
| 97 | `TColor` | `account.header.titleColor` | `ink` |
| 98 | `TTypography` | `account.header.titleTypography` | — (fallback in the tile's DEFAULTS) |
| 100 | `TText` | `account.profile.signedOutTitle` | `"You are not signed in."` |
| 101 | `TText` | `account.profile.signInLabel` | `"Sign In"` |
| 103 | `TText` | `account.profile.editProfileLabel` | `"Edit Profile"` |
| 104 | `TText` | `account.sections.account` | `"Account"` |
| 105 | `TText` | `account.sections.settings` | `"Settings"` |
| 106 | `TText` | `account.sections.links` | `"Links"` |
| 107 | `TText` | `account.rows.orderHistory` | `"Order History"` |
| 108 | `TText` | `account.rows.storeCredit` | `"Store Credit"` |
| 109 | `TBoolean` | `account.rows.hideStoreCredit` | — (fallback in the tile's DEFAULTS) |
| 110 | `TText` | `account.rows.notifications` | `"Notifications"` |
| 111 | `TText` | `account.rows.accessibility` | `"Accessibility"` |
| 112 | `TText` | `account.logout.label` | `"Logout"` |
| 113 | `TText` | `account.logout.dialogTitle` | `"Confirm Logout"` |
| 115 | `TText` | `account.logout.dialogMessage` | `"Are you sure you want to log out? Sign in again to access your ord…` |
| 117 | `TText` | `account.rows.enabledChip` | `"Enabled"` |
| 118 | `TText` | `account.rows.disabledChip` | `"Disabled"` |
| 119 | `TBoolean` | `account.version.hide` | — (fallback in the tile's DEFAULTS) |
| 120 | `TBoolean` | `account.header.hideCart` | — (fallback in the tile's DEFAULTS) |

**Cart** (`src/screens/Cart/index.tsx`, 33 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 162 | `TText` | `settings.cart.appDiscountCode` | — (fallback in the tile's DEFAULTS) |
| 332 | `TText` | `cart.header.title` | `"Your Cart"` |
| 333 | `TColor` | `cart.header.titleColor` | `ink` |
| 334 | `TTypography` | `cart.header.titleTypography` | — (fallback in the tile's DEFAULTS) |
| 335 | `TText` | `cart.header.backIcon` | `"chevron-back"` |
| 336 | `TText` | `cart.line.variantPrefix` | — (fallback in the tile's DEFAULTS) |
| 337 | `TBoolean` | `cart.line.hideRemove` | — (fallback in the tile's DEFAULTS) |
| 338 | `TText` | `cart.line.reservedPrefix` | — (fallback in the tile's DEFAULTS) |
| 339 | `TText` | `cart.line.preOrderLabel` | — (fallback in the tile's DEFAULTS) |
| 340 | `TText` | `cart.line.preOrderPaidNowLabel` | — (fallback in the tile's DEFAULTS) |
| 341 | `TText` | `cart.line.preOrderSplitLabel` | — (fallback in the tile's DEFAULTS) |
| 342 | `TText` | `cart.line.reservedExpiredLabel` | — (fallback in the tile's DEFAULTS) |
| 343 | `TBoolean` | `cart.orderNote.hide` | — (fallback in the tile's DEFAULTS) |
| 344 | `TText` | `cart.orderNote.title` | — (fallback in the tile's DEFAULTS) |
| 345 | `TText` | `cart.orderNote.addLabel` | — (fallback in the tile's DEFAULTS) |
| 346 | `TText` | `cart.orderNote.editLabel` | — (fallback in the tile's DEFAULTS) |
| 347 | `TText` | `cart.orderNote.placeholder` | — (fallback in the tile's DEFAULTS) |
| 348 | `TText` | `cart.summary.subtotalLabel` | — (fallback in the tile's DEFAULTS) |
| 349 | `TText` | `cart.summary.discountLabel` | — (fallback in the tile's DEFAULTS) |
| 350 | `TText` | `cart.summary.totalLabel` | — (fallback in the tile's DEFAULTS) |
| 351 | `TText` | `cart.summary.checkoutLabel` | — (fallback in the tile's DEFAULTS) |
| 352 | `TText` | `cart.summary.footnote` | — (fallback in the tile's DEFAULTS) |
| 353 | `TBoolean` | `cart.summary.hideFootnote` | — (fallback in the tile's DEFAULTS) |
| 354 | `TText` | `cart.empty.message` | — (fallback in the tile's DEFAULTS) |
| 355 | `TText` | `cart.empty.actionLabel` | — (fallback in the tile's DEFAULTS) |
| 356 | `TText` | `cart.tabs.cartLabel` | `"Cart"` |
| 357 | `TText` | `cart.tabs.auctionLabel` | `"Items You Won"` |
| 359 | `TText` | `cart.auction.emptyMessage` | `"There are currently no items you've won!"` |
| 362 | `TText` | `cart.auction.signInMessage` | `"Sign in to see the items you've won."` |
| 365 | `TText` | `cart.expired.title` | `"Expired items in your cart"` |
| 367 | `TText` | `cart.expired.message` | `"Some items are no longer reserved` |
| 369 | `TText` | `cart.expired.confirmLabel` | `"Got it"` |
| 370 | `TText` | `cart.storeCredit.title` | — (fallback in the tile's DEFAULTS) |

**Checkout** (`src/screens/Checkout/index.tsx`, 4 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 103 | `TText` | `checkout.header.title` | `"Checkout"` |
| 104 | `TText` | `checkout.header.secureLabel` | `"Secure"` |
| 105 | `TBoolean` | `checkout.header.hideSecure` | — (fallback in the tile's DEFAULTS) |
| 107 | `TText` | `checkout.empty.message` | `"Your cart is empty."` |

**Clips** (`src/screens/Clips/index.tsx`, 11 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 94 | `TText` | `clips.page.buyLabel` | — (fallback in the tile's DEFAULTS) |
| 95 | `TColor` | `clips.page.chromeColor` | — (fallback in the tile's DEFAULTS) |
| 96 | `TBoolean` | `clips.page.hideProductBar` | — (fallback in the tile's DEFAULTS) |
| 97 | `TBoolean` | `clips.page.hideRail` | — (fallback in the tile's DEFAULTS) |
| 98 | `TText` | `clips.comments.title` | — (fallback in the tile's DEFAULTS) |
| 99 | `TText` | `clips.comments.placeholder` | — (fallback in the tile's DEFAULTS) |
| 100 | `TText` | `clips.comments.emptyLabel` | — (fallback in the tile's DEFAULTS) |
| 101 | `TText` | `clips.buySheet.addToCartLabel` | — (fallback in the tile's DEFAULTS) |
| 102 | `TText` | `clips.empty.label` | `"No clips yet."` |
| 103 | `TText` | `clips.error.label` | `"Couldn't load clips"` |
| 104 | `TText` | `clips.error.retryLabel` | `"Retry"` |

**Collection** (`src/screens/Collection/index.tsx`, 23 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 89 | `TText` | `collection.header.backIcon` | `"chevron-back"` |
| 90 | `TText` | `collection.header.cartIcon` | `"cart-outline"` |
| 91 | `TText` | `collection.filter.icon` | `"options-outline"` |
| 92 | `TColor` | `collection.header.titleColor` | `ink` |
| 93 | `TTypography` | `collection.header.titleTypography` | — (fallback in the tile's DEFAULTS) |
| 94 | `TBoolean` | `collection.header.hideCart` | — (fallback in the tile's DEFAULTS) |
| 95 | `TBoolean` | `collection.filter.hide` | — (fallback in the tile's DEFAULTS) |
| 96 | `TNumber` | `collection.grid.columns` | — (fallback in the tile's DEFAULTS) |
| 97 | `TNumber` | `collection.grid.gutter` | — (fallback in the tile's DEFAULTS) |
| 98 | `TNumber` | `collection.grid.gap` | — (fallback in the tile's DEFAULTS) |
| 99 | `TText` | `collection.grid.emptyLabel` | `"Nothing here yet."` |
| 100 | `TText` | `collection.error.label` | `"Couldn't load products"` |
| 101 | `TText` | `collection.error.retryLabel` | `"Retry"` |
| 105 | `TText` | `collection.filterSheet.title` | — (fallback in the tile's DEFAULTS) |
| 106 | `TText` | `collection.filterSheet.inStockLabel` | — (fallback in the tile's DEFAULTS) |
| 107 | `TText` | `collection.filterSheet.clearLabel` | — (fallback in the tile's DEFAULTS) |
| 108 | `TText` | `collection.filterSheet.applyLabel` | — (fallback in the tile's DEFAULTS) |
| 109 | `TText` | `collection.filterSheet.emptyLabel` | — (fallback in the tile's DEFAULTS) |
| 110 | `TColor` | `collection.filterSheet.accentColor` | — (fallback in the tile's DEFAULTS) |
| 111 | `TColor` | `collection.filterSheet.chipBorderColor` | — (fallback in the tile's DEFAULTS) |
| 112 | `TNumber` | `collection.filterSheet.chipRadius` | — (fallback in the tile's DEFAULTS) |
| 113 | `TColor` | `collection.filterSheet.backgroundColor` | — (fallback in the tile's DEFAULTS) |
| 114 | `TColor` | `collection.filterSheet.backdropColor` | — (fallback in the tile's DEFAULTS) |

**EditProfile** (`src/screens/EditProfile/index.tsx`, 9 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 71 | `TText` | `editProfile.header.title` | `"Edit Profile"` |
| 73 | `TText` | `editProfile.section.title` | `"Information"` |
| 75 | `TText` | `editProfile.fields.firstName` | `"First Name"` |
| 76 | `TText` | `editProfile.fields.lastName` | `"Last Name"` |
| 77 | `TText` | `editProfile.fields.email` | `"Email"` |
| 79 | `TText` | `editProfile.consent.label` | `"I agree to receive promotional e-mail communications for products` |
| 81 | `TText` | `editProfile.save.label` | `"Update Profile"` |
| 83 | `TText` | `editProfile.delete.label` | `"I want to delete my account"` |
| 85 | `TBoolean` | `editProfile.delete.hide` | — (fallback in the tile's DEFAULTS) |

**Favorites** (`src/screens/Favorites/index.tsx`, 11 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 39 | `TText` | `favorites.header.title` | `"Favorites"` |
| 40 | `TText` | `favorites.header.countSuffix` | `"saved"` |
| 41 | `TBoolean` | `favorites.header.hideCount` | — (fallback in the tile's DEFAULTS) |
| 44 | `TText` | `favorites.empty.title` | `"There's nothing in your favorites."` |
| 46 | `TText` | `favorites.empty.message` | `"If there's a product you like` |
| 49 | `TText` | `favorites.empty.actionLabel` | `"Explore Products"` |
| 50 | `TText` | `favorites.empty.icon` | — (fallback in the tile's DEFAULTS) |
| 51 | `TNumber` | `favorites.grid.columns` | — (fallback in the tile's DEFAULTS) |
| 52 | `TNumber` | `favorites.grid.gutter` | — (fallback in the tile's DEFAULTS) |
| 53 | `TNumber` | `favorites.grid.gap` | — (fallback in the tile's DEFAULTS) |
| 54 | `TColor` | `favorites.header.countColor` | `muted` |

**Home** (`src/screens/Home/index.tsx`, 20 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 123 | `TText` | `home.announcement.message` | `BRAND.announcement` |
| 124 | `TBoolean` | `home.announcement.hide` | — (fallback in the tile's DEFAULTS) |
| 125 | `TColor` | `home.announcement.backgroundColor` | — (fallback in the tile's DEFAULTS) |
| 126 | `TColor` | `home.announcement.textColor` | — (fallback in the tile's DEFAULTS) |
| 127 | `TTypography` | `home.announcement.typography` | — (fallback in the tile's DEFAULTS) |
| 129 | `TList<HomeTab>` | `home.tabs.items` | — (fallback in the tile's DEFAULTS) |
| 130 | `TColor` | `home.tabs.activeColor` | — (fallback in the tile's DEFAULTS) |
| 131 | `TColor` | `home.tabs.inactiveColor` | — (fallback in the tile's DEFAULTS) |
| 132 | `TTypography` | `home.tabs.labelTypography` | — (fallback in the tile's DEFAULTS) |
| 134 | `TText` | `home.replays.title` | `"Shop Live Sales"` |
| 135 | `TBoolean` | `home.replays.hide` | — (fallback in the tile's DEFAULTS) |
| 136 | `TBoolean` | `home.sectionHeader.hide` | — (fallback in the tile's DEFAULTS) |
| 137 | `TText` | `home.filter.icon` | `"options-outline"` |
| 138 | `TBoolean` | `home.filter.hide` | — (fallback in the tile's DEFAULTS) |
| 139 | `TNumber` | `home.grid.columns` | — (fallback in the tile's DEFAULTS) |
| 140 | `TNumber` | `home.grid.gutter` | — (fallback in the tile's DEFAULTS) |
| 141 | `TNumber` | `home.grid.gap` | — (fallback in the tile's DEFAULTS) |
| 142 | `TText` | `home.grid.emptyLabel` | `"Nothing here yet."` |
| 143 | `TText` | `home.error.label` | `"Couldn't load products"` |
| 144 | `TText` | `home.error.retryLabel` | `"Retry"` |

**NotificationHistory** (`src/screens/NotificationHistory/index.tsx`, 6 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 53 | `TText` | `notificationHistory.header.title` | `"Notifications"` |
| 55 | `TText` | `notificationHistory.empty.title` | `"No notifications yet"` |
| 57 | `TText` | `notificationHistory.empty.message` | `"Offers` |
| 60 | `TText` | `notificationHistory.empty.icon` | `"notifications-outline"` |
| 62 | `TColor` | `notificationHistory.list.separatorColor` | `hairline` |
| 63 | `TBoolean` | `notificationHistory.list.hideSeparator` | — (fallback in the tile's DEFAULTS) |

**Notifications** (`src/screens/Notifications/index.tsx`, 10 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 40 | `TText` | `notificationSettings.header.title` | `"Notifications"` |
| 42 | `TText` | `notificationSettings.section.title` | `"Notification Preference"` |
| 44 | `TText` | `notificationSettings.general.label` | `"General"` |
| 46 | `TText` | `notificationSettings.general.description` | `"Push notifications about your orders` |
| 49 | `TText` | `notificationSettings.denied.title` | `"Notifications are off"` |
| 52 | `TText` | `notificationSettings.denied.message` | `"Notifications are turned off for this app in your device settings.…` |
| 55 | `TText` | `notificationSettings.denied.action` | `"Open Settings"` |
| 56 | `TText` | `notificationSettings.denied.cancel` | `"Cancel"` |
| 58 | `TText` | `notificationSettings.disable.message` | `"Do you want to disable general notifications?"` |
| 61 | `TText` | `notificationSettings.disable.confirm` | `"Disable General Notifications"` |

**Order** (`src/screens/Order/index.tsx`, 7 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 50 | `TText` | `order.header.fallbackTitle` | `"Order"` |
| 51 | `TText` | `order.buyAgain.label` | `"Buy again"` |
| 52 | `TBoolean` | `order.buyAgain.hide` | — (fallback in the tile's DEFAULTS) |
| 54 | `TText` | `order.buyAgain.unavailableTitle` | `"Unavailable"` |
| 56 | `TText` | `order.buyAgain.unavailableMessage` | `"These items are no longer available to purchase."` |
| 59 | `TText` | `order.error.message` | `"Couldn't load this order"` |
| 60 | `TText` | `order.error.retry` | `"Retry"` |

**OrderConfirmed** (`src/screens/OrderConfirmed/index.tsx`, 8 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 44 | `TText` | `orderConfirmed.title` | `"Thank you for your order!"` |
| 45 | `TText` | `orderConfirmed.orderPrefix` | `"Order #"` |
| 47 | `TText` | `orderConfirmed.messageWithEmail` | `"We've sent your confirmation to {email}. It's on its way!"` |
| 50 | `TText` | `orderConfirmed.messageWithoutEmail` | `"We've emailed your confirmation. It's on its way!"` |
| 53 | `TText` | `orderConfirmed.actionLabel` | `"Continue Shopping"` |
| 54 | `TText` | `orderConfirmed.icon` | `"checkmark-circle"` |
| 55 | `TNumber` | `orderConfirmed.iconSize` | `82` |
| 56 | `TBoolean` | `orderConfirmed.hideOrderNumber` | — (fallback in the tile's DEFAULTS) |

**OrderHistory** (`src/screens/OrderHistory/index.tsx`, 11 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 42 | `TText` | `orderHistory.header.title` | `"Order History"` |
| 44 | `TText` | `orderHistory.signedOut.title` | `"Sign in to view your orders"` |
| 47 | `TText` | `orderHistory.signedOut.message` | `"Your order history will appear here once you sign in."` |
| 49 | `TText` | `orderHistory.signedOut.action` | `"Sign In"` |
| 50 | `TText` | `orderHistory.empty.title` | `"No orders yet"` |
| 52 | `TText` | `orderHistory.empty.message` | `"When you place an order` |
| 54 | `TText` | `orderHistory.empty.action` | `"Start Shopping"` |
| 55 | `TText` | `orderHistory.empty.icon` | `"cube-outline"` |
| 57 | `TText` | `orderHistory.error.message` | `"Couldn't load your orders"` |
| 58 | `TText` | `orderHistory.error.retry` | `"Retry"` |
| 59 | `TColor` | `orderHistory.list.dividerColor` | — (fallback in the tile's DEFAULTS) |

**Product** (`src/screens/Product/index.tsx`, 17 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 131 | `TText` | `product.lowStock.message` | `LOW_STOCK_MESSAGE` |
| 132 | `TBoolean` | `product.lowStock.hide` | — (fallback in the tile's DEFAULTS) |
| 133 | `TColor` | `product.title.color` | `ink` |
| 134 | `TTypography` | `product.title.typography` | — (fallback in the tile's DEFAULTS) |
| 135 | `TBoolean` | `product.share.hide` | — (fallback in the tile's DEFAULTS) |
| 136 | `TBoolean` | `product.zoom.hide` | — (fallback in the tile's DEFAULTS) |
| 137 | `TText` | `product.zoom.closeLabel` | `"Close"` |
| 138 | `TText` | `product.addToCart.label` | — (fallback in the tile's DEFAULTS) |
| 139 | `TText` | `product.addToCart.soldOutLabel` | — (fallback in the tile's DEFAULTS) |
| 140 | `TText` | `product.price.selectionPrefix` | — (fallback in the tile's DEFAULTS) |
| 141 | `TText` | `product.media.playVideosLabel` | — (fallback in the tile's DEFAULTS) |
| 142 | `TText` | `product.media.videoCaption` | — (fallback in the tile's DEFAULTS) |
| 143 | `TBoolean` | `product.media.hideVideoCaption` | — (fallback in the tile's DEFAULTS) |
| 144 | `TText` | `product.outOfStock.title` | — (fallback in the tile's DEFAULTS) |
| 145 | `TText` | `product.outOfStock.message` | — (fallback in the tile's DEFAULTS) |
| 146 | `TText` | `product.error.label` | `"Couldn't load this product"` |
| 147 | `TText` | `product.error.backLabel` | `"Go back"` |

**Replay** (`src/screens/Replay/index.tsx`, 12 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 95 | `TText` | `replay.shop.label` | `"Shop"` |
| 96 | `TText` | `replay.shop.title` | `"All Products"` |
| 97 | `TText` | `replay.shop.activeBadge` | `"LIVE"` |
| 99 | `TText` | `replay.ended.title` | `"That's the end of the replay"` |
| 101 | `TText` | `replay.ended.message` | `"Explore and shop the featured products"` |
| 104 | `TText` | `replay.error.title` | `"Could not load this replay"` |
| 106 | `TText` | `replay.missing.title` | `"This show has gone"` |
| 108 | `TText` | `replay.missing.message` | `"There is no recording of this show to watch. Everything the host f…` |
| 110 | `TText` | `replay.missing.action` | `"Keep Shopping"` |
| 111 | `TText` | `replay.missing.header` | `"Replay"` |
| 112 | `TNumber` | `replay.controls.skipSeconds` | — (fallback in the tile's DEFAULTS) |
| 113 | `TText` | `replay.buySheet.addToCartLabel` | — (fallback in the tile's DEFAULTS) |

**Search** (`src/screens/Search/index.tsx`, 17 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 108 | `TText` | `search.header.placeholder` | — (fallback in the tile's DEFAULTS) |
| 110 | `TText` | `search.prompt.title` | `"Looking for something? Start searching!"` |
| 112 | `TText` | `search.prompt.icon` | `"search-outline"` |
| 113 | `TText` | `search.noMatch.icon` | `"close-circle-outline"` |
| 115 | `TText` | `search.noMatch.subtitle` | `"But don’t worry! Check out our products to discover something new!"` |
| 117 | `TText` | `search.results.prefix` | `"Showing Results for"` |
| 118 | `TText` | `search.results.foundPrefix` | `"found"` |
| 119 | `TText` | `search.results.foundSuffix` | `"items"` |
| 120 | `TText` | `search.filter.icon` | `"options-outline"` |
| 121 | `TBoolean` | `search.filter.hide` | — (fallback in the tile's DEFAULTS) |
| 122 | `TText` | `search.error.label` | `"Couldn't load results"` |
| 123 | `TText` | `search.error.retryLabel` | `"Retry"` |
| 125 | `TNumber` | `search.placeholder.circleSize` | `160` |
| 126 | `TNumber` | `search.placeholder.iconSize` | `72` |
| 127 | `TNumber` | `search.grid.columns` | — (fallback in the tile's DEFAULTS) |
| 128 | `TNumber` | `search.grid.gutter` | — (fallback in the tile's DEFAULTS) |
| 129 | `TNumber` | `search.grid.gap` | — (fallback in the tile's DEFAULTS) |

**Shop** (`src/screens/Shop/index.tsx`, 27 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 41 | `TList<MenuNode>` | `shop.menu.items` | `SHOP_MENU` |
| 42 | `TText` | `shop.menu.viewAllLabel` | — (fallback in the tile's DEFAULTS) |
| 43 | `TSpacing` | `shop.menu.margin` | — (fallback in the tile's DEFAULTS) |
| 44 | `TSpacing` | `shop.menu.padding` | — (fallback in the tile's DEFAULTS) |
| 45 | `TColor` | `shop.menu.backgroundColor` | — (fallback in the tile's DEFAULTS) |
| 46 | `TSpacing` | `shop.menu.rowMargin` | — (fallback in the tile's DEFAULTS) |
| 47 | `TSpacing` | `shop.menu.rowPadding` | — (fallback in the tile's DEFAULTS) |
| 48 | `TColor` | `shop.menu.rowBackgroundColor` | — (fallback in the tile's DEFAULTS) |
| 49 | `TColor` | `shop.menu.titleColor` | — (fallback in the tile's DEFAULTS) |
| 50 | `TTypography` | `shop.menu.titleTypography` | — (fallback in the tile's DEFAULTS) |
| 51 | `TNumber` | `shop.menu.titleNumLines` | — (fallback in the tile's DEFAULTS) |
| 52 | `TColor` | `shop.menu.dividerColor` | — (fallback in the tile's DEFAULTS) |
| 53 | `TNumber` | `shop.menu.dividerWidth` | — (fallback in the tile's DEFAULTS) |
| 54 | `TBoolean` | `shop.menu.hideDivider` | — (fallback in the tile's DEFAULTS) |
| 55 | `TText` | `shop.menu.chevronIcon` | — (fallback in the tile's DEFAULTS) |
| 56 | `TNumber` | `shop.menu.chevronSize` | — (fallback in the tile's DEFAULTS) |
| 57 | `TColor` | `shop.menu.chevronColor` | — (fallback in the tile's DEFAULTS) |
| 58 | `TBoolean` | `shop.menu.hideChevron` | — (fallback in the tile's DEFAULTS) |
| 59 | `TText` | `shop.menu.backIcon` | — (fallback in the tile's DEFAULTS) |
| 60 | `TNumber` | `shop.menu.backIconSize` | — (fallback in the tile's DEFAULTS) |
| 61 | `TColor` | `shop.menu.backIconColor` | — (fallback in the tile's DEFAULTS) |
| 62 | `TColor` | `shop.menu.levelTitleColor` | — (fallback in the tile's DEFAULTS) |
| 63 | `TTypography` | `shop.menu.levelTitleTypography` | — (fallback in the tile's DEFAULTS) |
| 64 | `TSpacing` | `shop.menu.levelHeaderPadding` | — (fallback in the tile's DEFAULTS) |
| 65 | `TColor` | `shop.menu.levelHeaderBorderColor` | — (fallback in the tile's DEFAULTS) |
| 66 | `TBorder` | `shop.menu.levelHeaderBorder` | — (fallback in the tile's DEFAULTS) |
| 67 | `TBoolean` | `shop.menu.hideLevelHeader` | — (fallback in the tile's DEFAULTS) |

**StoreCredit** (`src/screens/StoreCredit/index.tsx`, 8 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 76 | `TText` | `storeCredit.header.title` | `"Store Credit"` |
| 77 | `TColor` | `storeCredit.header.titleColor` | `ink` |
| 78 | `TTypography` | `storeCredit.header.titleTypography` | — (fallback in the tile's DEFAULTS) |
| 79 | `TText` | `storeCredit.header.backIcon` | `"chevron-back"` |
| 80 | `TBoolean` | `storeCredit.header.hideCart` | — (fallback in the tile's DEFAULTS) |
| 81 | `TText` | `storeCredit.balance.label` | — (fallback in the tile's DEFAULTS) |
| 83 | `TText` | `storeCredit.signedOut.message` | `"Sign in to see your store credit."` |
| 86 | `TText` | `storeCredit.error.title` | `"Couldn't load your store credit"` |

**Waitlist** (`src/screens/Waitlist/index.tsx`, 10 keys)

| Line | Type | Key | Inline fallback |
|---|---|---|---|
| 79 | `TText` | `waitlist.header.title` | `"Waitlist"` |
| 80 | `TText` | `waitlist.header.countSuffix` | `"waiting"` |
| 81 | `TBoolean` | `waitlist.header.hideCount` | — (fallback in the tile's DEFAULTS) |
| 82 | `TColor` | `waitlist.header.countColor` | `muted` |
| 84 | `TText` | `waitlist.empty.title` | `"There's nothing in your waitlist."` |
| 87 | `TText` | `waitlist.empty.message` | `"If a product is unavailable` |
| 90 | `TText` | `waitlist.empty.actionLabel` | `"Explore Products"` |
| 93 | `TText` | `waitlist.empty.icon` | — (fallback in the tile's DEFAULTS) |
| 94 | `TNumber` | `waitlist.grid.gutter` | `16` |
| 95 | `TNumber` | `waitlist.grid.gap` | `8` |


---

## 8. Problems

Judged against the platform rules in `amber-v2/docs/00-platform-context.md` (Sept 2026) and ordinary code health. The live-selling specifics are in §8.10.

### 8.1 Violations of the Tile platform contract

| # | Rule (00-platform-context.md) | Current app | Evidence |
|---|---|---|---|
| P1 | **Screens are plain JSX of tiles; no lists or maps that render tiles** | Screens are logic-heavy controllers that render tiles inside FlatLists and `.map()`s. This cannot be AST-edited. The largest are Live (890), Cart (846), Replay (537), Product (446), Cohost (423) and Home (389) | Account:257 `ACCOUNT_LINKS.map(→AccountRow01)`; Order:182 `order.items.map(→OrderLineRow01)`; Cart FlatList of CartLineRow01 (Cart:695-780); Home/Collection/Search/Favorites render ProductCard01 through ProductGrid01 |
| P2 | **Every tile usage carries an `llPath`; PM props live under that instance id** | No `llPath` anywhere. Live Layer keys are **screen-scoped paths** (`home.grid.columns`, `cart.summary.checkoutLabel`), so two instances of one tile cannot differ. There are 271 separate `useLiveLayer` calls and no `useLL`/`useLLGroup` | §7.5-7.6 |
| P3 | **Tiles are never nested / never reference another tile** | **33 tile→tile imports** (grep). Examples: ProductGrid01→ProductCard01; ClipBuySheet01→VariantSelector01+ProductDescription01+PdpFooter01; CustomBidSheet01→AuctionInfo01; LiveOverlay01→VideoCartButton01; LiveShopSheet01→ProductGrid01; ReplayCard01→SectionHeader01; SettingsHeader01→HeaderIconButton01; AuctionWinCelebration01/GiveawayCelebration01→Confetti01. 17 tiles import helpers (`formatMoney`, `sizedImageUrl`) from **ProductCard01**, so it is really a shared util module | `grep -rn "from \"../" src/components/modules` |
| P4 | **Tiles get everything as props; nothing hardcoded** | Most tiles carry a `DEFAULTS` object of copy and sizes, plus hardcoded English (e.g. NotificationOptIn01, ForceUpdate01, all auction/giveaway tiles, LiveBanner01 "We are live now!"). 11 tiles call SDK hooks directly (allowed). Several tiles call **services / network** directly: CommentList01 → `commentLinks`/`commentLinkCards` (raw Storefront GraphQL), LiveBottomBar01 → `viewerName`, AuctionWins01 → `useAuctionWins` | §3, §4 |
| P5 | **Taxonomy: the app uses exactly one file, and files are never merged across tiers** | `useLiveLayer` walks `[c1/c2] → c1 → ""` and returns the first tier with the key, which is cross-tier merging. `useCats()` is hardcoded `["",""]` | LiveLayerProvider.tsx:145-170; providers/index.ts:34-36 |
| P6 | **One `env` for Live Layer and OTA; store builds are `prod`** | The production binary reads Live Layer env **`dev`** from **`cdn-demo.tile.dev`** (app.config.json:110-111), while its OTA channel is `production` (Info.plist:38-39). The two are not linked | App.tsx:71-75 |
| P7 | **Manifest polled every 45 s in the foreground, checked on resume, ETag, saved to local storage** | One fetch at cold start with an 800 ms abort. No poll, no resume check (`resumeRefreshAfterMs` is ignored), no ETag, no persistence. A timeout means defaults for the whole session. Blobs are fetched *during render* with no dedupe (one fetch per call site) | LiveLayerProvider.tsx:61-82,152-162 |
| P8 | **Values checked against their `T*` type; invalid → code default** | Values are cast `as T` with no validation. An empty `home.tabs.items` crashes Home (Home:147-155). A token string in a `TColor` is passed straight to RN | §7.4 |
| P9 | **Theme: a Live Layer brand-theme key merges over code tokens; values can be token refs or hex** | The theme is compiled in (themeConstants.tsx). There is no Live Layer theme key and no token-ref resolution. **8 tokens that tiles request do not exist** (`sheetDark`, `onDarkBorder`, `onDarkFill`, `onDarkLine`, `onDarkHandle`, `onDarkMuted`, `viewerPill`, `replay`), so Live, Replay and DemoLive backgrounds and several pills are `undefined`. `BRAND_COLORS` captures light values at module load, so the header ignores dark mode | Live:216, Replay:91, DemoLiveScreen:64, ReplayCard01:75-76, LiveSaleCard01:65, ClipPage01:207, ClipCommentsSheet01:89-94, AuctionBidBar01:89; brandChrome.tsx:35-81 |
| P10 | **The Live Layer schema lists every PM-editable prop (from tile `meta.json`)** | The schema has **1** field; 270 keys in code are undeclared | live-layer.schema.json |
| P11 | **The Live Layer is not for navigation or app structure** | `home.tabs.items` (the whole Home tab strip) and `shop.menu.items` (the whole Shop tree) are Live Layer lists. Decide whether these count as "structure" | Home:129, Shop:41 |
| P12 | **Every tile renders on web (preview)** | The Checkout WebView and RewardsBubble WebView are native-only (react-native-webview has no web). Zego is shimmed, so Live shows "Live shopping is only available in the app." SecureStore is in-memory on web, so the OAuth sign-in cannot complete | metro.config.js:18-26; LiveSessionProvider.tsx:205-208 |
| P13 | **Use the `@tiledev/*` SDKs** (16 packages) | The app hand-rolls work those SDKs cover: cart sync (`cartAssist.ts` 407 + `useCartAssist.ts`) vs `sdk-apptile-cart-sync`; the whole live stack (≈5k lines: `liveStreamService` 1087, `LiveSessionProvider` 1059, `liveSessionReducer` 655 …) vs `sdk-apptile-live-selling(-native)`; BuildInfo vs `tile-debug`; no fonts vs `tile-fonts`. `live-shopify-ui-kit`, `tile-updater` and `tile-cli` are not used. Three raw Storefront GraphQL calls bypass `sdk-shopify` (auctionCheckout.ts:57, cartLinePlans.ts:82, commentLinkCards.ts:108) | package.json |
| P14 | **Only the Tile app id changes (→ `bdc8ad97c604cc666f6e4a38`)** | One 24-hex id is used for **four** things: `tileAppId` (OTA), `liveLayerAppId`, `engineAppId` (Apptile engine; keys the Product Groups CDN) and tile.json. The rebuild must change only the Tile ones (OTA and Live Layer), **not** `engineAppId` or `apptileAppId` (the UUID used by events-api and cart hold). The consistency guard is commented out | app.config.json:31-37; app.config.js:31-37 |
| P15 | "Sentry stays the same" | **There is no Sentry in the current app.** Crash reporting today is console only (plus LogRocket console capture). So the rebuild adds Sentry new; it is not a port | src/core/utils/log.ts:8-10 |

### 8.2 Functional bugs to NOT port (and parity traps to decide on)

Severity is my assessment. **"Parity trap"** means production behaves this way today, so fixing it changes what users see. Each one needs a product call.

| # | Sev | Bug | Where |
|---|---|---|---|
| B1 | High | The Notifications **OFF** toggle only writes AsyncStorage. OneSignal is never opted out, so pushes keep coming | Notifications:65,133-143; usePreferences.ts:78-81 |
| B2 | High | Granting push from the Notifications screen doesn't mount/register OneSignal until the next launch | Notifications:90-96; PushOptInProvider.tsx:63,151 |
| B3 | High | NotificationHistory **refetches in a loop while focused**: the focus-effect deps include `isLoading`, and requests go out with `no-cache` | NotificationHistory:77-81; useNotificationHistory.ts:50-72 |
| B4 | High | An auction-wins checkout calls `recordCheckedOut(cart?.id)` on the shopper's **browsing** cart, marking it spent. The next Cart Assist sync resets it ("That cart was already checked out…") | Checkout:162; cartAssist.ts:357-361 |
| B5 | High | Cart Hold **vetoes are ignored** in the Clips buy sheet and Waitlist pre-authorise. The sheet closes or shows "Success!" even when nothing was added | Clips:164-177; Waitlist:131-143 |
| B6 | Med | Toast map covers 4 of 15 SDK events. There is **no feedback** on `cart:limitExceeded`, `cart:outOfStock` or `cart:remove`, and this breaks `tsc` | App.tsx:42-49 |
| B7 | Med | PDP price row and sheet always show `priceRange.min`, **never the selected variant's price**. Low stock uses product `totalInventory`, not the variant's | Product:203-206,357,380 |
| B8 | Med | PDP waitlist CTA gets `waitlistLabel={ui.addToCartLabel}` (wrong Live Layer key). Auctioned products render a dead waitlist button | Product:351-352 |
| B9 | Med | Any **$0 cart line is treated as a giveaway prize**, e.g. after a 100% discount | Cart:471 |
| B10 | Med | Store-credit panel is never shown on the auction tab (null is passed as `creditSlot`) | Cart:428,676 |
| B11 | Med | `useCartAssist()` (the app-wide sign-in/foreground/cart-id trigger) is **never mounted**. Only the Home and Cart focus hooks run | useCartAssist.ts:62-86 |
| B12 | Med | Waitlist → PDP passes `playVideo: true`, but PDP checks `=== "1"`, so video never auto-plays | Waitlist:122; Product:66 |
| B13 | Med | Waitlist: a network error shows the *empty* state, and every focus flashes a full spinner | useWaitlistFeed.ts:58; Waitlist:145-164 |
| B14 | Med | Favorites spins forever when every saved product is unpublished (because of `wishlistKeepDeleted`) | Favorites:67 |
| B15 | Med | `search` analytics event reports the previous term's `totalCount` | Search:69-74 |
| B16 | Med | Push identity is often dropped at launch (`syncPushIdentity` runs before `onesignal.init` is ready). The `shopifyCustomerId` tag and the OneSignal `store` tag are never written | useAccount.ts:55-98; pushIdentity.ts:52-53; events.ts:110-112 |
| B17 | Med | ThemeProvider and I18nProvider **render `null` until AsyncStorage resolves**, with no `.catch`. A storage failure means a blank app | ThemeProvider/index.tsx:93-102,148; I18nProvider.tsx:89 |
| B18 | Med | Order detail signed-out shows an error+Retry instead of a sign-in prompt. `discount` and `totalSavings` are the same number, shown twice | useOrders.ts:77-82; orders.ts:463,465 |
| B19 | Low | StoreCredit spinner blanks the card on every focus for zero-balance customers | StoreCredit:159 |
| B20 | Low | Unmatched deep links are silently ignored (NotFound has no `'*'` path) | AppNavigator.tsx:150 |
| B21 | Low | Notification targets keep the query string in the handle (`products/foo?variant=1` → handle `foo?variant=1`) | notificationHistory.ts:53-72 |
| B22 | Low | Rewards bubble uses the **myshopify** domain; the Account "WIN A CAR!" row uses the public domain (`BRAND.rewardsUrl`). The comments contradict both | Home:45-52; accountLinks.ts:66-70 |
| B23 | Low | PDP/Clips share links fall back to the myshopify domain, while Live/Replay use the public domain (`share.ts`) | Product:272; Clips:137-146; share.ts:28-50 |
| B24 | Low | `DarkSurfaceStatusBar` may stay mounted after leaving the Clips tab, because tabs are not unmounted. Verify on a device | Clips:212 |
| B25 | Low | Denied users may get OneSignal's "open Settings" prompt about every 7 days (`requestPermission(true)`). Verify | PushOptInProvider.tsx:84-86; sdk-tile-notification provider.native.js |
| B26 | Low | A notification tap may be handled twice: SDK `onDeeplink`→`Linking.openURL`, plus OneSignal's own launchURL handling (no `OneSignal_suppress_launch_urls`). Verify | TileNotificationProvider.tsx:36-38 |
| B27 | Low | ATT is never requested (`ensureTrackingPermission` is a stub). `NSUserTrackingUsageDescription` is missing, although comments claim otherwise | trackingPermission.ts:9-30 |
| B28 | Low | Checkout WebView has no `onError`/`onHttpError`, so a network failure leaves a blank page. Android back pops the screen instead of going back in the WebView | Checkout:242-251 |
| B29 | Low | OrderConfirmed "latest order" may show the previous order number if Shopify has not indexed the new one yet | OrderConfirmed:60-69 |
| B30 | Low | Collection/Home `useCollectionFeed` double-fetches after a tab/handle change once paginated | useCollectionFeed.ts:52-95 |
| B31 | Low | `preferencesReady` is never awaited, although the comment says App awaits it. The first frames can render with the default font-scaling preference. The shared Text re-reads the preference on every render | usePreferences.ts:71-76; ui/Text.tsx:19 |

### 8.3 Dead code, unreachable routes, and unused dependencies

**Empty files (54, all 0 bytes):**
- 25 tile folders whose `index.tsx` is empty: AddToCartButton, BlogList01, CartBottomBar02, CartProductListWithOrderNote01, CategoryDiscount, CollectionsGrid02, ContactUs01, EmptyWishlist01, HorizontalThinProductCarousel, ImageWithBottomCaption, ImageWithTextOverlay, Login02, MyOrders01, PLPFilterSort01, PageNavigation01, ProductDescriptionAccordion01, ProductImageSlider01, ProductRail, ProductTitleWithoutVariant, RecommendedProductsCarousel01, Register02, TextBanner01, VideoBanner02, Wishlist01, WishlistButton.
- 21 empty `parity.json` files in those folders.
- `src/core/interfaces/{analytics,api,index,storage}.ts`, `src/core/services/index.ts`, `src/core/utils/{index,html,money}.ts`. `src/core/index.ts` re-exports these empty barrels.

**Unreachable routes:**
- Stubs rendering `StubScreen` with no inbound navigation and no deep link: `Register`, `Wishlist`, `CollectionsList`, `Menu`, `AboutUs`, `ContactUs` (AppNavigator.tsx:109-118).
- `NotFound` also has no inbound path (AppNavigator.tsx:150).
- `Cohost` and `BuildInfo` are deep-link only, by design.
- `DemoLiveScreen` is gated by `DEMO_LIVE.enabled = false` (src/demo-live/config.ts:11).

**Unused code:**
- `SHOPIFY_ALERTS` (src/config/alerts.ts).
- i18n is mounted, but `useI18n` has 0 callers (27 keys; `features.locales` is unused).
- `ui/Button`, `ui/Input`: 0 consumers.
- `setTheme`/`toggleTheme`: 0 callers, so dark mode is unreachable while `features.darkMode: true`.
- `THEME_STORAGE_KEY`; `STORAGE_KEYS.{ONBOARDING_COMPLETE, CART_ID, CUSTOMER_ACCESS_TOKEN, CUSTOMER_TOKEN_EXPIRES_AT}`; `ERROR_MESSAGES`, `API_TIMEOUT`, `DEBOUNCE_DELAY`, `pageParam()` (src/config/constants.ts, app.ts:109).
- `tileCredit.*` config (no runtime reader); `liveSelling.enabled` (never checked at runtime).
- Clip comments (`COMMENTS_ENABLED=false`, Clips:57). `ClipCommentsSheet01` is unreachable.
- `src/data/clips/sistersInStyle.json` (another brand's CommentSold reel, keyed to slug `sistersinstyle`) plus `SEEDED_LIKES` from another store (useClipsFeed.ts:28-39).
- `app.json` (ignored by app.config.js).

**Analytics events defined but never fired:** `selectProduct`, `streamAddToCart`, `streamCheckout`, `streamPurchase` (and `streamItemParams`), `apptile_notification_open`, `apptile_notification_foreground`, `backInStockSubscription`, `cartHoldWaitlistSubscription` (events.ts:36,61-63,66-67,79-80). The back-in-stock automations therefore never trigger.

**Unused direct dependencies** (0 imports):
- `react-native-worklets-core` and `@react-native-masked-view/masked-view`. **Both are native modules in the fingerprint.**
- `@react-navigation/elements`, `expo-system-ui`, `@segment/sovran-react-native` (peer), `@hot-updater/core`, `expo-web-browser` (peer of auth-session).

**ESLint:**
- 33 `no-unused-vars` (mostly an unused `TextStyle` import in 16 tiles).
- `src/theme/auctionStars.ts` fails to parse ("Maximum call stack size exceeded"), which also breaks `import/namespace` for AuctionWinCelebration01.
- Other unused locals: `LIVE_CAPABILITIES` (Live:30), `LiveShopBar01` (Replay:52), `centsToMoney` (Account:18), `error` (NotificationHistory:29).

### 8.4 Stale or contradictory comments (they will mislead rebuild agents)

- App.tsx:111-113 and :200, appConfigFile.ts:312-313 say Cart Hold is disabled. **It is enabled** (app.config.json:57).
- App.tsx:136 mentions a store-credit provider above the navigator. None exists.
- App.tsx:212-214 claims app.config.js enforces the tile.json/appId match. That check is commented out (app.config.js:31-37).
- app.config.js:4 says there is no app.json (there is). app.config.js:16 says "No OneSignal plugin yet".
- app.config.json:8-11 `$comment` says "MINUS live selling … no Zego engine, no replays", yet the app has all of it.
- AnalyticsProvider.tsx:70-72 and constants.ts:78 say the Segment key is blank. **It is set.**
- AppNavigator.tsx:4 says deep links auto-derive (they don't); :84 says account screens need sign-in (nothing enforces this); :116 says AboutUs/ContactUs are "linked from Account" (they aren't).
- brandChrome.tsx:128-129 says Home has no bell (it does). systemBars.tsx:15-16 says dark mode is picked on Accessibility (no such control).
- LiveLayerProvider.tsx:1-2 promises a resume refresh (not implemented).
- trackingPermission.ts:9-19 claims ATT fires at launch and that Info.plist has the string (neither is true).
- Home:49-50 says `BRAND.rewardsUrl` is blank (it is set).
- usePreferences.ts:71-76 says App awaits `preferencesReady` (it doesn't).
- NotFound:12-14 says there is no linking config.
- SettingsHeader01/ShopMenuList01 header comments are stale.

### 8.5 Oversized files (> 300 lines)

| Lines | File |
|---|---|
| 1087 | src/core/services/liveStreamService.ts |
| 1059 | src/core/providers/LiveSessionProvider.tsx |
| 912 | src/theme/auctionStars.ts (base64 image data) |
| 890 | src/screens/Live/index.tsx |
| 846 | src/screens/Cart/index.tsx |
| 761 | src/theme/auctionFlare.ts (base64) |
| 666 | src/theme/auctionCrown.ts (base64) |
| 658 | src/components/modules/LiveOverlay01/index.tsx |
| 655 | src/core/services/liveSessionReducer.ts |
| 591 | src/theme/auctionFlame.ts (base64) |
| 550 | src/components/modules/ProductMediaSlider01/index.tsx |
| 537 | src/screens/Replay/index.tsx |
| 472 | src/core/services/orders.ts |
| 469 | src/components/modules/GiveawayCelebration01/index.tsx |
| 468 | src/components/modules/CartLineRow01/index.tsx |
| 446 | src/screens/Product/index.tsx |
| 423 | src/screens/Cohost/index.tsx |
| 420 | src/components/modules/CommentList01/index.tsx |
| 411 | src/config/appConfigFile.ts |
| 407 | src/core/services/cartAssist.ts |
| 399 | src/core/services/liveStreams.ts |
| 396 | src/components/modules/ClipPage01/index.tsx |
| 389 | src/screens/Home/index.tsx |
| 373 | src/components/modules/CustomBidSheet01/index.tsx |
| 363 | src/components/modules/ProductCard01/index.tsx |
| 358 | src/core/services/liveTypes.ts |
| 335 | src/components/modules/CartSummaryBar01/index.tsx |
| 332 | src/screens/Account/index.tsx |
| 330 | src/demo-live/DemoLiveProvider.tsx |
| 327 | modules/live-pip/ios/LivePipController.swift |
| 322 | src/components/modules/BiddingWarBanner01/index.tsx |
| 319 | src/components/modules/AuctionBidBar01/index.tsx |
| 317 | src/components/modules/FilterSheet01/index.tsx |
| 313 | src/components/modules/AuctionWins01/index.tsx |
| 311 | src/core/services/replays.ts |
| 310 | src/components/modules/ClipBuySheet01/index.tsx |
| 310 | modules/live-pip/android/src/main/java/expo/modules/livepip/LivePipModule.kt |
| 309 | src/screens/Search/index.tsx |
| 306 | src/screens/Clips/index.tsx |
| 303 | src/core/analytics/AnalyticsBridge.tsx |

That is 40 files. Much of the line count is very long explanatory comments, often longer than the code.

### 8.6 Hardcoded values that should be Live Layer or theme

- **About 117 raw colour literals** outside the theme file (hex/rgba). The most are in ClipPage01 (9), brandChrome (7), LiveSaleCard01 (7), CommentList01 (7), AuctionWinCelebration01 (7), ErrorBoundaryProvider (6, off-brand iOS blue `#007AFF`), GiveawayCelebration01 (6), ClipCommentsSheet01 (6), ToastProvider (5: `#1F2937`, `#B42318`), PipBubbleFrame (5). Also the live red `#f0323c` and banner gradient `#c8202b→#e8555f`.
- **No spacing, radius or typography scale in use.** `const REM = 14` is redeclared in most tiles, and sizes are `REM*n`. Theme typography is read only in Search, StubScreen and some TextInputs. The system font is used everywhere; the brand serif (Cardo) is not wired (themeConstants.tsx:180-209).
- **Copy with no Live Layer key:**
  - The whole of Live, Cohost, the auction and giveaway tiles, NotificationOptIn01, ForceUpdate01, ErrorBoundary, the toasts, LiveBanner01 and RewardsBubble01.
  - TabBar labels and icons (TabBar.tsx:19-25).
  - PDP auction copy (Product:306,349-350).
  - "No more stock available" (Product:245).
  - Account "App Ver:" / "Ref Number:" and the link labels (accountLinks.ts:37-71).
  - The referral message "10% off" (accountLinks.ts:97).
- **Magic numbers:**
  - `LOW_STOCK_THRESHOLD=10` (variants.ts:51)
  - Page size 10 (useCollectionFeed.ts:14)
  - Replays first 20 with no pagination (replays.ts)
  - Orders 25 with no pagination (orders.ts)
  - Live streams poll 60 s (useLiveStreams.ts:19)
  - Toast 2200 ms at bottom 96 (not safe-area aware)
  - `DEBOUNCE_MS=350` (Search:32)
  - `SPENT_LIMIT=5`, Cart Assist 8 s timeout
  - Push ask delay 1200 ms, snooze 7 days
  - `CART_SOURCE_NAME` (constants.ts:97): must stay identical to keep app-only discounts working.
- **URLs in code:**
  - Replay captions CDN (replays.ts:249)
  - Rewards URL derived from the myshopify host (Home:52)
  - Share fallback `https://ambermarieandcompany.com` (share.ts:21)
  - OTA api `https://ota.tile.dev` (App.tsx:221)
  - Reactions CDN pointing at **another Apptile app's namespace** (liveReactions.ts:7-11)

### 8.7 Type holes

- `tsc --noEmit` has **2 errors**: App.tsx:42 (non-exhaustive `Record<ShopifyEventType,…>`) and tile-push.config.ts:13 (`enableHermes` not in `ExpoPluginConfig`).
- **66 `any` occurrences.**
  - The most common is `useNavigation<any>()` / `useRoute<any>()` in every screen, because there is no typed `RootStackParamList`.
  - `navigationRef = createNavigationContainerRef<any>()` (navigationRef.ts:18) and `(navigationRef.navigate as any)` (:26).
  - liveStreamService.ts has 14, mostly Zego callback payloads.
  - `GetThemeValue = (path) => any` (ThemeProvider/index.tsx:57), so every theme read is untyped. This is why the 8 missing tokens compile.
  - `ui.titleTypography as any` (Product:301), `ui.filterIcon as any` (Home:313, Collection:188, Search:234), `height as any` (ClipBuySheet01:146, ClipCommentsSheet01:126), `ui.icon as never` (OrderConfirmed).
- Every `useLiveLayer` return is an unchecked cast.
- `APP_CONFIG_FILE` is `raw as unknown as AppConfigFile` (appConfigFile.ts:258), with no schema validation beyond `requiredKeys`.
- 17 `eslint-disable react-hooks/exhaustive-deps`: LiveSessionProvider ×3, useCartAssist ×3, Cart ×2, useCommentLinkCards ×2, and 7 others.

### 8.8 Tests

**Zero.** No `*.test.*`, `*.spec.*` or `__tests__` exist, although `jest`/`jest-expo` are configured (package.json:12-16). There are no Maestro flows and no e2e.

### 8.9 Other anti-patterns worth not repeating

- **Comment-driven code.** Files are dominated by long narrative comments (ticket ids DEL-23xx/24xx, "the source app", "the engine"). Many of them are now false (§8.4).
- **Two Shopify transports.** The SDK plus raw `fetch` GraphQL, with the token read in 3 extra places.
- **Module-level singleton stores** (`useAccount`, `useWaitlist`, `usePreferences`, `useNotificationHistory`, `useReplays`, `useLiveStreams`, Cart Assist vars) with no reset between sessions or tests.
- **Double fetch on mount + focus** in Order, OrderHistory, Waitlist, and Cart (the wins ledger).
- **Several ToastHosts** (root + 3 sheets). The toast is not safe-area aware and not announced to screen readers.
- **Accessibility gaps.** There is no reduce-motion support, although there are many animations (confetti, celebrations, floating reactions). No `maxFontSizeMultiplier`. Modals lack `accessibilityViewIsModal`. The dynamic-font toggle needs an app restart and doesn't cover TextInputs.
- **Assets inlined as base64 in TS.** About 2.9k lines in `src/theme/auction*.ts` plus `wordmark.ts`, done to satisfy the web preview's loader. One of these files breaks ESLint.
- **Brand wordmark is a data-URI PNG.** It should be a real asset.

### 8.10 Live-selling specific problems

From a line-by-line read of the live stack. These are labelled L1-L22 to keep them apart from B1-B31 above.

**L1 (high). `actions` identity is not stable.**
- `enterGiveaway` depends on `[stream, state.giveawayStoreProductId, customerId, viewerName]` (LiveSessionProvider.tsx:927-946) and is included in the `actions` memo (983, 1007).
- `stream` is a fresh object on every 30 s `useStreamInfo` poll, so `actions` changes every 30 s. This is the DEL-2354 regression the comment at 870-879 says was fixed.
- Consequences:
  - (a) `LiveVideoTarget`'s `claim` effect (LiveVideoSurface.tsx:47-57) re-runs a **forced** `bindVideoView`, a real restart of `startPlayingStream`, every 30 s on the card, the full screen or the bubble.
  - (b) **Cohost**: the unmount cleanup `useEffect(() => () => actions.leaveGuest(), [actions])` (Cohost:137-141) fires on every `actions` change. This logs the guest out of Zego and REST-leaves the slot about 30 s into a stint.
  - (c) Cohost's `[guest.mutedByHost, actions]` effect (154-157) calls `setGuestMicMuted(false)` again, undoing a guest's own mute.

**L2 (high). Replays are only ever read from the first 20 items.**
- `useReplays` fetches `fetchReplays()` with limit 20 and offset 0 once, with no paging (useReplays.ts:22; replays.ts:167).
- Replay and ReplayPipProvider look the recording up in that list.
- A push or deep link that `resolveLiveTarget` maps to an older `feedId` shows "This show has gone", even though the recording exists.

**L3 (high). Late joiners cannot bid over Zego.**
- `moderatorId` is set only by `START_BIDDING`. `bidInfo` opens the round without it.
- `sendBid` returns early when there is no moderator (liveStreamService.ts:1025).
- A viewer who joined after the round opened sees the bid bar, and their slide sends only the REST ledger call, so the bid never enters the round.
- The REST `recordBid` also fires for bids the host may refuse.

**L4 (medium). React Navigation v7 `navigate` pushes duplicate screens.**
- `StackRouter` NAVIGATE pushes a new route unless the target is the focused one (node_modules/@react-navigation/routers/src/StackRouter.tsx:385-396).
- So bubble expand, the `onPipRestore` navigation and `openCart` or comment-link followed by a bubble tap all **push a second Live or Replay instance** over Cart or Product, while the original stays mounted underneath.
- Effects:
  - duplicate `viewStream` events
  - duplicate `incrementReplayViews`
  - the stack grows with every round trip
  - on Replay, a risk of two `VideoView`s on one player, which breaks the "one-surface" rule

**L5 (medium). `viewStream` fires again on every PiP round trip.**
The ref is per component instance (Live:289-300), and `enterPip()` does `goBack()`, which unmounts the screen. The comment claims the opposite.

**L6 (medium). The typed name may not reach the first comment.**
`saveNameAndSend` awaits `chooseViewerName` and then sends immediately (Live:389-397). The service name override is only applied in a later effect (LiveSessionProvider.tsx:179-181), so the first comment is likely published under the join-time name ("Anonymous"). That is the case the code says it fixes.

**L7 (medium). Replay screen state resets after a PiP round trip.**
- The remounted screen starts with `durationMs=0` (only set on `sourceLoad`, which does not fire again for the same source), `isPlaying=false` and `muted=false`, while the provider's player keeps running (Replay:128-131, 147).
- Result: the scrubber shows 0:00 total with the knob stuck at 0, the play/pause icon is wrong, keep-awake is off, and the mute icon can disagree with `player.muted`.

**L8 (medium). Theme tokens that do not exist in THEME** (themeConstants.tsx). `getThemeValue` returns `undefined` for:
- `colors.sheetDark`: root background of Live, Replay and DemoLive (Live:216, Replay:91). It exists only in `BRAND_COLORS` (brandChrome.tsx:66).
- `colors.replay`: ReplayCard01 pill ink (75).
- `colors.viewerPill`: ReplayCard01 and LiveSaleCard01 viewer pill background (76, 65).
- `colors.onDarkBorder`: AuctionBidBar01 border (89). RN draws it black.
- The current production rendering is therefore "undefined". To match it, the rebuild must match what renders, not the intended token.

**L9 (low/medium). Replay `errorTitle` is unreachable.** `useReplaySession` never returns `error`. There is also no buffering state.

**L10 (low). Back arrow on "ended" arms PiP.**
- On a screen with no stream (settled ended), back calls `enterPip`, which sets pipMode 'inapp'.
- The PiP close effect only reacts to session `ended` or `error`, and the session status here is `loading`.
- So the bubble stays invisible but armed, `LivePip.setArmed(true)` fires, and on iOS a controller is built with no stream.

**L11 (low). Checkout from Live does not enter PiP.** AddToCartSheet → `openCheckout` → Checkout does not call `enterPip` (Live:870-879), unlike the cart and link paths. Stream audio keeps playing with no visible control.

**L12 (medium). Cohost host tile never binds on the deep-link path.**
The host tile's `onLayout` calls `bindGuestHostView` before `this.guest` is set, because join awaits permissions and REST first (Cohost:128-130, 307-312; liveStreamService.ts:857-860). There is no retry, so the host tile stays black. The typed-code path works because it mounts after the join.

**L13 (low). Cohost has no keep-awake.** It also ignores the `slot` param. The guest credentials' `appId` is unused.

**L14 (low). `'ongoing'` is used as a stream id.**
Home, the PiP bubble and restore navigate with `streamId:'ongoing'`, and the Live screen then calls `stream-info/ongoing`. That wastes a request and produces a captureError each time. The same happens with 'demo-live'.

**L15 (low). Link-card failures are cached as null.** `commentLinkCards` caches a transient network failure as a permanent null for the whole process (resolveCommentLinkCard: `.catch` → null → `.then` caches) (commentLinkCards.ts:238-245).

**L16 (low). `playerQualityUpdate` can be double-subscribed.** It is missing from the `off()` pre-clear list (liveStreamService.ts:182-191), so it is attached twice when an engine is adopted.

**L17 (low). Only the first live stream is ever joined.** With two streams live at once, a link to the second shows the first (LiveSessionProvider.tsx:1052-1055).

**L18 (low). Double fetch on mount.** `useAuctionBidGate` and `useAuctionWins` call `useEffect(load)` and `useFocusEffect(load)`, so both fetch twice on mount (useAuctionBidGate.ts:156-157; useAuctionWins.ts:116-124).

**L19 (low). `cartAnnouncement` has no UI** (reducer 568), although Live:421 says it drives everyone's "X added to cart" card. Comment `source` (HOST, MODERATOR) has no styling. The `variantLabel` and `productImage` of sold announcements are unused.

**L20 (low). `liveSelling.enabled` is not honoured at runtime.** Streams, replays, flags and the Zego provider all run regardless.

**L21 (low). Android devices without PiP report an error each time.** `setArmed(true)` emits `onPipError` every time the bubble opens, which goes to captureError.

**L22 (low). The countdown ring is driven through setState.** `FinalCountdown01` re-renders on every animation frame during the last seconds of a round (by design, but costly).

**Dead code**
- `VideoBanner02` (0 bytes)
- `LiveShopBar01` (unused, and imported by Replay)
- `isNativeVideoSupported`
- `hasCommentLink`
- `LivePip.start` / `stop`
- `liveStreamService.destroy`
- `streamItemParams` and the three `stream*` events
- the reducer's `mutedDeviceIds`
- company flags `cohost` and `shadowComments`
- `IDLE`-only replay actions
- unused imports in Live (Platform, Share, LIVE_CAPABILITIES), Replay (Platform, Share, LiveShopBar01) and DemoLiveScreen (Platform, Share)
- the dangling comment at Replay:63
- `// force-retranspile` at GiveawayCelebration01:127
- a stale "TEMP DIAGNOSTIC" comment on a call that still runs (liveStreamService.ts:146)
- a stale reference to `docs/LIVE_SELLING.md` (liveGuest.ts:7; `docs/` does not exist)
- stale demo paths (§3.21)
- inaccurate doc comments: ReplayPipProvider says "no requests" but its `useReplays` fetches the list at launch (66, 74); FloatingReactions says `reactionStyle` comes from company `defaultReactions` (206-209) but it comes from the stream's `meta.reactionType`; the PipBubbleFrame expand hint is not in the "opposite corner" (278-289)

**`any` usage**
- `useNavigation<any>` / `useRoute<any>` in every screen.
- liveStreamService.ts:193, 204, 235, 242, 248, 256, 263, 300, 399, 453, 465, 481, 493, 553.
- livePolls.ts:62, 86, 118.
- NativeVideoView.tsx:27.
- ClipBuySheet01.tsx:146.
- `navigateOutsideTree` casts to any (navigationRef.ts:26).


---

## Appendix A — Tile (module) catalogue

There are 69 non-empty tiles in `src/components/modules`, plus 25 empty placeholder folders (§8.3). "Used by" is computed from imports: screens by name, tiles by tile name, `live/` = `src/components/live`, `demo/` = `src/demo-live`. Props lines point at the `interface/type …Props` declarations.

| Tile | Lines | Props at `src/components/modules/<Tile>/index.tsx:` | Exports | Used by | What it is |
|---|---|---|---|---|---|
| AccountRow01 | 128 | 20,100 | AccountRow01, AccountSection01 | Account | Settings row (icon, label, optional chip, chevron) and section heading |
| AddToCartSheet01 | 220 | 36 | AddToCartSheet01 | demo/DemoLiveScreen.tsx; Live; Product; Replay; Waitlist | "Success!" post-add bottom sheet: line preview plus Proceed to Checkout / Continue Shopping |
| AnnouncementBar01 | 90 | 17 | AnnouncementBar01 | Home | Full-width brand message strip (Home) |
| AuctionBidBar01 | 319 | 41 | AuctionBidBar01 | Live | Slide-to-bid track plus Custom button; flame sweep when leading |
| AuctionInfo01 | 258 | 46 | AuctionInfo01 | CustomBidSheet01; Live | Highest bid plus countdown timer chip; bidding-war extension animation |
| AuctionLeaderChip01 | 91 | 22 | AuctionLeaderChip01 | Live | "{name} is winning!" chip under the product card |
| AuctionLotsSheet01 | 260 | 41 | AuctionLotsSheet01 | Live | Auction lots list sheet (live / closed / upcoming) |
| AuctionTermsSheet01 | 198 | 31 | AuctionTermsSheet01 | Live | Bidding rules / terms acceptance sheet |
| AuctionWinCelebration01 | 267 | 50 | AuctionWinCelebration01 | Live | Winner disc, crown, starburst and confetti celebration |
| AuctionWins01 | 313 | 35 | AuctionWins01 | Cart | "Items You Won" ledger with a checkout footer (Cart auction tab) |
| BidVariantSheet01 | 186 | 31 | BidVariantSheet01 | Live | Choose a variant before bidding |
| BiddingBlockedSheet01 | 153 | 25 | BiddingBlockedSheet01 | Live | Blocked by unpaid previous-auction wins |
| BiddingWarBanner01 | 322 | 65 | BiddingWarBanner01 | Live | "BIDDING WAR / STARTS NOW!" gavel and flare animation |
| CartLineRow01 | 468 | 76 | CartLineRow01 | Cart | Cart line: thumbnail, title, variant, price, stepper, bin, hold and pre-order labels |
| CartOrderNote01 | 240 | 31 | CartOrderNote01 | Cart | Collapsible order-note editor card |
| CartStoreCredit01 | 92 | 25 | CartStoreCredit01 | Cart | Read-only store credit panel |
| CartSummaryBar01 | 335 | 39,229 | CartSummaryBar01, CartEmpty01 | Cart; StoreCredit | Subtotal / discount / total plus the Checkout button; `CartEmpty01` icon+message+CTA |
| ClipBuySheet01 | 310 | 40 | ClipBuySheet01 | demo/DemoLiveScreen.tsx; Clips; Live; Replay | Half-height compact PDP sheet (variants, description, add to cart / waitlist) |
| ClipCommentsSheet01 | 214 | 35 | initials, ClipCommentsSheet01 | Clips | Dark comments sheet for clips (disabled) |
| ClipPage01 | 396 | 122 | formatCompactCount, ClipPage01 | LiveSaleCard01; ReplayCard01; Clips | Full-screen clip page: video, right rail (mute/like/share), product bar |
| CommentAsSheet01 | 177 | 28 | CommentAsSheet01 | Live | "Commenting As:" display-name sheet |
| CommentList01 | 420 | 48,293,330 | CommentList01, HideCommentsToggle01, SoldChips01 | demo/DemoLiveScreen.tsx; Live; Replay | Live comment pane with link cards; `HideCommentsToggle01`; `SoldChips01` |
| Confetti01 | 212 | 59 | Confetti01 | AuctionWinCelebration01; GiveawayCelebration01 | 80-piece confetti burst |
| ConfirmDialog01 | 175 | 24 | ConfirmDialog01 | Account; Cart | Centred confirm modal (icon, title, message, two buttons) |
| CustomBidSheet01 | 373 | 36 | CustomBidSheet01 | Live | Custom bid entry with chips and a win-chance verdict |
| EmptyState01 | 150 | 27 | EmptyState01 | Favorites; NotificationHistory; OrderHistory; Replay; Search; Waitlist | Circle icon, title, message and CTA block |
| FilterSheet01 | 317 | 63 | toProductFilters, findInStockValue, chipFilters, FilterSheet01 | Collection; Home; Search | Facet filter bottom sheet (in-stock checkbox plus chip groups) |
| FinalCountdown01 | 216 | 43 | FinalCountdown01 | Live | Final 5-second SVG ring countdown |
| FloatingReactions01 | 257 | 73 | FloatingReactions01 | demo/DemoLiveScreen.tsx; Live | Floating emoji/image reaction particles |
| ForceUpdate01 | 186 | 57 | ForceUpdate01 | ForceUpdateHost.tsx | Blocking "Update required" modal |
| GiveawayCelebration01 | 469 | 57 | GiveawayCelebration01 | Live | Slot-machine winner roll plus confetti |
| GiveawayNudge01 | 121 | 22 | GiveawayNudge01 | Live | Left-edge "Giveaway N Entries" pill |
| GiveawaySheet01 | 250 | 35 | GiveawaySheet01 | Live | Giveaway lot card plus Enter Giveaway CTA |
| HeaderIconButton01 | 119 | 25 | HeaderIconButton01, HeaderSlot01 | SettingsHeader01; Account; Collection; StoreCredit; theme/brandChrome.tsx | 40px header icon button with badge; `HeaderSlot01` spacer |
| LiveBottomBar01 | 243 | 42 | LiveBottomBar01 (forwardRef), LiveComposerHandle | demo/DemoLiveScreen.tsx; Live; Replay | Shop pill, comment composer, reactions button (forwardRef `LiveComposerHandle`) |
| LiveOverlay01 | 658 | 52,174,272,309,374 | LiveHeader01, ActiveProductCard01, AuctionLotPlaceholder01, LiveStatusOverlay01, LiveOverlay01 | demo/DemoLiveScreen.tsx; Live; Replay | Live/replay overlay layout with slots; `LiveHeader01`, `ActiveProductCard01`, `AuctionLotPlaceholder01`, `LiveStatusOverlay01` |
| LivePoll01 | 272 | 31,75 | LivePollChip01, LivePollSheet01 | Live | `LivePollChip01` plus `LivePollSheet01` (vote / results) |
| LiveSaleCard01 | 213 | 37,116 | LiveSaleCard01, LiveBanner01 | Home | Home on-air card (2:3) plus the floating `LiveBanner01` |
| LiveShopSheet01 | 186 | 25,123 | LiveShopSheet01, LiveShopBar01 | demo/DemoLiveScreen.tsx; Live; Replay | "All Products" sheet (ProductGrid) with LIVE badge; `LiveShopBar01` (unused) |
| NotificationOptIn01 | 165 | 29 | NotificationOptIn01 | PushOptInProvider.tsx | Soft push opt-in modal ("Don't Miss Out") |
| NotificationRow01 | 135 | 45 | formatRelativeTime, NotificationRow01 | LiveSaleCard01; ReplayCard01; NotificationHistory | Notification history row; `formatRelativeTime` helper |
| OrderAddressCard01 | 121 | 20 | OrderAddressCard01 | Order | Contact / shipping / billing rows |
| OrderLineRow01 | 128 | 20 | OrderLineRow01 | Order | Order line with quantity badge |
| OrderRow01 | 120 | 20 | OrderRow01 | OrderHistory | Order history row |
| OrderStatusCard01 | 163 | 25,52 | OrderCard01, OrderStatusCard01 | Order | Status plus tracking card; `OrderCard01` surface |
| OrderTotals01 | 172 | 27 | OrderTotals01 | Order | Order money block (subtotal, discounts, shipping, tax, total, savings) |
| PdpFooter01 | 224 | 26,96,157 | AddToCartButton01, VariantOutOfStock01, PdpPriceRow01 | ClipBuySheet01; Product | `AddToCartButton01`, `VariantOutOfStock01`, `PdpPriceRow01` |
| PdpOverlayControls01 | 185 | 19 | PdpOverlayControls01 | Product | PDP floating back / favourite / cart buttons |
| PreferenceToggle01 | 94 | 16,71 | PreferenceToggle01, SettingsSection01 | Accessibility; BuildInfo; EditProfile; Notifications | Label plus Switch plus description; `SettingsSection01` heading |
| ProductCard01 | 363 | 89 | formatMoney, sizedImageUrl, hasDiscount, isAuctionBlocked, ProductCard01 | AddToCartSheet01; AuctionBidBar01; AuctionInfo01; AuctionLotsSheet01; AuctionWinCelebration01; AuctionWins01; CartLineRow01; ClipBuySheet01; ClipPage01; CustomBidSheet01; GiveawaySheet01; LiveOverlay01; OrderLineRow01; ProductGrid01; ProductMediaSlider01; ProductZoom01; WaitlistCard01; src/core/services/orders.ts; demo/DemoLiveScreen.tsx; Account; Cart; Live; Product; Replay; StoreCredit; Waitlist | Catalog product card; also exports `formatMoney`, `sizedImageUrl`, `hasDiscount`, `isAuctionBlocked` (used app-wide) |
| ProductDescription01 | 84 | 21 | ProductDescription01 | ClipBuySheet01; Product | Parsed rich description (bold spans, bullets) |
| ProductGrid01 | 138 | 26,54 | ProductGrid01 | LiveShopSheet01; Collection; Favorites; Home; Search | N-column paginating product FlatList |
| ProductMediaSlider01 | 550 | 46 | ProductMediaSlider01 | Product | Square image/video pager with dots, mute, play, zoom and fullscreen controls |
| ProductZoom01 | 284 | 80 | ProductZoom01 | Product | Fullscreen pinch/pan zoom viewer |
| ProfileField01 | 109 | 21 | ProfileField01 | EditProfile | Labelled input with an icon gutter |
| ReactionPicker01 | 59 | 11 | ReactionPicker01 | demo/DemoLiveScreen.tsx; Live | Vertical 4-emoji reaction tray |
| ReplayCard01 | 226 | 45,144 | ReplayCard01, ReplayRow01 | LiveSaleCard01; Home | 2:3 replay poster card; `ReplayRow01` rail with "Shop Live Sales" header |
| ReplayControls01 | 231 | 39 | formatClock, ReplayControls01 | Replay | Replay skip / play / scrubber; `formatClock` |
| RewardsBubble01 | 185 | 48 | RewardsBubble01 | Home | Floating gift FAB opening a Smile.io WebView modal |
| SearchHeader01 | 171 | 19 | SearchHeader01 | Search | Back, pill search field and cart button |
| SectionHeader01 | 65 | 17 | SectionHeader01 | ReplayCard01; Favorites; Home; Waitlist | Title plus trailing slot |
| SettingsHeader01 | 117 | 25 | SettingsHeader01 | Accessibility; Account; BuildInfo; Cart; Checkout; Collection; EditProfile; NotificationHistory; Notifications; Order; OrderHistory; Replay; StoreCredit | Back / title(+subtitle) / right-slot header |
| ShopMenuList01 | 299 | 52 | ShopMenuList01, submenuRows, MenuNode | Shop | Recursive drill-down category list |
| StackedConfirmDialog01 | 144 | 22 | StackedConfirmDialog01 | Notifications | Confirm dialog with stacked buttons |
| StoreCreditBalance01 | 98 | 25 | StoreCreditBalance01 | StoreCredit | Store-credit balance card |
| TopTabs01 | 130 | 23 | TopTabs01 | Cart; Home | Scrollable underlined tab strip |
| VariantSelector01 | 162 | 21 | VariantSelector01 | BidVariantSheet01; ClipBuySheet01; Product | Option chip rows with stock counts |
| VideoCartButton01 | 94 | 32 | VideoCartButton01 | LiveOverlay01; Clips | White circular cart button over video |
| WaitlistCard01 | 288 | 38 | WaitlistCard01 | Waitlist | Waitlist variant card with Preauthorize / Waiting CTA |


---

## Appendix B — Method and limits

**Method**
- The whole `src/`, `App.tsx`, `modules/`, `plugins/`, the config files and the generated `ios/` were read file by file.
- Keys, events and storage were extracted with regex and cross-checked against `grep -c`.
- `npx tsc --noEmit` and `npx eslint src App.tsx -f json` were run. Both are read-only, and their output was written only to a scratch directory.
- Nothing in the prod folder was modified.

**Could not determine**
- **Android native project.** There is no `android/` folder in the checkout. The Android manifest, Gradle files and generated MainActivity could not be inspected; Android behaviour is inferred from the config plugins and the Kotlin module.
- **Runtime behaviour on a device.** The app was not run. Findings marked "verify" need a device check: the Clips status bar sticking, OneSignal double tap handling, the denied-permission re-prompt, and the rendering of undefined theme tokens.
- **What the Live Layer actually serves in production.** The manifest at `https://cdn-demo.tile.dev/live-layer/1d4490bac86b32e70c01e825/dev/manifest.json` was not fetched. If it has blobs, production copy and colours may differ from the code fallbacks listed in §7.6. **Fetch it before freezing the design baseline.**
- **Backend contracts.** The live-selling gateway, Cart Hold, Cart Assist, notification-history CDN and replay-captions CDN are inferred from client calls only.
- **Sentry.** 00-platform-context.md says "Sentry stays the same", but there is no Sentry in this app. Which Sentry project is meant has to be confirmed.
- **History.** The folder is not a git repo, so how recent or how abandoned a piece of code is could not be judged from history.
- **SDK internals.** The `@tiledev/*` SDK internals were only spot-read (for storage keys and the event union), not audited. See 03-sdks.md.
