# Product sections a PM can drop on any page: a carousel, a grid and collection tabs

**Status: built (2026-10-20).** `ProductSection01` (one tile with a layout choice, built 2026-10-18, see
"History") was split into three tiles (decided 2026-10-20, Head of Engineering: "ProductSection01 is way
complicated, we should have 3 tiles covering all that"), and removed:

| Tile | What | Layouts (§6.2 rule 16) | Data (wiring) |
|---|---|---|---|
| `ProductCarousel01` | One collection's first products (2–12) in a sideways row under a heading, with View All | Cards, Bordered, Photo Beside, Round Photos, Over a Picture (the cards over the lower part of a picture, the old Product Carousel With Banner) | `useCollectionProducts` on its `collectionHandle` |
| `ProductGridSection01` | One collection's first products under a heading, with View All, as a grid of 2 or 3 per row, a list or a staggered grid | Grid, Bordered, List, Staggered (Cards per Row in Grid and Bordered) | `useCollectionProducts` on its `collectionHandle` |
| `ProductTabs01` | Collection tabs (pills) over the chosen collection's products, as a sideways row or a grid | Row, Grid, Square Tabs | `useState` for the chosen tab (the first until a tap), `useCollectionProducts` on its handle |

Each has its heading (left or centred, `titleAlign`; on a pill), View All (beside the heading or under the
cards), badges, Quick Add and the favourite as `ProductSection01` had, with the same field names, so a PM
who knew that tile finds the same fields. Every number, spacing box and font is Advanced (rule 18), and so
is the card's fine-tuning (decided 2026-10-20: the card's choices the layouts set, ARCHITECTURE §6.2 rule 18);
Basic is the Layout, the collection (or the tabs), the words, and three switches: Show Favorite, Show
Ratings and Show Saving. All three are shown in the Tile Store with a picture.

## Shared code: byte-identical copies in each tile's folder

The three draw the same card and the same heading, so each holds the same two files:
- `ProductCard.tsx`: the card (photo, name, price, stars, badge, favourite, Add to Cart), its look worked
  out once per section (`useProductCards`), and the helpers (`spacingStyle`, `clamp`, `wordsOr`, `fillIn`).
- `SectionParts.tsx`: the heading with View All at its right, View All under the cards, and the spinner,
  the error with Retry or a line in the cards' place.

