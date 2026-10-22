# Amore's republish: the six colours and ENG-940 (a plan, 2026-10-22)

**Nothing is published yet.** This is the plan for Amore's Live Layer (Tile app `ed7b925eae1a0a72d76fb0ed`, store skandi-apparel), dev and prod, made with dry runs of `scripts/live-layer-republish.mjs` on 2026-10-22. The dry runs read what is published from the CDN, as the app does, and wrote nothing: dev version 3 (published 2026-10-21 08:21) and prod version 1 (2026-10-21 13:05), the same as the bundled copy (`src/config/liveLayerSnapshot.json`).

| | Changed | Removed | Added | In all |
|---|---|---|---|---|
| **dev** (version 3) | 9 | 37 | 418 | 464 |
| **prod** (version 1) | 16 | 59 | 327 | 402 |

Both end with the same 612 values, which are the store's file's (`live-layer/store-content.json`), but for the order of keys inside its lists. The launch check on each result gives one warning, the one it gives today: no logo is published (TASKS, "Publish Amore's Live Layer", step 1). No value names a colour outside the six.

## What it does

Decided 2026-10-22 by the Head of Engineering: **the six colours, keeping Amore's look**, and **ENG-940's looks** for Amore. For one environment, `scripts/live-layer-republish.mjs` (scripts/lib/republish.mjs):

1. **The six colours.** Every published value naming an old colour becomes the colour it had in Amore's published theme (`colors.control` → `#D6D5D5`), `colors.text` becomes `colors.onBackground`, and the theme keeps only the six: its `text` (`#1C1714`) moves to `onBackground`, the other 22 slots go.
2. **Removes** the 36 keys `live-layer/republish-2026-10-22.json` lists under `remove`: 8 Oct's overnight looks, Items You Won's old look and words, and the published copies of app.json's words (ARCHITECTURE §7.4).
3. **Sets** the 36 keys it lists under `set` to `live-layer/store-content.json`'s values, over what is published: ENG-940's looks.
4. **Fills** every other key of `live-layer/store-content.json` that nothing is published under: Amore's colours where a tile's new default differs (below), and on dev everything prod has and dev doesn't (the theme, the blog and article pages, the pre-order words).

Every other published value stays as it is.

## When to run each environment

**Build 207** (Amore 13.0.4, in testing on TestFlight) is on the `production` channel, so it reads prod, and runs code from before the six colours. Its fingerprint (iOS `8ba8b3f6…`, Android `ae9f8d87…`) is the same as main's, so an over-the-air update of main reaches it.

- **Prod's republish with build 207's code:** that code reads its ink and greys from the theme's `text`, `muted`, `border`, `control` and the rest, which the republish takes out. Every one would become the base's (`#111111` ink, `#707070` and `#E2E2E2` greys), and the 8 Oct looks would go while testers still have the code they belong to. (It reads `colors.onBackground` as a slot of the published theme, and every colour written out, so nothing else breaks.)
- **Main's code with today's values:** `colors.text` and `colors.control` are no colour, so each tile draws its own default. The theme's `text` is ignored, so the ink is `#111111`. The greys are the tiles' defaults, `#707070` rather than Amore's `#777472`, and the product page's buttons are see-through dark circles.

**So the published values must not change for build 207 until a build or update with the new code reaches testers.** Prod's republish goes out together with that update, in one sitting. It goes just before `npm run ota:deploy`, which bundles a copy of what prod has published into the update.

### Dev: with the new code's preview

Dev is read by the web preview (`tile preview --web`) and by dev-channel builds, not by build 207. Run it once main has this code and the product tiles' ENG-940 code, and the preview runs main. From amore-v2's `main` (never a branch or a scratch worktree), on Node 22:

```sh
# 1. The plan (read-only). It must match "The dev plan" below. If the version isn't 3, someone has
#    published since: read the new plan before going on.
node scripts/live-layer-republish.mjs --env dev \
  --file live-layer/store-content.json --changes live-layer/republish-2026-10-22.json

# 2. Publish dev (outward-facing: asked for first).
TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
  node scripts/live-layer-republish.mjs --env dev \
  --file live-layer/store-content.json --changes live-layer/republish-2026-10-22.json --yes

# 3. Check the preview (below), then bundle the copy and commit it.
npm run live-layer:snapshot
git add src/config/liveLayerSnapshot.json && git commit -m "Live Layer snapshot: Amore's republish on dev"
```

**In the preview:**
- Amore's brown and warm ink (dev publishes no theme today: this publishes Amore's).
- Every product card in portrait 3:4 inside a faint frame with 8 corners, the Waitlist's too. Recommended for you (Search) and You May Also Like (the product page, the variant page) show a star, as the grids and the Waitlist do.
- Shop's SHOP ALL tiles in the same frame.
- The product page's buttons over the photo are white with dark icons.
- The chosen option is a brown filled chip, rounded and of the tile's own height, on the product page and the variant page.
- The variant page's button is brown, rounded and in sentence case ("Add to Bag", not "ADD TO BAG").
- The Account rows' lines are faint and full width.
- Items You Won's two empty states say "Your wins" / "No wins yet" in the Cart's look, with the trophy.
- The store's name in the headers and as the live and replay host, and the Account's policy links, are as before (from app.json now, not the Live Layer).

### Prod: together with the update that carries main's code

Run it in one sitting, from amore-v2's `main` with the code checked in the preview against dev: publish prod, then deploy the update straight after.

```sh
# 1. The plan (read-only). It must match "The prod plan" below (version 1).
node scripts/live-layer-republish.mjs --env prod \
  --file live-layer/store-content.json --changes live-layer/republish-2026-10-22.json

# 2. Publish prod (needs the live_layer:publish:prod scope; outward-facing: asked for first).
TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
  node scripts/live-layer-republish.mjs --env prod \
  --file live-layer/store-content.json --changes live-layer/republish-2026-10-22.json --yes

# 3. At once: the update for build 207's fingerprint. It snapshots the new prod values into the update,
#    runs the launch check (only the logo warning) and deploys.
npm run ota:deploy
git add src/config/liveLayerSnapshot.json && git commit -m "Live Layer snapshot: Amore's republish on prod"
```

Then, on a phone with build 207: open the app, close it and open it again (the update downloads, then applies), and check what the preview showed.

Between steps 2 and 3, and until a tester's phone takes the update, build 207 shows the new values with its old code (the base's ink and greys). A force update would shorten that wait (ask first). **If a store build carries the code instead of an update**, publish prod when it goes to testers, and deploy the update as well: build 207 runs the old code until it takes one.

## What changed in `live-layer/store-content.json`

