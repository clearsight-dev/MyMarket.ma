# 02 — Amore ("UI Kit Amore") architecture audit

**Subject:** `/Users/manasluthra/Work/JOB2/amore-ui-kit` (read-only audit, 2026-09-25)
**Purpose:** decide what Amore gets right about the Tile architecture, and what amore-v2 must do differently to be the first Tile-compliant app.
**All paths below are relative to `amore-ui-kit/` unless stated otherwise.**

### Sources and the rules they give

- `Layers.md` is incomplete. It lists questions for all three layers, but the only answer is a partial one for Layer 1, business: Tile ships tested SDKs such as `@tiledev/sdk-shopify` so apps can debug and change them. There are no written answers for Layer 2 (tiles) or Layer 3 (Live Layer).
- The platform rules in this audit therefore come from the brief:
  - `llPath` on every tile usage, and screens written as plain JSX of tiles.
  - Tiles are sections: never nested, props only.
  - Live Layer: one complete JSON per taxonomy with at most 2 levels, never merged across tiers. The manifest is polled every 45 s and only changed files are downloaded. Separate dev and prod envs. Values can be token references or raw hex. A brand-theme key merges over the code's theme tokens.
  - Everything renders on web, and native-only features do nothing there.
- Useful corroboration: `tiledev/live-shopify-ui-kit/README.md` (kit 0.3.0) describes the same PM editing path: "`llPath` + the schema + `useLLGroup` **called in the screen**, with values arriving here as ordinary props." **Amore never adopted this path.**
- `node_modules` is **not installed** in `amore-ui-kit`, so the published `@tiledev/live-shopify-ui-kit@^0.2.2` that the app actually runs on could not be inspected there. Kit 0.3.0 source in `JOB2/tiledev/live-shopify-ui-kit` was used as the closest reference.

---

## 1. Folder structure

Top level:

| Path | What it is |
|---|---|
| `App.tsx` (562 lines) | Root. Sentry init, LogRocket init, provider tree, `TileUpdater.wrap` OTA config, `Sentry.wrap` export. |
| `app.json` / `app.config.js` | Expo config. `app.config.js` injects `TILE_LIVE_LAYER_*` build env vars into `extra.tile` (`app.config.js:15-26`). **That injection never reaches runtime** (see §3.6). |
| `tile.json` | `{ "appId": "ed7b925eae1a0a72d76fb0ed" }`. The same id is repeated in `app.json:115`, `.tile/manifest.json:2` and hard-coded in `App.tsx:434`: four copies, nothing checks they agree. |
| `live-layer.schema.json` (72 KB) | The generated dashboard schema: 129 groups, 359 fields (§6.1). |
| `scripts/` | `gen-live-layer-schema.mjs` (264 lines), `stage-kit.mjs` (44 lines). |
| `maestro/` | E2E flows: `deterministic/` (6) and `live-host/` (2) (§6.6). |
| `packages/ui-kit/` | A stale vendored snapshot of `@tiledev/live-shopify-ui-kit` 0.1.0, 25,181 lines, 86 modules (§7). |
| `.tile/` | Tile CLI state (gitignored): `manifest.json` with 178 entries and **no `packages/` entries**, plus `render.json`, the last web-preview report, which has `ok:false` (§6.8). |
| `assets/` | Icons and splash. |
| **Missing from this copy** | `plugins/` (`app.json:110-111` names `./plugins/withLogRocketSPM` and `./plugins/withBaseFontWeight`) and `scripts/upload-ota-sourcemaps.mjs` (named by `package.json:13`). They are in old Amore's git repository (`clearsight-dev/amore-v2`'s `main`: `withLogRocketSPM.js` and the upload script since its first commit, `8fe547c`, 2026-09-07; `withBaseFontWeight.js` since `7f3e876`, PR #27, 2026-09-09). `amore-ui-kit` is a copy without git that lacks them, so only a prebuild from this copy would fail. (Corrected 2026-10-19: this row said they do not exist.) |

`src/`:

| Folder | Files / lines | Purpose |
|---|---|---|
| `src/screens/` | 29 / 11,247 | One folder per route, `index.tsx` each. They hold data hooks, business logic, Live Layer reads and JSX mixing kit tiles with raw RN (§5). |
| `src/core/providers/` | 23 / 3,721 | Context providers and "bridges" (render-nothing components that wire SDK state), `ThemeProvider/`, `LiveLayerProvider.tsx`, `ToastProvider/`. |
| `src/core/services/` | 32 / 4,706 | Imperative services: cart guard, cart sync, auction checkout, Redo, orders, customer-account session, store credit, replays, push permission, LogRocket and similar. |
| `src/core/hooks/` | 29 / 3,798 | Data hooks: `useCollectionPage`, `useProduct`, `useAtcBarState` (449 lines), `useAuctionWins`, `useReplays`, `usePreferences` and others. |
| `src/core/analytics/` | 5 / 886 | `AnalyticsBridge` (cart and auth events to analytics), `events.ts` (tracking plan), OneSignal adapter, `shopifyEventBus`. |
| `src/core/i18n/` | 2 / 71 | Translations. **Unused**: `useI18n` has 0 call sites. |
| `src/core/interfaces/` | 4 / 281 | Storage, API and analytics interfaces (AsyncStorage/SecureStore wrappers). |
| `src/config/` | 15 / 1,768 | Store constants (`constants.ts`, 438 lines: Shopify, Cart Hold, Live selling, Sentry, LL endpoint/app/env), per-screen defaults (`home.ts`, `product.ts`, `account.ts`…), LL adapters `liveBrand.ts` and `liveAlerts.ts`, and 3 jest test files. |
| `src/navigation/` | 5 / 512 | React Navigation v7 static config: root native-stack plus a 5-tab bottom navigator, `TabBar`, `linking.js`, `navigationRef`. |
| `src/theme/` | 4 / 310 | Brand chrome (`brandChrome.tsx` StoreHeader), `wordmark.ts`, `tabBanners.ts`, `sectionHeading.ts` (**dead**). |
| `src/ota/` | 3 / 648 | `UpdateScreen.tsx` (OTA overlay slots and theme), `updatePhase.ts` (pure progress logic plus a test). |
| `src/components/` | 4 / 530 | Barrel re-export of the kit (with a duplicate line, `src/components/index.ts:9-10`), `StubScreen`, and `live/LiveVideoSurface.tsx` and `live/PipBubble.tsx` (**dead**; the kit versions are used). |
| `src/live-layer.schema.ts` | 127 | **Dead** blueprint schema (`home.hero.banner.src` and similar) that nothing imports. |

