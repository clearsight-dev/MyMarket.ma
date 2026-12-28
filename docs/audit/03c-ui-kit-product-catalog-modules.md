# Audit: ui-kit product, PDP, catalog and content modules

This covers 18 modules plus `FilterSheet01/PriceRangeSlider.tsx` in `@tiledev/live-shopify-ui-kit` (repo `JOB2/tiledev/live-shopify-ui-kit`, `src/modules/*`). The audit was read-only. This file is a condensed copy of a sub-agent report, and line references point into that repo.

## Headline findings

1. **`ProductSheet01` breaks the README's "no data fetching, no writes" claim.**
   - It calls `useWishlist()` (L37, L159), which throws when no `ShopifyProvider` is present.
   - It writes to the wishlist (L452).
   - It opens the system share sheet (L261).
   - It takes the `useProductByHandle` / `useAtcBar` hooks as props and calls them conditionally, so hook order breaks if those props change between renders (L196, L204).
2. **Two money formatters appear on the same screens.**
   - Kit `utils/money.formatMoney`: symbol map, `toFixed(2)`, no grouping, ignores the shop's `moneyFormat`. Used by ProductCard01 and WaitlistCard01.
   - SDK `formatMoney`: used by Price01, PdpPriceRow01 and FilterSheet01.
   - AddToCartSheet01 takes a preformatted string, a third contract.
   - The barrel re-exports the kit version under the SDK's name.
3. **`AtcBar01` never reads 5 of its props:** `product`, `variant`, `referringPage`, `performAdd`, `onAdded`. So the live-room `performAdd` passed in by ProductSheet01 is silently dropped.
4. **Price slider desync.** `PriceRangeSlider` never syncs from its `value` prop. After Clear All, the thumbs and labels keep the old range, and the next drag commits a stale value.
5. **iOS VoiceOver can't reach sheet buttons.** In AddToCartSheet01, FilterSheet01 and SortSheet01, the backdrop and tap-swallowing `Pressable` wrappers collapse the sheet into one accessible element.
6. **Rich text drops words.** The case-insensitive ` (BULLET|BREAK) ` marker regex (`lib/richTextHtml.ts:131`) removes ordinary words: "coffee break" loses "break".
7. **SortSheet01's scrim turns white in dark mode** (`withAlpha(onBackground)` instead of `MODAL_SCRIM`).
8. **Invisible borders.** `control` = `fill` = `colors.background` in AtcBar01 (unselected plan chips, stepper, disabled ATC) and in ProductSheet01's corner discs.
9. **Inconsistent font scaling.** WaitlistCard01 and AddToCartSheet01 skip `fs()`, so WaitlistCard01 renders at 12.25pt where ProductCard01 renders at 10pt.
10. **Optional peers imported statically from the root barrel.** `expo-video` (ProductMediaSlider01) and `react-native-image-pan-zoom` (ProductZoom01) are imported at top level, so an app without them cannot bundle. Accordion01 also has a module-load side effect even though the package declares `"sideEffects": false`.
11. **Video tap intent dropped.** ProductRail01 and WishlistGrid01 hardcode `{ playVideo: false }`, so tapping an image never opens the video. ProductGrid01 forwards the intent correctly.
12. **Merchant leftovers:**
    - K Marie (`shopkmarieboutique.com`, "K Marie cloud save")
    - Sparkl (`<!--SPARKL-BOM-->`)
    - Merchant copy shipped as defaults: "This piece has gone", "Pre-Authorize", `DEFAULT_SORT_ID`

## Other notable bugs

- **ProductCard01:**
  - Its image fallback skips variant images, which `utils/images.imageUrlOf` handles.
  - `hasDiscount` compares minimums that can come from different variants, so it can show a false strike-through.
- **ProductMediaSlider01:**
  - When `initialIndex` changes, the list doesn't scroll, so the dots and controls go out of sync with the visible slide.
  - It creates an empty-source video player for external videos.
  - Every video slide mounts its own player and loads its source at once.
- **ProductZoom01:**
  - The close button sits at a hardcoded `top: 48`, ignoring the safe area.
  - Stale natural size when the URI changes.
  - Suspected: tap coordinates are misread, so taps on a letterboxed picture close the viewer. Needs device verification.
- **FilterSheet01:**
  - It re-seeds the draft whenever the parent passes new array identities, wiping in-progress edits.
  - Fractional price bounds round, which silently excludes products (for example, 12.50 becomes 13).
- **PriceRangeSlider:**
  - It is not operable by screen reader: `adjustable` with no value or actions.
  - `runOnJS` fires on every pan frame, contradicting its own doc.
- **VariantSwatches01:**
  - The "Select a ${name}" text is hardcoded.
  - It ignores `isValueAvailable`, so unavailable combinations get no visual cue.
- **Other components:**
  - WishlistGrid01 reads a raw Shopify ID aloud as its accessibility label.
  - `sortOptionFor` falls back to "featured", not `DEFAULT_SORT_ID`.
  - `PdpFooter01` is really `PdpPriceRow01`, and the barrel exports both names.

## Web-preview risks

- **Highest risk: PriceRangeSlider.** It uses Reanimated 4 worklets plus RNGH gestures, so the dashboard bundler needs the worklets Babel plugin.
- **Provider required:** ProductSheet01 throws in the preview when no ShopifyProvider or SafeAreaProvider is present.
- **Deprecation warnings:** the `pointerEvents` prop triggers RNW warnings in ProductCard01, PdpOverlayControls01 and WaitlistCard01.
- **Unmapped role:** `accessibilityRole="imagebutton"` maps to no role on web.
- **Props types unusable in the preview.** No `*Props` type is exported from the barrel, and `src/index.ts` says subpath imports don't resolve in the Tile web preview. So preview code can't import any props type.

## Cross-cutting issues

- **Types:**
  - `getThemeValue` returns `any`, so every theme colour is untyped and gets cast with `as string`.
  - `AtcBarPlan` has `[key: string]: any`.
  - Plain types are used where a `T*` alias exists, for example `handle: TText` instead of `TShopifyCollection`, `shopUrl: string` instead of `TUrl`, `imageUrl: TText` instead of `TImage`, and `maxHeight` instead of `TDimension`.
- **Duplication:**
  - Only 4 modules use `BottomSheet01`. AddToCartSheet01, FilterSheet01, SortSheet01 and ProductSheet01 each hand-roll their own sheet, with three different scrims.
  - "Default Title" checks appear 4 times.
  - The grid spacer logic appears twice.
  - Variant matching appears twice.
  - The star and video badge appear twice.
  - `IconName` is redeclared 7 times and `REM = 14` 26 times.
  - `PRESS` opacity constants are mostly ignored.
- **Accessibility:**
  - No favourite toggle exposes selected or checked state.
  - All 6 Pressables missing a label are backdrop or tap-swallower wrappers.
- **Performance:**
  - Nothing is memoised.
  - Grids use O(n²) `favoriteIds.includes`.
  - `parseHtml` runs on every render.
  - Thumbnails aren't CDN-sized, e.g. 178 kB instead of 58 kB.
- **Documentation:** TSDoc covers roughly 25–40% of props, and many comments point at host-app files that don't exist in the kit.