From 294 values to 612: **328 added, 8 changed, 10 taken out** (the last 10: `cardBorderColor` `#E4E3E3` on the nine product grids and the Waitlist's cards, once the field existed, 2026-10-22). Tile instances with values: from 95 to 143.

- **Amore's look, kept: 287 values on 125 instances**, each Amore's own colour on a field whose tile now defaults to the base's (the table below): 157 `#777472` (`muted`, base `#707070`), 66 `#E4E3E3` (`border`, base `#E2E2E2`), 39 `#D6D5D5` (`control`, base `#D4D4D4`), 12 `rgba(28,23,20,0.45)` (`scrim`, base `rgba(17,17,17,0.45)`), 5 `#EDEAE9` (`brandSoft`, base `#E2E2E2`), 4 `#EDECEC` (`hairline`, base `#ECECEC`), 2 `#1C1714` (`success`, base `#111111`), 1 `#BBB9B8` (`dotInactive`, base `#B8B8B8`), 1 `#605D5A` (`logout`, base `#585858`). Each field's old name was read from its tile's code before the six colours (`136701bc`), and only where the new default is the base's colour for that name and Amore's differs. The other old names (`surface`, `elevated`, `destructive`, `backdrop`) have the same colour in both. `text`, `icon`, `emptyIcon` and `videoIcon` are `colors.onBackground` now, which Amore publishes as `#1C1714`. Left out: `ProductMediaSlider01`'s `videoCaptionColor` (grey only below a video; Amore's caption is over it, in its own white) and the three headings that show no count (`storeCredit.tile4`, `liveHub.tile2`, `liveHub.tile4`: no `countColor` field).
- **ENG-940: 28 added, 8 changed, 10 taken out.**
  - Added: `app.productPhotos.aspectRatio` `"3:4"`; `showCardBorder` `true` and `cardRadius` `8` on the nine product grids (`home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, and `mostPopular`, `sale`, `activewear`, `tops`, `shoesAndMore` `.tile1`); `shop.tile38` `borderColor` `"#E4E3E3"` and `cardRadius` `8`; `showFavorites` `true` on `product.tile9`, `search.tile8` and `variantSelector.tile9`; `product.tile5.iconColor` `"colors.onBackground"`; the Waitlist's cards (`waitlist.tile2`) `showCardBorder` `true`, `cardRadius` `8` and `showFavorites` `true` (its plain star, the tile's default, written out).
  - Changed: the seven Account rows' `dividerColor` (`account.tile8`, `tile10`, `tile12`–`16`), `"colors.onBackground"` → `"#E4E3E3"`; `product.tile5.scrimColor`, `"colors.onBackground"` → `"colors.background"`.
  - Taken out: `product.tile3.accentColor`; `variantSelector.tile2` `chipRadius`, `chipHeight` (44, set with the square boxes), `selectedStyle` and `accentColor`; `variantSelector.tile4` `buttonColor`, `buttonTextColor`, `buttonRadius` and `labelTypography` (`textTransform` `"uppercase"` and `letterSpacing` `0.5`).
  - Already right: the recommendations rows (`ProductRecommendations01`) are framed with 8 corners by default; their frame's colour is in the kept look (`cardBorderColor` `#E4E3E3`). "Full width" Account lines need nothing: each row's line is its own bottom edge, with the padding inside.
- **`home.tile5`**, the grid of collections a PM dropped on Home in the dashboard (2026-10-21), was published but not in the file. Its 3 values are in the file now, as published: `items`, `layout` `"row"`, and `borderColor` as `"colors.onBackground"` (and its empty `titleTypography`).

`live-layer/republish-2026-10-22.json` is the list of what to set (36 keys) and remove (36), each with why. Besides ENG-940's and ENG-955's keys it removes the published copies of app.json's words (below, "Decided").

## Amore's look kept, tile by tile

Each row is a field whose tile used an old name, the base's colour for it (now the tile's default), and Amore's, which `store-content.json` publishes on each instance.

| Tile | Field | Old name | Tile default now | Amore's, published | Instances |
|---|---|---|---|---|---|
| AccountProfile01 | `avatarRingColor` | `border` | `#E2E2E2` | `#E4E3E3` | `account.tile2` |
| AccountProfile01 | `emailColor` | `muted` | `#707070` | `#777472` | `account.tile2` |
| AccountProfile01 | `editProfileSheetLabelColor` | `muted` | `#707070` | `#777472` | `account.tile2` |
| AccountProfile01 | `editProfileSheetPlaceholderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `account.tile2` |
| AccountProfile01 | `editProfileSheetFieldBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `account.tile2` |
| AppVersion01 | `textColor` | `muted` | `#707070` | `#777472` | `account.tile18` |
| ArticleGrid01 | `cardBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `blog.tile2` |
| ArticleGrid01 | `dateColor` | `muted` | `#707070` | `#777472` | `blog.tile2` |
| ArticleGrid01 | `excerptColor` | `muted` | `#707070` | `#777472` | `blog.tile2` |
| AuctionWinsList01 | `bannerSubtitleColor` | `muted` | `#707070` | `#777472` | `itemsYouWon.tile3` |
| AuctionWinsList01 | `variantColor` | `muted` | `#707070` | `#777472` | `itemsYouWon.tile3` |
| AuctionWinsList01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `itemsYouWon.tile3` |
| BlogsList01 | `cardBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `blogs.tile2` |
| BlogsList01 | `dateColor` | `muted` | `#707070` | `#777472` | `blogs.tile2` |
| BuyAgainButton01 | `barBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `order.tile2` |
| CartLineList01 | `sizeColor` | `muted` | `#707070` | `#777472` | `cartItems.tile2` |
| CartLineList01 | `preOrderBackgroundColor` | `brandSoft` | `#E2E2E2` | `#EDEAE9` | `cartItems.tile2` |
| CartLineList01 | `stepperBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `cartItems.tile2` |
| CartLineList01 | `removeIconColor` | `muted` | `#707070` | `#777472` | `cartItems.tile2` |
| CartLineList01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `cartItems.tile2` |
| CartOrderNote01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `cartItems.tile3` |
| CartOrderNote01 | `detailsColor` | `muted` | `#707070` | `#777472` | `cartItems.tile3` |
| CartOrderNote01 | `placeholderColor` | `muted` | `#707070` | `#777472` | `cartItems.tile3` |
| CartStoreCredit01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `cartItems.tile4` |
| CartStoreCredit01 | `blockedBackgroundColor` | `brandSoft` | `#E2E2E2` | `#EDEAE9` | `cartItems.tile4` |
| CartStoreCredit01 | `noteColor` | `muted` | `#707070` | `#777472` | `cartItems.tile4` |
| CartStoreCredit01 | `sheetPlaceholderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `cartItems.tile4` |
| CartStoreCredit01 | `sheetFieldBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `cartItems.tile4` |
| CartSummaryBar01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `cartItems.tile5`, `itemsYouWon.tile4` |
| CartSummaryBar01 | `labelColor` | `muted` | `#707070` | `#777472` | `cartItems.tile5`, `itemsYouWon.tile4` |
| CartSummaryBar01 | `discountColor` | `success` | `#111111` | `#1C1714` | `cartItems.tile5`, `itemsYouWon.tile4` |
| CartSummaryBar01 | `footnoteColor` | `muted` | `#707070` | `#777472` | `cartItems.tile5`, `itemsYouWon.tile4` |
| CartSummaryBar01 | `expiredMessageColor` | `muted` | `#707070` | `#777472` | `cartItems.tile5`, `itemsYouWon.tile4` |
| CheckoutWebView01 | `messageColor` | `muted` | `#707070` | `#777472` | `checkout.tile2` |
| ClipReel01 | `controlColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `clips.tile10` |
| CollectionHeader01 | `toolbarButtonBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `home.tile4`, `collection.tile3`, `mostPopular.tile2`, `sale.tile2`, `activewear.tile2`, `tops.tile2`, `shoesAndMore.tile2` |
| CollectionHeader01 | `filterSheetHintColor` | `muted` | `#707070` | `#777472` | `home.tile4`, `collection.tile3`, `mostPopular.tile2`, `sale.tile2`, `activewear.tile2`, `tops.tile2`, `shoesAndMore.tile2` |
| CollectionsGrid01 | `subtitleColor` | `muted` | `#707070` | `#777472` | `home.tile5`, `activewear.tile3`, `tops.tile3`, `shop.tile38` |
| EmptyState01 | `messageColor` | `muted` | `#707070` | `#777472` | `search.tile2`, `search.tile5`, `cartItems.tile1`, `itemsYouWon.tile1`, `itemsYouWon.tile2`, `orderHistory.tile2`, `orderHistory.tile3`, `storeCredit.tile2`, `notificationHistory.tile2`, `favorites.tile4`, `waitlist.tile4`, `liveHub.tile6`, `liveHub.tile7`, `replay.tile7`, `article.tile5`, `article.tile6`, `article.tile7`, `blogs.tile3`, `blogs.tile4`, `blogs.tile5`, `blog.tile3`, `blog.tile4`, `blog.tile5`, `blog.tile6`, `variantSelector.tile7` |
| ImageBanner01 | `cardBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `article.tile2` |
| ListHeader01 | `subtitleColor` | `muted` | `#707070` | `#777472` | `storeCredit.tile4`, `favorites.tile3`, `liveHub.tile2`, `liveHub.tile4` |
| ListHeader01 | `countColor` | `muted` | `#707070` | `#777472` | `favorites.tile3` |
| LiveCommentBox01 | `sheetPlaceholderColor` | `muted` | `#707070` | `#777472` | `live.tile4` |
| LiveGiveawayButton01 | `placeholderColor` | `muted` | `#707070` | `#777472` | `live.tile17` |
| LiveNowCard01 | `pillColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `liveHub.tile3` |
| LiveNowCard01 | `watchPillColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `liveHub.tile3` |
| LivePlayer01 | `coverColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `live.tile1` |
| LiveSalesRail01 | `subtitleColor` | `muted` | `#707070` | `#777472` | `home.tile1` |
| LiveSalesRail01 | `timeColor` | `muted` | `#707070` | `#777472` | `home.tile1` |
| LiveShopButton01 | `emptyMessageColor` | `muted` | `#707070` | `#777472` | `live.tile11` |
| LogoutButton01 | `color` | `logout` | `#585858` | `#605D5A` | `account.tile17` |
| LogoutButton01 | `confirmMessageColor` | `muted` | `#707070` | `#777472` | `account.tile17` |
| NoticeCard01 | `messageColor` | `muted` | `#707070` | `#777472` | `notifications.tile4` |
| NotificationList01 | `bodyColor` | `muted` | `#707070` | `#777472` | `notificationHistory.tile3` |
| NotificationList01 | `timeColor` | `muted` | `#707070` | `#777472` | `notificationHistory.tile3` |
| NotificationList01 | `separatorColor` | `hairline` | `#ECECEC` | `#EDECEC` | `notificationHistory.tile3` |
| OrderConfirmation01 | `circleColor` | `brandSoft` | `#E2E2E2` | `#EDEAE9` | `orderConfirmed.tile1` |
| OrderConfirmation01 | `orderNumberColor` | `muted` | `#707070` | `#777472` | `orderConfirmed.tile1` |
| OrderConfirmation01 | `messageColor` | `muted` | `#707070` | `#777472` | `orderConfirmed.tile1` |
| OrderLineItems01 | `detailsColor` | `muted` | `#707070` | `#777472` | `order.tile4` |
| OrderList01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `orderHistory.tile4` |
| OrderList01 | `detailsColor` | `muted` | `#707070` | `#777472` | `orderHistory.tile4` |
| OrderList01 | `cardBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `orderHistory.tile4` |
| OrderStatus01 | `statusBadgeColor` | `brandSoft` | `#E2E2E2` | `#EDEAE9` | `order.tile3` |
| OrderStatus01 | `dividerColor` | `hairline` | `#ECECEC` | `#EDECEC` | `order.tile3` |
| OrderStatus01 | `dateColor` | `muted` | `#707070` | `#777472` | `order.tile3` |
| OrderStatus01 | `linkBackgroundColor` | `brandSoft` | `#E2E2E2` | `#EDEAE9` | `order.tile3` |
| OrderStatus01 | `errorTextColor` | `muted` | `#707070` | `#777472` | `order.tile3` |
| OrderTotals01 | `detailsColor` | `muted` | `#707070` | `#777472` | `order.tile5` |
| OrderTotals01 | `dividerColor` | `hairline` | `#ECECEC` | `#EDECEC` | `order.tile5` |
| PasswordSignIn01 | `hintColor` | `muted` | `#707070` | `#777472` | `signIn.tile1` |
| PasswordSignIn01 | `inputBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `signIn.tile1` |
| ProductDescription01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `product.tile4`, `article.tile4`, `variantSelector.tile3` |
| ProductGrid01 | `soldOutButtonTextColor` | `muted` | `#707070` | `#777472` | `home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, `mostPopular.tile1`, `sale.tile1`, `activewear.tile1`, `tops.tile1`, `shoesAndMore.tile1` |
| ProductGrid01 | `subtitleColor` | `muted` | `#707070` | `#777472` | `home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, `mostPopular.tile1`, `sale.tile1`, `activewear.tile1`, `tops.tile1`, `shoesAndMore.tile1` |
| ProductGrid01 | `compareAtPriceColor` | `muted` | `#707070` | `#777472` | `home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, `mostPopular.tile1`, `sale.tile1`, `activewear.tile1`, `tops.tile1`, `shoesAndMore.tile1` |
| ProductGrid01 | `soldOutBadgeColor` | `border` | `#E2E2E2` | `#E4E3E3` | `home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, `mostPopular.tile1`, `sale.tile1`, `activewear.tile1`, `tops.tile1`, `shoesAndMore.tile1` |
| ProductGrid01 | `stockBadgeColor` | `border` | `#E2E2E2` | `#E4E3E3` | `home.tile2`, `search.tile3`, `favorites.tile2`, `collection.tile2`, `mostPopular.tile1`, `sale.tile1`, `activewear.tile1`, `tops.tile1`, `shoesAndMore.tile1` |
| ProductMediaSlider01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `product.tile1` |
| ProductMediaSlider01 | `inactiveDotColor` | `dotInactive` | `#B8B8B8` | `#BBB9B8` | `product.tile1` |
| ProductMediaSlider01 | `controlBorderColor` | `hairline` | `#ECECEC` | `#EDECEC` | `product.tile1` |
| ProductPageBottomBar01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `compareAtPriceColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `disabledTextColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `noticeDetailsColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `outOfStockMessageColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `inCartNoteColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductPageBottomBar01 | `oneButtonDisabledTextColor` | `muted` | `#707070` | `#777472` | `product.tile12`, `variantSelector.tile4` |
| ProductRecommendations01 | `cardBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `product.tile9`, `search.tile8`, `variantSelector.tile9` |
| ProductRecommendations01 | `compareAtPriceColor` | `muted` | `#707070` | `#777472` | `product.tile9`, `search.tile8`, `variantSelector.tile9` |
| ProductRecommendations01 | `soldOutButtonColor` | `control` | `#D4D4D4` | `#D6D5D5` | `product.tile9`, `search.tile8`, `variantSelector.tile9` |
| ProductRecommendations01 | `soldOutButtonTextColor` | `muted` | `#707070` | `#777472` | `product.tile9`, `search.tile8`, `variantSelector.tile9` |
| ProductRecommendations01 | `soldOutBadgeColor` | `border` | `#E2E2E2` | `#E4E3E3` | `product.tile9`, `search.tile8`, `variantSelector.tile9` |
| ReplayComments01 | `bubbleColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile5` |
| ReplayComments01 | `toggleColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile5` |
| ReplayControls01 | `buttonColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile3` |
| ReplayGrid01 | `timeColor` | `muted` | `#707070` | `#777472` | `liveHub.tile5` |
| ReplayGrid01 | `viewsPillColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `liveHub.tile5` |
| ReplayHeader01 | `buttonColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile2`, `clips.tile9` |
| ReplayNowCard01 | `cardColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile4` |
| ReplayShopBar01 | `barColor` | `scrim` | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` | `replay.tile6` |
| ReplayShopBar01 | `soldOutButtonTextColor` | `muted` | `#707070` | `#777472` | `replay.tile6` |
| SearchHeader01 | `fieldBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `search.tile1` |
| SearchHeader01 | `buttonBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `search.tile1` |
| SearchHeader01 | `placeholderColor` | `muted` | `#707070` | `#777472` | `search.tile1` |
| SearchResultsHeader01 | `toolbarButtonBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `search.tile4` |
| SearchResultsHeader01 | `countColor` | `muted` | `#707070` | `#777472` | `search.tile4` |
| SearchResultsHeader01 | `filterSheetHintColor` | `muted` | `#707070` | `#777472` | `search.tile4` |
| SettingsHeader01 | `secureBadgeColor` | `muted` | `#707070` | `#777472` | `account.tile1`, `notifications.tile1`, `accessibility.tile1`, `checkout.tile1`, `orderHistory.tile1`, `order.tile1`, `storeCredit.tile1`, `notificationHistory.tile1`, `collection.tile1`, `article.tile1`, `blogs.tile1`, `blog.tile1`, `webPage.tile1` |
| SettingsHeader01 | `buttonBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `account.tile1`, `notifications.tile1`, `accessibility.tile1`, `checkout.tile1`, `orderHistory.tile1`, `order.tile1`, `storeCredit.tile1`, `notificationHistory.tile1`, `collection.tile1`, `article.tile1`, `blogs.tile1`, `blog.tile1`, `webPage.tile1` |
| SettingsHeader01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `account.tile1`, `notifications.tile1`, `accessibility.tile1`, `checkout.tile1`, `orderHistory.tile1`, `order.tile1`, `storeCredit.tile1`, `notificationHistory.tile1`, `collection.tile1`, `article.tile1`, `blogs.tile1`, `blog.tile1`, `webPage.tile1` |
| SettingToggle01 | `descriptionColor` | `muted` | `#707070` | `#777472` | `notifications.tile3`, `accessibility.tile3` |
| SettingToggle01 | `switchOffColor` | `control` | `#D4D4D4` | `#D6D5D5` | `notifications.tile3`, `accessibility.tile3` |
| ShopifySignIn01 | `previewMessageColor` | `muted` | `#707070` | `#777472` | `signIn.tile2` |
| StoreCreditBalance01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `storeCredit.tile3` |
| StoreCreditBalance01 | `labelColor` | `muted` | `#707070` | `#777472` | `storeCredit.tile3` |
| StoreCreditBalance01 | `errorColor` | `muted` | `#707070` | `#777472` | `storeCredit.tile3` |
| StoreCreditLedger01 | `detailsColor` | `muted` | `#707070` | `#777472` | `storeCredit.tile5` |
| StoreCreditLedger01 | `monthColor` | `muted` | `#707070` | `#777472` | `storeCredit.tile5` |
| StoreCreditLedger01 | `dividerColor` | `border` | `#E2E2E2` | `#E4E3E3` | `storeCredit.tile5` |
| StoreHeader01 | `borderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `favorites.tile1`, `waitlist.tile1`, `shop.tile1`, `liveHub.tile1`, `homeLayout.tile1` |
| StoreHeader01 | `buttonBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `favorites.tile1`, `waitlist.tile1`, `shop.tile1`, `liveHub.tile1`, `homeLayout.tile1` |
| SuggestionPills01 | `pillBorderColor` | `border` | `#E2E2E2` | `#E4E3E3` | `search.tile7` |
| VariantSelector01 | `chipBorderColor` | `control` | `#D4D4D4` | `#D6D5D5` | `product.tile3`, `variantSelector.tile2` |
| VariantSelector01 | `countColor` | `muted` | `#707070` | `#777472` | `product.tile3`, `variantSelector.tile2` |
| WaitlistGrid01 | `detailsColor` | `muted` | `#707070` | `#777472` | `waitlist.tile2` |
| WaitlistGrid01 | `inCartButtonTextColor` | `muted` | `#707070` | `#777472` | `waitlist.tile2` |
| WaitlistGrid01 | `plainFlagTextColor` | `muted` | `#707070` | `#777472` | `waitlist.tile2` |
| WaitlistGrid01 | `removeColor` | `muted` | `#707070` | `#777472` | `waitlist.tile2` |
| WaitlistHeader01 | `countColor` | `muted` | `#707070` | `#777472` | `waitlist.tile6` |
| WaitlistHeader01 | `filterSheetHintColor` | `muted` | `#707070` | `#777472` | `waitlist.tile6` |
| WebPage01 | `messageColor` | `muted` | `#707070` | `#777472` | `webPage.tile2` |

## Can't keep: colours a tile draws with no field

These were an old name in the code, with no Live Layer field, so no value can bring Amore's colour back. Each is now the base's colour, a shade cooler and lighter than Amore's: `#707070` for `#777472`, `#E2E2E2` for `#E4E3E3`, and so on.

| Where | What | Now (base) | Amore's |
|---|---|---|---|
| `ProductGrid01`: the nine grids | the colour circles' ring (the card's frame has `cardBorderColor` since 2026-10-22, set to `#E4E3E3`) | `#E2E2E2` | `#E4E3E3` |
| | the error and "nothing here" words | `#707070` | `#777472` |
| | the auction flag, the video badge | `#111111` | `#1C1714` |
| | Add to Cart's disabled outline, the other photos' dots | `#D4D4D4` | `#D6D5D5` |
| `ProductPageBottomBar01`: `product.tile12`, `variantSelector.tile4` | one button's disabled ring (its field, `oneButtonDisabledColor`, is its fill too, `#F1F1F1`), the two-button bar's disabled ring | `#D4D4D4` | `#D6D5D5` |
| | its sheets' lines (the Success sheet's too) and grey words | `#E2E2E2`; `#707070` | `#E4E3E3`; `#777472` |
| `ProductPhotoStrip01`: `variantSelector.tile8` | the other photos' dots | `#D4D4D4` | `#D6D5D5` |
| `CollectionHeader01` (`home.tile4`, the five tabs' `.tile2`, `collection.tile3`), `SearchResultsHeader01` (`search.tile4`), `WaitlistHeader01` (`waitlist.tile6`) | the per-row switch's idle marks; the filter sheet's tick boxes; the sort sheet's grabber | `#D4D4D4` | `#D6D5D5` |
| | the filter and sort sheets' lines | `#E2E2E2` | `#E4E3E3` |
| `WaitlistGrid01`: `waitlist.tile2` | the Success sheet's line (the card's frame has `cardBorderColor` since 2026-10-22, set to `#E4E3E3`) | `#E2E2E2` | `#E4E3E3` |
| | the error, "no match" and Success sheet's grey words | `#707070` | `#777472` |
| | the auction flag, the video badge | `#111111` | `#1C1714` |
| `AccountProfile01`: `account.tile2` | Edit Profile: grey words; the switch's off track; the lines | `#707070`; `#D4D4D4`; `#E2E2E2` | `#777472`; `#D6D5D5`; `#E4E3E3` |
| `LogoutButton01`: `account.tile17` | the dialog's grey words; its circle | `#707070`; `#E2E2E2` | `#777472`; `#EDEAE9` |
| `SettingToggle01`: `notifications.tile3`, `accessibility.tile3` | the dialog's Cancel | `#707070` | `#777472` |
| `CartSummaryBar01`: `cartItems.tile5`, `itemsYouWon.tile4` | the bill sheet's line; the "expired" dialog's circle | `#E2E2E2` | `#E4E3E3`; `#EDEAE9` |
| `CartStoreCredit01`: `cartItems.tile4` | the amount sheet's line | `#E2E2E2` | `#E4E3E3` |
| `AuctionWinsList01` (`itemsYouWon.tile3`), `OrderList01` (`orderHistory.tile4`), `NotificationList01` (`notificationHistory.tile3`), `StoreCreditLedger01` (`storeCredit.tile5`), `ClipReel01` (`clips.tile10`) | the error or empty words (and the ledger's empty icon) | `#707070` | `#777472` |
| `OrderLineItems01`: `order.tile4` | the photo's placeholder | `#B8B8B8` | `#BBB9B8` |
| `OrderStatus01`: `order.tile3` | Shopify's order page: its line; its grey words | `#E2E2E2`; `#707070` | `#E4E3E3`; `#777472` |
| `BlogsList01`: `blogs.tile2` | an article's first words | `#707070` | `#777472` |
| `PasswordSignIn01` (`signIn.tile1`), `ShopifySignIn01` (`signIn.tile2`) | grey words; the sign-in page's line | `#707070`; `#E2E2E2` | `#777472`; `#E4E3E3` |
| `LiveBidBar01` (`live.tile23`), `LivePollButton01` (`live.tile19`) | the sheets' grey words | `#707070` | `#777472` |
| `LiveCommentBox01` (`live.tile4`), `LiveGiveawayButton01` (`live.tile17`), `LiveShopButton01` (`live.tile11`) | the sheets' lines; their grey words | `#E2E2E2`; `#707070` | `#E4E3E3`; `#777472` |
| `ReplayShopBar01`: `replay.tile6` | the cards' lines | `#E2E2E2` | `#E4E3E3` |
| `RewardsBubble01`: `homeLayout.tile4` | its line | `#D4D4D4` | `#D6D5D5` |
| The app's own frame (no Live Layer fields) | the tab bar's line; Home's and the Cart's top tabs' line; the variant page sheet's grabber | `#E2E2E2` | `#E4E3E3` |
| | the tab bar's idle tabs; the product page's "couldn't load" words | `#707070` | `#777472` |
| | the live and replay bubbles' chips | `rgba(17,17,17,0.45)` | `rgba(28,23,20,0.45)` |

## Decided after the first draft (2026-10-22)

1. **`variantSelector.tile2.chipHeight` `44`: removed.** It came with 8 Oct's square boxes (one commit set `chipRadius` 0 and `chipHeight` 44), and the decision was to revert all of them.
2. **`variantSelector.tile2.soldOutStyle` `"crossedOut"`: kept**, as asked.
3. **`variantSelector.tile4.showPriceDivider` `false`: kept.** It dates from before 8 Oct: the sheet's footer has no line over the button.
4. **The variant page's other 8 Oct looks: kept.** These are the photo strip (`variantSelector.tile8`: 2:3 photos 180 wide, square corners, dots) and the title (`variantSelector.tile1`: size 16, regular, no photo). Neither is black or in capitals. The app's 3:4 doesn't reach the strip: it isn't a product card.
5. **The published copies of app.json's words: removed** (ARCHITECTURE §7.4: never published, as a published copy stops app.json taking effect). Each screen gives app.json's value where nothing is published, so nothing changes on screen:

   | Key | Published | Where nothing is published |
   |---|---|---|
   | `homeLayout.tile1`, `shop.tile1`, `favorites.tile1`, `waitlist.tile1`, `liveHub.tile1` `.title` | `"Amore Fashion"` | the screen's `STORE_NAME`, `APP_INFO.name` (app.json's `name`, "Amore Fashion") |
   | `live.tile3.hostName`, `replay.tile5.hostName` | `"Amore Fashion"` | the screen's `STORE_AS_HOST`, `APP_INFO.name` |
   | `account.tile12`–`15` `.url` | the privacy, contact, shipping and refund pages | `APP_INFO.brand.privacyPolicyUrl`, `contactUrl`, `shippingPolicyUrl`, `refundPolicyUrl` (the same links) |
   | `account.tile16.url`, `homeLayout.tile4.url` | `""` | `APP_INFO.brand.rewardsUrl`, `""` too: the "WIN A CAR!" row and the rewards bubble stay hidden |

   Every one of them has app.json's value to fall back on, so none is kept.
