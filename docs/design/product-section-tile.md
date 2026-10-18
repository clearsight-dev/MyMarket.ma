# A product tile a PM can drop on any page

**Status: built (2026-10-18), as recommended below: one tile, `ProductSection01`, a row or a grid, its heading inside.** Three choices made while building:
- the wiring caps how many products are read (2–12, as the tile draws), so a bad publish can't ask Shopify for 99;
- View All is on by default (the only way to the rest of the collection), shown when the screen passes `onPressViewAll`;
- a filled Add to Cart sits inside the card's spacing (`cardSpacing`), in line with the photo; with no card spacing it looks as `ProductRecommendations01`'s.

## Options added 2026-10-18 (the old catalog's product tiles)

Decided 2026-10-18 (Head of Engineering): the old tile catalog's 39 product tiles collapse into 6 base
tiles, and a new layout is an option on an existing tile. These options let `ProductSection01` draw the
old product carousels, grids and lists. Each is off by default: a section that sets none draws exactly as
before (its tests pass unchanged). The old tiles are named as in the old catalog.

| Option | Fields | Old tiles it draws | How |
|---|---|---|---|
| A list | `layout: "list"` | Product List 01 | One card per line, the section's width, `gap` between the lines; plain rows (at most 12) inside the page's scroll. |
| Photo beside the words | `photoPlacement: "beside"`, `besidePhotoWidth` (48–160, default 80) | Horizontal Thin Product Carousel, Product List 01, Sideways Product Carousel, Smart Carousel (Thin) 01 | The link is a row: the photo at the left, the words in the rest, level with the photo's middle. Add to Cart (outlined or filled) sits under the price at the card's foot, room kept for it under the words. Works in every layout. |
| An arrow | `showArrow`, `arrowIcon` (default `arrow-forward`) | Product List 01 | At the right of the name and price, inside the card's link: the whole card is the tap. |
| No price | `showPrice` (default on) | Featured Products Carousel 01, Product List 01 | The name alone. The card's screen-reader name keeps the price. |
| Round photos | `photoShape`: `circle` (a square photo, round) or `oval` (the Image Shape with round ends: a portrait shape is an upright oval) | Featured Products Carousel 01, Smart Product Carousel 05 | Corners of 9999, which every platform cuts down to half the shorter side. |
| A staggered grid | `layout: "staggered"` | Product Grid 02 | Two columns, the products taking turns; each column's photos are by turns the Image Shape and a third taller (left starts taller, right starts at the shape), so the cards never line up across. `columns` isn't used. |
| A + on the photo | `quickAddButton: "plusOnPhoto"` | Product Grid 02, Smart Product Carousel 04 | A 32pt circle (a 44pt target) at the photo's bottom right, the + in `quickAddTextColor` on `quickAddColor`; greyed and disabled on a product that can't be bought; a spinner while adding. It sits on a layer the photo's size beside the card's link, never inside it (rule 9). |
| View All under the cards | `viewAllPlacement: "underCards"` | Product Grid 01 - CS | Centred under the cards, the same button. |
| A picture behind the cards | `backgroundImageUrl`, `backgroundImageHeight` (120–480, default 280), `cardsOverlap` (0–240, default 120) | Product Carousel With Banner 02 | The picture under the heading, the section's width; the cards drawn after it with a negative top margin, never past its top. While loading or failed, the spinner or the error sits under the picture. The prop isn't named `imageUrl`: the dashboard fills an empty `imageUrl` field on a drop. |
| The favourite beside the name | `favoritePlacement: "besideName"` | Smart Product Carousel 06 | The same 34pt circle at the right of the name, room kept for it. With the photo above, it sits on a layer from the photo's top, pushed down by a padding of the photo's width over its shape (a percentage padding is of the width), so it starts where the name does without measuring; taps elsewhere on the layer reach the link. |
| The heading on a pill | `titleOnPill`, `titlePillColor` (default `colors.primary`; the words then default to `colors.onPrimary`) | Smart Product Carousel 06 (its SALE) | The heading's words on a fully rounded patch as wide as they are. |
| Collection tabs | `showTabs` (off), `tabCollections` (a collection list, at most 10, no pictures, `"fillOnDrop": false`), `tabColor`, `tabTextColor`, `selectedTabColor`, `selectedTabTextColor`, `tabBorderColor` (a 1pt outline on the tabs not chosen), `tabCornerRadius` (0–24, default 16), `tabTypography`, `emptyLabel` | Multi-collection Product Carousel, Product Carousel 02 - CS, Smart Product Carousel 02, Switchable Product Carousel (over the row); Switchable Product Grid (over the grid) | A sideways row of tabs (role tab, the chosen one selected) under the heading, over any layout. The wiring keeps the chosen tab in `useState`, the first until a tap, and reads its products with `useCollectionProducts`; the tile reports a tap (`onSelectTab`) and draws the tab the screen passes (`selectedTabHandle`; none or one not in the list: the first). While the chosen collection loads or fails the tabs stay; an empty one shows `emptyLabel` instead of hiding the section. View All opens the chosen tab's collection. Off, or with no tabs, the section reads `collectionHandle` as before. |

**Not built:**
- **Star ratings** (Smart Product Carousel with ratings): need a reviews integration.
- Recently Viewed Items and Repeat Orders are tiles of their own: `RecentlyViewed01` and `RepeatOrders01` (ARCHITECTURE §6.7).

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
4. **Collection tabs (2026-10-18, decided).** The PM would pick the tabs' collections with a
   `shopifyCollectionList` field, and the wiring would keep the chosen tab in `useState` and read its
   products with `useCollectionProducts`. But the dashboard fills every empty `shopifyCollectionList`
   field on a drop with up to 8 of the store's collections, before it fills `collectionHandle`
   (tile-web-v2-shopify `starterValues`). So every dropped section would start with 8 tabs, or, behind an
   off switch, a hidden list that takes the store's first 8 collections; a store with 8 or fewer then
   leaves `collectionHandle` empty and the dropped section draws nothing. Which: tabs behind an off
   switch, accepting that; the dashboard leaving a list behind an off switch empty on a drop; or tabs on
   whenever the list has collections? **Decided (Head of Engineering, 2026-10-18): an off switch, and the
   drop leaves the list empty**: the field says `"fillOnDrop": false`, which the dashboard honours. Built
   as in "Options added 2026-10-18".