**Dead code (import-graph scan, about 1,000 lines):**
- `src/components/live/*` (405 lines)
- `src/core/hooks/useKeepScreenAwake.ts`, `useLiveCommentHistory.ts`, `useInternalStreams.ts`, `useCollectionArtwork.ts`
- `src/core/services/liveTarget.ts`, `liveComments.ts`, `streamCover.ts`
- `src/theme/sectionHeading.ts`, `src/live-layer.schema.ts`, `src/config/integrations.ts` (placeholder "your-api-key")
- `src/core/index.ts`, `src/screens/index.ts`, `src/components/index.ts`

Many of these duplicate things the kit now ships.

**Brand hygiene:** the app is "Amore Fashion" (`app.json`), but it points at the SKANDI demo store (`src/config/constants.ts:25-28,326`). Its comments still call things "K Marie's own", such as the Segment key and the Sentry project (`constants.ts:228,246`) and the product copy (`src/config/product.ts:9`).

---

## 2. Provider tree (`App.tsx`), outermost first

| # | Provider | Where | What it does |
|---|---|---|---|
| 0 | `Sentry.init` (module scope) | `App.tsx:133-174` | Crash reporting gated on the DSN. **Bug:** `configureCommentHistory(...)` (line 167) and `configureErrorReporter(...)` also sit inside `if (SENTRY.dsn)`, so without a DSN the live comment-history gateway is never configured. |
| 0 | `initLogRocket()` | `App.tsx:185` | Lazy-required session replay. It does nothing without an appId or on web. |
| 1 | `Sentry.wrap` (HOC) | `App.tsx:562` | Outermost error boundary and instrumentation. |
| 2 | `withUpdater` = `TileUpdater.wrap({...})` | `App.tsx:433-530`, guard `545-548` | Tile OTA: `updateStrategy:'fingerprint'`, check on foreground, custom slots and copy, `updateGate.ui:false`, Sentry `onError`. Degrades to identity on web. |
| 3 | `BaseApp` prefs gate | `App.tsx:195-202` | Renders `null` until `preferencesReady` resolves, because Text reads the font preference without subscribing. |
| 4 | `TileNotificationProvider` | `App.tsx:216` | OneSignal push registration. Mounting it is the permission ask, sequenced after ATT. Does nothing on web. |
| 5 | `GestureHandlerRootView` | `:217` | RNGH root. |
| 6 | `SafeAreaProvider` | `:218` | Insets. |
| 7 | `ErrorBoundaryProvider` | `:219` | React error boundary. It sits **outside** Theme and LL, so its fallback cannot use themed colours. |
| 8 | `LiveLayerProvider` | `:220-224` | Manifest fetch plus a lazy blob cache (§3). |
| 9 | `ThemedFromBrand` → `ThemeProvider` (+ `UIKitThemeBridge`) | `:225`, def `405-408` | Reads `brand` from LL through `useBrandTheme()` and passes `overrides` to ThemeProvider, which bridges `getThemeValue` into the kit (§4). |
| 10 | `I18nProvider` | `:226` | Locale and translations. **No consumers.** |
| 11 | `AnalyticsProvider` | `:227` | Registers the Apptile/Segment adapters, launch event, screen views, tracking prompt. |
| 12 | `LiveShopifyProvider` → `@tiledev/sdk-shopify` `ShopifyProvider` | `:238-280`, def `421-431` | The whole Shopify data layer. It takes `storage=AsyncStorage`, `cartGuard` (Cart Hold), `wishlistKeepDeleted`, and `onEvent` for toasts and the analytics bus. Its toast copy (`messages`) and `cartPolicy` come from LL through `useShopifyAlerts()`. |
| 13 | `StoreCreditProvider` | `:289` | Tile Credit wallet, one instance app-wide. |
| 14 | Five render-null bridges | `:302-318` | `CartSyncBridge` (Cart Assist, cross-device cart), `CartHoldExpiryBridge` (toast when a held line is swept), `AnalyticsBridge` (cart and auth to events), `RedoPrimer` (resolves the Redo product once), `LiveCartBridge` (gives the live SDK the guarded `addLine`). |
| 15 | `ReplayPlaybackProvider` | `:326` | One `expo-video` player above the navigator, so a replay can outlive its screen for PiP. |
| 16 | `LiveSellingProvider` (SDK) | `:341` | Configures the live-selling gateway client. |
| 17 | `LiveSessionHost` → `LiveSessionProvider` | `:342` | One Zego room app-wide. It feeds the customer name reactively. |
| 18 | `Navigation` + sibling `LivePipBubble` | `:343`, `:351` | Navigator, plus the in-app live PiP bubble outside it. |
| 19 | `ReplayPipBubble` | `:356` | Replay PiP bubble, a sibling of the live subtree. |
| 20 | `ToastHost`, `SignInSheetHost` | `:362-363` | Global toast and sign-in sheet. They sit outside ShopifyProvider, inside Analytics. |
| 21 | `OtaStorageHost`, `UpdateWallHost`, `OtaDebugHost` | `:367-375` | OTA disk-space sheet, installability-aware store-update wall, and a deep-link-only debug drawer. They sit inside Theme and outside I18n. |

In total there are about 20 nested layers. The ordering is well reasoned: every placement is justified in comments, and the SDK composition (cart guard, live session above the navigator) is sound. The weak spots are the Sentry-gated comment-history config, the unused I18n provider, and two separate "render nothing until AsyncStorage" gates (prefs at `App.tsx:202` and theme at `ThemeProvider/index.tsx:168`).

---

## 3. Live Layer implementation