6. **`ProductGrid01`'s frame colour: done 2026-10-22.** `ProductGrid01` and `WaitlistGrid01` take `cardBorderColor` ("Card Border Color", shown while Show Card Border is on; default `#E2E2E2`), the card's frame only. The store's file sets `#E4E3E3` on the nine grids and `waitlist.tile2`; nothing is published there yet, so the republish fills them (no `set` entries needed).
7. **The Waitlist's cards: framed, with the star** (one card look for every product card): `waitlist.tile2` `showCardBorder` `true`, `cardRadius` `8`, `showFavorites` `true`. The live and replay shop sheets' product rows are left alone: they are a different design.
8. **The logo**: nothing to do here. The launch check warns on both results, as it does today (TASKS, "Publish Amore's Live Layer", step 1).

## The plans, key by key

These are the dry runs' own output (`--markdown`). "Now" is what is published, and "After" is what the republish publishes. A value the store's file fills in says "the store's file: nothing is published here yet": the kept-look colours above, and on dev everything prod has and dev doesn't.

### The dev plan

**dev:** version 3 is published (live-layer/ed7b925eae1a0a72d76fb0ed/dev/default/default/config-3.json)

464 value(s): 9 changed, 37 removed, 418 added.

#### Changed (9)

| Key | Now | After | Why |
|---|---|---|---|
| `home.tile5.borderColor` | `"colors.text"` | `"colors.onBackground"` | six colours: colors.text is colors.onBackground now |
| `account.tile8.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile10.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile12.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile13.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile14.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile15.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile16.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `product.tile5.scrimColor` | `"colors.text"` | `"colors.background"` | ENG-940: white buttons over the product photo (the black circles reverted) |

#### Removed (37)

| Key | Now | After | Why |
|---|---|---|---|
| `live.tile3.hostName` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: the host's name is app.json's store name, never published (the screen gives it; same words today) |
| `shop.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `replay.tile5.hostName` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: the host's name is app.json's store name, never published (the screen gives it; same words today) |
| `account.tile12.url` | `"https://skandi-apparel.apptile.io/policies/privacy-policy"` |  | ARCHITECTURE §7.4: app.json's privacy policy link, never published (the screen gives it; the same link today) |
| `account.tile13.url` | `"https://skandi-apparel.apptile.io/pages/contact"` |  | ARCHITECTURE §7.4: app.json's contact page link, never published (the screen gives it; the same link today) |
| `account.tile14.url` | `"https://skandi-apparel.apptile.io/policies/shipping-policy"` |  | ARCHITECTURE §7.4: app.json's shipping policy link, never published (the screen gives it; the same link today) |
| `account.tile15.url` | `"https://skandi-apparel.apptile.io/policies/refund-policy"` |  | ARCHITECTURE §7.4: app.json's refund policy link, never published (the screen gives it; the same link today) |
| `account.tile16.url` | `""` |  | ARCHITECTURE §7.4: app.json's rewards link, never published (the screen gives it; empty there too, so the row stays hidden) |
| `liveHub.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `product.tile3.accentColor` | `"colors.text"` |  | ENG-940: the black chips reverted: the chosen option takes the brand colour |
| `waitlist.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `favorites.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `homeLayout.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `homeLayout.tile4.url` | `""` |  | ARCHITECTURE §7.4: app.json's rewards link, never published (the screen gives it; empty there too, so the bubble stays hidden) |
| `itemsYouWon.tile1.title` | `""` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.message` | `"Sign in to see the items you've won."` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.iconSize` | `48` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.iconColor` | `"colors.control"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.actionLabel` | `"Sign In"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.circleColor` | `"transparent"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.buttonRadius` | `24` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.title` | `""` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.message` | `"There are currently no items you've won!"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.iconSize` | `48` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.iconColor` | `"colors.control"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.actionLabel` | `"Continue Shopping"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.circleColor` | `"transparent"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.buttonRadius` | `24` |  | ENG-955: the Cart's empty-state look shows |
| `variantSelector.tile2.chipHeight` | `44` |  | ENG-940: 8 Oct's square option boxes reverted (their height came with them) |
| `variantSelector.tile2.chipRadius` | `0` |  | ENG-940: 8 Oct's square option boxes reverted |
| `variantSelector.tile2.accentColor` | `"colors.text"` |  | ENG-940: 8 Oct's black reverted: the brand colour |
| `variantSelector.tile2.selectedStyle` | `"outlined"` |  | ENG-940: 8 Oct's outlined choice reverted: filled in the brand colour |
| `variantSelector.tile4.buttonColor` | `"colors.text"` |  | ENG-940: 8 Oct's black button reverted: the brand colour |
| `variantSelector.tile4.buttonRadius` | `2` |  | ENG-940: 8 Oct's square-cornered button reverted |
| `variantSelector.tile4.buttonTextColor` | `"colors.background"` |  | ENG-940: 8 Oct's black button reverted: the words on the brand colour |
| `variantSelector.tile4.labelTypography.letterSpacing` | `0.5` |  | ENG-940: 8 Oct's capitals reverted (ADD TO BAG, spaced 0.5): as written |
| `variantSelector.tile4.labelTypography.textTransform` | `"uppercase"` |  | ENG-940: 8 Oct's capitals reverted (ADD TO BAG, spaced 0.5): as written |

