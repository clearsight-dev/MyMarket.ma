# Performance results

The measurements behind the image and list choices in docs/ARCHITECTURE.md (§6.4: performant-image,
FlashList over 15 items, FlatList at 15 or fewer). They were taken with an on-device perf harness:
release builds that timed the product page from the tap, an autopilot that opened products and
scrolled grids, and switches that ran the replaced libraries in the same build. **The harness was
removed on 2026-10-03** (Head of Engineering: "remove perf files"); it is in git at commit `fd2d649`
(`perf/` and `src/core/perf/`) if a decision needs measuring again.

## performant-image 0.2.1: new source in the same native view, 2026-10-11

The change: the image's `key` holds only the retry count, so a recycled grid cell gives its TurboImage
a new `source` instead of a new native view (the old one's load is cancelled, not left to finish after
its view is gone, the likely cause of the Nuke SIGSEGVs), and iOS sends the load event only when
someone listens (`onLoad`, or after a failure). Asked first (Head of Engineering): "WIll this hurt perf
at all?"

How: one local Release build of `com.clearsight.amore.v2` (dev channel, so no analytics, no OTA
waiting) built twice, identical but for the SDK in `node_modules` (0.2.0 published / 0.2.1 local). iPhone
14, iOS 26.6. Each run opens `collections/all` (two-column FlashList, a photo strip per card) and Maestro
flings 12 down and 12 up, twice (48 flings, ~3 min). One unmeasured warm-up run first fills the image
disk cache; then before, after, before, after. xctrace recorded 165 s from the first fling:
`--template "Activity Monitor" --instrument Hitches`, attached to the app (pair 1) or all processes
filtered to the app's pid (pair 2; see the platform doc's xctrace notes). Hitches: Instruments' own
(every one here was a single 16.7 ms frame). Late frames: frame lifetimes over 34 ms. Memory: physical
footprint, sampled each second.

| Run | Hitches | Hitch ms/s | Late frames | Memory mean / peak | CPU mean |
| --- | --- | --- | --- | --- | --- |
| before 1 (0.2.0) | 30 | 3.03 | 0.89% | 378 / 396 MB | 37.0% |
| after 1 (0.2.1) | 25 | 2.53 | 0.66% | 380 / 397 MB | 37.5% |
| before 2 (0.2.0) | 27 | 2.73 | 0.76% | 379 / 398 MB | 37.1% |
| after 2 (0.2.1) | 27 | 2.73 | 0.72% | 375 / 392 MB | 36.9% |

Result: no cost. Hitches 28.5 → 26 a run and late frames 0.83% → 0.69% on average, memory and CPU the
same; the differences are within run-to-run spread. No crash in either build: the phone's crash logs
(`devicectl device info files --domain-type systemCrashLogs`) have none for the app that day, over 12
completed fling runs (8 on 0.2.0, 4 on 0.2.1; 576 flings). Android was not measured: amore-v2 has no local Android project, and the emulator's
app is the production-signed 13.0.2.

Product page marks, ms from the tap:

| Mark | Meaning |
| --- | --- |
| `render` | the page's first render ran |
| `content` | title, price and gallery box laid out |
| `frame` | the frame after that layout: about when the shopper sees it |
| `image` | the first image drawn: `placeholder` (the card's cached image) or `image` (the gallery's own) |
| `full` | the full product (variants, media) in hand |

## Results by change, 2026-10-02

iPhone 14 (iOS 26.6, one run per variant, memory twice) and the Pixel 8 emulator on the Mac (one run
per variant; FlashList and FlatList three each). Every variant has today's product page (zoom
gallery, edge-to-edge media) and sdk-shopify 0.9.0. Product page: content mark, ms from the tap,
p50/p90. Grid: first card (ms), scripted-scroll JS frames slow/hitches per 8 s (cold round, warm
round), memory after the grid run (iPhone: physical footprint from xctrace Activity Monitor; Android:
total PSS), Android UI-thread janky frames.

| Variant | PDP first | PDP repeat | PDP after restart | First card | Scroll cold | Scroll warm | Memory | UI jank |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **iOS** expo-image, Views grid (before) | 47/56 | 47/60 | 48/56 | 82 | 13/1 | 0/0 | 301 MB | |
| **iOS** TurboImage, Views grid | 46/67 | 49/55 | 48/56 | 80 | 12/1 | 0/0 | | |
| **iOS** performant-image, Views grid | 45/73 | 52/63 | 48/56 | 84 | 13/1 | 0/0 | 143 MB | |
| **iOS** performant-image, FlashList (now) | 55/77 | 60/70 | 57/73 | 68 | 10/0 | 4/0 | 79 MB | |
| **iOS** performant-image, FlatList | 49/53 | 49/62 | 48/62 | 77 | 12/6 | 6/0 | 102 MB | |
| **Android** expo-image, Views grid (before) | 25/57 | 38/45 | 38/42 | 110 | 24/17 | 5/30 | 825 MB | 15.9% |
| **Android** performant-image, Views grid | 25/39 | 38/43 | 37/47 | 62 | 72/2 | 8/0 | 368 MB | 21.0% |
| **Android** performant-image, FlashList (now) | 33/39 | 37/44 | 41/48 | 50 | 20/0 | 21/1 | 271 MB | 11.7% |
| **Android** performant-image, FlatList | 35/42 | 39/44 | 39/46 | 52 | 27/1 | 17/0 | 329 MB | 9.8% |

What each change did:
- **expo-image → performant-image:** memory halved on both (iPhone 301 → 143 MB, Android 825 → 368 MB).
  On Android the grid's first card went 110 → 62 ms and the warm scroll's 30 hitches (over 50 ms)
  went to none. Product-page opens unchanged. The expo-image variant decodes at full size
  (`allowDownscaling={false}`), as the tiles did so a page could reuse a card's bitmap. That
  setting is where the memory went; performant-image keeps the reuse (`memoryCacheKey`) without it.
