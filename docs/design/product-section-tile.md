# A product tile a PM can drop on any page

**Status: built (2026-10-18), as recommended below: one tile, `ProductSection01`, a row or a grid, its heading inside.** Three choices made while building:
- the wiring caps how many products are read (2–12, as the tile draws), so a bad publish can't ask Shopify for 99;
- View All is on by default (the only way to the rest of the collection), shown when the screen passes `onPressViewAll`;
- a filled Add to Cart sits inside the card's spacing (`cardSpacing`), in line with the photo; with no card spacing it looks as `ProductRecommendations01`'s.

## The problem

The Tile Store has no product tile that works on any page. The two it showed were page tiles, hidden on
2026-10-18 (§6.2 rule 14, "A shown tile works on any page by itself"):

- **`ProductGrid01`** is the collection page's grid: the page's scroller (a FlashList with endless
  paging and pull-to-refresh, the page's other tiles inside it as its header). Dropped as one section
  among others it would be a scrolling list inside the page's own scroll.
- **`ProductRecommendations01`** is the product page's "You May Also Like". Its wiring reads the route's
  search query (`useSearchPage({ query: routeQuery, … })`); on any other page there is none.

So a PM who wants "8 products from the Summer collection" on the home page has nothing to drop.

## Data

- **What merchants used before.** The old Apptile library (632 tiles imported into the Store, all
  hidden) has 56 product carousels, rails and grids, the most of any section kind: six
  `SmartProductCarousel`s, `ProductRail`, `ProductGrid`, `FeaturedProductsCarousel`, and a
  `ProductGrid` plus `ProductRail` pair for each of eight themes. Every one is products from a
  collection, a fixed number, in a row or a grid.
- **The data is already in the SDK.** `useCollectionProducts({ handle, pageSize, imageTransform })`
  (`@tiledev/sdk-shopify` 0.16.0) loads a collection's first page. No SDK change.
- **The card already exists.** `ProductRecommendations01` draws a sideways row of product cards with
  an optional heading, "View all", badges, quick add and favourites (742 lines). Its fields are the
  names a PM already sees in the panel.
- **A tile never imports another tile** (§6.2 rule 5): a shared piece is a copy (the zoom gallery,
  2026-10-05).
- **The collections pair.** `CollectionsCarousel01` and `CollectionsGrid01` are two tiles, each with
  an optional heading. One tile with a `layout` field is also done: `ImageBanner01` (picture / words
  over / words beside) and the product page's bottom bar (`oneButton` / `twoButtons`, §6.2 rule 12).
- **15 or fewer items by design → FlatList** (§6.4), so up to 12 products need no FlashList.
- **On drop the tile already gets a collection.** The dashboard fills an empty
  `shopifyCollectionHandle` field with one of the store's collections (tile-web-v2-shopify
  `docs/tile-starter-content.md`), so a dropped product tile shows real products at once.

## Options

**A. One new tile with a `layout` choice: a row or a grid.** Products from a collection, a set number,
in a sideways row (cards a fraction of the screen wide) or a grid (2 or 3 per row).
- For: one card copy to keep, not two. A PM switches row ↔ grid on the placed tile and keeps every
  other setting. `ImageBanner01` already does layouts this way.
- Against: one Store card for two looks (its picture shows the row; the description names both).

**B. Two new tiles, a carousel and a grid,** like the collections pair.
- For: two Store cards, one per look, side by side with the collection pair.
- Against: the same card copied twice (≈500 lines each), so every card fix is made twice. Going from a
  row to a grid means removing the tile and dropping another, setting it up again.

**C. Point `ProductRecommendations01` at a collection** and move the search-based recommendation into
the product page. Rejected: it changes the product page (a major change for every app on the base), and
the tile would still be called "recommendations".

**D. A non-scrolling mode for `ProductGrid01`.** Rejected: "a grid is only a grid" (§6.2 rule 12), and
its root is the page's FlashList; one tile would play two parts.

## Recommendation: A

**Name: `ProductSection01`** (a section of products). Categories: `products`. Shown in the Store with
its picture.

**Its fields** (the names `ProductRecommendations01` and the collection tiles already use):

| Section | Fields |
|---|---|
| Heading | `title`, `showTitle`, `titleColor`, `titleTypography` |
| Products | `collectionHandle` ("Show Products From (Collection)", basic), `productCount` (2–12, default 8), `layout` (`row` / `grid`), `columns` (grid: 2 or 3), `cardWidthFraction` (row), `gap`, `spacing` |
| Card | `ProductRecommendations01`'s card fields: photo shape and fit, photo background, title lines, compare-at price, text alignment, card colour, border and corners, text spacing, product title and price colours and type, favourites and their icons |
| View all | `ProductRecommendations01`'s: label, on/off, colours, border, corners, type. It opens the collection's page |
| Badges, Quick add, Accessibility | `ProductRecommendations01`'s, same names |

**Its wiring** (`wiring.json`), in the shape of `ProductGrid01`'s:

```tsx
const $group = useLLGroup<ProductSection01Props>(["$screen", "$tile"], undefined, commonButtons.productCards);
const $products = useCollectionProducts({ handle: $group.collectionHandle, pageSize: $group.productCount ?? 8, imageTransform: CARD_IMAGE });
// …wishlist, quickAdd as in ProductGrid01's wiring
<ProductSection01
  llPath="$screen.$tile"
  {...$group}
  products={$products.products}
  loading={$products.loading}
  error={$products.error}
  onRetry={$products.retry}
  onPressProduct={(product) => openProductPage(nav, product.handle)}
  onPressViewAll={() => nav.navigate("Collection", { handle: $group.collectionHandle })}
  favoriteIds={wishlist.ids}
  onToggleFavorite={(product) => void wishlist.toggle(product)}
  onQuickAdd={quickAdd.add}
  addingProductIds={quickAdd.addingProductIds}
/>
```

It shows at most `productCount` products and never loads more: "View all" is the way to the rest.

**Its states.**
- Loading: the card outlines.
- An error: a line and Retry.
- No collection, or an empty one: nothing drawn. The drop's notice names the empty field.

**The card is a copy of `ProductRecommendations01`'s** (rule 5), cut to what the tile uses.

**Tests and record:** `fixtures.ts` for every state, both layouts, and every field unset; `meta.json`;
`wiring.json`; `check:tiles`, `check:wiring` and `schema:check` pass.

**Rating:** a new tile. Made in the base first, then copied byte for byte to the apps built on it. No
change to the SDK, the dashboard or the backend.

## Open questions

1. A (one tile with a layout choice) or B (two tiles)?
2. The name: `ProductSection01`, or another?
3. A heading inside the tile (as the collection tiles have), or none, with `ListHeader01` above it
   (hidden in the Store today)?