File: `src/core/providers/LiveLayerProvider.tsx` (248 lines). It is identical to `JOB2/amore/src/core/providers/LiveLayerProvider.tsx`.

### 3.1 Wire format

- **Manifest** URL is `${endpoint}/live-layer/${appId}/${env}/manifest.json` (`:91`). Its shape is `{ generatedAt, layers: { "": {version, blobKey, updatedAt}, "in": …, "in/mumbai": … } }` (`:9-18`, types `:34-44`).
- **Blob** URL is `${endpoint}/${layer.blobKey}` (`:170`, `:222`). Its body is `{ _meta: {version, category, publishedAt}, config: {...} }` (`:46-49`).
- Taxonomy keys are `""` (base), `cat1`, and `cat1/cat2`. That is 2 levels, which matches the platform's cap.

### 3.2 Manifest fetch, polling, caching

- **One fetch, on mount only** (`:88-105`). It has an 800 ms `AbortController` budget (`coldLaunchBudgetMs = 800`, `:80`). On timeout or error the manifest becomes `{ layers: {} }` (`:99`), which **permanently disables LL for the session**: there is no retry. On a slow cold start, nothing a merchant published appears until the next launch.
- **No polling.** The platform requires a 45 s poll. `resumeRefreshAfterMs` is accepted and ignored: "not currently wired to AppState" (`:81-83`). There is no `AppState` listener at all.
- **No "only changed files" logic.** `version` and `updatedAt` are never compared. Because the cache is keyed by blob URL, a changed `blobKey` would naturally miss the cache, but a new manifest is never fetched anyway.
- **No persistence.** The cache is an in-memory `Map` (`:86`), with no AsyncStorage. Every cold launch starts empty and renders hard-coded defaults first.
- **No `response.ok` check.** A 403 or 404 is only caught because `r.json()` throws on the error body.
- **Blob fetches run inside render, with no in-flight dedupe** (`useLL` `:224-238`, `useLLGroup` `:172-184`). Every `useLL` call that misses the cache fires its own `fetch(blobUrl)` during render. Home alone makes about 30 `useLL` calls, so a cold start issues dozens of identical requests for the same base blob. It is also a side effect in render, which is unsafe under StrictMode or concurrent rendering.
- **No editor bridge.** There is no `postMessage` / `LL_DIRTY_BODY` listener, so live edits from the dashboard preview cannot render in Amore. The sibling `themes/velvet-petal` provider does have this (`:371-393` there).

### 3.3 Env dev/prod

- The provider takes a free-form `env` slug (`:64-67`, "`dev` | `staging` | `prod` | `preview`").
- Its value comes from `src/config/constants.ts:383-384`: `_tile.liveLayerEnv || EXPO_PUBLIC_LIVE_LAYER_ENV || "dev"`.
- **The `_tile` values come from a direct `import appConfig from "../../app.json"` (`constants.ts:6`, `:367`).** The values `app.config.js` injects from `TILE_LIVE_LAYER_ENV/ENDPOINT/APP_ID` therefore **never reach the bundle**: they land only in the dynamic Expo config. `app.json` itself carries only `extra.tile.appId`.
- **Result:** unless `EXPO_PUBLIC_LIVE_LAYER_ENV` is set at build time, **production builds read the `dev` Live Layer.** The endpoint falls back to `https://cdn-demo.tile.dev` and the app id to the Tile OTA id (`constants.ts:374-380`).

### 3.4 Taxonomy (cats)

- `useCats()` is hard-coded to return `["", ""]` (`src/core/providers/index.ts:8-11`). **No taxonomy targeting exists.** Every read resolves against the base layer.
- With blank cats, `useLL` tries `"/"`, `""`, `""` (`:212-216`): a key that never exists, then the base layer twice. `useLLGroup` tries `""`, `""`, `"/"` (`:161`).
- The schema comment at `src/live-layer.schema.ts:16` shows `[user?.country, user?.city]` as the intended source, but nothing sets it and there is no `setCats`.

### 3.5 Hooks

```ts
useLL<T>(cats: [string, string], getIn: string[]): T | undefined   // :202-248
useLLGroup<T extends object>(cats, getIn, defaults: T): T          // :149-200
useCats(): [string, string]                                        // index.ts:9
```

- **`useLL`** walks `[c1/c2, c1, ""]`, most specific first. It returns the first tier whose blob contains a non-`undefined` value at `getIn`. It returns `undefined` while the manifest or blob is loading, when nothing matches, or when the fetch failed. It re-renders by a local `force` counter when a blob lands.
  - **This is a leaf-level cross-tier fallback, which is a merge in effect.** If `US/NY` lacks `home.announcement.message`, the US or base value shows through. The platform says each taxonomy file is complete and never merged.
  - There is also a race. While the specific tier's blob is still downloading, the loop `continue`s to less specific tiers (`:238`) and returns the base value. The value then flips when the specific blob lands.
- **`useLLGroup`** is explicitly a merge. The comment "Most specific LAST, so it wins the merge" is at `:159-161`, and the docblock says "MERGE RULE — least specific first, nullish leaves skipped" (`:145-147`). It starts from `defaults`, then for each tier (`""`, `c1`, `c1/c2`) shallow-copies every non-nullish key of the object at `getIn` over the result (`:164-197`).
  - **This directly contradicts the "files are NEVER merged across tiers" rule.**
  - It has **zero callers**: it is exported at `index.ts:5` and never used. It is still the pattern the kit README prescribes.
- **Call-site shape.** There are 357 `useLL<…>(cats, [literal path])` calls in `src`, 333 of them in screens. The paths are `<screen>.<section>.<prop>`, not tile-instance ids. Every call site pairs with a hard-coded `??` fallback.

### 3.6 Verdict on §3

Amore's Live Layer is a first-draft client. The manifest format and 2-level taxonomy keys are right. Everything else fails the platform contract:
- polling, persistence, change detection and in-flight dedupe are all missing;
- it **merges tiers** (implicitly in `useLL`, explicitly in `useLLGroup`);
- taxonomy is inert;
- the env wiring is broken, so prod defaults to dev;
- there is no editor preview bridge.