- **performant-image's iOS placeholder fix** (TurboImage → performant-image): no measurable cost.
- **Views grid → FlashList:** memory down again (iPhone 143 → 79 MB, Android 368 → 271 MB) and the
  first card sooner (84 → 68 ms, 62 → 50 ms). On Android the cold scroll's slow frames went 72 → 20. The
  warm scroll has a few more slow JS frames (cells re-render as they are reused), none over 50 ms.
- **The product gallery on FlashList costs every product-page open about 8–10 ms on the iPhone**
  (repeat p50 52 → 60, after restart 48 → 57), and a little on Android's first open. FlashList lays
  out once more before its first frame, and a 7-slide pager has nothing to recycle.
- **FlatList instead of FlashList** (the grid still the scroller): about as smooth (emulator runs
  vary run to run), more memory (iPhone 102 vs 79 MB, Android 329 vs 271 MB), and the gallery
  doesn't pay the 8–10 ms.

Not measured: the live rail (Home only; the grid run uses Home & Gift, Fashion and Jewelry), and
iOS UI-thread frames (no CLI equivalent of `gfxinfo`). The emulator runs on the Mac's CPU: confirm
on a mid-range Android phone.

## Results, 2026-10-01

Release builds, iPhone 17 simulator (iOS 27) and Pixel 8 emulator (Android 16), sdk-shopify 0.9.0
(local build), 30 opens per row. ms from the tap; p50 / p90.

| | content | next frame | first image | full product |
| --- | --- | --- | --- | --- |
| **iOS** first open (card's keys + variants) | 17 / 23 | 17 / 23 | 17 / 23 (card image) | 222 / 256 |
| **iOS** repeat open | 20 / 24 | 32 / 32 | 20 / 27 | 14 / 17 |
| **iOS** after a cold restart | 23 / 29 | 29 / 33 | 23 / 29 | 14 / 22 |
| **iOS** cache off | 254 / 293 | 265 / 299 | 260 / 298 | 254 / 290 |
| **Android** first open | 23 / 28 | 35 / 39 | 50 / 83 (card image) | 229 / 256 |
| **Android** repeat open | 25 / 44 | 35 / 55 | 50 / 84 | 14 / 33 |
| **Android** after a cold restart | 25 / 69 | 37 / 86 | 67 / 116 | 16 / 49 |
| **Android** cache off | 278 / 321 | 299 / 352 | 323 / 386 | 268 / 320 |

**Real device, 2026-10-02: iPhone 14 (iOS 26.6)**, same build and products, opened by the on-device
autopilot (navigation from the card's press onward; the finger-to-onPress part isn't included):

| | content | next frame | first image | full product |
| --- | --- | --- | --- | --- |
| **iPhone 14** first open | 59 / 74 | 78 / 89 | 59 / 76 (card image) | 277 / 424 |
| **iPhone 14** repeat open | 59 / 67 | 68 / 78 | 59 / 67 | 51 / 56 |
| **iPhone 14** after a cold restart | 63 / 80 | 65 / 83 | 64 / 80 | 54 / 58 |
| **iPhone 14** cache off | 280 / 324 | 284 / 328 | 293 / 335 | 274 / 323 |

**Image library swap, 2026-10-02: iPhone 14, expo-image → `@tiledev/react-native-performant-image`**
(0.2 local, TurboImage: Nuke on iOS), same autopilot and products. Both builds have `useProductPage`; the
second also has the zoom gallery and the edge-to-edge media. ms from the tap, p50 / p90, cache on:

| | content | next frame | full product |
| --- | --- | --- | --- |
| first open, expo-image | 61 / 79 | 61 / 94 | 252 / 288 |
| first open, performant-image | 58 / 81 | 71 / 96 | 260 / 393 |
| repeat open, expo-image | 56 / 68 | 59 / 77 | 49 / 60 |
| repeat open, performant-image | 56 / 63 | 58 / 75 | 49 / 52 |
| after restart, expo-image | 57 / 71 | 58 / 82 | 51 / 59 |
| after restart, performant-image | 60 / 67 | 62 / 69 | 49 / 54 |

A tie within noise (6 samples per first-open and restart row; full product on a first open is the
network). TurboImage runs through the new architecture's interop layer and costs nothing measurable here.
The "first image" column isn't compared: expo-image reported `onDisplay`; TurboImage has no display
event, so the slide reports its first layout, the frame it draws its in-memory placeholder in.
Android not measured yet: Coil's caching is where the two libraries differ most.

On the phone about 40 ms of every open passes before the page's first render (`render`: the
navigation push and the React work to reach the screen; 5 ms on the simulator). It is the biggest
single cost left, and the place to look next.

Every cached open had the variant picker and a live Add to Cart at first render (`picker: true`).
Simulator and emulator run on the Mac's CPU: confirm on real devices (a mid-range Android above all)
before calling the target met.

What moved the numbers, in order:
1. Grids request a Shopify-sized card image (660) and draw it with expo-image; the PDP draws that
   exact URL first. Unseen product, first image: 991 ms → 12 ms (web preview).
2. sdk-shopify: a cold start followed by a grid read hid the device's full products (fixed in 0.9).
   After restart, full product: ~240 ms (network) → 16 ms.
3. The placeholder is always the card-sized URL, decoded at its own size (`allowDownscaling={false}`),
   so Android reuses the card's bitmap. Android repeat open, first image p90: 134 → 83 ms.
4. sdk-shopify 0.9 keeps options, variants, stock and description with every list read, so the
   picker and Add to Cart are live in the first frame instead of after ~230 ms.