#### Added (418)

| Key | Now | After | Why |
|---|---|---|---|
| `home.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile1.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `home.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `home.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile4.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `home.tile4.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile5.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `sale.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `sale.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `sale.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shop.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shop.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `shop.tile38.borderColor` |  | `"#E4E3E3"` | ENG-940: the Shop tab's SHOP ALL tiles in the product cards' frame: faint #E4E3E3 |
| `shop.tile38.cardRadius` |  | `8` | ENG-940: the Shop tab's SHOP ALL tiles in the product cards' frame: 8 corners |
| `shop.tile38.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `tops.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `tops.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `tops.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `order.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `order.tile2.barBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `order.tile3.statusBadgeColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `order.tile3.dividerColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `order.tile3.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile3.linkBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `order.tile3.errorTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile4.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile5.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile5.dividerColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `replay.tile4.cardColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile6.barColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile6.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `replay.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `replay.tile2.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile3.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile5.bubbleColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile5.toggleColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `search.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile7.pillBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile8.showFavorites` |  | `true` | ENG-940: a favourite star on Recommended for you's cards |
| `search.tile8.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile8.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `search.tile3.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `search.tile3.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile1.fieldBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile1.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile4.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile4.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile4.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `account.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile2.avatarRingColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile2.emailColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetLabelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetPlaceholderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetFieldBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile17.color` |  | `"#605D5A"` | the store's file: nothing is published here yet |
| `account.tile17.confirmMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile18.textColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile4.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `liveHub.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `liveHub.tile3.pillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `liveHub.tile3.watchPillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `liveHub.tile5.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile5.viewsPillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `product.tile5.iconColor` |  | `"colors.onBackground"` | ENG-940: dark icons on the white buttons |
| `product.tile12.preorderLabel` |  | `"Preauthorize Now"` | the store's file: nothing is published here yet |
| `product.tile12.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile12.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.disabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.noticeDetailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.outOfStockMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.inCartNoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.oneButtonDisabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.showFavorites` |  | `true` | ENG-940: a favourite star on You May Also Like's cards |
| `product.tile9.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile9.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile1.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile1.inactiveDotColor` |  | `"#BBB9B8"` | the store's file: nothing is published here yet |
| `product.tile1.controlBorderColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `product.tile3.chipBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `product.tile3.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `checkout.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `checkout.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `checkout.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `checkout.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed, the Waitlist's too: a faint line, 8 corners |
| `waitlist.tile2.cardRadius` |  | `8` | ENG-940: every product card framed, the Waitlist's too: a faint line, 8 corners |
| `waitlist.tile2.showFavorites` |  | `true` | ENG-940: one card look: the plain star on the Waitlist's cards (the tile's default, written out) |
| `waitlist.tile2.preorderLabel` |  | `"Preauthorize Now"` | the store's file: nothing is published here yet |
| `waitlist.tile2.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.inCartButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.plainFlagTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.removeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `waitlist.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `waitlist.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `waitlist.tile6.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile6.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.sizeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.preOrderBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `cartItems.tile2.stepperBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `cartItems.tile2.removeIconColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile3.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile3.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile3.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile4.blockedBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `cartItems.tile4.noteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile4.sheetPlaceholderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `cartItems.tile4.sheetFieldBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile5.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile5.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile5.discountColor` |  | `"#1C1714"` | the store's file: nothing is published here yet |
| `cartItems.tile5.footnoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile5.expiredMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile3.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `favorites.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `favorites.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `activewear.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `activewear.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `activewear.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `activewear.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `collection.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile3.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `collection.tile3.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `collection.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `collection.tile2.imageFit` |  | `"contain"` | the store's file: nothing is published here yet |
| `collection.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `homeLayout.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `homeLayout.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.bannerSubtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.variantColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.discountColor` |  | `"#1C1714"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.footnoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.expiredMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `mostPopular.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `mostPopular.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `mostPopular.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `storeCredit.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile4.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.errorColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.monthColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `shoesAndMore.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `shoesAndMore.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `accessibility.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `accessibility.tile3.descriptionColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile3.switchOffColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notifications.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notifications.tile3.descriptionColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notifications.tile3.switchOffColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile2.chipBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `variantSelector.tile2.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.preorderLabel` |  | `"Preauthorize Now"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.disabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.noticeDetailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.outOfStockMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.inCartNoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.oneButtonDisabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.showFavorites` |  | `true` | ENG-940: a favourite star on You May Also Like's cards |
| `variantSelector.tile9.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile3.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notificationHistory.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.bodyColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.separatorColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `app.productPhotos.aspectRatio` |  | `"3:4"` | ENG-940: every product card's photo portrait, 3:4 |
| `app.theme.colors.background` |  | `"#FFFFFF"` | the store's file: nothing is published here yet |
| `app.theme.colors.onPrimary` |  | `"#FFFFFF"` | the store's file: nothing is published here yet |
| `app.theme.colors.onAccent` |  | `"#FFFFFF"` | the store's file: nothing is published here yet |
| `app.theme.colors.onBackground` |  | `"#1C1714"` | the store's file: nothing is published here yet |
| `brand.colors.primary` |  | `"#6C5444"` | the store's file: nothing is published here yet |
| `brand.colors.accent` |  | `"#A94D62"` | the store's file: nothing is published here yet |
| `article.tile1.showDivider` |  | `false` | the store's file: nothing is published here yet |
| `article.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `article.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `article.tile5.title` |  | `""` | the store's file: nothing is published here yet |
| `article.tile5.message` |  | `"Loading the article…"` | the store's file: nothing is published here yet |
| `article.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile6.icon` |  | `"newspaper-outline"` | the store's file: nothing is published here yet |
| `article.tile6.title` |  | `"This article isn't here"` | the store's file: nothing is published here yet |
| `article.tile6.message` |  | `"It may have moved, or been taken down."` | the store's file: nothing is published here yet |
| `article.tile6.actionLabel` |  | `"Go Back"` | the store's file: nothing is published here yet |
| `article.tile6.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `article.tile6.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `article.tile6.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `article.tile6.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `article.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile7.icon` |  | `"cloud-offline-outline"` | the store's file: nothing is published here yet |
| `article.tile7.title` |  | `"Couldn't load this article"` | the store's file: nothing is published here yet |
| `article.tile7.message` |  | `"Check your connection and try again."` | the store's file: nothing is published here yet |
| `article.tile7.actionLabel` |  | `"Retry"` | the store's file: nothing is published here yet |
| `article.tile7.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `article.tile7.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `article.tile7.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `article.tile7.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `article.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile2.aspectRatio` |  | `1.5` | the store's file: nothing is published here yet |
| `article.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `article.tile3.headingTypography.fontSize` |  | `24` | the store's file: nothing is published here yet |
| `article.tile3.headingTypography.lineHeight` |  | `31` | the store's file: nothing is published here yet |
| `article.tile3.bodyTypography.fontSize` |  | `13` | the store's file: nothing is published here yet |
| `article.tile3.gap` |  | `8` | the store's file: nothing is published here yet |
| `article.tile3.spacing.paddingTop` |  | `20` | the store's file: nothing is published here yet |
| `article.tile3.spacing.paddingRight` |  | `16` | the store's file: nothing is published here yet |
| `article.tile3.spacing.paddingBottom` |  | `4` | the store's file: nothing is published here yet |
| `article.tile3.spacing.paddingLeft` |  | `16` | the store's file: nothing is published here yet |
| `article.tile4.blockGap` |  | `14` | the store's file: nothing is published here yet |
| `article.tile4.bodyTypography.fontSize` |  | `15` | the store's file: nothing is published here yet |
| `article.tile4.bodyTypography.lineHeight` |  | `24` | the store's file: nothing is published here yet |
| `article.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile1.showDivider` |  | `false` | the store's file: nothing is published here yet |
| `blog.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blog.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile3.title` |  | `""` | the store's file: nothing is published here yet |
| `blog.tile3.message` |  | `"Loading the blog…"` | the store's file: nothing is published here yet |
| `blog.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile4.icon` |  | `"newspaper-outline"` | the store's file: nothing is published here yet |
| `blog.tile4.title` |  | `"This blog isn't here"` | the store's file: nothing is published here yet |
| `blog.tile4.message` |  | `"It may have moved, or been taken down."` | the store's file: nothing is published here yet |
| `blog.tile4.actionLabel` |  | `"Go Back"` | the store's file: nothing is published here yet |
| `blog.tile4.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `blog.tile4.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blog.tile4.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `blog.tile4.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `blog.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile5.icon` |  | `"newspaper-outline"` | the store's file: nothing is published here yet |
| `blog.tile5.title` |  | `"No posts yet"` | the store's file: nothing is published here yet |
| `blog.tile5.message` |  | `"New stories will show up here."` | the store's file: nothing is published here yet |
| `blog.tile5.actionLabel` |  | `"Go Back"` | the store's file: nothing is published here yet |
| `blog.tile5.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `blog.tile5.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blog.tile5.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `blog.tile5.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `blog.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile6.icon` |  | `"cloud-offline-outline"` | the store's file: nothing is published here yet |
| `blog.tile6.title` |  | `"Couldn't load this blog"` | the store's file: nothing is published here yet |
| `blog.tile6.message` |  | `"Check your connection and try again."` | the store's file: nothing is published here yet |
| `blog.tile6.actionLabel` |  | `"Retry"` | the store's file: nothing is published here yet |
| `blog.tile6.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `blog.tile6.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blog.tile6.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `blog.tile6.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `blog.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile2.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile2.excerptColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile1.title` |  | `"Blogs"` | the store's file: nothing is published here yet |
| `blogs.tile1.showDivider` |  | `false` | the store's file: nothing is published here yet |
| `blogs.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blogs.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blogs.tile3.title` |  | `""` | the store's file: nothing is published here yet |
| `blogs.tile3.message` |  | `"Loading the blogs…"` | the store's file: nothing is published here yet |
| `blogs.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile4.icon` |  | `"newspaper-outline"` | the store's file: nothing is published here yet |
| `blogs.tile4.title` |  | `"No posts yet"` | the store's file: nothing is published here yet |
| `blogs.tile4.message` |  | `"New stories will show up here."` | the store's file: nothing is published here yet |
| `blogs.tile4.actionLabel` |  | `"Go Back"` | the store's file: nothing is published here yet |
| `blogs.tile4.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `blogs.tile4.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blogs.tile4.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `blogs.tile4.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `blogs.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile5.icon` |  | `"cloud-offline-outline"` | the store's file: nothing is published here yet |
| `blogs.tile5.title` |  | `"Couldn't load the blogs"` | the store's file: nothing is published here yet |
| `blogs.tile5.message` |  | `"Check your connection and try again."` | the store's file: nothing is published here yet |
| `blogs.tile5.actionLabel` |  | `"Retry"` | the store's file: nothing is published here yet |
| `blogs.tile5.circleColor` |  | `"transparent"` | the store's file: nothing is published here yet |
| `blogs.tile5.iconColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blogs.tile5.iconSize` |  | `48` | the store's file: nothing is published here yet |
| `blogs.tile5.buttonRadius` |  | `24` | the store's file: nothing is published here yet |
| `blogs.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blogs.tile2.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `clips.tile9.showTitle` |  | `false` | the store's file: nothing is published here yet |
| `clips.tile9.showMute` |  | `false` | the store's file: nothing is published here yet |
| `clips.tile9.showPip` |  | `false` | the store's file: nothing is published here yet |
| `clips.tile9.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `clips.tile10.controlColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `live.tile1.coverColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `live.tile4.sheetPlaceholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `live.tile11.emptyMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `live.tile17.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `webPage.tile1.showCart` |  | `false` | the store's file: nothing is published here yet |
| `webPage.tile1.showDivider` |  | `true` | the store's file: nothing is published here yet |
| `webPage.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `webPage.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `webPage.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `webPage.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.circleColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.orderNumberColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `signIn.tile1.hintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `signIn.tile1.inputBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `signIn.tile2.previewMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |

Launch check on the result: 1 warning(s):
- brand.logo: no logo (the Theme panel's): the header shows the store's name



### The prod plan

**prod:** version 1 is published (live-layer/ed7b925eae1a0a72d76fb0ed/prod/default/default/config-1.json)

402 value(s): 16 changed, 59 removed, 327 added.

#### Changed (16)

| Key | Now | After | Why |
|---|---|---|---|
| `home.tile5.borderColor` | `"colors.text"` | `"colors.onBackground"` | six colours: colors.text is colors.onBackground now |
| `account.tile8.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile10.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile12.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile13.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile14.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile15.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `account.tile16.dividerColor` | `"colors.text"` | `"#E4E3E3"` | ENG-940: the Account rows' lines faint (#E4E3E3), not black |
| `product.tile5.scrimColor` | `"colors.text"` | `"colors.background"` | ENG-940: white buttons over the product photo (the black circles reverted) |
| `article.tile6.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `article.tile7.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `blog.tile4.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `blog.tile5.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `blog.tile6.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `blogs.tile4.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |
| `blogs.tile5.iconColor` | `"colors.control"` | `"#D6D5D5"` | six colours: colors.control written out, the store's own colour for it |