**Why copies** (the base's rule, not a new pattern): a tile never imports another tile (§6.2 rule 5) and
imports no app code but `@/core/providers` (rule 6), the app contract every app made from the base
implements, which grows only by a reviewed change; and a Store drop writes only the tile's own folder, so a
shared file anywhere else would be missing in the app it is dropped into. `BlogsList01` and `ArticleGrid01`
share `ArticleCard.tsx` this way, and the listing headers their `GridToolbar.tsx`. The cost: a fix to the
card is made in all three files (copy the file). Each tile's props still list the card's fields (with their
docs), as `check:tiles` reads a tile's fields from its own `<Tile>Props`; `ProductCardFields` in
`ProductCard.tsx` is what the card reads.

## What replaced each part of ProductSection01

| ProductSection01 | Now |
|---|---|
| `layout: "row"` (the default) | `ProductCarousel01` (its Cards layout is the same look) |
| `layout: "grid"`, `columns` | `ProductGridSection01` Grid (and Bordered), `columns` |
| `layout: "list"` | `ProductGridSection01` List |
| `layout: "staggered"` | `ProductGridSection01` Staggered |
| `showTabs`, `tabCollections`, the tabs' look, `emptyLabel` | `ProductTabs01`: the tabs are the tile, so no switch; its tabs fill on a drop with the store's collections (`ProductSection01`'s `"fillOnDrop": false`, for a list behind an off switch, is gone with it) |
| `backgroundImageUrl`, `backgroundImageHeight`, `cardsOverlap` | `ProductCarousel01`'s Over a Picture layout; the picture is drawn only in it, so one left from it never shows under another layout |
| The card's fields, View All, badges, Quick Add, the favourite, the heading on a pill, the loading and error states | The same fields in all three |
| Its Store copy (`product-section01`) | To be unlisted on the Store (TASKS); no screen of this app placed it |

## The old catalog's last card options (2026-10-20)

The check of the old catalog's 97 tiles (2026-10-20) left five product cards partial, a low-stock badge and
a star-rating line missing, and two headings that wanted centring. Each is an option on the card, off (or as
before) by default:

| Option | Fields | Old tiles | How |
|---|---|---|---|
| Where the badge sits | `badgePlacement`: `photoTopLeft` (the default, as before), `photoBottomRight`, `besidePrice` | Multi-collection Product Carousel, Product Carousel With Discount, Smart Product Carousel 03 and 06, Product Grid 01- CS | At the photo's foot on a layer the photo's size (over a + on the photo when there is one); beside the price on the price's line, after the old price (on that line alone when the price is hidden). One badge at most, as before. |
| The saving as a percent | `{percent}` in `saleBadgeLabel` (beside `{amount}`) | The same | The saving over the compare-at price, a whole percent, at least 1% ("Save {percent}" reads "Save 27%"). |
| The favourite beside Add to Cart | `favoritePlacement: "besideButton"` | Multi-collection Product Carousel, Product Carousel With Discount | A square the button's height (40) at its right, as round as the button (a circle by the outlined one), on `favoriteBackgroundColor`, by default the soft panel (`colors.surface`), as the photo's white circle would vanish on a white card. Beside the photo the button gives it room. With no button at the card's foot (Quick Add off, or the + on the photo) it sits on the photo. |
| Low stock | `showLowStockBadge`, `lowStockLabel` ("Low stock"), `lowStockThreshold` (1–50, default 10), `lowStockBadgeColor` (`colors.elevated`), `lowStockBadgeTextColor` (`colors.destructive`, as the product page's low-stock line) | Product Grid 01- CS | sdk-shopify's `isLowStock` (0.10.0) on the product's `totalInventory`, which every card read already carries: for sale, some left, and the threshold or fewer. No SDK change. The store's Storefront token must be allowed to read inventory, as for the product page's low-stock line; without it `totalInventory` is null and no badge shows. Sold out wins over it, and it over the saving. |
| Star ratings | `showRating`, `ratingLabel` ("({count})"), `ratingAccessibilityLabel` ("Rated {rating} out of 5"), `ratingColor` (`colors.text`), `ratingTextColor` (`colors.muted`), `ratingTypography` | Smart Product Carousel with ratings | Decided 2026-10-20 (Head of Engineering): "Yes, from metafields". sdk-shopify 0.20.0's `product.rating` (`{ value, scaleMax, count }` or null), from Shopify's standard review metafields (`reviews.rating`, `reviews.rating_count`) a review app writes, which the store must give Storefront access. Five 12pt stars under the price, filled to `value / scaleMax * 5` (a part-filled star is the filled one cut to its share over the outline), then the words; hidden when the rating is null or unreadable; the words need a count when they say `{count}` (0 means the review app wrote none). The card's screen-reader name ends with the rating. The card reads `rating` through a type of its own (`ProductWithRating`), so it builds on sdk-shopify 0.19.0, where every product simply has no stars (§6.2 rule 6: such a read sets no minimum). |
| The heading centred | `titleAlign` (an alignment, left or center, default left) | Product Grid 01, Product List 01 | The heading's words centred; beside View All, in the room left of it; on a pill, the pill centred. |

**Star ratings are off by default** (decided while building): the base adds every card option off, so a
section draws as the PM set it up until they turn one on; the stars show only where a review app fills the
metafields, and on such a store, on by default would add a line under some cards (those with reviews) the
day the app takes sdk-shopify 0.20.0, which no PM asked for, and the layouts' pictures (drawn without
ratings) would no longer show what a drop draws. A PM turns it on where the store has reviews.

## The old catalog's product tiles, by new tile

The check of 2026-10-20 (rows by its numbering) drew each with `ProductSection01`; each now draws with:
- `ProductCarousel01`: Bestsellers Carousel 01 (28), Native Smart Product Carousel 01 (34), Smart Product
  Carousel 01 and 03 (54, 56; Bordered), Featured Products Carousel 01 (30; Round Photos), Horizontal Thin
  Product Carousel, Sideways Product Carousel and Smart Carousel (Thin) 01 (31, 52, 53; Photo Beside),
  Product Carousel With Banner 02 (38; Over a Picture), Product Carousel 01 - CS (36), Product Carousel With
  Discount (39), Smart Product Carousel 04, 05 and 06 (57, 58, 59) and Smart Product Carousel with ratings
  (60). Fixtures name each (`discountCarousel`, `savingBesidePriceRail`, `ratingsRail`, …).
- `ProductGridSection01`: Collection/Product Grid (29), Latest Products Showcase (32), Product Grid 01 (40;
  Bordered, the heading centred), Product Grid 01 - CS (41; View All under the cards), Product Grid 01- CS
  (42; low stock at the photo's foot), Smart Product Grid (61), Product List 01 (44; List), Product Grid 02
  and Product & Collection Grid 01 (43, 35; Staggered).
- `ProductTabs01`: Multi-collection Product Carousel (33; Square Tabs), Product Carousel 02 - CS (37),
  Smart Product Carousel 02 (55) and Switchable Product Carousel (62) over the row; Switchable Product Grid
  (63) over the grid.

## History

**2026-10-18: one tile, `ProductSection01`.** The Tile Store had no product tile that works on any page:
`ProductGrid01` is the collection page's scroller and `ProductRecommendations01` reads the route's search.
Options were one tile with a row/grid choice (A), two tiles (B), pointing `ProductRecommendations01` at a
collection (C) or a non-scrolling mode for `ProductGrid01` (D); A was built, its card a copy of
`ProductRecommendations01`'s, at most 12 products (FlatList, §6.4), View All the way to the rest. The same
day it took the old catalog's product tiles as options (a list, a staggered grid, the photo beside the
words, round photos, a + on the photo, View All under the cards, a picture behind the cards, the favourite
beside the name, the heading on a pill) and collection tabs, behind an off switch whose list the dashboard
left empty on a drop (`"fillOnDrop": false`, decided by the Head of Engineering: a filled list would take the
store's first collections from `collectionHandle`).

**2026-10-20: three tiles.** With layouts made designs (rule 16) and fields made simple (rule 18) that
morning, `ProductSection01` was left as it was (89 fields, a plain layout choice) and then split as above.
