# Audit: ui-kit `src/ui/` primitives and general modules

This covers the `ui/` folder (Button, Input, Text, icons) and 18 general modules in `@tiledev/live-shopify-ui-kit` v0.3.0: headers, tabs, section headers, collections, banners, empty states, search, sheets, dialogs, buttons, the loading overlay and list rows. The audit was read-only. This file is a condensed copy of a sub-agent report, and line references point into `JOB2/tiledev/live-shopify-ui-kit/src`.

## Headline findings

1. **Mostly presentational, with one violation.** `CollectionsGrid02` runs its own async lifecycle: it fans out `resolveArtwork()` promises, holds the fetched state, drops tiles by policy and reports errors through `captureError` (`:84-113`). Smaller departures:
   - `BottomSheet01` keeps a module-global `openSheets` counter.
   - `CategoryBrowser01` chooses which navigation callback to call and rewrites CDN image URLs.
   - `LoadingOverlay01` and `SearchHeader01` hardcode app meaning ("Updating your cart"; star = Favorites).
2. **No heavy native dependencies in this group.** None of these files uses gesture-handler, reanimated, expo-\*, webview or the SDKs. What they do use:
   - Ionicons, in 7 files
   - safe-area-context, in 2 files
   - react-native-svg in SearchEmptyArt. It is an optional peer, but the root barrel imports it statically.

   `BottomSheet01` has no drag-to-dismiss; its grabber is decorative.
3. **Accessibility defects.**
   - `ui/Button` has no role or state.
   - Both confirm dialogs nest accessible Pressables (backdrop and panel), which collapses the dialog into one VoiceOver element on iOS. The code notes that Maestro sees an empty hierarchy because of this.
   - `LoadingOverlay01` doesn't hide the content underneath from screen readers.
   - `ui/Input` doesn't associate its label with the field.
   - The TopTabs container has no `tablist` role.
4. **Consolidation the comments claim never happened.**
   - 13 slide-up sheets hand-roll their own `<Modal>`; `BottomSheet01` has only 3 consumers.
   - `ui/Button` and `ui/Input` have 0 consumers.
   - `EmptyState01` has 0 consumers.
   - `AccountRow01` still duplicates `ListRow01`.
   - `AccountSection01` and `SettingsSection01` duplicate `SectionHeader01`.
   - `SECTION_HEADING` has 0 consumers.
   - `SearchHeader01` re-implements `HeaderIconButton01` and its badge.
   - 27 modules redeclare `IconName`.
5. **Bugs:**
   - **CollectionsGrid02: stale state.** The effect depends only on the joined handles, and an `eslint-disable` suppresses the warning. Editing a label in the Live Layer never shows. It also renders `null` until *all* lookups finish, and duplicate handles collide as keys.
   - **StackedConfirmDialog01: scrim goes light in dark mode.** It uses `withAlpha(onBackground)` instead of `MODAL_SCRIM`.
   - **SearchHeader01: dead buttons and a bad placeholder.** It renders Favorites/Cart buttons that do nothing by default. The placeholder is full ink colour, and there's no `onSubmitEditing`.
   - **SectionHeader01: `padding` footgun.** A partial TSpacing overwrites the density padding with `undefined`.
   - **TopTabs01: initial tab not scrolled.** An initially active tab that's off-screen is never scrolled into view.
   - **ConfirmDialog01 and PrimaryButton01 `quiet`: invisible buttons.** The fill is the same colour as the panel.
   - **SearchEmptyArt: two colours instead of three.** Two defaults are identical.
   - **ui/Button: possible crash.** It has no `default` variant branch and crashes on an unknown variant.
   - **Busy-state layout jumps.** Button, ConfirmDialog01 and StackedConfirmDialog01 change size when their busy spinner appears.

## Barrel and type exports

- **Types can't be imported in the preview.** Only default components, `HeaderSlot01` and `type SuggestionPill` are in the barrel. No `*Props` interface, `TopTabItem`, `HEADER_BUTTON_SIZE`, density, size or variant type is reachable from the root, and the root is the only entry the Tile web preview resolves.
- **The barrel pulls in everything.** It re-exports `live/`, `hooks/` and every module, so importing one simple tile also evaluates the expo-video, reanimated and gesture-handler tiles.
- **Stale package name.** Two files still say `@tiledev/ui-kit`: `ui/index.ts:1` and `theme/index.tsx:66`.

## Icons

- **One icon set.** Ionicons names arrive as strings and are cast to `IconName` (9× `as IconName`, 1× `as never`), so any string type-checks. An unknown name renders a `?` glyph.
- **Web risk.** The Ionicons `.ttf` has to resolve through the dashboard preview bundler, and that isn't verified. If it doesn't resolve, every icon renders blank. `expo-font` is not a declared peer.

## Hardcoded values and consistency

- **Theme typing.** `getThemeValue` and `withAlpha` return `any`, which is why there are 15 `as string` casts.
- **Font sizes that bypass `fs()`:** AnnouncementBar01, CollectionsGrid02 and CollectionsCarousel02. Icon sizes are literal numbers.
- **Constants.**
  - `REM = 14` is redeclared in 26 modules, left over from the source app's NativeWind styling.
  - The `PRESS` opacity constants exist but none of these files use them. They hardcode six different values from 0.5 to 0.9, and Button and TopTabs have no pressed feedback at all.
- **Colours.** `LoadingOverlay01` uses `#0008`, which contradicts its own doc, the shared `MODAL_SCRIM #0003`. The `"transparent"` literals are fine.
- **Tests.** There are 0 component tests; `evals/` covers only pure helpers and packaging.
- **Docs.** About 35% of props are documented, with frequent doc/code drift: defaults described wrongly, a "muted" label that is actually ink, and header geometry that doesn't match the code.

## Web-preview conditions

All 23 files plausibly render on react-native-web if these conditions hold:
- A `SafeAreaProvider` is mounted.
- `__DEV__` is defined by the bundler.
- `react-native-svg` is installed.
- The Ionicons font resolves.

Expect deprecation warnings for `accessibility*` props, `pointerEvents` passed as a prop, and `shadow*` styles.

## Leftovers

- "k-marie" / "K Marie" in `utils/images.ts`, `utils/money.ts`, LiveNowHero01, ProductZoom01 and RewardsBubble01.
- Store-specific comments: Activewear tabs, Kimonos suggestions, "New This Week", "rose spinner", "Disable General Notifications", ENG-498, "legacy Menu page".
- "host" meaning the app, in `Text.tsx` and throughout `theme/index.tsx`.
