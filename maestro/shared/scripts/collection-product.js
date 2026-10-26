// @ts-nocheck -- runs in Maestro's own JavaScript runtime, not the app: `http`, `json`, `output` and the
// LOOKUP_… values are its globals, which `tile check`'s type check (every .js in the repo) can't know.
// What a collection's grid should show, asked from the store itself (the read-only Storefront API the app
// uses), so a flow checks the app against the catalog as it is today: a product at a position (paging),
// under a sort (the sort sheet) or the filter sheet's filters, and the collection's title (its page's bar).
//
// in (each named LOOKUP_…, so a flow's own env, which a script also sees, can't stand in for one):
//      LOOKUP_COLLECTION (handle), LOOKUP_POSITION (1-based, default 1),
//      LOOKUP_SORT (featured | price-ascending | price-descending, default featured: the collection's own order),
//      LOOKUP_IN_STOCK ("true"), LOOKUP_MIN_PRICE, LOOKUP_MAX_PRICE (the filter sheet's filters; unset is off)
//      STORE_DOMAIN, STOREFRONT_TOKEN, STOREFRONT_API_VERSION (default: the test store, as app.json)
// out: output.productTitle         the product's title, as its card shows it
//      output.productTitlePattern  the same title as a Maestro pattern (Maestro reads every text as a regex)
//      output.collectionTitle      the collection's title, as the collection page's bar shows it
function setting(value, fallback) {
  return typeof value === 'undefined' || value === null || value === '' ? fallback : value;
}
function asPattern(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

var store = setting(typeof STORE_DOMAIN === 'undefined' ? '' : STORE_DOMAIN, 'skandi-apparel.myshopify.com');
var token = setting(typeof STOREFRONT_TOKEN === 'undefined' ? '' : STOREFRONT_TOKEN, 'c58780e5ae7e09f4f01753db56de9ba6');
var version = setting(typeof STOREFRONT_API_VERSION === 'undefined' ? '' : STOREFRONT_API_VERSION, '2026-07');

// The app's sorts (sdk-shopify's COLLECTION_SORTS): "featured" sends none, so the collection's own order.
var SORTS = {
  featured: null,
  'price-ascending': { key: 'PRICE', reverse: false },
  'price-descending': { key: 'PRICE', reverse: true },
};
var sortName = setting(typeof LOOKUP_SORT === 'undefined' ? '' : LOOKUP_SORT, 'featured');
if (!(sortName in SORTS)) throw new Error('Unknown LOOKUP_SORT "' + sortName + '"');
var sort = SORTS[sortName];
var position = parseInt(setting(typeof LOOKUP_POSITION === 'undefined' ? '' : LOOKUP_POSITION, '1'), 10);

var filters = [];
if (typeof LOOKUP_IN_STOCK !== 'undefined' && LOOKUP_IN_STOCK === 'true') filters.push({ available: true });
var minPrice = typeof LOOKUP_MIN_PRICE === 'undefined' ? '' : LOOKUP_MIN_PRICE;
var maxPrice = typeof LOOKUP_MAX_PRICE === 'undefined' ? '' : LOOKUP_MAX_PRICE;
if (minPrice !== '' || maxPrice !== '') {
  var price = {};
  if (minPrice !== '') price.min = parseFloat(minPrice);
  if (maxPrice !== '') price.max = parseFloat(maxPrice);
  filters.push({ price: price });
}

var query =
  'query($handle: String!, $first: Int!, $sortKey: ProductCollectionSortKeys, $reverse: Boolean, $filters: [ProductFilter!]) {' +
  ' collection(handle: $handle) { title products(first: $first, sortKey: $sortKey, reverse: $reverse, filters: $filters) { nodes { title } } } }';
var collection = LOOKUP_COLLECTION;
var variables = { handle: collection, first: position, filters: filters };
if (sort) {
  variables.sortKey = sort.key;
  variables.reverse = sort.reverse;
}

var response = http.post('https://' + store + '/api/' + version + '/graphql.json', {
  headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
  body: JSON.stringify({ query: query, variables: variables }),
});
var body = json(response.body);
if (!body.data || !body.data.collection) throw new Error('No collection "' + collection + '" on ' + store + ': ' + response.body);
var nodes = body.data.collection.products.nodes;
if (nodes.length < position) {
  throw new Error('Collection "' + collection + '" has ' + nodes.length + ' products for these filters, fewer than ' + position);
}

output.productTitle = nodes[position - 1].title;
output.productTitlePattern = asPattern(output.productTitle);
output.collectionTitle = body.data.collection.title;
output.collectionTitlePattern = asPattern(output.collectionTitle);
