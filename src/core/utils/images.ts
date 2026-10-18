import { sizedImageUrl, type ImageTransform } from "@tiledev/sdk-shopify";

/**
 * The width product cards ask Shopify for. The product page draws this exact URL as its first
 * image, so it must stay one constant shared by the grids and the page.
 */
export const CARD_IMAGE_WIDTH = 660;

/**
 * Card images, sized by Shopify, for every list of product cards (grids, "You may also like"). The
 * product store keeps this URL as the product's preview image, so the product page's first frame
 * draws the exact image the card already shows.
 */
export const CARD_IMAGE: ImageTransform = { maxWidth: CARD_IMAGE_WIDTH };

/**
 * The product page's photos: full width at phone density. Every read of a whole product asks for
 * this size (the product page, the clips' buy sheet), because the product store keeps one full
 * product per handle and the product page draws whichever read landed last.
 */
export const PRODUCT_PAGE_IMAGE: ImageTransform = { maxWidth: 1080 };

/** The card-sized copy of a product image: what the tapped card already drew, so it's in cache. */
export const cardImageUrl = (url: string | null | undefined) => sizedImageUrl(url, CARD_IMAGE_WIDTH);

/** An image URL Shopify already sized (`photo_660x.jpg`), which a card draws as it is. */
const SIZED = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;

/**
 * The URL a card actually loads for an image, by the cards' rule (ProductGrid01, WaitlistGrid01): an
 * already-sized URL as is, else the card size. What to prefetch so the card finds it in cache.
 */
export const cardPhotoUrl = (url: string | null | undefined) => (url && SIZED.test(url) ? url : cardImageUrl(url));

/**
 * Blog articles' photos, in a blog section's cards and slides and on the article page: one size, so an
 * article opened from a card draws the photo the card already loaded, and its page reads nothing again
 * (sdk-shopify's `useArticle` finds the section's read). Full width at phone density, for the slideshow
 * and the article's own photo.
 */
export const BLOG_IMAGE: ImageTransform = { maxWidth: 1080 };