The best existing base for amore-v2's mechanics is `themes/velvet-petal/src/core/providers/LiveLayerProvider.tsx` (474 lines). It has AsyncStorage hydration per app+env, a cache-busted manifest poll (240 s, to be changed to 45 s), foreground refresh with a floor, an in-flight set, prune on manifest change, `setCats`, and `LL_DIRTY_BODY`. It **still does leaf-level fallback across tiers**, so the resolution rule must be rewritten to "pick the single most specific existing file, read only that".

---

## 4. Theme system

### 4.1 Files

- **`src/core/providers/ThemeProvider/themeConstants.tsx`** (133 lines) holds `THEME`:
  - six dual-mode colour tokens: `primary`, `accent`, `background`, `onPrimary`, `onAccent`, `onBackground`, each `{light, dark}` (`:84-106`);
  - five typography presets (`display`, `heading`, `subheading`, `body`, `caption`), all `fontFamily: 'System'` and sized through `fs()` (`:121-127`);
  - `TYPE_SCALE = 0.85` and `fs()` (`:56`, `:75-77`), and the `PRESS` opacities (`:64-71`);
  - `THEME_STORAGE_KEY` (`:133`), which is unused.

  The header calls the file "THE BRAND". It is one of the five per-app files (`:13-17`). The six-token contract matches the kit (`packages/ui-kit/src/theme/index.tsx:14`).
- **`themeTokens.ts`** (79 lines) holds pure helpers:
  - `applyThemeOverrides`/`merge` (`:26-52`) is a deep merge with a prototype-pollution guard (`:24`) and a `null` deletion sentinel (`:39-43`). A non-object leaf **replaces** a `{light,dark}` slot (`:28-34`).
  - `resolveSlot` (`:55-60`) picks `mode ?? light ?? dark`.
  - `lookupThemeValue` (`:62-69`) is the dot-path walk.
  - `resolveTokens` (`:72-79`) collapses every colour to the active mode.
- **`index.tsx`** (240 lines) is the `ThemeProvider`:
  - `theme` state is `light | dark | system`, persisted to AsyncStorage `user_theme` (`:109-136`).
  - `effectiveTheme` resolves `system` through `PINNED_SCHEME` (`:43-47`, `:129-130`). This reads `userInterfaceStyle` from `app.json`, which is `"light"`, so web does not flip to dark.
  - `tokens = applyThemeOverrides(THEME, overrides)` (`:150-153`).
  - `getThemeValue(path)` is `lookupThemeValue(tokens, path, mode)` (`:155-158`), and `resolvedTheme` is the flattened version (`:163-166`).
  - It renders `null` until the stored theme loads (`:168`).
  - It wraps children in the kit's `UIKitThemeBridge` with `getThemeValue`, `mode` and `dynamicFontSize` (`:190-196`).
  - `withAlpha` (`:230-240`) builds 8-digit hex for hairlines and scrims.

### 4.2 `getThemeValue` and token-ref resolution

- `getThemeValue("colors.primary")` returns the hex for the active mode. `getThemeValue("typography.heading")` returns the preset object.
- **There is no resolver for token references in values.** Nothing turns a prop or LL value such as `"colors.primary"` into a hex. `Home/index.tsx:114-115` defaults `announcementColor` to the literal string `"colors.primary"`. `AnnouncementBar01` then uses it raw as `backgroundColor ?? getThemeValue("colors.primary")` (`packages/ui-kit/src/modules/AnnouncementBar01/index.tsx:47`, and the same code in kit 0.3.0).
- **As written, the announcement strip gets an invalid colour string.** It renders transparent (web ignores it, native RN warns), leaving white `onPrimary` text on a white page.
- The platform rule says LL values can be token refs or raw hex, so amore-v2 needs one `resolveColor(value)` used everywhere, in the screen or in the tile.

### 4.3 LL brand-theme merge

- **`src/config/liveBrand.ts`** (177 lines):
  - `useBrandTheme()` reads the whole `brand` subtree (`useLL(cats, ["brand"])`, `:112-119`).
  - `brandToOverrides` (`:66-109`) maps dashboard colour names onto the six slots through `BRAND_COLOR_SLOTS`, where `secondary` becomes `accent` (`:38-57`), and drops unknown keys.
  - For typography, it resolves font families to registered font keys through `@tiledev/tile-fonts` `useBrandFonts(brand).resolve`, and nulls out `fontWeight`/`fontStyle` to avoid a faux bold (`:80-101`).
  - It returns `undefined` rather than `{}` when there is nothing to apply, so theme identity stays stable (`:104-108`).
  - It also has `useBrandLogo()`, which accepts an object or a bare URL plus `brand.logoWidth` (`:134-161`), and `useStoreName()` (`:170-177`). Both are unit-tested (`src/config/__tests__/liveBrand.test.ts`).
- **Mode caveat:** a published brand colour is a single hex that **replaces both light and dark** (`themeTokens.ts:28-34`). A merchant who sets Primary loses the dark variant. This is fine while dark mode is unreachable.
- Font sizes arriving from `brand.typography` are **not** passed through `fs()`, so published sizes render about 18% larger than built-in ones.

### 4.4 Light/dark

- The dark palette exists (`themeConstants.tsx:90-105`), but in practice it is **unreachable**:
  - `userInterfaceStyle: "light"` (`app.json:8`) pins `system` to light;
  - no UI calls `setTheme` or `toggleTheme`, since a repo-wide grep finds no callers outside ThemeProvider;
  - `brandChrome.tsx` declares its chrome light-only.
- The AsyncStorage theme read still blocks first render (`index.tsx:109-125`, `:168`).

### 4.5 Fonts

- The theme ships `System` for every preset (`themeConstants.tsx:108-127`); the brand typeface (Jost) was never bundled.
- Runtime fonts come only from LL, `brand.fonts` (family to weight to URL), through `@tiledev/tile-fonts@^0.1.2` `useBrandFonts`. This follows that package's README pattern exactly.
- `brand.fonts` is **not** in the generated schema (`scripts/gen-live-layer-schema.mjs:149-174`). It relies on the editor's font picker publishing it as a sibling of `typography`.
- `app.json:111` names `./plugins/withBaseFontWeight`, missing from this copy but in old Amore's repository (§1; corrected 2026-10-19). It stops Android's Bold text setting from cutting off text (ENG-570); amore-v2 has it since 2026-10-19 (ARCHITECTURE §6.2 rule 9).

