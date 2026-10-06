/**
 * Live auctions: a product carries this tag while it is on the block, and can't be bought (Amber's rule,
 * kept here on purpose, 2026-10-05: on Amore's store 9 products still carry it from past shows, and old
 * Amore had dropped the rule).
 */
export const AUCTION_TAG = "SEARCH-BLOCKED";

/**
 * The product is in a live auction right now: the product page, the variant page and the Waitlist's
 * cards treat it as not buyable ("Auction notice wins", decided 2026-10-06). Anything with the
 * product's tags will do: a product, or a waitlist variant's `product` (sdk-shopify 0.10 reads its tags).
 */
export const isAuctioned = (product: { tags?: readonly string[] | null }) => product.tags?.includes(AUCTION_TAG) ?? false;
