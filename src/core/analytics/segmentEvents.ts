/**
 * What MyMarket sends to Segment (2026-12-28), as Leziter does: only the tracking plan's events, each with the fields
 * the live Apptile app sent (its appconfig 1136240's `sendTrackAnalytics` actions), plus the events the old app's code
 * sent itself (its launch and push events, `login`/`logout`, the cart updates). Every other event and field (the
 * `platform`/`source`/`cartId` stamps) stays out of Segment. OneSignal and Apptile's own analytics are fed apart.
 *
 * `customerId` (the signed-in customer's gid) rides on every event.
 */

type Props = Record<string, unknown>;

/** A Segment call: `screen` for a page view (as the old app sent it), `track` for everything else. */
export type SegmentCall = { kind: "screen" | "track"; name: string; properties: Props };

/** The fields of one cart line inside `items`: the old app's `initiateCheckout`/`viewCart` items. */
const LINE_ITEM_FIELDS = ["productId", "title", "currency", "variantTitle", "variantId", "price", "quantity", "brand", "productType"];

/** Each event the plan lists, and its fields. */
const EVENT_FIELDS: Record<string, string[]> = {
  customerLogIn: ["userId", "platformName", "method"],
  customerRegistered: ["method"],
  productView: ["brand", "currency", "productId", "productType", "price", "title"],
  search: ["term"],
  addToWishlist: ["brand", "productType", "price", "available", "productId", "quantity", "currency", "title"],
  removeFromWishlist: ["productId"],
  addToCart: ["variantId", "brand", "productType", "price", "productId", "quantity", "currency", "variantTitle", "title"],
  removeFromCart: ["productId", "variantId", "title", "currency", "variantTitle", "price", "quantity", "brand"],
  viewCart: ["currency", "totalValue", "totalItems", "items"],
  initiateCheckout: ["currency", "totalItems", "totalValue", "items"],
  purchase: ["currency", "totalValue", "totalItems", "orderId", "orderName", "shippingDiscount", "taxPrice", "shippingAmount", "items"],
  collectionView: ["listId", "listName", "currency", "items"],
  // Not on the sheet, but sent by the old app's own code (2026-12-10, at the merchant's ask): its launch events,
  // push events, sign-in and cart updates, each with the fields the old code gave it.
  apptile_first_open: ["source", "medium", "campaign", "dynamicLink"],
  apptile_app_open: ["source", "medium", "campaign", "dynamicLink"],
  apptile_app_update: ["source", "medium", "campaign", "dynamicLink", "previousVersion"],
  apptile_notification_open: ["messageId", "messageName", "launchUrl", "messageDeviceTime"],
  apptile_notification_foreground: ["messageId", "messageName", "launchUrl", "messageDeviceTime"],
  login: ["userId", "firstName", "lastName", "emailId", "contactNumber"],
  logout: [],
  updateCart: ["id", "merchandiseId", "quantity", "newQuantity", "displayQuantity", "itemPrice", "sellingPlanId", "attributes"],
  updateCartQuantity: ["totalQuantity", "numberOfProducts"],
  customUpdateCart: ["lineItems", "actionType", "cartId"],
  // Notify Me on a sold-out variant.
  backInStockSubscription: ["variantId", "productId", "productTitle", "productHandle", "featuredImage", "variantTitle", "customerId", "cartId"],
};

/** The fields of `items` per event: cart lines for the cart events, the list's products for `collectionView`. */
const ITEM_FIELDS: Record<string, string[]> = {
  viewCart: LINE_ITEM_FIELDS,
  initiateCheckout: LINE_ITEM_FIELDS,
  purchase: LINE_ITEM_FIELDS,
  collectionView: ["productId", "title", "variantTitle", "variantId", "price", "productType", "brand", "listName", "index"],
};

/**
 * The live app's page views: its pages' `pageId` and `pageName`, by this app's route. A route not here sent no page
 * view in the live app (its wishlist, notifications and language pages), so it sends none now.
 */
export const PAGE_VIEWS: Record<string, { pageId: string; pageName: string }> = {
  Home: { pageId: "Home", pageName: "Home" },
  CollectionsList: { pageId: "CollectionsList", pageName: "CollectionsList" },
  Collection: { pageId: "Collection", pageName: "Collection View" },
  Product: { pageId: "Product", pageName: "Product Page" },
  // The variant selector (the product page in a sheet) reports as the product page, as Leziter's.
  VariantSelector: { pageId: "Product", pageName: "Product Page" },
  Cart: { pageId: "Cart", pageName: "Cart" },
  Search: { pageId: "Search", pageName: "Search View" },
  Checkout: { pageId: "ShopifyWebCheckout", pageName: "ShopifyWebCheckout" },
  OrderConfirmed: { pageId: "OrderSuccess", pageName: "Order Success" },
  OrderHistory: { pageId: "Orders", pageName: "Orders" },
  Order: { pageId: "OrderDetail", pageName: "Order Details" },
  // The Profile tab: the live app's page for it is named Menu.
  Account: { pageId: "Menu", pageName: "Menu" },
  Blogs: { pageId: "Blogs", pageName: "Blogs" },
  Blog: { pageId: "Blog", pageName: "Blog" },
  SignIn: { pageId: "Login", pageName: "Login" },
};

function pick(source: Props, fields: string[]): Props {
  const out: Props = {};
  for (const field of fields) if (source[field] !== undefined) out[field] = source[field];
  return out;
}

function withCustomer(properties: Props, source: Props): Props {
  return typeof source.customerId === "string" && source.customerId ? { ...properties, customerId: source.customerId } : properties;
}

/** Fills what the app's events name differently from the plan, before the plan's fields are picked. */
function normalise(event: string, props: Props): Props {
  switch (event) {
    // The sign-in's Shopify customer as `userId`, Shopify as the platform, as the old login tile sent them.
    case "customerLogIn":
      return { userId: props.customerId, platformName: "shopify", ...props };
    // The cart's checkout total and shipping, which the cart doesn't know before checkout: 0, as the plan's
    // fields are always present.
    case "purchase":
      return { shippingDiscount: 0, shippingAmount: 0, ...props };
    default:
      return props;
  }
}

/**
 * The Segment call for one app event, or null when the plan doesn't list it. `pageView` carries the route's name
 * as `pageId`/`pageName` (the analytics provider's), which becomes the old app's page.
 */
export function toSegmentCall(event: string, properties: Props | undefined): SegmentCall | null {
  const props = properties ?? {};
  if (event === "pageView") {
    const page = PAGE_VIEWS[String(props.pageId ?? props.pageName ?? "")];
    return page ? { kind: "screen", name: "pageView", properties: withCustomer({ ...page }, props) } : null;
  }
  const fields = EVENT_FIELDS[event];
  if (!fields) return null;
  const normalised = normalise(event, props);
  const picked = pick(normalised, fields);
  const itemFields = ITEM_FIELDS[event];
  if (itemFields && Array.isArray(picked.items)) {
    picked.items = picked.items.map((item) => (item && typeof item === "object" ? pick(item as Props, itemFields) : item));
  }
  return { kind: "track", name: event, properties: withCustomer(picked, props) };
}