### 4.6 Kit bridge bug

The vendored `packages/ui-kit/src/theme/index.tsx:39-47` destructures only `getThemeValue` and `mode`, so **`dynamicFontSize` is dropped**. The kit's `Text` then always falls back to `allowFontScaling = true` (`packages/ui-kit/src/ui/Text.tsx:72`), which is the opposite of the documented default. Kit 0.3.0 fixes this (`tiledev/live-shopify-ui-kit/src/theme/index.tsx:42-46`). Whether 0.2.2, the version the app installs, has the fix is unverified.

---

## 5. How screens use tiles today

### 5.1 Compliance with the tile rules

- **`llPath`: not used anywhere.** There are 0 occurrences in `src/`, `App.tsx` and `packages/`. The only mention is a comment in the schema generator (`scripts/gen-live-layer-schema.mjs:188-189`) that *assumes* a tile's `llPath` equals the `<screen>.<section>` group id.
- **How LL values reach tiles.** Each screen declares a `const ui = { key: useLL<TText>(cats, ["screen","section","prop"]) ?? "default", … }` block of 10 to 50 hook calls. It then threads `ui.x` into tile props by hand. No tile knows its instance id, and the dashboard has no instance-to-props mapping.
- **Not plain JSX of tiles:**
  - Tiles are **nested** through slot props: `ReplayRow01` holds `SectionHeader01` and `LiveNowHero01` in its `header`, and all of that sits inside `ProductGrid01`'s `ListHeaderComponent` (`Home/index.tsx:336-446`). `SettingsHeader01` holds `HeaderIconButton01`s in `right` (`Collection/index.tsx:185-217`).
  - Tiles are rendered from **`FlatList renderItem`**: `OrderRow01` (`OrderHistory/index.tsx:140-151`), `WaitlistCard01` (`Waitlist/index.tsx:229-262`), `NotificationHistory:185`, `StoreCredit:379`.
  - Tiles are rendered from **`.map`**: `CartLineRow01` (`Cart/index.tsx:1002`), `Order/index.tsx:198`.
  - **Early-return render branches** replace the tree for loading and error states (`Home:301-330`, `Product:348-372`).
  - Screens **mix raw RN** `View`, `Pressable`, `Text` and `Ionicons` with tiles. Raw-RN element counts are 17 in Collection, 20 in Product and 22 in Search.
- **Tiles are props-only, mostly.** The kit modules import only types and pure helpers from the SDKs. The exception is `ProductSheet01`, which calls `useWishlist()` itself (`packages/ui-kit/src/modules/ProductSheet01/index.tsx:37,159`).
- **Dead LL controls.** `Product/index.tsx:159-179` reads `sizingTitle`, `shippingTitle`, `sizingHtml`, `shippingHtml` and `hideUsps`, but the JSX renders only the Description accordion (`:440-446`). The schema still offers merchants those controls.

### 5.2 Three representative screens

**Home** (`src/screens/Home/index.tsx`, 510 lines) is the best-shaped screen, and still non-compliant.
- `:62-93` hooks: navigation, theme, wishlist, cart sync on focus, safe area.
- `:96-161` a `ui` object of about 30 `useLL` reads under `home.*`, including `home.tabs.items` (TList) and `announcementColor ?? "colors.primary"`.
- `:163-264` live session, replays, and collection paging through `useCollectionPage`.
- `:280-299` a `chrome` fragment: `StoreHeader` (app-local, not a tile), `AnnouncementBar01`, `TopTabs01`.
- `:301-330` early returns for loading and error.
- `:332-483` `ProductGrid01`, whose `ListHeaderComponent` holds `ReplayRow01`, which holds `SectionHeader01` and `LiveNowHero01` (with a `LiveVideoSurface` element prop), then `CollectionsGrid02`, `ImageBanner01` and `SectionHeader01`. Floating `LiveBanner01` and `RewardsBubble01` follow.

**Product** (`src/screens/Product/index.tsx`, 585 lines) has presentational JSX interleaved with state.
- `:68-131` data (`useProduct`, `useCart`, `useVariantSelection`, Redo, analytics).
- `:134-208` about 25 `useLL` reads under `product.*`.
- `:348-372` early returns.
- `:393-549` a raw `ScrollView` wrapping `ProductMediaSlider01`, a raw title row with a Pressable share button, `VariantSwatches01`, `Accordion01` (with a `RichText01` child), `SectionHeader01` + `ProductRail01`, `PdpOverlayControls01`, `ProductZoom01`, and a raw footer with `PdpPriceRow01`, raw stock notes and `AtcBar01`.

**Collection** (`src/screens/Collection/index.tsx`, 344 lines) is a list-plus-sheets screen.
- `:114-157` about 34 `useLL` reads split into `ui`, `sortSheetProps` and `filterProps`.
- `:185-218` `SettingsHeader01` with nested `HeaderIconButton01`s.
- `:221-294` a ternary of loading, error (raw Pressable retry) or `ProductGrid01`, with a raw Pressable sort/filter bar as the list header.
- `:296-322` `SortSheet01` and `FilterSheet01`.

The heavyweights are **Cart** (1,213 lines: 49 `useLL`, 11 `useState`, 10 effects), **Replay** (1,220) and **Live** (1,661 lines, 33 distinct tiles, 20 `useCallback`s). They hold large amounts of business logic inline.

### 5.3 Screen line counts

| Screen | Lines | Screen | Lines |
|---|---|---|---|
| Live | 1,661 | Waitlist | 332 |
| Replay | 1,220 | EditProfile | 321 |
| Cart | 1,213 | Order | 283 |
| Product | 585 | Shop | 263 |
| Checkout | 538 | LiveHub | 233 |
| Home | 510 | NotificationHistory | 226 |
| Rewards | 490 | Notifications | 213 |
| StoreCredit | 489 | UpdatePreview | 201 |
| Cohost | 448 | OrderConfirmed | 178 |
| Search | 435 | OrderHistory | 177 |
| Menu | 360 | Login | 147 |
| Collection | 344 | Favorites | 124 |
| | | Accessibility | 104 |
| | | ShopCategory | 86 |
| | | NotFound | 57 |
| | | Wishlist (re-export of Favorites) | 8 |
| | | `screens/index.ts` | 1 |
| **Total** | | | **11,247** |

