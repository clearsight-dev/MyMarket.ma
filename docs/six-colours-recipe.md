# Six colours: converting a tile

**Done 2026-10-22:** every tile is converted (the four batches below), `src/core/providers/ThemeProvider/oldColourNames.ts` and `scripts/lib/old-colour-names-allowed.json` are gone, and an old name is no colour anywhere (ARCHITECTURE §7.3.1, §6.2 rule 19). This page stays as the record of how, and its table as what a store's published values are rewritten to (`scripts/live-layer-republish.mjs`).

**Decided 2026-10-22, Head of Engineering:** "It should always have 6 colors: primary, accent, background and onPrimary, onAccent, onBackground. If a color is other than these 6, it ideally comes from the Live Layer directly as a hex rather than colors.muted or something." Old names: "drop old names". How it works is in [ARCHITECTURE.md §7.3.1](ARCHITECTURE.md#731-six-colours-decided-2026-10-22-head-of-engineering) and §6.2 rule 19. This page is the recipe a batch follows for each tile, so every tile comes out the same.

Done already (branch `six-colours`): the theme, `getThemeValue(value, fallback)`, the Settings panel (its Theme Colours group then; since 2026-10-22 not in the schema at all, Head of Engineering: "Don't expose in live layer schema; it's added via a UI into live layer." The dashboard's own Theme UI writes `app.theme.colors`, which the app reads as before), the check, Amore's published values, the app's own screens and bars, every test's read of a dropped colour (`THEME.colors.muted.light` became `"#707070"`, `THEME.colors.text.light` became `THEME.colors.onBackground.light`), and three tiles as the pattern: `MenuLink01`, `EmptyState01`, `CartOrderNote01` (commit "MenuLink01, EmptyState01, CartOrderNote01: the six colours").

## What each old name becomes

The tile's default is the colour the name had in the base (`THEME` before 2026-10-22), written out; `text` is renamed. **Icon inks follow the text** (Head of Engineering, 2026-10-22: "Icons → onBackground"): `icon`, `emptyIcon` and `videoIcon` were the text's ink in the base, Amore and K-Marie, so they become `colors.onBackground` and keep following each store's theme, with nothing to publish per tile. Use this table and nothing else, so every tile agrees.

| Old name | Becomes | Uses in tiles (2026-10-22) | What it was |
|---|---|---|---|
| `colors.text` | `"colors.onBackground"` | 442 | words and icons on the page |
| `colors.muted` | `"#707070"` | 179 | secondary words (ink at 60%) |
| `colors.surface` | `"#F1F1F1"` | 130 | soft panels, placeholders (ink at 6%) |
| `colors.border` | `"#E2E2E2"` | 118 | lines and outlines (ink at 12%) |
| `colors.elevated` | `"#FFFFFF"` | 73 | cards, sheets, the header |
| `colors.control` | `"#D4D4D4"` | 42 | control outlines, a switch's track (ink at 18%) |
| `colors.scrim` | `"rgba(17,17,17,0.45)"` | 33 | behind controls over video |
| `colors.destructive` | `"#B3261E"` | 28 | errors, removing something |
| `colors.backdrop` | `"rgba(0,0,0,0.2)"` | 22 | the wash behind a sheet |
| `colors.brandSoft` | `"#E2E2E2"` | 15 | a soft tint (pills, the confirm circle) |
| `colors.hairline` | `"#ECECEC"` | 4 | a lighter line (ink at 8%) |
| `colors.warning` | `"#111111"` | 2 | a card's flag |
| `colors.overlay` | `"#111111"` | 2 | a card's video badge |
| `colors.icon` | `"colors.onBackground"` | 2 | header and row icons |
| `colors.dotInactive` | `"#B8B8B8"` | 2 | a slider's other dots (ink at 30%) |
| `colors.videoIcon` | `"colors.onBackground"` | 1 | the photo slider's controls |
| `colors.success` | `"#111111"` | 1 | savings, free gifts |
| `colors.secondary` | `"#111111"` | 1 | a colour to pick; no tile drew it on its own |
| `colors.logout` | `"#585858"` | 1 | the log-out row (ink at 70%) |
| `colors.emptyIcon` | `"colors.onBackground"` | 0 (EmptyState01's, done) | the empty-state icon |
| `colors.info` | `"#111111"` | 0 | a colour to pick |
| `colors.backdropStrong` | `"rgba(17,17,17,0.4)"` | 0 | the heavier dialog wash |

`colors.primary`, `colors.accent`, `colors.background` and `colors.onPrimary` stay as they are. `colors.onAccent` is new: the words on an accent fill, where a tile has one (a fill in `colors.accent` whose words were `colors.onPrimary` may say `colors.onAccent` now; it is white in the base, as onPrimary).

The same table is `OLD_COLOUR_NAMES` in scripts/lib/six-colours.mjs (the republish script rewrites a store's values with it); until the last batch it was also in src/core/providers/ThemeProvider/oldColourNames.ts, which a test kept the same.

## The recipe, for one tile

Work in `src/components/modules/<Tile>/`. Change no other tile, no screen, nothing in `src/core`.

1. **`index.tsx`: every colour field's default goes to where the tile draws it.** For each `TColor` prop:
   - **A default in the props** (`dividerColor = "colors.border",`): delete the `= …`, and give the default, mapped by the table, as the second argument of every `getThemeValue` that draws it: `getThemeValue(dividerColor)` → `getThemeValue(dividerColor, "#E2E2E2")`. Keep the six as they are: `buttonColor = "colors.primary"` → `getThemeValue(buttonColor, "colors.primary")`. Every colour field moves, the six too, so a bad publish of any of them draws the default.
   - **`?? "colors.x"` at the call:** `getThemeValue(priceColor ?? "colors.text")` → `getThemeValue(priceColor, "colors.onBackground")`.
   - **`colorOr(x, "colors.y")` / `wordsOr(x, "colors.y")`, later drawn with `getThemeValue`:** `getThemeValue(x, "<mapped y>")` where it is worked out, and draw the result as it is (no second `getThemeValue`). Delete the helper when nothing else uses it. (`getThemeValue` already treats a blank as unset; the helper let a published bad value through to draw nothing.)
   - **A default that depends on something:** `getThemeValue(quickAddTextColor ?? (filled ? "colors.onPrimary" : "colors.primary"))` → `getThemeValue(quickAddTextColor, filled ? "colors.onPrimary" : "colors.primary")`.
   - **Another field of the same role first** (rule 17's "a fill to another fill"): `getThemeValue(viewCartColor ?? buttonColor ?? "colors.primary")` → `getThemeValue(viewCartColor, getThemeValue(buttonColor, "colors.primary"))`.
   - **A fill whose default is none:** `rowColor ? getThemeValue(rowColor) : undefined` → `getThemeValue(rowColor)`; no second argument (it draws nothing unless the PM sets a colour). `"transparent"` stays a default where the tile had it.
   - **A colour no field sets:** `getThemeValue("colors.muted")` → `"#707070"` (no call). One of the six stays a call: `getThemeValue("colors.onBackground")`. `withAlpha(getThemeValue("colors.text"), 0.5)` → `withAlpha(getThemeValue("colors.onBackground"), 0.5)`.
   - **A token in a constant, a style or a child's prop** (`const inkDefault = over ? "colors.onPrimary" : "colors.text"`, `textColor={colorOr(sheetTextColor, "colors.text")}`): map it the same way; where a child takes a colour field, resolve it in the tile with `getThemeValue(field, default)` and pass the resolved colour down.
   - **Resolve once** where a colour is drawn in several places (`const lineColor = getThemeValue(dividerColor, "#E2E2E2")`), or give every call the same default. Different defaults for one prop are allowed but `check:tiles` then can't check a layout's first value against it.
   - **The prop's doc comment says its default in plain words:** `/** Default: light grey, #E2E2E2. */`, `/** Default: the theme's onBackground. */`. A comment that quotes an old name (`Default: "colors.muted"`) counts as a use in the check.
2. **`fixtures.ts`:** every old name mapped by the table (`rowColor: "colors.surface"` → `rowColor: "#F1F1F1"`). A fixture for a bad publish uses a value that is no colour but never `colors.<a made-up name>` (the check refuses any): a hex cut short (`"#12"`), words (`"grey-ish"`), a blank (`"  "`), a number (`7 as unknown as string`), a name cut short (`"colors."`). Add a `badColours` fixture with every colour field if the tile has none.
3. **`<Tile>.test.tsx`:**
   - A default the tile writes out is checked as that hex: `toHaveStyle({ borderBottomColor: "#E2E2E2" })`. One of the six is read from `THEME`: `colors.onBackground.light` (`const { colors } = THEME`), never its hex (§12: a client copy has its own theme).
   - Add, if the tile lacks them: the defaults with nothing set; the PM's colours as the six and written out; `badColours` drawing every default ("a bad publish of a colour draws the tile's own").
   - The reads of dropped colours were rewritten already; tidy what they left (`const { colors } = THEME;` no longer used: delete it).
4. **`meta.json`:**
   - A layout's `values` (rule 16): every old name mapped. The first layout's colour values must equal the code's defaults, which `check:tiles` now reads from `getThemeValue`'s second argument.
   - A `help` that names an old colour, or the old theme's words for it ("Empty: the text color at 65%", "the page's ink at 55%"), says the colour plainly ("Empty: the words' colour at 65%", "Empty: grey").
   - A field's `default`, where a colour field has one: the same as the code's.
5. **`wiring.json`:** any old name mapped (none today).
6. **The list:** delete the tile's line from `scripts/lib/old-colour-names-allowed.json` (a partly converted tile: lower its count to what `check:tiles` says).
7. **Check** (Node 22: `source ~/.nvm/nvm.sh && nvm use 22`): `npm run typecheck`, `npm run check:tiles` (the tile no longer named; the list's count matches), `npm run check:wiring`, `npm run test:checks`, `npm run schema:check`, and `npx jest src/components/modules/<Tile> src/test/layouts.test.tsx src/test/tilesWithFieldsUnset.test.tsx`. Once per batch, the whole `npx jest` and `tile check --dir .` (Node 20).

Commit per tile or per few tiles. Don't push the tiles to the Tile Store: a converted tile passes its default as `getThemeValue`'s second argument, which an app on the old theme ignores (its unset colours would draw nothing there), so the Store gets them once the apps that take drops have this theme.

### The pattern, MenuLink01

```diff
-  textColor = "colors.text",
-  iconColor = "colors.text",
-  dividerColor = "colors.border",
+  textColor,
+  iconColor,
+  dividerColor,
   rowColor,
 …
-    icon: getThemeValue(iconColor),
+    icon: getThemeValue(iconColor, "colors.onBackground"),
-  const lineColor = getThemeValue(dividerColor);
+  const lineColor = getThemeValue(dividerColor, "#E2E2E2");
-          backgroundColor: rowColor ? getThemeValue(rowColor) : undefined,
+          backgroundColor: getThemeValue(rowColor),
-  …{ color: getThemeValue(textColor) }…
+  …{ color: getThemeValue(textColor, "colors.onBackground") }…
```

`EmptyState01` (a circle, an icon, words and a button: `#F1F1F1`, `#111111`, onBackground, `#707070`, primary and onPrimary) and `CartOrderNote01` (a card with a field and an error: `#F1F1F1`, `#E2E2E2`, `#707070`, `#B3261E`) are the same, with their tests.

## The batches

1,098 uses in 95 tiles (2026-10-22, `old-colour-names-allowed.json`), in four batches of about the same size, each a part of the app, so tiles drawn alike (the product cards) are converted together and come out alike. The number is each tile's uses.

**Batch 1: products and the product page** (14 tiles, 277): ProductCarousel01 51, ProductTabs01 45, ProductPageBottomBar01 41, ProductGridSection01 39, ProductGrid01 28, ProductRecommendations01 24, RecentlyViewed01 20, ProductMediaSlider01 11, ProductTitle01 7, VariantSelector01 4, ProductPhotoStrip01 3, ProductDescription01 2, FloatingCartButton01 1, PdpOverlayControls01 1.

**Batch 2: collections, search, banners, blogs and menus** (21 tiles, 272): SearchResultsHeader01 27, BlogSection01 27, CollectionsGrid01 26, CollectionHeader01 26, ImageBanner01 26, SuggestionPills01 21, BlogsList01 17, CollectionGroups01 16, MenuAccordion01 13, ArticleGrid01 12, ImageBanner02 10, IconList01 9, BannerCarousel01 8, CollectionLink01 7, SearchHeader01 6, SocialLinks01 6, CollectionsCarousel01 5, ListHeader01 4, TextBlock01 3, WebPage01 2, MenuHeader01 1.

**Batch 3: the cart, orders, account, sign-in and settings** (27 tiles, 265): AccountProfile01 35, CartSummaryBar01 20, RepeatOrders01 19, OrderStatus01 18, CartLineList01 17, CartStoreCredit01 14, OrderList01 14, ShopifySignIn01 13, LogoutButton01 12, StoreCreditLedger01 12, NotificationList01 10, PasswordSignIn01 10, SettingToggle01 10, AuctionWinsList01 8, NoticeCard01 8, OrderLineItems01 7, OrderConfirmation01 6, SettingsHeader01 5, StoreCreditBalance01 5, AppSettings01 4, CustomerAccountDetails01 4, OrderTotals01 4, StoreHeader01 4, BuyAgainButton01 2, RewardsBubble01 2, AppVersion01 1, CheckoutWebView01 1.

**Batch 4: live, replay, clips, video and the waitlist** (33 tiles, 284): LiveShopButton01 22, WaitlistGrid01 22, LiveGiveawayButton01 21, VideoBanner01 21, WaitlistHeader01 20, LiveCommentBox01 17, ReplayShopBar01 16, LiveHeader01 13, LiveNowCard01 12, LiveBidBar01 11, LiveComments01 10, LivePollButton01 10, LiveProductCard01 10, VideoGrid01 10, LiveSalesRail01 9, UpcomingAuctionsRail01 9, ReplayGrid01 7, LivePlayer01 6, ClipsRail01 5, ReplayComments01 5, ReplayNowCard01 5, LiveAuctionWin01 3, ClipReel01 2, LiveCartChips01 2, LivePinnedComment01 2, LiveReactionButton01 2, LiveSoldChips01 2, ReplayControls01 2, ReplayHeader01 2, ReplayPlayer01 2, SilentAuctionBanner01 2, LiveBiddingWar01 1, LiveGiveawayDraw01 1.

The batches touch different tiles, so they can run side by side; each edits `old-colour-names-allowed.json` (its own lines only), so merging two is a matter of keeping both deletions.

### The last batch

Done with batch 1 (2026-10-22), the last to land, which also took out the check's code that only served the list. Whichever batch empties `old-colour-names-allowed.json` also, in the same change (`check:tiles` fails until it does):
1. deletes `src/core/providers/ThemeProvider/oldColourNames.ts`, and in `themeTokens.ts` its import and the line in `colourOf` that reads it (from then an old name is no colour);
2. deletes `scripts/lib/old-colour-names-allowed.json` (the check reads a missing list as empty);
3. turns the temporary test in `ThemeProvider.test.tsx` ("while the tiles move over…") into its final rule: `getThemeValue("colors.muted", "#123456")` is `"#123456"`, `getThemeValue("colors.text")` is undefined;
4. updates §7.3.1's "Moving the tiles over" and §6.2 rule 19's last bullet to say the move is done (the date), and this page's top line.

## Amore's look

**Its theme for the dropped names, against the base's** (`app.theme.colors` as published until 2026-10-22). A tile's default is the base's, so where Amore's differs it draws the base's colour unless Amore publishes the colour on that tile instance:

| Name | Base (now each tile's default) | Amore's | |
|---|---|---|---|
| `text` → onBackground | `#111111` | `#1C1714` | kept: Amore publishes `onBackground` `#1C1714` |
| `secondary` | `#111111` | `#A94D62` (its accent) | differs |
| `border` | `#E2E2E2` | `#E4E3E3` | differs slightly |
| `muted` | `#707070` | `#777472` | differs slightly |
| `success`, `warning`, `icon`, `emptyIcon`, `overlay`, `videoIcon` | `#111111` | `#1C1714` (its text) | differs slightly |
| `info` | `#111111` | `#6C5444` (its primary) | differs |
| `brandSoft` | `#E2E2E2` | `#EDEAE9` (its primary at 12%) | differs |
| `control` | `#D4D4D4` | `#D6D5D5` | differs slightly |
| `hairline` | `#ECECEC` | `#EDECEC` | differs slightly |
| `dotInactive` | `#B8B8B8` | `#BBB9B8` | differs slightly |
| `logout` | `#585858` | `#605D5A` | differs slightly |
| `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | differs slightly |
| `backdropStrong` | `rgba(17,17,17,0.4)` | `rgba(28,23,20,0.4)` | differs slightly |
| `surface`, `elevated`, `destructive`, `backdrop` | `#F1F1F1`, `#FFFFFF`, `#B3261E`, `rgba(0,0,0,0.2)` | the same | same |

Amore's greys are its warm ink (`#1C1714`) at the base's strengths, where the base's are `#111111`'s, so with the tiles' defaults they turn a shade cooler; `info`, `secondary` and `brandSoft` were its brand colours and become ink and grey. Of those, tiles use `secondary` once (none of Amore's instances sets it) and `info` never; `brandSoft` 15 times (the cart's pre-order pill, an order's status badge, the logout dialog's circle).

**Amore keeps its look** (decided 2026-10-22, Head of Engineering: "Amore keeps its look"): `live-layer/store-content.json` publishes Amore's colour on every tile instance whose field defaulted to a name above where Amore's differs: 287 values on 125 instances (157 `#777472` for `muted`, 66 `#E4E3E3` for `border`, 39 `#D6D5D5` for `control`, 12 `rgba(28,23,20,0.45)` for `scrim`, 5 `#EDEAE9` for `brandSoft`, 4 `#EDECEC` for `hairline`, 2 `#1C1714` for `success`, 1 `#BBB9B8` for `dotInactive`, 1 `#605D5A` for `logout`), each field's old name read from its tile's code before the six colours (`136701bc`). A colour a tile draws with no field (a sheet's line, a grid card's frame, the tab bar's) can't be kept: it is the base's now. Both lists, field by field and instance by instance: docs/amore-republish-plan.md.

**Its published values that named a dropped colour** (2026-10-22), and what they become: `colors.text` at `account.tile8/10/12/13/14/15/16.dividerColor` → `#E4E3E3` (ENG-940: faint lines); `product.tile3.accentColor`, `variantSelector.tile2.accentColor`, `variantSelector.tile4.buttonColor` → taken out (ENG-940: 8 Oct's black reverted, the brand colour shows); `product.tile5.scrimColor` → `colors.background` (ENG-940: white buttons with `colors.onBackground` icons); `home.tile5.borderColor` → `colors.onBackground` (published only, in the file since); `colors.control` → Amore's `#D6D5D5` at `article.tile6/7`, `blog.tile4/5/6`, `blogs.tile4/5` `.iconColor`; `itemsYouWon.tile1/2.iconColor` → taken out with the rest of Items You Won's look (ENG-955: ARCHITECTURE "Cart today").

**Republishing** (not done here; asked for first, as every publish): `scripts/live-layer-republish.mjs` (2026-10-22; it replaced `live-layer-six-colours.mjs`) rewrites what is published, as above, keeps the theme to the six (its `text` moved to `onBackground`), takes out and sets what `live-layer/republish-2026-10-22.json` lists and fills the file's other values. `scripts/live-layer-publish.mjs` can't: it never overwrites a published value. When to run it for each environment, the commands and the dry runs' plans: docs/amore-republish-plan.md and TASKS. Until then the bundled snapshot still says `colors.text` and `colors.control`, which since the last batch draw each tile's own default (TASKS lists what that changes), and Amore's `onBackground` is the base's `#111111`, as its published theme has only `text`. `npm run live-layer:launch-check` lists every one left.