#### Removed (59)

| Key | Now | After | Why |
|---|---|---|---|
| `live.tile3.hostName` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: the host's name is app.json's store name, never published (the screen gives it; same words today) |
| `shop.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `replay.tile5.hostName` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: the host's name is app.json's store name, never published (the screen gives it; same words today) |
| `account.tile12.url` | `"https://skandi-apparel.apptile.io/policies/privacy-policy"` |  | ARCHITECTURE §7.4: app.json's privacy policy link, never published (the screen gives it; the same link today) |
| `account.tile13.url` | `"https://skandi-apparel.apptile.io/pages/contact"` |  | ARCHITECTURE §7.4: app.json's contact page link, never published (the screen gives it; the same link today) |
| `account.tile14.url` | `"https://skandi-apparel.apptile.io/policies/shipping-policy"` |  | ARCHITECTURE §7.4: app.json's shipping policy link, never published (the screen gives it; the same link today) |
| `account.tile15.url` | `"https://skandi-apparel.apptile.io/policies/refund-policy"` |  | ARCHITECTURE §7.4: app.json's refund policy link, never published (the screen gives it; the same link today) |
| `account.tile16.url` | `""` |  | ARCHITECTURE §7.4: app.json's rewards link, never published (the screen gives it; empty there too, so the row stays hidden) |
| `liveHub.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `product.tile3.accentColor` | `"colors.text"` |  | ENG-940: the black chips reverted: the chosen option takes the brand colour |
| `waitlist.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `favorites.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `homeLayout.tile1.title` | `"Amore Fashion"` |  | ARCHITECTURE §7.4: app.json's store name, never published (the screen gives it; same words today) |
| `homeLayout.tile4.url` | `""` |  | ARCHITECTURE §7.4: app.json's rewards link, never published (the screen gives it; empty there too, so the bubble stays hidden) |
| `itemsYouWon.tile1.title` | `""` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.message` | `"Sign in to see the items you've won."` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.iconSize` | `48` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.iconColor` | `"colors.control"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.actionLabel` | `"Sign In"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile1.circleColor` | `"transparent"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile1.buttonRadius` | `24` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.title` | `""` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.message` | `"There are currently no items you've won!"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.iconSize` | `48` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.iconColor` | `"colors.control"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.actionLabel` | `"Continue Shopping"` |  | ENG-955: Items You Won's own words show, as the Cart's |
| `itemsYouWon.tile2.circleColor` | `"transparent"` |  | ENG-955: the Cart's empty-state look shows |
| `itemsYouWon.tile2.buttonRadius` | `24` |  | ENG-955: the Cart's empty-state look shows |
| `variantSelector.tile2.chipHeight` | `44` |  | ENG-940: 8 Oct's square option boxes reverted (their height came with them) |
| `variantSelector.tile2.chipRadius` | `0` |  | ENG-940: 8 Oct's square option boxes reverted |
| `variantSelector.tile2.accentColor` | `"colors.text"` |  | ENG-940: 8 Oct's black reverted: the brand colour |
| `variantSelector.tile2.selectedStyle` | `"outlined"` |  | ENG-940: 8 Oct's outlined choice reverted: filled in the brand colour |
| `variantSelector.tile4.buttonColor` | `"colors.text"` |  | ENG-940: 8 Oct's black button reverted: the brand colour |
| `variantSelector.tile4.buttonRadius` | `2` |  | ENG-940: 8 Oct's square-cornered button reverted |
| `variantSelector.tile4.buttonTextColor` | `"colors.background"` |  | ENG-940: 8 Oct's black button reverted: the words on the brand colour |
| `variantSelector.tile4.labelTypography.letterSpacing` | `0.5` |  | ENG-940: 8 Oct's capitals reverted (ADD TO BAG, spaced 0.5): as written |
| `variantSelector.tile4.labelTypography.textTransform` | `"uppercase"` |  | ENG-940: 8 Oct's capitals reverted (ADD TO BAG, spaced 0.5): as written |
| `app.theme.colors.secondary` | `"#A94D62"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.surface` | `"#F1F1F1"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.elevated` | `"#FFFFFF"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.border` | `"#E4E3E3"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.text` | `"#1C1714"` |  | six colours: the theme's text is its onBackground now |
| `app.theme.colors.muted` | `"#777472"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.success` | `"#1C1714"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.warning` | `"#1C1714"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.destructive` | `"#B3261E"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.info` | `"#6C5444"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.brandSoft` | `"#EDEAE9"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.icon` | `"#1C1714"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.control` | `"#D6D5D5"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.hairline` | `"#EDECEC"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.emptyIcon` | `"#1C1714"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.dotInactive` | `"#BBB9B8"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.logout` | `"#605D5A"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.scrim` | `"rgba(28,23,20,0.45)"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.backdrop` | `"rgba(0,0,0,0.2)"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.backdropStrong` | `"rgba(28,23,20,0.4)"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.overlay` | `"#1C1714"` |  | six colours: the theme keeps only the six |
| `app.theme.colors.videoIcon` | `"#1C1714"` |  | six colours: the theme keeps only the six |