---

## 6. Tooling

### 6.1 Schema: `scripts/gen-live-layer-schema.mjs` → `live-layer.schema.json`

**How it generates:**
- It walks `src/**/*.ts(x)` and masks comments (`:51-67`). It does not scan `packages/` or the kit.
- It regex-matches `useLL<Generic>(ident, [literal, …])` (`:110`).
- The field id is the path joined with dots, and the label comes from the last segment (`:117-132`).
- The type comes from the generic through `TYPE_MAP` (`:37-49`): `TText`→text, `TColor`→color, `TBoolean`, `TNumber`, `TTypography`, `TImage`, `TSpacing`, `TBorder`, `TList`, `TEnum`, `TUrl`. Anything else falls back to `"text"`.
- Paths with spreads or fewer than 2 segments are skipped and counted (`:122`).
- A hand-declared `BRAND_GROUP` is added (`:149-174`): storeName, logo, logoWidth, the six colour slots, and heading/body/display typography.
- Fields are grouped by their first two segments. Two-segment paths group by their first segment (`:190-215`).
- It emits groups of `{type:"tile", category:"basic", id, label, screens, fields:[{id,label,type,advanced:false}]}`.
- `--check` fails CI on drift (`:248-258`). It currently passes: 129 groups, 359 fields. The field types are 266 text, 41 boolean, 21 color, 21 number, 8 typography, 1 image and 1 spacing.

**Defects:**
1. The regex `useLL\s*<\s*(\w+)[^>]*>\s*\(` **cannot match nested generics**. `useLL<TList<HomeTab>>` (`Home:127`) and `useLL<TList<MenuNode>>` (`src/core/hooks/useShopMenu.ts:26`) are dropped *silently*, without being counted as skipped. **`home.tabs.items` and `shop.menu.items`, the two main merchandising controls, are not editable in the dashboard.**
2. Fields carry no defaults, options, min/max or help text. HTML bodies are typed as plain `text` (`product.accordions.sizingBody`).
3. Every group is labelled `type:"tile"`, but groups are `<screen>.<section>` buckets, not tile instances. There is no instance id and no link to any tile's prop types.
4. It emits the dead controls described in §5.1.
5. **Two type vocabularies disagree.** `src/live-layer.schema.ts:21-31` (the unused blueprint) lists `text | textarea | markdown | number | boolean | color | image | enum | url | deeplink`. The generator emits `typography | spacing | border | list`.

`src/config/__tests__/liveLayerSchema.test.ts` (209 lines, 15 tests) checks internal consistency: unique ids, unique labels per panel, prefix grouping, that every SDK alert key is editable, the six-colour set, and the logo and typography paths. It does not catch defect 1.

### 6.2 `scripts/stage-kit.mjs`

It copies `../tiledev-ui-kit/dist` into `node_modules/@tiledev/live-shopify-ui-kit`, refusing on a version mismatch (`:20-44`). **`JOB2/tiledev-ui-kit` does not exist.** The kit source lives at `JOB2/tiledev/live-shopify-ui-kit`, so `npm run stage-kit` is broken as laid out. The script also notes that the Tile web preview ignores `node_modules` and serves a Proxy stub for unpublished versions (`:10-13`).

### 6.3 `tile.json`, OTA

- `tile.json` holds only `appId`.
- OTA is `@tiledev/tile-updater@^0.5.0`. It has the Expo plugin with `fingerprint:"check"` and `channel:"production"` (`app.json:39-45`) and the runtime `TileUpdater.wrap` config (`App.tsx:433-530`).
- The custom UI is `src/ota/UpdateScreen.tsx` (432 lines: slots plus a painted-out theme, deliberately provider-free) and `updatePhase.ts` (pure, 13 tests).
- The hosts are `OtaStorageHost` (264 lines), `UpdateWallHost` (214 lines, an installability-aware wall) and `OtaDebugHost` (81 lines). There is also an `UpdatePreview` screen (201 lines).
- `package.json:13` runs `ota:deploy` as `tile ota deploy && node scripts/upload-ota-sourcemaps.mjs`, and **that script is missing**.
- `@hot-updater/core`, `/react-native`, `/expo` and `hot-updater: "*"` are direct dependencies, but nothing in `src` imports them. They are presumably transitive needs of tile-updater, and the `*` pin is risky.

### 6.4 Metro, Babel, TS

- `metro.config.js` is `getSentryExpoConfig(__dirname)`, which is needed for Sentry debug ids. It has no `extraNodeModules`, so `packages/ui-kit` is **not** resolved (the comment at `:10-11` says the kit comes from `node_modules`).
- `babel.config.js` is `babel-preset-expo` plus `module-resolver` (`@` → `./src`) plus `react-native-reanimated/plugin`. In SDK 54 with Reanimated 4 the preset may already add the worklets plugin, so confirm there is no double plugin.
- `tsconfig.json` is strict, sets the `@/*` path, and includes a non-existent `nativewind-env.d.ts`.

### 6.5 Jest

- `jest-expo` preset with a `transformIgnorePatterns` allowlist for `@tiledev/*`, zego, `@shopify`, `@sentry` and similar (`package.json:21-26`).
- There is no setup file and no mocks.
- There are 4 test files and 41 tests, **all pure-function**: `liveAlerts` (6), `liveBrand` (7), `liveLayerSchema` (15) and `updatePhase` (13).
- There are no tests of `LiveLayerProvider` resolution, polling or caching, no rendering tests, and no screen-shape lint.
- `npm run verify` runs typecheck, then check-schema, then jest.

### 6.6 `maestro/`

