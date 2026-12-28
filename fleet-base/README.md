# fleet-base/

The declaration every fleet app (a merchant's copy of this app, cloned at a fleet tag) reads in place. Data only:
nothing in the app imports it and it changes no runtime behaviour.

| File | What it says |
|---|---|
| `free` | paths a fleet app may change freely: the files `docs/ARCHITECTURE.md` §1.1 lists as a store's (identity, brand assets, Live Layer content, the README's first section, its Home tabs) and the tooling a fleet app adds. The theme is not one: a store's colours are its Live Layer |
| `bound` | paths a fleet app never changes; a change is made here and merged down |
| `identity.json` | `baseAppId` (this app's own Tile app), the Tile `blueprint` a fleet app is created from, `packageManager`, and `fields`: every value in `app.json` / `tile.json` that names ONE app |

`fields[].source` says where a new fleet app's value comes from at creation: `brand` (the merchant's app name),
`slug`, `scheme` (from the slug), `appId` (the new Tile app), `key` (the merchant key), or `owed` (no neutral
default: the creator writes `OWED:<field>` and the app's pre-build identity gate fails until the merchant supplies
it). Paths are dotted; a number indexes a list (`expo.plugins.3.1.appGroupName` is the OneSignal plugin's options),
so reordering `expo.plugins` means updating those paths in the same commit. `npm run test:checks`
(`scripts/lib/fleet-base.test.mjs`) fails when they drift: every declared path must have a value, and a plugin's
option must be set by exactly one plugin, the one at the declared position. It also fails on a path `free` or
`bound` names that this repository doesn't have.

Owed since 2026-10-27 (they would otherwise ship as Amore's): `expo.version`, `ios.buildNumber` and
`android.versionCode` (a store moving from an earlier app continues its own numbers), `extra.storeCredit.source`
(`"shopify"` or `"tile"`; a store with no store credit then removes `extra.storeCredit`), and the splash and Android
icon background colours (the `expo-splash-screen` plugin's two `backgroundColor`s, `android.adaptiveIcon`).

Per-store values that are blank in the base, so a fleet app inherits nothing of Amore's: `extra.brand.rewardsUrl`,
`extra.brand.deleteAccountUrl`, `extra.tile.liveLayerCategory` and `extra.liveSelling.videoCollectionId`. A store
sets them when it has them. `deleteAccountUrl` matters before a store submission: a shopper who can create an
account in the app must be able to start deleting it there (App Store Guideline 5.1.1(v)).

It rides every fleet-ready tag. Before cutting one, check it with the template's
`python3 harness/fleet/fleet.py declaration --check` (agentic-dev-template), which validates presence and schema.
A value that is an `OWED:` placeholder here blocks fleet app creation until it is filled (none today: `blueprint` is `d2c-base`, 2026-10-27).

## The blueprint

This app is published on Tile as the blueprint `d2c-base` ("D2C Base": the base without live selling). The id `base`
belongs to Tile's blank Expo starter, and a publish replaces a blueprint by id, so this app never publishes as `base`.

Publish it from a commit on the `d2c-base` branch (in `clearsight-dev/amore-v2`, beside the Amore base's `main`; tags
`d2c.<version>`), sending every file git tracks (`git archive HEAD`) to `POST /api/admin/blueprints`
with the admin key. Don't use tile-backend's `scripts/publish-blueprint.mjs --dir`: it walks the folder, so it sends
untracked files (a generated `ios/`) and drops `.mjs` files (all of `scripts/`), dotfiles and `free` / `bound`.
Publishing again with the same id replaces it. After a publish, create an app from it, pull that app, and compare its
files with the commit: only `tile.json` differs (the new app's id).

An app made with `tile init --blueprint d2c-base` gets a new id in `tile.json` only. Every other `identity.json` field
still names this app (`expo.extra.tile.appId` is `cab3bf9d…`, so its Live Layer reads this app's) until the fleet
creator fills them.
