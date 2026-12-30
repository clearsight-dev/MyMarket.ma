# MyMarket.ma

The MyMarket.ma shopping app for iOS and Android, built on Tile (Expo / React Native). It is a rebuild of the live Apptile app (`897d4719-7f1b-495b-ab55-4ead270124f4`) with the same design and features and better performance.

- **Store:** Shopify `mymarket-ma.myshopify.com` (website `www.mymarket.ma`)
- **Bundle ids:** `ma.mymarket.app` (iOS), `ma.mymarket.app.android` (Android)
- **Link schemes:** `mymarket://`, `shop.24897716302.app://`, and the `https://www.mymarket.ma` links
- **Tile app:** `250d91f6255bc64942eb37b4` (`tile.json`)
- **Apple team:** `8SQ493N52G`

## Versions

The two stores number their versions separately, both in `app.json`. Bump them, and commit, before every store build.

| | Version | Build |
|---|---|---|
| Android | `expo.version` | `expo.android.versionCode` |
| iOS | `expo.ios.version` | `expo.ios.buildNumber` |

## Languages

French (the base), English and Arabic. The shopper picks one in Profile; prices stay in MAD. The Shopify language codes are `FR`, `EN` and `AR`.

- **App text** is written in English in the code and wrapped in `tr("…")` (`src/core/language/appText.ts`); its translations are in `src/core/language/appText/`.
- **Content a PM can set** is in the Live Layer, one complete file per language, never merged: `live-layer/store-content.json` (French), `store-content.en.json` and `store-content.ar.json`. All three must fill the same places.
- **Arabic is laid out right to left** (`src/core/language/direction.ts`). A phone restarts the app once to change direction. Lay rows out with `flexDirection: "row"` and `start` / `end`, never a fixed left or right. The bottom bar keeps its order in every language.

## Environments

The updater channel in `app.json` (the `@tiledev/tile-updater` plugin) decides which Live Layer the app reads:

- `production`: the prod Live Layer. Store builds must ship with `production`.
- any other channel, and the web preview: the dev Live Layer.

## Run

```bash
npm install
tile preview --web     # live preview, re-renders on every save
tile check             # does it compile
npm run typecheck
npm test
npm run verify         # every check CI runs
```

**On an Android phone or emulator, with Metro** (code changes show without a new build):

```bash
npx expo prebuild --platform android     # generates android/
npx expo run:android                     # builds the debug app, installs it and starts Metro
```

With the debug app already installed, `npx expo start` is enough. On a USB phone, run `adb reverse tcp:8081 tcp:8081` first. If another app's Metro (Leziter's) already has port 8081, add `--port 8082` to both commands and use 8082 in `adb reverse`. Build again only after a native change (a native package, a plugin, or `app.json`). For iOS use `npx expo run:ios`. `ios/` and `android/` are generated and not in git.

**Secrets are not in git.** `.env` (the Tile app id for updates, and Sentry), the Android keystore and the App Store key are kept outside the repo; ask the team for them. Cloud builds don't read `.env`: their values and signing keys are in Tile (`tile build env list`, `tile build credentials show`).

## Ship

- **Store builds:** `tile build create --platform ios|android --profile production`.
- **JS-only updates (OTA)** to installed apps: `npm run ota:deploy` (it refreshes and checks the bundled Live Layer copy first). Roll back with `tile ota rollback <channel>`.
- **Tile save:** `npm run save -- "what changed"`, never plain `tile save`, which lowers `react-native-worklets` to 0.13.0 (it can crash iPhones). The command points `tile save` at the empty version list in `scripts/no-version-pins.json`, so it leaves package.json alone.
- **Live Layer:** the Tile dashboard, or `scripts/live-layer-publish.mjs`, which is a dry run without `--yes`.
- After changing a tile's fields: `npm run schema`. After publishing content: `npm run live-layer:snapshot`. While production has nothing published, phones show the copy bundled in `src/config/liveLayerSnapshot.json`.

## Services

Configured in `app.json` under `extra`: Shopify Storefront and Customer Account, OneSignal push, Segment, Apptile analytics, Sentry and LogRocket. The Shopify checkout opens in a web view.

**Analytics** only sends from a release build on a phone, on the `production` channel. Segment gets a fixed list of events and fields, the live Apptile app's: `src/core/analytics/segmentEvents.ts`.

## Layout

```
App.tsx                provider tree + OTA wrap
app.json               native identity, plugins, and runtime config under `extra`
tile.json              Tile app id
plugins/               local Expo config plugins
firebase/              Firebase config files (iOS and Android)
live-layer/            Live Layer content, one file per language
live-layer.schema.json the fields a PM can set (generated: `npm run schema`)
src/
  core/                providers, language, analytics, services, hooks, overlays
  components/modules/  the tiles screens are made of
  navigation/          tabs, TabBar, linking
  screens/             one folder per screen
  config/              typed runtime config read from app.json, Live Layer snapshot
scripts/               checks, schema generation, Live Layer and OTA helpers
docs/                  architecture and platform notes
```

## More

- `docs/ARCHITECTURE.md`: how the app is put together
- `docs/00-platform-context.md`: Tile platform notes
- `docs/` and `TASKS.md` came with the base this app was copied from, so parts of them describe other stores.