- **`README.md`** sets the rules:
  - `deterministic/` is the CI gate. It must run with no host broadcasting and must **never** use `runFlow: when:`.
  - `live-host/` is scheduled against a staging store with a scripted host, and is never a PR gate.
  - Selectors are `accessibilityLabel`s taken from the kit, and the same ones work with `tile find` / `tile tap` in the web preview.
- **Flows** all target `appId: com.amorefashion.app` and run `launchApp: clearState: true`:
  - `01-launch`: tab labels, not the error-boundary copy, a screenshot.
  - `02-tabs`: tab navigation.
  - `03-product-and-cart`: Shop, first grid cell by point, the Add button, Cart, stepper up and down.
  - `04-search-and-empty-states`.
  - `05-replay-and-live-offair`.
  - `06-theme-and-accessibility`: screenshots aimed at "colour resolves to nothing" and missing accessibility names.
  - `live-host/01-live-room`.
  - `live-host/02-auction-bid`: staging only, with a write-ledger warning.
- **Drift:** `03` asserts and taps `"Add to Bag"` (`:29-30`), but the Product default label is `"Add to Cart"` (`Product/index.tsx:136-137`) and nothing in `src` or the kit says "Add to Bag". **The money-path gate would fail as written.** No deterministic flow uses `runFlow: when:`; the one in `03` is only mentioned in a comment. The only conditional is in `live-host/02-auction-bid.yaml:27-30` (the sign-in step), where the README allows it.

### 6.7 Other tooling notes

- `.gitignore:45-46` references `npm run link:live-selling`, which does not exist.
- `.gitignore` excludes `.tile/`, so the manifest and render state are local-only.

### 6.8 Web (react-native-web) status

- `.tile/render.json` records the last web-preview boot (`settledAt 2026-09-18`) with `ok: false`:
  - ATT, OneSignal and `tile-updater/gate` are unavailable, which is expected because they are native;
  - **`@tiledev/sdk-apptile-cart-hold` throws "Failed to execute 'fetch' on 'Window': Illegal invocation"**, an unbound `fetch` inside the SDK or the app's `cartGuard`;
  - **"shopify.init() must be called before any other method"** from `redo.load`, a race between `RedoPrimer` and SDK init;
  - an analytics "Failed to fetch" loop of about 40 repeats, each paired with "OneSignal ids not available";
  - a `notificationHistory` fetch failure.
- The app has 9 `Platform.OS === "web"` guards across 6 files. The native-only features mostly degrade (OTA identity wrap, LogRocket lazy require, Segment no-op), but the preview is not clean.

---

## 7. `packages/ui-kit` vs the published `@tiledev/live-shopify-ui-kit`

**What it is:** a vendored copy of the kit source, `name: "@tiledev/live-shopify-ui-kit"`, **`version: "0.1.0"`**.
- It has 86 modules, the theme bridge, primitives (`Text`, `Button`, `Input`), utils, hooks and the auction artwork (about 3.2k lines of base64 art in `theme/auction*.ts`).
- Its `package.json` declares `exports`, no runtime `dependencies`, and every native module as a peer (`packages/ui-kit/package.json:60-117`).
- It **has no `scripts/`, `tsconfig.json` or `dist/`**, so its `build`, `verify` and `prepack` scripts cannot run.

**The app does not use it for rendering:**
- `package.json:40` depends on the published **`@tiledev/live-shopify-ui-kit@^0.2.2`**. `metro.config.js` adds no alias, and all 152 `from "@tiledev/live-shopify-ui-kit"` imports resolve to `node_modules`.
- The app imports root-level symbols the local copy does not export from its root: `AnnouncementBar01`, `LiveVideoSurface`, `useStreamHidden`, `SECTION_HEADING`, `configureCommentHistory`. The local root exports only theme, types and ui (`packages/ui-kit/src/index.ts:10-12`), which proves 0.2.x reshaped its entry points.
- Compared with kit **0.3.0** source (`JOB2/tiledev/live-shopify-ui-kit`), 37 files/dirs differ. 0.3.0 adds `src/live/` and fixes the `dynamicFontSize` bridge bug (§4.6).
- `.tile/manifest.json` has **no `packages/` entries**, so `tile save` does not capture it, even though the kit README gives "keep the kit inside the app repo so `tile save` captures it" as the reason for vendoring.

**Leaks:** three app files import it by relative path: `src/core/hooks/useLiveCommentHistory.ts:16`, `useKeepScreenAwake.ts:22` and `src/core/services/liveTarget.ts:17`. Two more are in the dead `src/components/live/*`. All of them are **dead duplicates**, since the screens import the kit versions. If they were live, they would get a *second* module instance of the kit's error reporter, one that `configureErrorReporter` never configured.

**Conclusion:** `packages/ui-kit` is a stale snapshot, a leftover from the move of tiles out of the app (`JOB2/amore` still has them in `src/components/modules`). It is neither the source of truth nor what runs. amore-v2 should not vendor the kit. It should consume published tiles from the Tile server or npm, and write local tiles only as proper tiles.

---

## 8. Verdict table for amore-v2