#### Added (327)

| Key | Now | After | Why |
|---|---|---|---|
| `home.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile1.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `home.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `home.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `home.tile4.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `home.tile4.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `home.tile5.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `sale.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `sale.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `sale.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `sale.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `sale.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shop.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shop.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `shop.tile38.borderColor` |  | `"#E4E3E3"` | ENG-940: the Shop tab's SHOP ALL tiles in the product cards' frame: faint #E4E3E3 |
| `shop.tile38.cardRadius` |  | `8` | ENG-940: the Shop tab's SHOP ALL tiles in the product cards' frame: 8 corners |
| `shop.tile38.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `tops.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `tops.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `tops.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `tops.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `tops.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `order.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `order.tile2.barBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `order.tile3.statusBadgeColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `order.tile3.dividerColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `order.tile3.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile3.linkBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `order.tile3.errorTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile4.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile5.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `order.tile5.dividerColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `replay.tile4.cardColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile6.barColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile6.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `replay.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `replay.tile2.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile3.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile5.bubbleColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `replay.tile5.toggleColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `search.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile7.pillBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile8.showFavorites` |  | `true` | ENG-940: a favourite star on Recommended for you's cards |
| `search.tile8.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile8.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile8.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `search.tile3.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `search.tile3.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile3.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile3.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `search.tile1.fieldBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile1.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile4.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `search.tile4.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `search.tile4.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `account.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile2.avatarRingColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile2.emailColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetLabelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetPlaceholderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `account.tile2.editProfileSheetFieldBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `account.tile17.color` |  | `"#605D5A"` | the store's file: nothing is published here yet |
| `account.tile17.confirmMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `account.tile18.textColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile4.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `liveHub.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `liveHub.tile3.pillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `liveHub.tile3.watchPillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `liveHub.tile5.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `liveHub.tile5.viewsPillColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `product.tile5.iconColor` |  | `"colors.onBackground"` | ENG-940: dark icons on the white buttons |
| `product.tile12.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile12.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.disabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.noticeDetailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.outOfStockMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.inCartNoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile12.oneButtonDisabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.showFavorites` |  | `true` | ENG-940: a favourite star on You May Also Like's cards |
| `product.tile9.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile9.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile9.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile1.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `product.tile1.inactiveDotColor` |  | `"#BBB9B8"` | the store's file: nothing is published here yet |
| `product.tile1.controlBorderColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `product.tile3.chipBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `product.tile3.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `product.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `checkout.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `checkout.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `checkout.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `checkout.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed, the Waitlist's too: a faint line, 8 corners |
| `waitlist.tile2.cardRadius` |  | `8` | ENG-940: every product card framed, the Waitlist's too: a faint line, 8 corners |
| `waitlist.tile2.showFavorites` |  | `true` | ENG-940: one card look: the plain star on the Waitlist's cards (the tile's default, written out) |
| `waitlist.tile2.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.inCartButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.plainFlagTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.removeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `waitlist.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `waitlist.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `waitlist.tile6.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `waitlist.tile6.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.sizeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.preOrderBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `cartItems.tile2.stepperBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `cartItems.tile2.removeIconColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile2.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile3.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile3.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile3.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile4.blockedBackgroundColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `cartItems.tile4.noteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile4.sheetPlaceholderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `cartItems.tile4.sheetFieldBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile5.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `cartItems.tile5.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile5.discountColor` |  | `"#1C1714"` | the store's file: nothing is published here yet |
| `cartItems.tile5.footnoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `cartItems.tile5.expiredMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile3.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `favorites.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `favorites.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `favorites.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `favorites.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `activewear.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `activewear.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `activewear.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `activewear.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `activewear.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `activewear.tile3.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `collection.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile3.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `collection.tile3.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `collection.tile2.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `collection.tile2.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `collection.tile2.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile2.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `collection.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `homeLayout.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `homeLayout.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.bannerSubtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.variantColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile3.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.discountColor` |  | `"#1C1714"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.footnoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `itemsYouWon.tile4.expiredMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `mostPopular.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `mostPopular.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `mostPopular.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `mostPopular.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `storeCredit.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `storeCredit.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile4.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.labelColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile3.errorColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.monthColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `storeCredit.tile5.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `orderHistory.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.detailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderHistory.tile4.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.showCardBorder` |  | `true` | ENG-940: every product card framed: a faint line, 8 corners |
| `shoesAndMore.tile1.cardRadius` |  | `8` | ENG-940: every product card framed: a faint line, 8 corners |
| `shoesAndMore.tile1.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.subtitleColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.stockBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile1.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile2.toolbarButtonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `shoesAndMore.tile2.filterSheetHintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `accessibility.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `accessibility.tile3.descriptionColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `accessibility.tile3.switchOffColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notifications.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notifications.tile3.descriptionColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notifications.tile3.switchOffColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notifications.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile2.chipBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `variantSelector.tile2.countColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.disabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.noticeDetailsColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.outOfStockMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.inCartNoteColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile4.oneButtonDisabledTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.showFavorites` |  | `true` | ENG-940: a favourite star on You May Also Like's cards |
| `variantSelector.tile9.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.compareAtPriceColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutButtonColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutButtonTextColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `variantSelector.tile9.soldOutBadgeColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `variantSelector.tile3.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `notificationHistory.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `notificationHistory.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.bodyColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.timeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `notificationHistory.tile3.separatorColor` |  | `"#EDECEC"` | the store's file: nothing is published here yet |
| `app.theme.colors.onBackground` |  | `"#1C1714"` | six colours: the theme's text is its onBackground now |
| `app.theme.colors.onAccent` |  | `"#FFFFFF"` | the store's file: nothing is published here yet |
| `app.productPhotos.aspectRatio` |  | `"3:4"` | ENG-940: every product card's photo portrait, 3:4 |
| `article.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `article.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `article.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile7.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `article.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `article.tile4.dividerColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blog.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile6.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blog.tile2.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blog.tile2.excerptColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `blogs.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blogs.tile3.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile4.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile5.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `blogs.tile2.cardBorderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `blogs.tile2.dateColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `clips.tile9.buttonColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `clips.tile10.controlColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `webPage.tile1.secureBadgeColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `webPage.tile1.buttonBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `webPage.tile1.borderColor` |  | `"#E4E3E3"` | the store's file: nothing is published here yet |
| `webPage.tile2.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `live.tile1.coverColor` |  | `"rgba(28,23,20,0.45)"` | the store's file: nothing is published here yet |
| `live.tile4.sheetPlaceholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `live.tile11.emptyMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `live.tile17.placeholderColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.circleColor` |  | `"#EDEAE9"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.orderNumberColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `orderConfirmed.tile1.messageColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `signIn.tile1.hintColor` |  | `"#777472"` | the store's file: nothing is published here yet |
| `signIn.tile1.inputBorderColor` |  | `"#D6D5D5"` | the store's file: nothing is published here yet |
| `signIn.tile2.previewMessageColor` |  | `"#777472"` | the store's file: nothing is published here yet |

Launch check on the result: 1 warning(s):
- brand.logo: no logo (the Theme panel's): the header shows the store's name