| Subsystem | Verdict | Reason |
|---|---|---|
| `src/` layout (screens / core{providers,services,hooks,analytics} / config / navigation / ota) | **IMPROVE** | The separation of concerns is good. Screens must shrink to tile JSX, with data moving into hooks and services; the dead files and duplicates must go. |
| Provider tree order and the SDK composition (ShopifyProvider + cartGuard, CartSync/CartHold bridges, live session and replay player above the navigator) | **KEEP** | Every placement is justified and correct for one room, one cart and PiP. Port it as is. |
| Provider-tree details | **IMPROVE** | Move `configureCommentHistory` out of the Sentry gate, drop the unused `I18nProvider`, put `ErrorBoundary` inside Theme, merge the two AsyncStorage render gates. |
| `LiveLayerProvider` mechanics | **REDO** | One 800 ms fetch, no 45 s poll, no persistence, no change detection, fetch in render with no dedupe, no editor `LL_DIRTY_BODY` bridge. Start from velvet-petal's provider and change its interval and resolution rule. |
| Tier resolution (`useLL` fallback, `useLLGroup` merge) | **REDO** | Both merge across tiers, against the rule. amore-v2 should select the single most specific existing file and read only it. |
| `useLL(cats, path)` call-site API (357 per-leaf calls) | **REDO** | Replace with instance-keyed props: `llPath` on each tile, and one read per instance (a `useLLGroup`-style `(llPath, defaults)`) done by the screen. Cats come from the provider, not from call sites. |
| Taxonomy (`useCats` → `["",""]`) | **REDO** | Inert. It needs a real source (for example country/region) and `setCats`. |
| LL env and endpoint config (`app.config.js` + `constants.ts`) | **REDO** | The `TILE_*` injection is dead because of the static `app.json` import, so prod silently reads `dev`. amore-v2 needs one runtime source (`expo-constants`) and must fail loudly when unset in release. |
| Six-token palette plus `themeTokens` merge (proto guard, null sentinel) | **KEEP** | It matches the kit contract and is safe for untrusted LL input. |
| `ThemeProvider` | **IMPROVE** | Add the missing token-ref resolver (`"colors.primary"` or hex), keep dual-mode for brand colours, stop blocking render on an AsyncStorage theme read if dark mode is not offered. |
| LL brand overlay (`liveBrand.ts`: slot aliasing, logo normaliser, tile-fonts) | **KEEP** | Correct and tested. Also scale published font sizes with `fs()` and add `brand.fonts` to the schema. |
| Light/dark | **IMPROVE** | A dark palette exists but cannot be reached. Decide deliberately: ship light-only, or wire a toggle. |
| Fonts (`System` + LL fonts through `@tiledev/tile-fonts`) | **KEEP** | This is the platform pattern. Bundle the app's own base face if the design needs it. |
| Screens (11,247 lines; nested tiles, map/FlatList, early returns, raw RN) | **REDO** | They cannot be parsed by the dashboard AST. amore-v2 needs flat JSX of tiles with `llPath`, and list and loading behaviour inside tiles. |
| `gen-live-layer-schema.mjs` + `live-layer.schema.json` | **REDO** | It is keyed to `useLL` literals, drops nested generics (tabs and menu missing), carries no defaults or instance ids, and emits dead controls. Generate from tile prop types plus the `llPath` instances in screens. |
| `src/live-layer.schema.ts` | **REDO** (delete) | A stale blueprint whose type vocabulary conflicts with the generator's. |
| `liveAlerts.ts` (toast copy and cart policy from LL, pure merge plus tests) | **KEEP** | A good pattern for non-tile LL config. Re-key it to the new LL API. |
| Jest setup | **IMPROVE** | Only pure-function tests. Add LL resolution and polling tests and a screen-shape lint (every tile has `llPath`, nothing nested, no map). |
| Maestro (deterministic / live-host split, label selectors) | **KEEP** | The structure and rules are right. Fix the label drift (`"Add to Bag"` vs `"Add to Cart"`) and add a web-preview smoke flow. |
| OTA (`TileUpdater.wrap` config, UpdateScreen slots, Wall/Storage/Debug hosts) | **KEEP** | Mature and well reasoned. The sourcemap-upload script is in old Amore's repository, though not in this copy (§1; corrected 2026-10-19). Keep one source for the app id instead of four. |
| `metro.config.js` / `babel.config.js` | **KEEP** | Minimal and correct. Verify the Reanimated 4 / worklets plugin is not double-applied. |
| `app.json` plugins | **KEEP** | Both local plugins are in old Amore's repository, though not in this copy (§1; corrected 2026-10-19: this row said they were missing and prebuild would fail). amore-v2 carries `withLogRocketSPM` and, since 2026-10-19, `withBaseFontWeight`. |
| `stage-kit.mjs` | **REDO** (drop) | It points at a non-existent `../tiledev-ui-kit`, and a local kit is not the amore-v2 model. |
| `packages/ui-kit` | **REDO** (do not carry) | A stale 0.1.0 snapshot, not resolved by Metro, not captured by `tile save`, and diverged from the published kit. |
| Error reporting port (`configureErrorReporter`), Sentry and LogRocket gating | **KEEP** | A sound design that keeps native modules out of the kit. Fix the gating bug. |
| Web preview compatibility | **IMPROVE** | The last preview boot is `ok:false`: cart-hold unbound `fetch`, a `shopify.init` race in RedoPrimer, an analytics fetch loop. amore-v2 must gate on a clean web boot. |

---

## Appendix A: sibling folders

- **`JOB2/amore`** (`amorefashion` 1.0.0, Tile app `7a7e937f0c58c07fe2645f4f`): an earlier version of the same app, from before the kit extraction.
  - It has a JS `App.js`, and its 86 tiles still live in `src/components/modules`. Its LiveLayerProvider is byte-identical to Amore's.
  - Its `README.md` (the six-token colour rules) and `DEFERRED.md` (the Tile app-id-in-four-places warning, and rebrand leftovers from K Marie) are worth reading once.
  - There is no code to take from it beyond what `amore-ui-kit` already has.
- **`JOB2/k-marie`** (`kmarieboutique` 6.0.1, Shop K Marie Boutique, Tile app `ce44fad4afa8a16a62e9caaf`): the original production storefront that Amore was ported from.
  - It has a checked-in `ios/` project, a `DEFERRED.md` with screen port status, 84 in-app modules, and an older, simpler LiveLayerProvider (`useLiveLayer`).
  - It does not matter for the rebuild's architecture. It is useful only as prior art for native and iOS configuration (OneSignal NSE, app groups).
- **`JOB2/themes/velvet-petal`**: a separate Apptile beauty storefront, 41 tiles, with `DESIGNS/`, a PRD and maestro flows. It also does not use `llPath`.
  - **It does matter:** its `src/core/providers/LiveLayerProvider.tsx` (474 lines) is the most complete LL client in the workspace. It has AsyncStorage hydration per app+env, a cache-busted manifest poll, foreground refresh, in-flight dedupe, pruning, `setCats`, and the dashboard `LL_DIRTY_BODY` live-preview bridge.
  - Use it as the starting point for amore-v2's provider. Change the interval to 45 s and replace its leaf-level tier fallback with the platform's pick-one-file rule.
