# 03 — Tile SDK audit (for this app)

Audited on 2026-09-25. This was a read-only audit: nothing in any SDK repo was modified, built, committed or pushed.

**Scope:**
- The 12 repos cloned under `JOB2/tiledev/`.
- 4 packages that exist only on npm: `@tiledev/types` and `@tiledev/tile-updater` (unpacked into the scratchpad), plus `@tiledev/tile-push-cli` and `@tiledev/hot-updater` (npm metadata only).
- The published `@tiledev/tile-cli@0.2.0-beta.3`, which also has no repo here.

**Method:**
- Full source reads by parallel sub-audits, with key claims spot-checked by hand.
- `npm view` and `npm pack` to compare what is published against each repo.
- Help output from the globally installed `tile` binary (no login, no network calls).
- Counts of field types across existing `live-layer.schema.json` files in `amore-ui-kit`, `themes/velvet-petal` and one other app.

File:line references are relative to each repo root. The companion files `03b` to `03f` go deeper into groups of ui-kit modules:
- `03b-ui-kit-cart-account-modules.md`
- `03c-ui-kit-product-catalog-modules.md`
- `03d-ui-kit-general-ui-modules.md`
- `03e-ui-kit-live-selling-modules.md`
- `03f-ui-kit-auction-giveaway-replay-modules.md`

Decisions and terminology follow `docs/00-platform-context.md`.

Terminology: this report says "app" or "app developer" where the SDK docs say "host", except where "host" means the live-stream presenter. It says "Tile" where the docs say "TilePacket" and "app" where they say "theme" (per `Layers.md`).

---

## TL;DR

1. **Repo and npm have drifted apart in three places.**
   - `@tiledev/live-shopify-ui-kit@0.4.0` was published from an unmerged branch (`feat/auction-clock-0.3.0`, tag `v0.4.0`). `main` is still 0.3.0 and still has the "blank bid cap blocks all bidding" bug.
   - The `tile-cli` repo is a different product from `@tiledev/tile-cli`. The repo is the legacy Apptile CLI (unscoped `tile-cli@2.0.0`, talks to `api.apptile.io`). The real Tile CLI (`@tiledev/tile-cli@0.2.0-beta.3`: `--json`, Live Layer, OTA, builds) has no repo we could find.
   - `@tiledev/types@0.1.0` is byte-identical to `@apptile/types@0.2.0`, so the version went backwards when the package was renamed.
2. **The SDKs do not agree on versions.**
   - The ui-kit peers on `@tiledev/sdk-apptile-live-selling >=0.4.3 <0.5`, but that SDK is at **0.6.4**.
   - live-selling pins its native half to exactly `0.1.0`; the native package is at 0.1.1.
   - `tile-debug` peers on the old `@apptile/tile-push-react-native`, not `@tiledev/tile-updater`.
   - cart-hold and cart-sync peer on `@tiledev/sdk-shopify >=0.1.0`, with no upper bound.
3. **The SDKs are not built for multiple tenants.** They share these traits:
   - Every one is a module singleton.
   - Storage keys are not namespaced by shop or company.
   - Several caches are never keyed or reset.
   - Config changes need a remount.

   That is acceptable for one app on a device. It is risky in the dashboard web preview, where several apps share one origin.
4. **The "presentational" ui-kit is not presentational.** 33 of 114 components contain business logic: auction and bid rules, cart math, the auth WebView, data fetching, and one that calls `useWishlist()` directly. There are also 3 different money formatters. The kit is lifted from K Marie, carries K Marie, Sparkl and vendor specifics, and has 6 colour tokens with no spacing scale.
5. **sdk-shopify is the strongest SDK but not yet production-grade for this app.**
   - API version is hardcoded to `2024-10`.
   - No timeouts, retries or 429 handling.
   - `ShopifyError` is exported as a type only, so `instanceof` checks are impossible.
   - `npm test` always fails: it runs `test/metafields.test.mjs`, which does not exist.
   - Missing capabilities: variant selection, Customer Account API, predictive search, selling plans, cart warnings and discount allocations.
   - Real bugs: a race in the wishlist refresh, and stale-closure cart logic.
6. **live-selling has solid architecture but real reliability bugs.** The reducer, the engine boundary and the web no-op are all sound. The bugs:
   - When Zego batches messages, only `[0]` is handled, so comments are dropped under load.
   - A join failure is sticky: there is no retry, and the engine stays wedged.
   - The Zego token is never renewed.
   - Fetches have no timeout.
   - There is no winner user id, so a client cannot tell whether "you won".
   - The test suite was deleted, and the native PiP path has never run on a device.
7. **Web support is mostly real**, using `.native.ts`/`.ts` splits, `browser` exports, or pure fetch. Three exceptions:
   - `tile-updater`'s web build lacks the update-gate exports.
   - The ui-kit's `SignInSheet01` needs react-native-webview, which has no web implementation, and it is re-exported from the root.
   - `tile-debug` renders on web and in production with no gating.
8. **Tests are almost absent.**
   - Real tests: sdk-shopify (2 of 3 scripts exist), ui-kit (54 pure-logic evals), sdk-tile-notification (a `verify.js` gate).
   - Everything else has none; live-selling deleted its suite.
   - No repo has CI.
9. **No repo has agent docs** (AGENTS.md, CLAUDE.md or llms.txt). READMEs vary from excellent (`tile-updater`) to missing (`tile-cli`). The legacy "TilePacket" and "host" wording is everywhere.
10. **There is no tile lifecycle tooling.** Nothing defines or produces `meta.json`, and there is no `tile publish` in either CLI. `@tiledev/types` has no machine-readable map from T* aliases to schema types, and it lacks commerce pickers (product, variant, font).

---

## Package inventory

| Package | Repo state (main) | npm latest | License | Web | Tests | Agent docs | Verdict for this app |
|---|---|---|---|---|---|---|---|
| `@tiledev/sdk-shopify` | 0.4.1, clean. 1 unmerged branch (sparkl, salvageable). Tags stop at v0.1.9 | 0.4.1 | MIT | real | partial (`npm test` broken) | none | **Use; harden** |
| `@tiledev/live-shopify-ui-kit` | 0.3.0; **0.4.0 is on an unmerged branch** | 0.4.0 | "Proprietary" + UNLICENSED, yet public | mostly; SignInSheet broken | 54 pure evals | none | **Fork into a production-grade kit; split headless** |
| `@tiledev/sdk-apptile-live-selling` | 0.6.4; `release/0.6.4` diverges (adds `prepublishOnly`) | 0.6.4 | UNLICENSED | no-op (real HTTP reads) | none (deleted) | none | **Use; fix reliability bugs** |
| `@tiledev/sdk-apptile-live-selling-native` | 0.1.1, clean | 0.1.1 (JS pins 0.1.0) | UNLICENSED (podspec says MIT) | no-op | none | none | **Use; verify on device** |
| `@tiledev/sdk-apptile-cart-hold` | 0.3.0, clean. 0.2.x peer on `@apptile/sdk-shopify` | 0.3.0 | UNLICENSED | **broken** (unbound `fetch`) and no preview mode | none | none | **Use after guard and web fixes** |
| `@tiledev/sdk-apptile-cart-sync` | 0.3.0, clean | 0.3.0 | UNLICENSED | hooks no-op (good); client broken (unbound `fetch`) | none | none | **Up-sync only until sdk-shopify has the Customer Account API** |
| `@tiledev/sdk-analytics-core` | 0.2.1; **commits `dist/` and 245 `node_modules` files** | 0.2.1 | UNLICENSED | pure types | none | none | **Use the contract; a runtime is missing** |
| `@tiledev/sdk-analytics-apptile` | 0.4.2; git holds only 2 commits | 0.4.2 | UNLICENSED | Segment is a no-op; events-api is live, so the **preview posts to production** | none | none | **Use with the preview gate; fix transport** |
| `@tiledev/sdk-tile-notification` | 0.1.0; HEAD peer fix unpublished (no version bump) | 0.1.0 | UNLICENSED | real no-op | `verify.js` gate | none | **Use; add tag API, fix subscription id** |
| `@tiledev/tile-fonts` | 0.1.2, clean; lockfile out of sync | 0.1.2 | MIT | real (expo-font web) | none | none | **Use; add typography layer** |
| `@tiledev/tile-debug` (repo `tile-debug-overlay`) | 0.2.0; `dist/` committed | 0.2.0 (correction, 2026-10-04: `npm view @tiledev/tile-debug` is a 404; it installs from git only) | UNLICENSED | renders (stub values) | none | none | **Port to tile-updater and gate before use** |
| `tile-cli` repo (unscoped) | 2.0.0 (June), legacy Apptile CLI | `tile-cli@2.0.0` | MIT (no file) | n/a | none | none | **Do not use; archive** |
| `@tiledev/tile-cli` (no repo) | — | 0.2.0-beta.3 | UNLICENSED | n/a | unknown | `tile harness` installs a skill | **Use** |
| `@tiledev/types` (no repo) | — | 0.1.0 | MIT (no file) | type-only | none | none | **Use; extend** |
| `@tiledev/tile-updater` (no repo) | — | 0.5.1 | MIT | real no-op, but incomplete | not shipped | none | **Use** |
| `@tiledev/tile-push-cli` / `@tiledev/hot-updater` (no repo) | — | 0.1.0 / 0.32.0 | MIT | n/a | — | — | Use, as tile-updater's deploy side |

---

## 1. `@tiledev/sdk-shopify`

**Purpose.** A zero-dependency, `fetch`-only typed client for the Shopify **Storefront API**, plus a React provider and hooks. It covers products, variants, collections, cart, classic customer accounts, orders, blogs, a local wishlist, "alerts" (toast copy), a cart line limit, a `CartLineGuard` hook point, and a Tile Credit (store-credit and gift-card) client. It ships no UI.

### Version, branch and build

**Version**
- 0.4.1 on `main` (`8cfd4dd`, 2026-09-12). npm is also at 0.4.1.
- The name has flipped between `@tiledev` and `@apptile` more than once. The last change back to `@tiledev` was `a852426`.
- There are no git tags after v0.1.9, and no CI.

**Branches**
- `feat/settings-panel-alerts`, `feat/shopify-sdk-updates`, `fix/usecollectionproducts_hook` and `release/0.1.5` are all merged and stale.
- **`feature/sparkl-metafields-bulk-cart-attrs` is unmerged.** It is 1 commit ahead and 30 behind. It adds a generic `shopify.metafields.{product,variant,collection,customer,order}(id, identifiers)` that keeps the metafield `type`, a `request()` escape hatch, `products.byIds` and `cart.updateNote`/`updateAttributes`, and a live smoke script.
  - Main has since re-implemented some of this differently, so a merge would conflict heavily.
  - **Salvage the metafield reader, `request()` and the smoke script.**

**Build and exports**
- `exports`: `.` → `dist/index.*` and `./react` → `dist/react/index.*`, with a `react/package.json` shim.
- The build is plain `tsc` producing CJS, yet the `module` field points at that CJS output.
- `dist/` is gitignored and there is no `prepublishOnly`, so a publish without a manual build ships stale or empty files.
- **The root barrel re-exports every hook and the provider** (`src/index.ts:42-71`). The source comment says the "tile-packet-bundler" builds one bundle per package, so `/react` "returns no bundle on web preview". Consequences:
  - The `/react` subpath the README recommends (README:83, 229) is **broken in the web preview**.
  - The "works in Node/Workers, React optional" claim (README:5-7, 114) is false.

### Public API

**Configuration**
- Module singleton `shopify`, set up with `shopify.init(config)`, or with `<ShopifyProvider config>`, which calls `init`.
- `ShopifyConfig` (`types.ts:3-31`): `storeDomain` (not normalised), `storefrontAccessToken`, `apiVersion?` (**default `'2024-10'`, `client.ts:27`**), `country?`, `language?`, `messages?`, `translate?`, `cart?: CartPolicy`, `productMetafields?: {namespace,key}[]`.
- `country` and `language` are injected into every operation as `@inContext` (`client.ts:121-146`).
- Buyer identity is set per cart only. There is no config-level buyer identity.
- `init` also runs `shop.load()` (`moneyFormat`, currency).

**Root exports**
- `shopify` (default).
- Money: `formatMoney`, `applyMoneyFormat`, `shop`, `getMoneyFormat`, `getCurrencyCode`.
- Alerts: `DEFAULT_MESSAGES`, `message`, `getMessages`, `setMessages`, `patchMessages`, `setMessageResolver`, `limitExceededMessage`.
- Cart policy: `setCartPolicy`, `getCartPolicy`, `maxLineItems`, `projectedLineCount`, `wouldExceedLineLimit`.
- Error helpers: `classifyAuthFailure`, `isOutOfStockError`, `isUserErrorRejection`, `userErrorsOf`.
- Tile Credit: `TileCreditClient`, `configureTileCredit`, `getTileCreditClient`, `redeemAndApplyToCart`, `centsToMoney`, `moneyToCents`, `TileCreditError`.
- Product metafields: `setProductMetafields`, `getProductMetafields`, `productMetafield(product,'ns.key')`.
- All types (`export type *`) and all React hooks.
- **`ShopifyError` is type-only** (`index.ts:39-40`), so `instanceof` is impossible.
- Not exported: `request`, `assertNoUserErrors`, `normalizeProduct`.

**Methods by area**

| Area | Methods (`shopify.*`) | Notes |
|---|---|---|
| Products | `products.list({first,after,query,sortKey,reverse})`, `byHandle`, `byId`, `byIds(ids,{batchSize,keepMissing})`, `search(query,{first,after,filters,sortKey:'RELEVANCE'\|'PRICE',reverse})` (returns `totalCount` and `filters`), `recommended(productId)` | `Product` includes the first 100 variants and 20 images, `media` (sorted video → image → 3D), `metafields: Record<string,string>`, and options via the deprecated `values`. No `sellingPlanGroups`, no swatches, no `variantBySelectedOptions`, no predictive search. |
| Variants | `variants.byIds(ids)` → `StandaloneVariant[]` with parent info and first `sellingPlan` | This is the only way to discover a selling plan. |
| Collections | `collections.list`, `byHandle`, `products(handle,{first,after,sortKey,reverse,filters})` → nodes, pageInfo, facet `filters`, `collection` | `productsCount` is typed but never fetched. `ProductFilter = Record<string,unknown>`. No lookup by id. |
| Cart | `cart.create({lines,discountCodes,attributes,buyerIdentity})`, `get` (null if expired), `addLines`, `updateLines`, `removeLines`, `applyDiscountCodes` (**replaces the set**; broken for all codes until 0.4.1), `setBuyerIdentity` (**replaces**), `applyGiftCardCodes`, `removeGiftCardCodes`, `updateNote`, `updateAttributes` | Fetches the first 250 lines. **Not fetched:** `warnings`, `discountAllocations`, line `sellingPlanAllocation`, `deliveryGroups`. |
| Checkout handoff | `cart.checkoutUrl` only | `checkout.observe()` is "next piece of work" (README:198). |
| `CartLineGuard` (`types.ts:328-361`) | `beforeAdd`, `beforeIncrease`, `onLanded`, `onReleased({reason})` | Advisory: a hook that throws counts as approval (`ShopifyProvider.tsx:435-442`). Enforced only inside provider methods, so it is bypassed by `shopify.cart.*` and Tile Credit. It is not told about reset, adopt, order placed or server expiry. |
| Customer (classic `customerAccessToken`) | `customer.signup`, `login` → `{accessToken,expiresAt}`, `logout`, `profile`, `recoverPassword`, `updateProfile`, `orders(token,{first,after})`, `orderById` (**fetches 250 orders and filters on the client**, `customer.ts:156-160`) | No Customer Account API (OAuth/PKCE), no multipass, no token renew, no addresses CRUD. `expiresAt` is discarded. |
| Wishlist | `wishlist.init({storage,storageKey='tile:shopify:wishlist:v1',…})`, `add`, `remove`, `toggle`, `has`, `list`, `count`, `clear`, `refresh`, `onChange` | Local only. Uses the injected storage adapter and falls back to `localStorage`. **On native with no adapter it keeps data in memory only, silently.** |
| Alerts | `alerts.{message,setMessages,patchMessages,setPolicy}` | Resolves copy for 13 `AlertMessageKey`s (`cart.added`, `cart.limitExceeded`, `wishlist.*`, `auth.*`, `checkout.*`). Resolution order: prop → config → `translate` → defaults. Emitted through the provider's `onEvent`. |
| Blogs | `blogs.list`, `byHandle`, `articles(blog,{…})`, `articleByHandle` | No hooks. |
| Shop / money | `shop.load()` (swallows errors), `shop.moneyFormat()`, `shop.countryCode()`; `formatMoney(money)` applies the Liquid `moneyFormat` for the shop currency, otherwise a 7-symbol table | No `Intl`. |
| Tile Credit | `TileCreditClient.{getWallet,getLedger,listGiftCards,getConfig,getHistory,redeem}`, `redeemAndApplyToCart` | 20 s timeouts and typed `TileCreditError` codes, the only such error handling in the SDK. Default URL `https://tile-credit.apptile.io` is hardcoded (`tileCredit.ts:83`). |
| Not present | menus, pages, metaobjects, policies, localization and markets, predictive search, analytics | |

**React hooks** (all read one `ShopifyProvider` context)
- **Provider props:** `config`, `storage?`, `onEvent?`, `cartGuard?`, `cartAttributes?`, `messages?`, `translate?`, `cartPolicy?`, `wishlistKeepDeleted?`.
- **`useShopify()`** → `{ready, error, cart, wishlist, customer, checkout, message}`. `ready` turns true even when init fails, and there is no retry.
- **`useCart()`**
  - Returns `{cart, loading, itemCount, lineCount, maxLineItems, addLine, addLines, updateLine, removeLine, applyDiscountCodes, updateNote, setBuyerIdentity, refresh, adopt, reset}`.
  - `addLine` returns `CartWriteResult {ok, reason?, message?, cart}` and **throws** on network or Shopify errors.
  - Writes are serialised through a promise queue.
  - There is no per-line pending state, no attributes or gift-card methods, and no error state.
- **`useWishlist()`**, **`useCustomer()`** (`login` → boolean, `signup`, `logout`, `recoverPassword`, `refresh`), **`useCheckout()`** (`reportOrderPlaced`, `reportPaymentFailed`), and **`useShopifyMessage()`**.
- **`useCollectionProducts({handle,sort,filters,pageSize,onError})`** → `{products, title, availableFilters, loading, loadingMore, hasMore, error, loadMore, retry}`.
- **`useTileCredit({…})`**.
- **Missing hooks:** product, product list, search, recommendations, collections, orders, variant selection, money.

### Caching
Essentially none:
- no query cache, TTL, dedupe or stale-while-revalidate;
- `moneyFormat`, currency and country code are cached in module state and never reset on re-init (`client.ts:13-16`, `money.ts:71-84`);
- nothing invalidates product or inventory data after a cart write.

### Error handling
- One `ShopifyError(message, errors)` covers HTTP errors (first 200 characters of the body), GraphQL `errors`, and `userErrors`. It **drops `extensions.code`** (THROTTLED, ACCESS_DENIED; `client.ts:171-175`).
- Network and JSON errors escape as raw `TypeError` and `SyntaxError`.
- No timeout, `AbortController`, retry or 429 handling in `request()`.
- `shop.load()`, `pinMarket` and `applyCartAttributes` swallow errors (`money.ts:97-99`; `ShopifyProvider.tsx:597,611`).

### Storage
- An injected `{getItem,setItem,removeItem}` adapter, sync or async, which defaults to `globalThis.localStorage`.
- Keys are **not namespaced per shop** and are inconsistent: `shopify:cart-id:v1`, `shopify:customer-token:v1`, `tile:shopify:wishlist:v1`.
- The customer token is stored in plaintext. There is no secure-store option.

### Dependencies
None. Peer `react >=17` is not marked optional, even though the README says React is optional. Dev dependencies are React 18.2 and TypeScript 5.

### Web support
**Real.** The SDK uses only `fetch`, `AbortController`, `URLSearchParams` and localStorage, and has no platform code. Caveats:
- the `/react` subpath is broken in the preview;
- the module singletons and global storage keys collide when several apps are previewed on one origin;
- the provider's init effect has `[]` deps (`ShopifyProvider.tsx:553`), so a config change in the preview does nothing without a remount.

### Tests
Plain `node:assert` scripts run against `dist`:
- `test/alerts.test.mjs`: unit tests for messages, cart policy and errors.
- `test/provider.test.mjs`: renders the provider in jsdom with stubbed fetch.

**The `test` script also runs `test/metafields.test.mjs`, which has never existed** (`package.json:29`), so `npm test` always fails.
- Coverage: about 3 of 22 modules have direct tests, and about 8 are touched indirectly.
- Not covered: products, collections, variants, blogs, metafields, tileCredit, `formatMoney`, `useCollectionProducts`.
- No GraphQL schema validation. That is how the `[String!]` discount-code bug shipped.
- `provider.test.mjs:244` locks in a bug (order details on `event.error`).

### Docs
- The README (269 lines) is good on alerts, notes, line limit, session and Tile Credit, but incomplete. Its surface table omits `byIds`, `variants`, gift cards, `shop`, `formatMoney`, Tile Credit, metafields, `useCollectionProducts` and several provider props and `useCart` methods.
- It makes false runtime and subpath claims.
- It shows a raw Cloud Run URL containing a GCP project number (README:210).
- TSDoc is rich in `types.ts` and the provider, and absent on the customer, blogs and collections APIs.
- Store-specific notes are embedded ("189 markets", "14600.0 INR"; `ShopifyProvider.tsx:560-562`).
- "Host" meaning the app developer appears in about 12 places (`ShopifyProvider.tsx:161,193,227,…`, `messages.ts:5`), and "tile-packet-bundler" appears at `index.ts:44`.
- No AGENTS.md, llms.txt or CHANGELOG.

### Quality issues

**Race conditions and bugs**
1. **Wishlist refresh race** (`wishlist.ts:222-234`). The ids are captured before the `await`, but the results are zipped against `state.items` afterwards. An `add` during the refresh that `init` starts shifts every index: products attach to the wrong items, and the last item is deleted.
2. **Stale-closure cart decisions** (`ShopifyProvider.tsx:644-851`):
   - concurrent `addLine` calls all pass `wouldExceedLineLimit` against the same snapshot;
   - `updateLine` computes its delta from stale state, so guard releases are wrong;
   - `ensureCartId` called twice before a cart exists creates **two carts** (`:624-629`);
   - an add made before hydration orphans a cart (`:489-502`).
3. `loading` is a single boolean shared by overlapping operations.
4. `redeemAndApplyToCart` always calls `setBuyerIdentity({countryCode})` (`tileCredit.ts:282-283`). That mutation replaces the identity, so it wipes the email and the customer link and bypasses the write queue.
5. `useTileCredit` keeps customer A's wallet after the token changes to customer B (`useTileCredit.ts:62-91`).
6. `reportOrderPlaced` puts the order details on `event.error` (`ShopifyProvider.tsx:1032`).
7. A failed signup emits `auth:loginFailed` ("Incorrect email or password"; `:966-967`).
8. `language` is documented as BCP-47, but it is injected into `@inContext` as a `LanguageCode` enum. `'pt-BR'` therefore breaks every request (`client.ts:124-131`).
9. Init runs sequentially and is all-or-nothing: a cart failure skips the wishlist and session restore (`:482-547`).
10. `this` inside object-literal methods breaks when destructured (`customer.ts:88,158`).

**Type holes, hardcoding, fragility**
- About 45 `any` (all raw GraphQL payloads). No codegen.
- Hardcoded: API `2024-10` (outside Shopify's support window), a 7-currency symbol table, 2-decimal `centsToMoney`, a `US` fallback, "25 items" copy patched with `replace`.
- Fetch limits: variants 100, images 20, lines 250, order lines 50.
- Over-fetching: the card fragment includes `descriptionHtml`, 100 variants and `media(first:250)` for every product (`queries.ts:41-84`).
- `deduplicateFragments` finds fragments by the text `'fragment '` (`client.ts:61-101`).

**Security and performance**
- No token renew. Logout does not detach the customer from the cart's buyer identity.
- One context holds cart, wishlist and auth, so every wishlist `has()` in a grid re-renders on any cart change.
- Events carry no payload.

### Gaps for this app
1. A **variant-selection hook**: options → variant, availability matrix, swatches, first-available variant, more than 100 variants. Today it lives in the ui-kit's `useVariantSelection`.
2. **Pricing helpers**: compare-at and savings, "from" ranges, unit price, `Intl`/market-aware formatting. One formatter, owned by the SDK.
3. **Selling plans**: `sellingPlanGroups` on `Product` and `sellingPlanAllocation` on cart lines.
4. **Cart**:
   - `warnings`, `discountAllocations`, add/remove of a single discount code, attributes and gift cards in the hook;
   - per-line pending and error state;
   - optimistic updates;
   - drawer state.
5. **Checkout handoff**: a native helper (WebView or Checkout Sheet Kit) with a new-tab fallback on web, order-complete detection, automatic buyer-identity sync on login and logout, and a cart reset tied to the real order result.
6. **Customer**: Customer Account API support (confirm which account type the store uses), token renew and expiry, secure storage, addresses, orders hooks with fulfilment and tracking.
7. **Metafields and metaobjects**: general typed readers (salvage the sparkl branch), variant and collection metafields, references. They are needed for badges, size guides and show schedules.
8. **Predictive search**, localization and markets, content (menus, pages, policies).
9. **Analytics hook points**: typed event payloads, and product-view, collection-view, search and checkout-started events. Shared with `sdk-analytics-core`.
10. **Reliability**: typed discriminated errors with a runtime `ShopifyError`, timeouts and `AbortSignal`, THROTTLED/429 backoff, a pinned supported API version, GraphQL codegen, and request dedupe or caching for live-show traffic bursts.
11. **Multi-tenancy**: storage keys namespaced by shop domain, and no module singletons, or a `createShopifyClient()` factory.

---

## 2. `@tiledev/live-shopify-ui-kit`

**Purpose.** The README calls it "Presentational tiles — props in, callbacks out, zero runtime deps". In practice it is K Marie's app component set: 88 module directories, 114 components and 14 hooks, heavy on live-selling and auctions. `Layers.md` itself calls it "a really early experiment done by a junior dev".

### Version, branch and build

**Version and publish drift**
- `main` is 0.3.0 (`b08bc88`), but **npm is 0.4.0, published from the unmerged `origin/feat/auction-clock-0.3.0`**. That branch carries tag `v0.4.0` (`a116f69`) and 2 commits not on main. Those commits add:
  - `src/lib/bidCap.ts` (`readBidCap`, `isOverBidCap`), which fixes a blank merchant cap coercing to 0 and **blocking all bids**;
  - `setHapticsDriver`;
  - `LivePollSheet01` and `CustomBidSheet01` colour props;
  - the fix for the stale `@tiledev/ui-kit` error string (`theme/index.tsx:66`).
- Confirmed by diffing the npm 0.4.0 `dist` against repo `src`: only `lib/bidCap` differs, plus a devDependency.

**History and licence**
- 11 commits over 2026-09-17/18. No CI.
- `license: UNLICENSED` and LICENSE says "Proprietary and confidential", yet the package is public on npm.

**Build and exports**
- `tsc` to CJS only, with no ESM, so nothing tree-shakes. `dist/` is gitignored.
- Source maps reference `src/`, which does not ship.
- The `exports` map has `.`, `./theme`, `./theme/*`, `./ui`, `./utils`, `./hooks`, `./lib`, `./lib/*`, `./live`, `./modules`, `./modules/*`. The wildcards make every internal file public API.
- **The root re-exports everything** (`src/index.ts:1-31`), because the web preview can't resolve subpaths ("a.render is not a function"). So every consumer evaluates the whole kit, including about 340 KB of base64 auction art (`theme/auction*`).

**Publish gate.** `scripts/verify-package.mjs` enforces six checks:
- no dependencies;
- no native files;
- export targets exist;
- `dist` is newer than `src`;
- no `@/` aliases;
- tarball contents.

That is good practice.

### Exported surface

**Counts:** 114 components (107 from `modules`, 3 `ui`, 3 `live`, and `LiveCartHoldTimer01`), 14 hooks, about 30 `lib` functions and 21 `utils`.

**Non-component exports that contain business logic**

| Export | Location | What it does |
|---|---|---|
| `useVariantSelection`, `imagesForVariant`, `variantImagesFor` | `hooks/useVariantSelection.ts` | Variant resolution and availability. **This belongs in sdk-shopify.** |
| `stockCeiling`, `canTakeMore`, `quantityInCart` | `utils/stock.ts` | Oversell and pre-order rules |
| `formatMoney(amount, code)` | `utils/money.ts:14` | `toFixed(2)`, no grouping, and USD/CAD/AUD all render as "$". **Conflicts with the SDK `formatMoney(Money)`.** |
| `formatShortDate`, `formatCompactCount`, `formatRelativeShort` | `utils/format.ts` | English only |
| `useNow`, `useCountdown`, `subscribeToClock`, `formatAuctionTimerLabel`… | `lib/auctionClock.ts` | A shared, ref-counted clock |
| `fetchLiveComments`, `configureCommentHistory`, `useLiveCommentHistory` | `lib/liveCommentHistory.ts:40,85` | Raw `fetch` to `/live-streaming/comments` with `x-company-id`. **Data fetching inside the UI kit.** |
| `resolveLiveTarget` | `lib/liveTarget.ts:43` | Calls `liveSelling.streams.byId` and returns a screen name, with a module cache. Navigation decision plus data. |
| `isInternalTestStream`, `filterInternalStreams`, `useVisibleStreams`, `useStreamHidden` | `lib/internalLive.ts`, `hooks/useInternalStreams.ts` | Hardcoded `"apptiletest"` and **`"@apptile.io"` email-suffix gating** (`lib/internalLive.ts:27,30`) |
| `LIVE_REACTIONS`, `emojiForReactionUrl`, `configureReactionsCdn` | `lib/liveReactions.ts` | **Bug:** URLs are built with `${CDN}` at module load while `CDN = ""` (`:17,40-63`), so `configureReactionsCdn()` never takes effect. Outgoing reactions carry relative URLs, and incoming ones never match. |
| `isMerchantComment`, `clampComment`, `MAX_COMMENT_LENGTH` | `lib/liveComments.ts` | Moderation and content rules |
| `parseHtml` | `lib/richTextHtml.ts:96` | Shopify description HTML parser |
| `useLiveStatus`, `useGiveawayDraw`, `useForegroundReclaim` | `hooks/` | Live state latches and timers |
| `useKeyboardInset`, `useSheetBottomInset`, `useKeepScreenAwake` | `hooks/` | Device and layout effects. `useAnimatedKeyboard` is unsupported on web. |
| `configureErrorReporter`, `captureError`, `captureWarning` | `utils/log.ts` | An injected error-reporter port. A good pattern. |
| `UIKitThemeBridge`, `useTheme`, `useThemeOptional`, `withAlpha`, `fs`, `TYPE_SCALE`, `PRESS` | `theme/index.tsx` | Theme mechanism |

### Every exported component

Key props are listed with style and colour props counted, not named. **Class:**
- **P**: presentational.
- **P\***: presentational, but formats money, time or HTML internally. That formatting should come from the SDK.
- **BL**: contains business rules, timers, side effects, data access or auth flow.

The classification is from source reads, grep evidence of imports, timers and SDK value imports, and the 03b sub-audit. For multi-export directories the flag applies to the directory.

| # | Component (module dir) | Key props | Callbacks | Class | Notes |
|---|---|---|---|---|---|
| 1 | `HeaderIconButton01` | icon, accessibilityLabel, badge?, bordered? +5 style props | onPress? | P |  |
| 2 | `HeaderSlot01` (HeaderIconButton01) |  |  | P |  |
| 3 | `AnnouncementBar01` | message, numberOfLines?, hide? +4 style props | onPress? | P |  |
| 4 | `TopTabs01` | tabs, activeId, stretch? +7 style props | onChange | P |  |
| 5 | `SectionHeader01` | title, actionLabel?, action?, align?, density?, inset? +5 style props | onAction? | P |  |
| 6 | `CollectionsGrid02` | items, resolveArtwork?, title?, columns? +4 style props | onSelect | BL | async `resolveArtwork()` fan-out, drops tiles by policy, stale-deps bug (03d) |
| 7 | `ImageBanner01` | source, aspectRatio?, accessibilityLabel? | onPress? | P |  |
| 8 | `EmptyState01` | title, message, actionLabel?, icon?, iconAsset?, illustration?, align? … +11 style props | onAction? | P |  |
| 9 | `ProductCard01` | product, isFavorite?, badge?, aspectRatio?, titleNumLines?, hideCompareAtPrice?, hideFavorite? … +21 style props | onPress?, onToggleFavorite? | P* | local `formatMoney` (no grouping, 7-symbol table), `hasDiscount` |
| 10 | `ProductGrid01` | products, favoriteIds?, badge?, columns?, gutter?, gap?, cardProps? +2 style props | onProductPress?, onToggleFavorite? | P |  |
| 11 | `ProductRail01` | handle?, products?, loading?, limit?, cardWidthFraction? | onProductPress | P |  |
| 12 | `BottomSheet01` | visible, children?, header?, overlay?, footer?, scrollBody?, avoidKeyboard? … +4 style props | onClose | P | module-global `openSheets` counter; grabber is decorative (03d) |
| 13 | `SignInSheet01` | visible, url, redirectUri | onResult | BL | Shopify hosted sign-in in a WebView, 300 ms URL poll, redirect gate (auth flow); webview has no web impl |
| 14 | `ConfirmDialog01` | visible, busy?, title, message, confirmLabel?, cancelLabel?, hideCancel? … +6 style props | onCancel, onConfirm | P |  |
| 15 | `SettingsHeader01` | title, subtitle?, backIcon?, backLabel?, hideBack?, titleAlign?, right? +4 style props | onBack | P |  |
| 16 | `PreferenceToggle01` | label, description, value, disabled? +5 style props | onValueChange | P |  |
| 17 | `SettingsSection01` (PreferenceToggle01) | title +2 style props |  | P |  |
| 18 | `SettingsScreen01` | title, right?, children?, scroll? +2 style props | onBack? | P |  |
| 19 | `AccountRow01` | icon, label, chip?, chevronIcon?, hideChevron? +7 style props | onPress? | P |  |
| 20 | `AccountSection01` (AccountRow01) | title +2 style props |  | P |  |
| 21 | `ProfileField01` | label, value, icon?, editable?, hint?, lockedBackground? +6 style props | onChangeText? | P |  |
| 22 | `PrimaryButton01` | label, busy?, disabled?, size?, variant?, stretch?, flex? … +1 style props | onPress | P |  |
| 23 | `StackedConfirmDialog01` | visible, message, confirmLabel, cancelLabel?, busy? +8 style props | onConfirm, onCancel | P |  |
| 24 | `NotificationRow01` | title, body, sentAt, imageUrl?, bodyNumLines?, hideThumb? +6 style props | onPress? | P* | own `formatRelativeTime` (duplicate of utils/format) |
| 25 | `StoreCreditBalance01` | balance, expiring?, balanceLabel?, expiringLabel? +7 style props |  | P | store credit |
| 26 | `StoreCreditHistoryRow01` | label, amount, date, credit, kind?, cardLast4?, cardStatus? … +6 style props |  | P | store credit |
| 27 | `FilterSheet01` | visible, filters, selected, title?, inStockLabel?, priceLabel?, clearLabel? … +13 style props | onClose, onApply | BL | maps Shopify filters/price bounds → `ProductFilter` (exports `toProductFilters`, `priceBounds`…) |
| 28 | `SortSheet01` | visible, selected, options?, title? +6 style props | onSelect, onClose | BL | sort option → Shopify sortKey mapping (K Marie options) |
| 29 | `Accordion01` | title, children?, icon?, defaultOpen?, hideDivider? +3 style props |  | P |  |
| 30 | `RichText01` | html?, color?, maxBlocks? +2 style props | onOpenLink? | P* | parses Shopify description HTML (`parseHtml`) |
| 31 | `VariantSwatches01` | product, selection, leftSuffix?, hideStockCounts? +3 style props |  | BL | variant availability via `useVariantSelection` |
| 32 | `ProductMediaSlider01` | media, initialIndex?, playVideosLabel?, videoCaption?, hideVideoCaption?, hideDots?, hidePlayVideosPill? … +7 style props | onRequestZoom? | P* | expo-video player, media ordering |
| 33 | `ProductZoom01` | url?, visible, closeLabel?, accessibilityLabel?, presentation? +1 style props | onClose | P |  |
| 34 | `PdpOverlayControls01` | top, isFavorite?, cartCount?, backIcon?, cartIcon?, hideCart? +5 style props | onBack, onToggleFavorite?, onCart? | P |  |
| 35 | `PdpFooter01` |  |  | P | alias of `PdpPriceRow01` (03c) |
| 36 | `PdpPriceRow01` (PdpFooter01) | price?, compareAtPrice?, selectionLabel?, selectionPrefix? +3 style props |  | P* | money types; formats price |
| 37 | `AtcBar01` | state, product, variant, referringPage, performAdd?, addLabel?, outOfStockLabel? … | onGoToCart, onWaitlistLabel?, onAdded? | BL | renders an app-computed `AtcBarState` machine; **never reads `product`, `variant`, `referringPage`, `performAdd`, `onAdded`** (03c) |
| 38 | `Price01` | money?, tone?, size?, weight?, color?, typography?, accessibilityLabel? |  | P* | SDK `formatMoney` |
| 39 | `RewardsBubble01` | label?, icon?, size? +4 style props | onPress | P | K Marie rewards widget |
| 40 | `SearchHeader01` | value, cartCount?, autoFocus?, placeholder?, hideCart?, favoritesCount?, hideFavorites? +6 style props | onChangeText, onBack, onCart?, onFavorites? | P |  |
| 41 | `SearchEmptyArt` | size? +3 style props |  | P |  |
| 42 | `SuggestionPills01` | items, icon?, maxWidthFraction? | onSelect | P |  |
| 43 | `CartLineRow01` | line, money?, countdown?, lapsed?, expiredLabel?, countdownLabel?, busy? … +1 style props | onPress?, onChangeQuantity?, onAddAnother?, onStockRefused?, onRemove? | BL | cart math: discounts, free-gift detection, savings %, pre-order split, stock ceiling (`utils/stock`); SDK money |
| 44 | `CartSummaryBar01` | total?, compareAtTotal?, disabled?, loading?, totalLabel?, detailsLabel?, checkoutLabel? … +2 style props | onCheckout, onDetails? | P |  |
| 45 | `CartStoreCredit01` | available, exhausted?, applied?, disabled?, busy?, title?, availableSuffix? … +9 style props | onApply, onRemove? | P | Tile Credit / store credit |
| 46 | `RedeemCreditSheet01` | visible, currencySymbol, min, max, suggested?, surplusNote?, submitting? … +5 style props | onClose, onConfirm | BL | parses/clamps money input (`"1,500.00"` → 1.5 bug, see 03b) |
| 47 | `RedoProtection01` | title, imageUrl?, checked, busy?, price?, subtitle?, statusLabel? +5 style props | onToggle | P | Redo shipping-protection vendor row |
| 48 | `OrderNote01` | value, heading?, addLabel?, placeholder?, saveLabel?, cancelLabel?, busy? | onSave | BL | owns async save lifecycle; rejected `onSave` is unhandled (03b) |
| 49 | `BillDetailsSheet01` | visible, title?, groups | onClose | P |  |
| 50 | `LoadingOverlay01` | visible, color? |  | P |  |
| 51 | `AuctionWins01` | rows, totalBids, currencyCode, checkingOut?, error?, creditSlot?, renderRow? … | onCheckout, onOpenProduct | P | auction wins checkout list |
| 52 | `OrderRow01` | name, date?, status?, total?, chevronIcon?, hideChevron? +7 style props | onPress? | P* | local money |
| 53 | `OrderStatusCard01` | title, caption, date?, tracking?, isCancelled?, trackingBackground? +6 style props | onOpenTracking? | P |  |
| 54 | `OrderCard01` (OrderStatusCard01) | children, radius? +2 style props |  | P |  |
| 55 | `OrderLineRow01` | title, variantTitle?, attributes?, quantity, imageUrl?, unitPrice?, lineTotal? +5 style props |  | P* | local money |
| 56 | `OrderTotals01` | subtotal?, itemCount, discountCodes?, shipping?, shippingIsFree?, tax?, refunded? … +4 style props |  | P* | local money, savings math |
| 57 | `OrderAddressCard01` | email?, shippingAddress?, billingAddress?, contactLabel?, shippingLabel?, billingLabel? +4 style props |  | P |  |
| 58 | `WaitlistCard01` | productTitle, variantLabel?, price, currencyCode, imageUrl?, imageAlt?, addedAt … +8 style props | onPress?, onToggleFavorite?, onRemove?, onPreauthorize? | P* | local money + relative date |
| 59 | `AddToCartSheet01` | visible, toast?, presentation?, title, price, imageUrl, busy? … +6 style props | onClose, onViewCart | P |  |
| 60 | `WishlistGrid01` | items, columns?, gutter?, gap?, aspectRatio?, unavailableLabel?, removeLabel? +1 style props | onProductPress?, onToggleFavorite?, onRemove? | P |  |
| 61 | `ListRow01` | label, icon?, chip?, density?, hideDivider?, hideChevron?, card? +6 style props | onPress? | P |  |
| 62 | `CategoryBrowser01` | category, artworkFor?, shopAllLabel? | onOpenCollection, onOpenCategory | P* | picks which nav callback to call, rewrites CDN URLs (03d) |
| 63 | `CollectionsCarousel02` | items, title? +4 style props | onSelect | P |  |
| 64 | `ReplayControls01` | positionMs, durationMs, isPlaying?, skipSeconds? +3 style props | onScrub, onSeek, onSkip, onTogglePlay | P* | scrub state |
| 65 | `CommentAsSheet01` | visible, account, initialValue?, title?, placeholder?, saveLabel?, signedInTitle? … +2 style props | onSaveName, onSave, onDismiss | BL | guest vs signed-in identity flow, Shopify name write, `MAX_VIEWER_NAME` (03e) |
| 66 | `CommentList01` | comments, hostName?, linkCards?, maxHeightRatio? +1 style props | onMentionUser?, onOpenLink? | BL | merchant-link tappability rules, chip TTL timers |
| 67 | `HideCommentsToggle01` (CommentList01) | hidden?, showLabel?, hideLabel? +1 style props | onToggle | BL | same module as CommentList01 (timers) |
| 68 | `SoldChips01` (CommentList01) | cards, soldLabel? +2 style props |  | BL | TTL timers (CommentList01 module) |
| 69 | `CartChips01` (CommentList01) | cards, addedLabel? +2 style props |  | BL | TTL timers (CommentList01 module) |
| 70 | `Confetti01` | count?, origin?, fadeOut?, colors? | onDone? | P |  |
| 71 | `FloatingReactions01` |  |  | BL | particle budget/shedding; reaction URL→emoji map broken by CDN bug (03e) |
| 72 | `AuctionWinCelebration01` (LiveCelebration01) | confetti?, win, currencyCode, haptics?, wonLabel? +1 style props | onDone | BL | timers + haptics + SDK `formatMoney` |
| 73 | `GiveawayCelebration01` (LiveCelebration01) | result, haptics?, confetti?, minNames?, slowEnterCount?, fastPerItemMs?, slowPerItemMs? … +1 style props | onDone | BL | timers + haptics |
| 74 | `BiddingWarBanner01` (LiveCelebration01) | fontFamily?, active, haptics?, title?, subtitle? +1 style props | onDone | BL | timers + haptics |
| 75 | `UrgentPulse` | active, children +2 style props |  | BL | `shouldPulse` timing rule |
| 76 | `AuctionCountdownStrip` | label?, timerDelimiter?, startsAtMs, testID? +5 style props | onExpired, onPress? | BL | shared auction clock, `onExpired` latch |
| 77 | `AuctionBidBar01` | nextBid, currencyCode, isLeading?, disabled?, busy?, bidCap?, customLabel? … +3 style props | onOpenCustomBid, onPlaceBid | BL | bid-cap parsing/compare (blank cap → 0 bug on main), increments, SDK money |
| 78 | `AuctionInfo01` | endsInLabel?, timerFormat?, highestBid, nextBid, timeLeftMs, extBiddingTriggerMs?, extended? … +5 style props |  | BL | extended-bidding thresholds, timer, SDK money |
| 79 | `AuctionLeaderChip01` | leaderName, isYou?, suffix?, youName?, youSuffix? +2 style props |  | P |  |
| 80 | `AuctionLotsSheet01` (AuctionSheets01) | visible, lots, favoriteIds?, title?, emptyMessage?, startingBidLabel?, liveLabel? … +1 style props | onClose, onSelect, onToggleFavorite | BL | lot list + SDK money (AuctionSheets01 module) |
| 81 | `AuctionTermsSheet01` (AuctionSheets01) | visible, shopName, paragraphs?, title?, agreeLabel? +1 style props | onAgree, onClose | BL | terms acceptance (AuctionSheets01 module) |
| 82 | `BiddingBlockedSheet01` (AuctionSheets01) | visible, message?, checkoutLabel?, continueLabel? +1 style props | onCheckout?, onContinue | BL | unpaid-wins block UI (AuctionSheets01 module) |
| 83 | `BidVariantSheet01` (AuctionSheets01) | product, title?, subtitle?, confirmLabel?, unavailableLabel? +1 style props | onClose, onConfirm | BL | variant selection via `useVariantSelection` |
| 84 | `CustomBidSheet01` (AuctionSheets01) | visible, roundId?, highestBid, nextBid, timeLeftMs, extended?, extendedBiddingMs? … +8 style props | onClose, onPlaceBid | BL | custom bid validation vs `bidCap`/`nextBid`, keyboard inset |
| 85 | `FinalCountdown01` | timeLeftMs, biddingOpen, seconds?, haptics?, color? |  | BL | countdown + haptics |
| 86 | `GiveawayNudge01` | entryCount, label?, entriesLabel? +1 style props | onPress | P |  |
| 87 | `GiveawaySheet01` | visible, giveaway, product?, entryCount, registered?, entering?, currencyCode … +1 style props | onClose, onEnter | BL | giveaway entry state, local money formatter |
| 88 | `LiveBottomBar01` | canComment?, canReact?, canShop?, sending?, reactionsOpen?, shopLabel?, placeholder? +2 style props | onOpenShop, onSendComment, onToggleReactions, onVideoColor? | BL | comment clamp / `MAX_COMMENT_LENGTH`, iOS-only branch |
| 89 | `LiveJoinCta01` | label? +2 style props | onPress | P |  |
| 90 | `LiveNowHero01` | title, viewerCount?, startedAtIso?, thumbnailUrl?, videoSurface?, productCount?, isAuction? … +4 style props | onPress | P* | relative time (`utils/format`); exports `LIVE_RED` |
| 91 | `LiveBanner01` | title?, message? | onPress, onDismiss | P |  |
| 92 | `LivePollSheet01` (LivePoll01) | visible, poll, logoUrl?, title?, promptLabel?, votesLabel?, maxHeightPercent? | onClose, onVote | P |  |
| 93 | `LivePollChip01` (LivePoll01) | totalVotes, label? +1 style props | onOpen | P |  |
| 94 | `LiveOverlay01` | header, productCard?, pollChip?, soldChips?, cartChips?, comments?, commentsToggle? … | onDismissReactions? | P* | layout shell; module uses local money |
| 95 | `ActiveProductCard01` (LiveOverlay01) | title, price, currencyCode, subtitle?, imageUrl?, showBuy?, buyLabel? … +1 style props | onOpen, onToggleFavorite, onShare | P* | local money |
| 96 | `AuctionLotPlaceholder01` (LiveOverlay01) | message? +1 style props |  | P |  |
| 97 | `LiveHeader01` (LiveOverlay01) | elapsedMs, viewerCount?, muted?, cartCount?, showLiveBadge?, showViewerCount?, showClock? … +2 style props | onBack, onToggleMute, onOpenCart, onEnterPip? | P* | elapsed clock formatting |
| 98 | `LiveStatusOverlay01` (LiveOverlay01) | status, thumbnailUrl?, endedTitle?, endedMessage?, errorTitle?, errorMessage? |  | P | full-opacity fill hides its poster (03e) |
| 99 | `ReactionPicker01` |  | onSelect | BL | reaction catalogue (`LIVE_REACTIONS`) |
| 100 | `VideoCartButton01` | count? +2 style props | onPress | P |  |
| 101 | `ReplayCard01` | title, thumbnailUrl?, coverUrl?, streamingId?, viewCount?, publishedAt?, width? +1 style props | onPress? | P |  |
| 102 | `ReplayRow01` (ReplayCard01) | replays, title?, header?, limit?, actionLabel? +1 style props | onReplayPress?, onAction? | P |  |
| 103 | `ReplayGrid01` | replays, columns?, gutter?, gap?, emptyLabel?, cardProps? +1 style props | onReplayPress? | P |  |
| 104 | `LiveShopSheet01` | visible, toast?, products, favoriteIds?, activeProductId?, title?, emptyMessage? … | onClose, onSelect, onToggleFavorite | P |  |
| 105 | `LiveShopBar01` (LiveShopSheet01) | label? +1 style props | onOpenShop | P |  |
| 106 | `ReplayNowCard01` | title, price, currencyCode, imageUrl?, isFavorite?, buyLabel? +1 style props | onOpen, onToggleFavorite, onShare? | P* | local money |
| 107 | `ProductSheet01` | product, useProductByHandle?, shopUrl?, useAtcBar?, performAdd?, referringPage?, auctionOnly? … +2 style props | onClose, onGoToCart?, onBack? | BL | calls `useWishlist()` (throws without provider), wishlist write, share sheet, conditional hook-props (03c) |
| 108 | `LiveCartHoldTimer01` (`export *`) | countdown? (pre-formatted by app's `useCartHoldClock`), label? +2 colour props |  | P | pure pill; the clock lives in the app |
| 109 | `Button` (ui) | variant?, size?, isLoading?, children (+ PressableProps) | onPress | P | **no accessibilityRole/label** |
| 110 | `Input` (ui) | label?, error?, containerStyle? (+ TextInputProps) | onChangeText | P |  |
| 111 | `Text` (ui) | children, typography?, color? (+ RN TextProps) |  | P | injects brand font from `typography.body.fontFamily` |
| 112 | `LiveVideoSurface` (live) | focused, muted?, showStatusLabel?, autoPip?, posterUrl?, children |  | BL | `useLiveSession()`; decides video ownership, rebinds on AppState (03e) |
| 113 | `LiveVideoCover` (live) | status, showLabel?, label?, thumbnailUrl? |  | P |  |
| 114 | `PipBubble` (live) | children, expandLabel, closeLabel | onExpand, onClose | P | in-app PiP bubble chrome |

**Tally:** 33 BL, 17 P\*, 64 P out of 114. In the table, `+N style props` counts the colour, typography, spacing and border props, nearly all typed `TColor`, `TTypography`, `TSpacing` and so on. Per-module bug detail is in the sub-audits:
- `03b` (cart, order, credit, settings, account)
- `03c` (product, PDP, catalog, content)
- `03d` (`ui/` primitives, general modules)
- `03e` (live-selling surfaces)
- `03f` (auction, giveaway, replay)

### Theming

**How it works**
- `UIKitThemeBridge` takes the app's `getThemeValue(path) => any` plus `mode` and `dynamicFontSize` (`theme/index.tsx:21-50`).
- Components resolve `"colors.X"` strings at render time.
- **Only six colour tokens exist:** `colors.onBackground` (256 reads), `background` (107), `primary` (35), `onPrimary` (26), `accent` (9) and `onAccent` (2).
- There is no `muted`, `surface`, `success` or `danger` token. As a result, muted text equals ink in 16 of 22 cart/account files (03b), and "control = fill = background" makes some borders invisible (03c).
- Typography tokens: `typography.body`, `subheading` and `heading` (6 reads), plus the brand family in `ui/Text.tsx:68`.
- There are **no spacing, radius, elevation or motion tokens**.
- The resolver is typed as `any`, so about 440 theme reads go unchecked.

**Props-level overrides use `@tiledev/types`.** 84 of 88 directories import the aliases, for about 786 prop usages. But the README says those aliases are not how a PM edits (README:26-29). No component ships an `llPath`, schema entry or `meta.json`.

**Hardcoded values**
- About 39 hex literals, mostly in auction and live code. The bid green `#00FF26` appears in 3–4 places, while the dedicated token file `theme/auctionGreen.ts` goes unused.
- Scrims: `#0003` and `#0008`.
- `fontFamily: "serif"` in `ReplayCard01`.
- 55 raw font sizes against 218 `fs()` calls. `REM = 14` is redeclared in 26 modules.
- About 94 English default strings, and most accessibility labels are in English.
- No `Intl` or `toLocale*` anywhere. English month names are hardcoded.
- Merchant and vendor residue: K Marie, shopkmarieboutique.com, Sparkl BOM, Redo, Smile, `fpstaging`, and `"apptiletest"` / `"@apptile.io"`.

### Dependencies and peers

- There are no `dependencies`.
- Peers:
  - `@expo/vector-icons` 15
  - `@tiledev/sdk-shopify >=0.4.0 <0.5`
  - **`@tiledev/sdk-apptile-live-selling >=0.4.3 <0.5` (optional). The SDK is at 0.6.4, so this range is out of date.**
  - `@tiledev/types <0.2`
  - `react 19`
  - `react-native >=0.81 <0.82`
  - `react-native-gesture-handler` 2.28, `react-native-reanimated >=4.1 <4.2`, `react-native-safe-area-context` 5.6
  - optional: `expo-keep-awake`, `expo-linear-gradient`, `expo-video`, `react-native-image-pan-zoom`, `react-native-svg`, `react-native-webview`
- **Every "optional" peer is statically imported from a module that the root re-exports, so in practice they are all required.** `.npmrc` sets `legacy-peer-deps=true`.

### Web support

Mostly renders. Explicit web branches exist in only 2 places. Broken or risky on web:
- `SignInSheet01` (react-native-webview)
- `useKeyboardInset` (`useAnimatedKeyboard`)
- `PriceRangeSlider` (worklets plugin)
- `ProductZoom01` (pan-zoom)
- `Accordion01` (LayoutAnimation)
- the Ionicons font resolving in the preview bundler

Live surfaces render blank on web but don't crash (03e). `ProductSheet01` throws when no `ShopifyProvider` is present. `__DEV__` must be defined. No web render test exists.

### Tests

`evals/` holds 54 `node:test` tests run against `dist`. They cover pure helpers and the packaging contract. There are **no component or render tests, no web tests and no a11y tests**. Nothing tests the clock, stock, variants, money or the reactions bug. There is no CI.

### Docs

- The README (84 lines) is philosophy, not an API reference, and several claims are false:
  - "no data fetching, no writes, no navigation"
  - "auction art never re-exported"
  - "27 assertions"
  - "CI asserts it"
- 1,069 TSDoc blocks, written as incident narratives (ENG-575, merchant dates) rather than contracts.
- **The barrel exports no `*Props` types** (03c, 03d), so preview code cannot import prop types.
- "Host" appears about 123 times, meaning the app developer in some places and the stream host in others.
- No AGENTS.md or llms.txt.

### Notable quality issues

1. The bid-cap bug on `main` (`AuctionBidBar01:75-82`, `CustomBidSheet01`). It is fixed only in the published 0.4.0.
2. The reactions CDN is frozen at module load (`lib/liveReactions.ts:17-63`).
3. Three money formatters: `utils/money.ts:14`, the SDK `formatMoney`, and inline in `RedeemCreditSheet01:254`. As a result the cart shows `$1,234.50` while order history shows `$1234.50`.
4. `AtcBar01` ignores 5 of its props, so the live-room `performAdd` is silently dropped (03c).
5. `PriceRangeSlider` never syncs from `value` (03c).
6. `RichText01` drops the words "break" and "bullet" (`lib/richTextHtml.ts:131`).
7. `RedeemCreditSheet01` parses "1,500.00" as 1.5 (03b).
8. The scrim turns white in dark mode in `SortSheet01`, `StackedConfirmDialog01` and `RedeemCreditSheet01`.
9. Accessibility gaps:
   - `ui/Button` has no role.
   - Nested Pressables collapse sheets and dialogs for VoiceOver.
   - 0 `accessibilityViewIsModal` and 0 reduce-motion checks.
10. Performance:
    - one `memo()` in the whole kit
    - `CommentList01` renders 300 comments in a ScrollView
    - `Confetti01` rebuilds 560 nodes per render
    - about 340 KB of base64 art is evaluated at boot
11. Module singletons: `configureErrorReporter`, `configureCommentHistory`, `configureReactionsCdn`, the clock and the `resolveLiveTarget` cache.

### Gaps for this app

The kit should become the **versioned home for critical UI**, with headless hooks plus default components. Today it is the opposite: app code with hidden logic. Needed changes:

1. **Merge the published 0.4.0 back to `main`** and add CI that runs `typecheck`, `evals` and `verify`.
2. **Split headless logic from UI.** Move these into the SDKs, or into kit `use*` hooks with no JSX:
   - `useVariantSelection`, stock rules, bid-cap and auction rules
   - cart-line math, money parsing
   - `fetchLiveComments`, `resolveLiveTarget`, `useLiveStatus`, `useGiveawayDraw`
   - comment moderation, the identity and name flow, video ownership

   After that, `ProductSheet01` and `LiveVideoSurface` become render-only, or are explicitly labelled "connected".
3. **One money and date formatter** (SDK, `Intl`, market-aware). Delete `utils/money.ts`.
4. **A typed token contract.** Colours beyond six, including `muted`, `surface`, `success`, `danger`, `live` and `bid`, plus spacing, radius, type scale and motion. Typed `getThemeValue` keys. The app's theme provider implements it.
5. **Packaging:**
   - an ESM build;
   - optional peers made genuinely optional (lazy entry points, or a separate `@tiledev/live-shopify-ui-kit-live` package);
   - art from a CDN instead of base64;
   - peer range moved to live-selling 0.6.x;
   - export `*Props` from the root.
6. **Tile contract:**
   - `meta.json`, preview props and thumbnails per kit component;
   - T\* aliases for data props too (for example `TShopifyCollection` instead of `handle: TText`, and `TImage`/`TUrl`);
   - consistent naming (`01`/`02` suffixes; directory names match exports).
7. **Accessibility, web and tests:**
   - reduce-motion support and live regions;
   - `accessibilityViewIsModal`;
   - no nested pressables;
   - web fallbacks for WebView sign-in, keyboard and zoom;
   - RNTL + RN-web render smoke tests per component.
8. **Strip merchant residue** (K Marie, Sparkl, Redo, Smile, fpstaging). Vendor rows move into vendor-scoped modules.
9. **Missing for this app:** a checkout handoff UI, a cart drawer, a discount-code entry, search results and predictive search, reviews, a selling-plan picker, and web-preview placeholder states for every live tile.

---

## 3. `@tiledev/sdk-apptile-live-selling`

**Purpose.** The headless viewer-side SDK for the Apptile live-selling gateway. It provides:
- a typed singleton `liveSelling` covering streams, auctions, polls, clips, replays, co-host guest, flags and viewer;
- a Zego room engine behind a `.native.ts`/`.ts` boundary;
- a pure session reducer plus `LiveSessionProvider`/`useLiveSession`;
- one component, `LiveVideoTarget`.

Commerce is injected through a `CommerceAdapter`. There is no code dependency on sdk-shopify.

### Version, branch and build

- **Version:** 0.6.4 on `main` (`2e48f77`, 2026-09-25). npm is also 0.6.4. 40 commits since 2026-08-18.
- **Branches:**
  - `feat/url-products`, `feature/show-gated-publishing`, `feature/comment-muting-on-tags` and `fix/system-pip-audio` are merged and stale.
  - **`release/0.6.4` diverges by 1 commit** (`8bd9370`). It adds `"prepublishOnly": "npm run build"`. Main bumped to 0.6.4 separately without that guard, so there are **two different 0.6.4s**, and main can publish a stale `dist`. **Merge it.**
- **Build:** `tsc` to CJS (the `module` field points at CJS). `exports`: `.`, `./types`, `./package.json`, and wildcard `./*` → `dist/*.js`.
  - Wildcard subpaths bypass platform extensions, so only the root, `/session` and `/types` are safe.
  - The `./react` subpath was removed; the root re-exports React.
  - The README's `/streams` and `/polls` have no node10 stubs.

### Public API

**Singleton `liveSelling: LiveSellingClient`** (`src/liveSelling.ts:23`, `types.ts:652-668`)
- Methods: `configure(config)`, `isReady()`, `companyId()`.
- Namespaces: `streams`, `auctions`, `polls`, `clips`, `replays`, `guest`, `flags`, `viewer`, `engine`.

**Configuration**
- `LiveSellingConfig` (`types.ts:59-110`):
  - required: `apiUrl`, `companyId`;
  - optional: `videoCollectionId`, `zegoAppId`, `requestSource` (`'APPTILE'`), `strictActiveProduct`, `storage`, `logger`, `customerAccountRequest`, `commerce: CommerceAdapter`, `identity: IdentityAdapter`.
- **Auth is only the `x-company-id` header.** Every viewer endpoint is anonymous. Bids and giveaway entries carry **customer ids asserted by the client**.
- No request timeout, abort or retry anywhere.

**Other exports**
- Pure mappers: `toLiveStream`, `toLiveStreamProduct`, `toLiveGiveaway`, `toGiveawayEntries`, `toLivePoll`, `toLivePollResults`, `toEmbeddedResults`, `toMixerLayout`.
- Comment-link helpers: `toCommentSegments`, `hasCommentLink`, `classifyCommentLink`, `toUrlPreview`, `displayHost`.
- Transport and constants: `LiveSellingError(status)`, `toProductGid`, `MAX_VIEWER_NAME`, `resetCompanyFlagsCache`.
- Session: `sessionReducer`, `initialSessionState`, `deriveStatus`, `remainingMs`, `timeLeftMs`, `SOLD_CARD_MS`, `REACTION_MS`, `capabilitiesFor`, `LIVE_/AUCTION_/REPLAY_CAPABILITIES`, `IDLE_AUCTION`, `IDLE_GIVEAWAY`.
- PiP: `livePip` and `isLivePipSupported`, re-exported from the native package.

**React**
- Providers: `LiveSellingProvider({config,onEvent})` with `useLiveSelling()` returning `{ready,error,client}`, and `LiveSessionProvider({streamingId?,viewerName?,onPipRestore?})` with `useLiveSession()`.
- Video: `LiveVideoTarget({active,muted?,autoPip?,style})`, `NativeVideoView`, `isNativeVideoSupported`.
- Stream hooks: `useOngoingLive`, `useLiveStreams`, `useStreamInfo`, `refreshStreamRecords(IfStale)`, `useReplays`, `useClips`.
- Auction hooks: `useAuction`, `useAuctionBidGate`, `useAuctionWins`, `SHEET_HANDOFF_MS`.

**By domain**

| Domain | API |
|---|---|
| Streams | `streams.list()` (GET `/live-streaming/plugin/{companyId}`), `ongoing()` (client-side filter), `byId()`, `zegoToken(viewerId, streamingId)`. `LiveStream`, `LiveStreamProduct` (`sellId`, `externalUrl`, `baseBidPrice`, `winnerCount`), status `live\|scheduled\|ended`. |
| Viewing | `LiveSessionProvider` auto-joins. Session fields: `status`, `viewerCount` (× host multiplier), `rawViewerCount`, `elapsedMs`, `muted`. Actions: `bindVideoView`, `holdStream`/`releaseStream`, `setMuted`, `setOutputMuted`. |
| Comments | `session.comments` (max 300; `source` USER/MODERATOR/HOST/TIP; `urlPreview`; `isOwn`), `sendComment(text,{forceMuted})`, `chooseViewerName`. **No history for late joiners.** |
| Reactions | `session.reactions` (4 s TTL), `reactionStyle`, `sendReaction(url)`. No like count. |
| Products | `session.products` and `activeProduct` via `commerce.productsByIds`. `sold` (10 s), `cartAnnouncements`, `addToCart(variantId,title)`. |
| Auctions | `session.auction: AuctionState` (`biddingOpen`, `highestBid`, `nextBid`, `timeLeftMs`, `isLeading`, `leaderName`, `extended`, `lastWin`, `bidCap`, `extendedBiddingMs`), `placeBid({amount?,variantId?})`, `dismissAuctionWin`. `useAuctionBidGate` (blockers `signIn`, `unpaidWins`, `terms`, `variant`). `useAuctionWins` returns rows plus `checkout()`. The legacy `useAuction` overlaps with `placeBid`. |
| Giveaways | `session.giveaway` (`active`, `entryCount`, `registered`, `result{winnerName,entrantNames}`), `enterGiveaway(cartId?)`, `dismissGiveawayResult`. |
| Polls | `session.poll`, `voteInPoll`. Vote dedupe is client-side only. |
| Co-host (viewer as guest) | `session.guest` (`mode`, `status` idle/waiting/live/removed, `slot`, `mutedByHost`, `mixerLayout`), `joinAsGuest({inviteToken,…})`, `leaveGuest`, `setGuestMicMuted`, `setGuestCameraOff`, `flipGuestCamera`, `bindGuest*`. |
| Flags | `flags.fetch()` → `{commentUrlCard, cohost, shadowComments}`. The cache is **not keyed by company** (`flags.ts:23`). |
| Notifications / analytics | **None.** Only `replays.incrementViews`, a `USER_JOINED` command, and the `onEvent` passthrough (33-variant `LiveEvent`). |

### Session state machine

**Where it lives.** The pure `sessionReducer` (`src/session.ts:118-240`) with `applyEvent` (`:242-532`). State is `SessionReducerState` (`sessionTypes.ts:492-570`). Actions:
- `event`, `ownComment`
- `vote`, `voteFailed`, `restoreVote`
- `prune`, `auctionExpired`
- `giveawayRegistered`, `pollSynced`, `giveawaySynced`
- `dismissWin`, `dismissGiveawayResult`, `reset`

**Top-level status** is `LiveSessionStatus = loading | connecting | waitingForHost | playing | ended | error`. It is **derived, not stored**, by `deriveStatus` (`session.ts:585-604`). Rules in order of precedence:
1. error → `error`
2. no stream → `loading`
3. ended, or the record is not live → `ended`
4. joining, or not connected → `connecting`
5. not publishing, broken video, or at least 2 zero-FPS samples → `waitingForHost`
6. otherwise → `playing`

**Sub-machines**
- **Auction round:** `biddingStarted` → `bidInfo` (moves the deadline and latches `extended`) → `biddingClosed` / `auctionWon` / local `auctionExpired` (deadline + 1 s grace).
- **Giveaway:** `giveawayStarted` → `giveawayEntries` → `giveawayEnded` (result) → dismiss.
- **Poll:** optimistic `vote` / `voteFailed` / `restoreVote` → `pollResults` (high-water merge) → `pollEnded`.
- **Guest:** `idle` → `waiting` → `live` → `removed`.

**PiP mode** (`none | inapp | system`) is React state in `useLiveSession.ts:122`, not part of the reducer.

**Exposure**
- One monolithic context value, rebuilt every render (`useLiveSession.ts:1294`). **Every consumer re-renders once a second while playing, and every 200 ms during an auction.** There are no selectors or granular hooks, which matters for many small tiles.
- `useLiveSession` throws outside its provider on native but never throws on web (`index.web.ts:137-139`), so the web preview hides a missing provider.

**Errors and reconnect**
- A join failure sets `error` with no retry path (`useLiveSession.ts:187-190,236-237`).
- `joinNow` sets `this.joined` **before** `loginRoom` (`engine.native.ts:619`, confirmed), so the engine also stays wedged.
- Reconnect is left to Zego's own auto-reconnect.
- **No `roomTokenWillExpire` handler** (confirmed by grep), so long shows can be kicked.
- **All polling was removed** (`9452b48`). Stream end is detected by the `STREAM_ENDED` broadcast, or on foreground or focus.

### Room engine boundary

- **Interface:** `LiveEngine` (`types.ts:520-545`). Methods:
  - room: `subscribe`, `join`, `leave`
  - video: `bindView`, `refreshPlayback`, `stopPlayback`
  - guest methods
  - messaging: `sendComment`, `sendReaction`, `sendBid`, `sendCartAnnouncement`
  - audio and viewer: `setMuted`, `setMutedDeviceIds`, `setViewerName`, `setBackgroundVideoEnabled`
  - lifecycle: `destroy`, `isNoop`
- **Implementations:**
  - `src/engine.ts` is a no-op (`isNoop: true`).
  - `src/engine.native.ts` holds `NativeLiveEngine` as a module singleton (`:933`). It lazily requires `zego-express-engine-reactnative` (`:108`), serialises join, leave and bind through a promise queue, and translates Zego callbacks into `LiveEvent`s.
  - `src/react/index.web.ts` provides an idle session and `View` stand-ins.
- **Zego peer:** `zego-express-engine-reactnative >=3.0.0`, "optional". **It is effectively required on native**, because `LiveVideoTarget.ts:36-40` requires it at top level whenever `Platform.OS !== 'web'`.
- **AppID, sign and token:**
  - `zegoAppId` comes from `configure()` and silently defaults to **0** (`engine.native.ts:123-127`).
  - There is no appSign; auth is token-only. The viewer token comes from `streams.zegoToken` and goes into `ZegoRoomConfig(0,true,token)`.
  - The guest `GuestCredentials.appId` is ignored.
  - The platform app id is hardcoded in README:129.

### PiP (JS side)

- The session arms the OS handover when `pipMode !== 'none' || handoverWanted` (`useLiveSession.ts:308-316`). Arming calls `livePip.setArmed` plus Zego's iOS experimental `enable_ios_multitask`.
- `LiveVideoTarget autoPip` sets `handoverWanted`. **`autoPip` is not in the README.**
- If no PiP window appears within `PIP_GRANT_MS=1200` of backgrounding, playback stops. A target hold keeps the host's audio while in system PiP (the 0.6.3 fix).
- **Web:** nothing arms.
- This package has **no config plugin**. The plugin moved to `-native` in 0.3.0, but the description and README still claim one.
- **Undocumented Android contract:** the whole Activity becomes the PiP window, so the app must render a full-bleed video layout while `pipMode==='system'`.

### Auctions and giveaways

**Transport.** Zego room messaging only; no websocket or polling.
- Custom commands: `START_BIDDING`, `BROADCAST_BID_INFO`, `giveaway_*`, `REACTION_ANNOUCEMENT` (sic), `CART_ANNOUCEMENT`, `PRODUCT_SOLD_ANNOUNCEMENT`, `START_POLL`, `MUTE_USER`.
- Broadcasts: `CLOSE_BIDDING`, `BID_WINNER_ANNOUNCEMENT`, `STREAM_ENDED`, `MIXER_STATE`, `COHOST_*`.
- Extra info: `PRODUCT_CHANGE`, `MULTIPLIER_CHANGE`.

**Bid placement.**
1. A Zego command `BID_PLACED {bidAmount, user:{userId,userName,email}, timeStamp, userOptedVariantId}` goes **only to the moderator in charge** (`engine.native.ts:881-899`).
2. A REST `POST /live-streaming/bid/vote` records the bid in the ledger.

Nothing is applied optimistically. **With no moderator, the send silently does nothing** and `placeBid` still resolves. There is no pending, accepted or rejected bid state, and no client-side check of `bidCap` or `biddingOpen`.

**Clock sync.** `serverOffsetMs = serverNowMs - receiptTime`, taken from Zego `sendTime` or `timeStamp`. One-way latency is not compensated. A missing timestamp makes `timeLeftMs` 0, so the round closes locally about 1 s later. A 200 ms ticker drives the countdown.

**Winner flow.** `BID_WINNER_ANNOUNCEMENT` produces `lastWin {userName, winningBid, storeProductId}`. **There is no winner user id**, so "you won" can only be inferred by comparing names.

**Checkout of wins.**
1. Unpaid wins are read from the Shopify customer metafield `auction.winner`, via the app's `customerAccountRequest`. That is a Customer Account API request, which sdk-shopify does not have.
2. `useAuctionWins` resolves the variants.
3. `checkout()` calls the app's `commerce.createAuctionCheckout(items, streamingId)`. The contract (README:262-272) is a disposable cart whose lines carry `_winningBid`/`_giveawayItem` attributes, repriced by a Shopify cart-transform function.

**Giveaways.**
- Entry: `POST /live-streaming/giveaway/register` (anonymous, so it can be spoofed).
- `enterGiveaway` silently does nothing without `identity.customerRef` and returns `void`.
- The winner is identified by display name only.

### Dependencies

- dependencies: **exact pin `"@tiledev/sdk-apptile-live-selling-native": "0.1.0"`**, although native is at 0.1.1.
- peers: `react >=17`, `react-native >=0.71`, `zego-express-engine-reactnative >=3.0.0` (optional).
- devDependencies: React 18.2, RN 0.76, Expo 54.
- **The README's release contract is violated.** It says a minor bump means a native change, but 0.4, 0.5 and 0.6 were JS-only, so apps pinned to `^0.3.0` as the README suggests are stuck.

### Web support

**A real no-op**, provided the bundler honours `.web`/`.native` extensions:
- Importing does not crash.
- The HTTP read hooks work (they need CORS for `x-company-id`; not verified).
- The session is a permanent `ended`.

On a bundler that ignores platform extensions, the top-level Zego require breaks the build. There is **no mock or preview data mode**, so dashboard previews of live tiles can only show empty states.

### Tests

**None.** The suite (`test/session.test.mjs`, `test/auctions.test.mjs`) was deleted in `9a4f5f7`. README:435-437: "The native path … has not been exercised on a device yet."

### Docs

- The README is long, with good sections on install gotchas, auction rules and the checkout contract.
- It is stale in places: "own config plugin", `^0.3.0` pins, and Zego described as "optional".
- It omits `autoPip`, `muted`, `holdStream`, `useAuctionWins`, `cartAnnouncements`, `strictActiveProduct` and `refreshStreamRecords`.
- TSDoc is essay-length, with stale "poll" comments (`useLiveSession.ts:181,278,553`).
- "Host" is overloaded: the app developer in about 19 places, the streamer elsewhere.
- Keyword `tilepacket`.
- No AGENTS.md.

### Quality issues

**High**
1. **Batched Zego messages are dropped.** `IMRecvBarrageMessage`, `IMRecvBroadcastMessage` and `roomStreamExtraInfoUpdate` handle only `[0]` (`engine.native.ts:209-227`, confirmed). Zego batches under load, so comments and broadcasts are lost in busy shows.
2. **A failed join wedges the session and the engine** (above).

**Medium**
3. No Zego token renewal.
4. No fetch timeout (`client.ts:144-152`). A hung request keeps `useStreamInfo`'s `inFlight` set forever.
5. `LiveSellingProvider` re-configures only on `[apiUrl, companyId, videoCollectionId]` (`LiveSellingProvider.ts:36-48`), so **new `identity`/`commerce` adapters after sign-in are ignored**.

**Other bugs**
6. Guest `status` is ignored, so a rejoining guest waits forever (`engine.native.ts:733`).
7. `leaveNow` has no try/catch (`:912-922`).
8. `emit` has no try/catch, so a throwing listener blocks the reducer (`:77-79`).
9. `playerQualityUpdate` is never detached, and `engine.off(event, undefined)` removes the app's own listeners too.

**Multi-tenancy**
10. Storage keys are **not namespaced by company** (`auctions.ts:24`, `viewer.ts:12-13`, `guest.ts:35`, `polls.ts:96`).
11. There is one tenant per JS runtime.

**Hardcoding and code hygiene**
12. Shopify GIDs are hardcoded (`client.ts:15`, `streams.ts:135`, …) despite the "storefront-agnostic" claim.
13. Zego magic numbers.
14. English strings are hardcoded (`engine.native.ts:328`, `guest.ts:57-62`).
15. Methods that use `this` break when destructured (`streams.ts:260`, `guest.ts:79`).

**Security**
16. The server trusts client-asserted identity for bids and giveaways, and the customer's email is sent in the bid payload.

### Gaps for this app

- **Tile compliance:**
  - granular hooks and selectors (`useLiveComments`, `useAuctionRound`, `useGiveaway`, `useLiveProducts`) instead of one 5 Hz context;
  - a preview or mock mode with fixture data for the dashboard;
  - default components, living in the kit, built on headless hooks;
  - AGENTS.md.
- **Live hub:** a "remind me" for scheduled shows; a push when a show goes live (needs `sdk-tile-notification` tags and events); no multi-stream preview.
- **Chat:** history on join (the replay-comments endpoint exists), moderation and report, virtualisation, and handling of batched messages.
- **Auctions:** a winner user id, bid pending/rejected feedback, bid history and lot queue, a client-side cap check, and server-side bid auth.
- **Giveaways:** a winner id, and an entry result.
- **Co-host:** a guest preview component, a camera/mic permission helper, and a fix for the guest status bug.
- **Deep links:** a stream-URL parser and router helper. Other gaps: analytics hooks, tips, i18n, reconnect/retry, token refresh.
- **Tests:** restore the deleted suite, and run on a device.

---

## 4. `@tiledev/sdk-apptile-live-selling-native`

**Purpose.** The native half: the `LivePip` Expo module (iOS Swift, Android Kotlin) plus the Expo config plugin. It was split out in `5d81f07` so that JS-only releases of the SDK don't change the OTA fingerprint.

### Version and build

- 0.1.1 on `main`, clean, 4 commits. The 0.1.1 bump was README-only, and the JS package still pins 0.1.0.
- `tsc` builds both `src` and `plugin`. `app.plugin.js` points to `plugin/build`, and `expo-module.config.json` registers `LivePipModule`.
- There is no `prepublishOnly`.

### Public API

- `livePip: LivePipController`: `configure()`, `setStream(id|null)`, `setArmed(bool)`, `start()`, `stop()`, `addListener(event, fn)` (returns an unsubscribe function).
- `isLivePipSupported`.
- Events (`LivePipEvents`): `onPipStart`, `onPipStop({restored})`, `onPipRestore`, `onPipError({message})`.
- Implementation files: `pip.native.ts` (`requireOptionalNativeModule('LivePip')`) and `pip.ts` (no-op).
- The plugin, `withLiveSelling({pip?, cameraPermission?, microphonePermission?, capturePermissions?})`, writes:
  - **Android:** the Zego Maven repo in `build.gradle`. It **throws on Kotlin DSL `build.gradle.kts`** (`plugin/src/index.ts:70-74`).
  - **Android:** `supportsPictureInPicture` plus `configChanges` on MainActivity, and `CAMERA`/`RECORD_AUDIO` permissions.
  - **iOS:** `UIBackgroundModes: ["audio"]`, plus camera and mic usage strings. These are added even for apps that only watch.

### PiP implementation

**iOS.** Zego custom video render feeds CVPixelBuffers into an `AVSampleBufferDisplayLayer`. That layer sits in a hidden 1×1 view in the key window, and backs an `AVPictureInPictureController(contentSource:)` with `canStartPictureInPictureAutomaticallyFromInline` set when armed (`ios/LivePipController.swift:48-164`).

**Android.** Activity-level PiP at 9:16:
- On API 31+ it uses `setAutoEnterEnabled(armed)`. On API 26–30 it calls `enterPictureInPictureMode` on user leave.
- **Hack:** it forces `onHostResume()` while in PiP so Fabric keeps mounting (`LivePipModule.kt:288-298`). As a result JS sees `AppState 'active'` during PiP.
- `stop()` means "expand" on Android but "dismiss" on iOS.
- It emits `onPipError` on every arm on devices without PiP support.

### Dependencies

- Peers: `expo >=51` (marked optional, but **required**: `pip.native.ts:9` imports `expo`) and `react-native >=0.71`.
- Pods: `ExpoModulesCore`, and **`ZegoExpressEngine` unversioned**.
- Gradle: `androidx.activity 1.9.3`.
- License: UNLICENSED in `package.json` but MIT in the podspec, and the podspec has `source {git:''}`.

### Web, tests and docs

- **Web:** a real no-op.
- **Tests:** none, no plugin snapshot tests, and **never run on a device**.
- **Docs:** the README is accurate about the plugin props but has stale `^0.3.0` pins. It says nothing about the Android layout contract or the `stop()` difference. Some comments point at app files (`plugins/withLivePipAndroid.js`, `modules/live-pip`, `LivePipBubble`).

### Quality issues

- An iOS data race: `armed`, `streamID` and `displayLayer` are read on Zego's render thread and written from other queues without synchronisation (`LivePipController.swift:60-199`).
- On iOS, no key window means PiP silently never starts. A failed layer is never rebuilt.
- The Kotlin-DSL incompatibility.
- Camera and mic permissions are always added.

### Gaps for this app

- Device verification on both platforms.
- PiP remote actions (mute and close).
- An Android `sourceRectHint`.
- A documented Android layout contract.
- PiP for replays: `REPLAY_CAPABILITIES.canPip` is true, but the module only handles Zego streams.
- Fix the version drift: pin with `~0.1.1` instead of the exact `0.1.0`.

---

## 5. `@tiledev/sdk-apptile-cart-hold`

**Purpose.** Reserves the stock behind each cart line for a window the merchant sets. It claims inventory from a reservation service, stamps the line with an expiry attribute, reports to the Cart Hold manager ledger, and plugs into sdk-shopify as a `CartLineGuard`.

### Version and build

- 0.3.0 on `main`, clean, 8 commits (2026-08-18 → 09-03). It was renamed from `@tiledev/sdk-cart-hold`.
- Commit `5e6d067` moved the imports from `@apptile/sdk-shopify` to `@tiledev/sdk-shopify`. **Every published 0.2.x release still peers on `@apptile/sdk-shopify`.**
- The commit titled "added web deps" (`371d220`) contains **only a version bump**.
- `dist/` is gitignored, so the package resolves only from npm. `exports` has `.` and `./package.json`. There is no source shipped and no `prepublishOnly`.

### Public API

**Exports**
- `CartHoldClient`, `configureCartHold`, `getCartHoldClient` (module singleton), `DEFAULT_MESSAGES`
- `holdExpiresAt`, `withStamp`, `isHeld`, `isLapsed`, `hasLapsedHold`, `nextHoldExpiry`
- `HOLD_ATTRIBUTE = "_cart_hold_expiry_time"`, `DEFAULT_RESERVATION_URL = "https://cart-hold.apptile.io"`
- `useCartHold(client)` → `{guard, hasLapsedHold, nextHoldExpiry}`

**Configuration.** `configureCartHold` takes:
- `config: {enabled, appId, managerUrl, reservationUrl?}`. `appId` is the **legacy Apptile engine app id**, not the Tile app id.
- `shop: {shop, countryCode, languageCode}`
- optional `storage`, `resolveCustomer`, `onRefusal`, `onError`, `now`, `fetch`, and `timeouts: {claimMs: 6000, reportMs: 4000}`

**Endpoints**

| Purpose | Endpoint | Body / notes |
|---|---|---|
| Hold duration | `GET {managerUrl}/users/{appId}` | Cached once per launch. |
| Claim | `POST {reservationUrl}/claim` | `{variantId, quantity}` |
| Release | `POST {reservationUrl}/release` | Fire-and-forget. |
| Ledger | `POST {managerUrl}/cart/update` | `{updateType ADD/DECREASE/REMOVE, variantId, productId, quantity, cartId, lineItemId, userId, userMail, shop, countryCode, languageCode}`. Carries the shopper's email (PII). |

The POSTs send an `x-shopify-app-id` header. Claim and release have **no auth**, which needs a server-side review.

**Guard behaviour** (`client.ts:248-310`)
- `beforeAdd`: skips selling-plan lines, claims `quantity`, and stamps an absolute expiry in ms into the line attribute.
- `beforeIncrease`: claims the difference, but only on lines that are already stamped.
- `onLanded`: reports ADD to the ledger.
- `onReleased`: releases the units and reports REMOVE or DECREASE.

### Dependencies

- Peers: `@tiledev/sdk-shopify >=0.1.0` (no upper bound; the package only exists on npm from 0.2.5), `react >=17`, and `react-native >=0.68` (optional and vestigial).
- Type compatibility with sdk-shopify 0.4.1 is **OK**.

### Web support

**Broken, and it fails without errors.** `this.fetchImpl = options.fetch ?? fetch` is later called as a method (`client.ts:73,101`). In browsers that throws `TypeError: Illegal invocation`, and then:
- the hold duration is never read, so there is no claim;
- if a duration was cached, the claim's `catch` returns `{ok:true}` (`:185-188`), so **the line is stamped with no claim behind it**.

Two further problems:
- **A naive fix makes the preview claim real stock.** If an app "fixes" this by passing a bound `fetch`, the dashboard preview makes real claims against production inventory. There is no preview mode.
- **`localStorage` breaks the hold.** Passing `localStorage` as `storage`, which the docs claim works, throws inside a `.catch` (`:146,153`). The guard then throws, and sdk-shopify treats a throwing guard as approval, so **holds are silently off**.

### Tests and docs

- **Tests:** none. `holdStamp` is pure and `now`/`fetch` are injectable, so it would be easy to test.
- **README:** detailed, with a wire table. It contains these errors:
  - **"Fails open" is false.** Any non-2xx reply without JSON `ok` returns `UNAVAILABLE` and **blocks every add** (`client.ts:183`). Only network errors and timeouts fail open.
  - It mentions reorder/bundle/`*ById` actions that sdk-shopify does not have.
  - `react.ts:1-6` still describes a `/react` subpath.
- Legacy "TilePacket" and "host" wording.

### Quality issues

These are guard lifecycle bugs in cart-hold and sdk-shopify together.

1. **Over-release.** A `rejected` add is always released (`client.ts:293-298`). That includes pre-orders, adds made with no duration, `enabled:false`, and failed increases on unstamped lines (`ShopifyProvider.tsx:796`). The package then POSTs `/release` for units it never claimed.
2. **Claim leaks.**
   - sdk-shopify claims in `approveAdd` and then returns `reason:'limit'` without releasing (`ShopifyProvider.tsx:645-658, 691-694`).
   - If `ensureCartId()` throws, it does so outside the inner catch (`:663, 698`), so nothing is released either.
   - These units are never reported to the ledger.
3. **Attributes are dropped.**
   - `beforeIncrease` returns `{id, quantity}`, and sdk-shopify substitutes that for the caller's update (`ShopifyProvider.tsx:786`). So `updateLine(id, qty+1, attrs)` loses `attrs`.
   - An attribute-only update replaces the attribute set, which drops the hold stamp.
4. **`enabled:false` is not a kill switch.** `beforeIncrease`, `release` and `onReleased` ignore it.
5. **Other issues:**
   - Headers are inconsistent across requests.
   - No retries.
   - `useCartHold` is not reactive: nothing re-renders when a hold lapses.
   - `effectiveInventory` is dropped from the claim verdict.
   - The English copy is hardcoded and bypasses sdk-shopify's editable `setMessages`, which the Live Layer drives.

### Gaps for this app

Live selling depends on holds, and these pieces are missing:
- a `useHoldCountdown` hook plus a default "held for you 9:59" component;
- re-claim or renew for lapsed holds;
- a checkout gate;
- an "only N left" value;
- an explicit web/preview no-op;
- a default `managerUrl`, and removal of the legacy engine-`appId` dependency;
- tests, including guard tests in sdk-shopify.

---

## 6. `@tiledev/sdk-apptile-cart-sync` ("Cart Assist")

**Purpose.** Keeps one shared cart per signed-in customer across devices and the web store.
- **Up:** reports this device's cart, which becomes a customer metafield pointer.
- **Down:** adopts the cart the pointer names, after asking the server to merge the local cart into it.

### Version and build

- 0.3.0 on `main`, clean. Its history mirrors cart-hold.
- "added web deps" (`d19e9cf`) actually added `src/react.web.ts` (inert hooks) and no dependencies.
- `dist/` is gitignored.

### Public API

**Exports**
- `CartSyncClient`, `configureCartSync`, `getCartSyncClient` (module singleton), `DEFAULT_MESSAGES` (`ADOPTED`, `SPENT`)
- `toCartToken`, `toCartGid`, `toNumericCustomerId`, `isMergeable`
- `CART_SYNC_NAMESPACE "Apptile-CartAssist"`, `ACTIVE_CART_KEY "smart_cart_id"`, `CHECKED_OUT_CARTS_KEY`, `POINTER_QUERY`
- `useCartSync(options)` → `{sync}`, `useCartSyncCheckedOut(client, resolveCustomerGid)`

**Configuration.** `configureCartSync` takes:
- `config: {enabled, apiUrl, mergeApiUrl}`. There are **no defaults and no documented values**.
- `appId` (top level)
- `shop: string`
- `customerAccountRequest`
- optional `storage`, `getAccessToken`, `onError`, `fetch`, `timeoutMs: 8000`, `debug`

**Endpoints**
- `POST {apiUrl}/update` with `{cartId, customerId, customerAccessToken}`.
- `GET {apiUrl}/clear?cid=&shop=`. This changes state through a GET and never checks `ok`.
- `POST {mergeApiUrl}` with `{cartId1, cartId2, shop}`.
- The pointer is read with a **Customer Account API** GraphQL query (`customer { metafields }`) through the app's `customerAccountRequest`.

**What one run does** (`client.ts:274-334`)
1. A guest is a no-op.
2. It reads the pointer and the list of checked-out ("spent") carts.
3. A spent local cart is reset.
4. If the pointer is missing or matches the local cart, it refreshes and reports.
5. Otherwise it merges on the server (best-effort), adopts the remote cart and reports. **The remote cart wins.**

**Trigger model**
- No polling and no push. The hook re-runs when `isLoggedIn`, `ready` or `cartId` changes. The app must wire focus and foreground events itself.
- Overlapping runs share one promise.

**Interplay with cart-hold**
- It never writes lines, so it never passes through the guard.
- Adopted lines keep their hold stamps. Claims on abandoned carts are left to the manager sweep.

### Dependencies

- Same peers as cart-hold. **It imports nothing from sdk-shopify**, so the peer is unnecessary.
- It fits sdk-shopify 0.4.1 structurally (`useCart().adopt/refresh/reset`, `useShopify().ready`), with two exceptions:
  - The README uses `useAccount()`/`isLoggedIn`, which don't exist. The real names are `useCustomer().loggedIn`.
  - **sdk-shopify has no Customer Account API client, so the down direction cannot work with sdk-shopify sessions.** Only the up direction works, using the classic token.

### Web support

- The hooks are an intentional no-op (`react.web.ts`). That is good: a preview can't move a real customer's pointer.
- **The client is broken in browsers** because of the same unbound-`fetch` bug (`client.ts:56,78`), which contradicts README:140.

### Tests and docs

- **Tests:** none.
- **README errors:**
  - "Every step degrades to keep the local cart" is false. The run adopts the remote cart even when the merge fails (`client.ts:317-322`). **Fixed in 0.6 (2026-10-05):** the merge answer is checked, a failure falls back to copying the lines, and if nothing lands the local cart is kept.
  - The `useAccount` names are wrong.
  - It does not say that `markCheckedOut` must run **before** sdk-shopify's `reportOrderPlaced()`. That call resets the cart, and the id is lost.

### Quality issues

- If `adopt` returns null (a dead pointer), the run returns without reporting, so the pointer stays stale forever (`:323-326`).
- `lastReported` is set before the request, so a failed report is never retried (`:251-256`).
- A newer trigger that arrives mid-run gets the old promise.
- The merge request has no app-id header, and its result is ignored.
- Two id conventions: the sync resolver returns a numeric id asynchronously, while the checkout hook uses a synchronous GID resolver.
- The feature has four names: "Cart Sync", "Cart Assist", `cartAssist:spent:v1` and `Apptile-CartAssist`.

### Gaps for this app

- A Customer Account API transport, which has to come from sdk-shopify.
- Realtime updates. A host who edits the cart during a show isn't seen until focus.
- Fixes for the adopt and merge failure paths.
- Documented default URLs.
- A default announcement toast.

---

## 7. `@tiledev/sdk-analytics-core`

**Purpose.** A dependency-free contract with no runtime:
- the `AnalyticsAdapter` interface
- the `DefaultEvents` catalogue
- a typed event-properties map
- device and event wire types

### Version and build

- 0.2.1 on `main`, 4 commits by HIRA (2026-08-31).
- `dist/` is committed, and so is **`node_modules/`: 245 files, about 25 MB**. There is no `.gitignore` (`ef26831`).
- It is the only one of these four packages with a `prepublishOnly` guard.
- The build is CJS, but the `module` field points at it anyway.

### Public API

**`AnalyticsAdapter`** (`types.ts:110-127`)
- `name`
- Optional methods: `init?()`, `identify?(userId, traits?)`, `track?(event, props?)`, `screen?(name, props?)`, `reset?()`, `setUserProperties?(props)`, `logError?(error, ctx?)`
- Every method returns `void`.

**`DefaultEvents`** (`events.ts:19-68`), 31 events:

| Group | Events |
|---|---|
| Lifecycle | `apptile_first_open`, `apptile_app_open` |
| Browsing | `pageView`, `search`, `productView`, `selectProduct`, `collectionView` |
| Wishlist | `addToWishlist`, `removeFromWishlist` |
| Cart and checkout | `addToCart`, `removeFromCart`, `updateCart`, `viewCart`, `initiateCheckout`, `checkout`, `itemCheckedOut`, `purchase`, `itemPurchased` |
| Auth | `login`, `signup`, `logout`, `customerLogIn`, `customerRegistered`, `customerLogout`, `login_initiated`, `otp_requested`, `otp_verified`, `signup_success`, `login_success` |
| Other | `banner_click`, `back-in-stock-subscription` |

**Typed layer** (`eventProps.ts`)
- `CommonEventProps`, `ProductEventProps`, `LineItemEventProps`, `CartTotalsEventProps`, `AuthMethod`
- `TrackedEventProps`: typed props for **12** of the 31 events
- `TrackedEventName`, `EventPropsFor<E>`
- `trackProps(event, props)` and `toItem(p)`

**Wire types**
- `AnalyticsEvent`, `AnalyticsContext` (app, device, locale, network, os, `apptilePlatform`, screen)
- `CampaignParams`, `AnalyticsInitContext`
- `AnalyticsEventTypes = ['page', 'track']`

### Dependencies, web and tests

- **Dependencies:** none.
- **Web:** pure types, so it works everywhere.
- **Tests:** none.

### Docs

- The README never mentions the typed layer.
- It shows `@tiledev/sdk-analytics-firebase` and `@tiledev/sdk-analytics-segment`, **neither of which exists on npm**.
- It points at app-internal `@/core/services/analytics`.
- "TilePacket" and "the theme's AnalyticsService" appear throughout (`package.json:4`, `index.ts:2,6`, `types.ts:106,113`, `events.ts:16`).

### Quality issues

- `AnalyticsInitContext` is documented as "handed to `adapter.init`", but `init?()` takes no parameters (`types.ts:86-94` vs `:114`).
- The methods are typed `void` while real adapters are `async`. The documented wrapper uses a synchronous `try/catch`, which cannot catch a rejected promise, so failures become unhandled rejections.
- Event names are inconsistent:
  - four styles: camelCase, snake_case, kebab-case and `apptile_`-prefixed;
  - near-duplicates: login/customerLogIn/login_success, and checkout/initiateCheckout;
  - 19 of the 31 events have no typed props.
- `productId` is "id / SKU", which is ambiguous.

### Gaps for this app

- **No analytics runtime.** There is no dispatcher, registry, provider, `useAnalytics`, consent/ATT gate or preview gate. This logic lives in each app, which breaks the rule that critical logic lives in SDKs.
- **No bridge from sdk-shopify `onEvent`.** Every tile has to call `track` by hand.
- **No live-commerce events:** stream join, product pin, bid, win, poll vote, replay, cart hold.

---

## 8. `@tiledev/sdk-analytics-apptile`

**Purpose.** A single `AnalyticsAdapter` (`name: 'apptile'`) that combines two destinations:
- **Segment**, on native only;
- **Apptile's events-api**, on native and web.

### Version and build

- 0.4.2 on `main`. **Git has only 2 commits**, so the history of 0.1.0–0.4.0 is not in this repo.
  - 0.4.2 only bumped the core peer from `^0.1.0` to `^0.2.1`.
- `dist/` is gitignored, so it resolves only from npm. There is no `prepublishOnly`.

### Public API

**Exports**
- `createApptileAnalyticsAdapter(options)`
- `transformers`, `sendApptileNotificationEvent`
- `DEFAULT_ANALYTICS_URL`, `DEFAULT_EVENTS_URL`
- types: `ApptileAnalyticsOptions`, `ApptileNotificationConfig`, `SegmentClient`

**Options**
- Segment: `writeKey?` (leave it out to disable Segment), `trackAppLifecycleEvents`, `debug`, `flushAt`, `flushInterval`.
- Backend: `enableNotificationAnalytics` (default true), `appId`, `analyticsUrl`, `eventsUrl`, `oneSignalAppId`, `getOneSignalUserId`, `deviceId` / `getDeviceId`.

**How each call is routed**
- `track` sends a fire-and-forget POST to `https://events-api.apptile.io/analytics` with body `{eventType, ...props}`.
  - When the app id and both OneSignal ids are present, it also POSTs `/event`.
  - It then calls Segment `track`, passing the props through `transformers[event]`. Only `login` and `signup` have a transformer.
- `screen` goes to both the backend and Segment.
- `identify`, `setUserProperties` and `reset` go to Segment only.
- `logError` is not implemented.

### Dependencies

- Peers: `@segment/analytics-react-native >=2.0.0`, **not optional**, and `@tiledev/sdk-analytics-core ^0.2.1`.
- **Segment brings in `@segment/sovran-react-native` and `react-native-get-random-values` as native modules, even when no `writeKey` is set.** The README doesn't mention this.

### Web support

- Segment is a real no-op, through a `.native.ts` split.
- The events-api leg is real on web. **The dashboard preview therefore POSTs preview events to production events-api** unless the app sets `enableNotificationAnalytics:false`.
- `console.error` fires **on every event** when the ids are missing, which is always the case on web (`notification.ts:63-68`).

### Tests and docs

- **Tests:** none.
- **Docs:** the README points at `@tiledev/sdk-analytics-onesignal`, which doesn't exist. The real package, `sdk-tile-notification`, exposes `getSubscriptionId()`, and that currently returns the OneSignal **user** id (§9).
- The docs disagree on whether the Segment peer is required (README:18) or optional (`client.native.ts:5`).
- Legacy wording.

### Quality issues

- `require('@segment/analytics-react-native')` inside `init` still resolves at bundle time in Metro, so the package is required.
- A failure in `createClient` is swallowed silently (`client.native.ts:29-31`).
- The Segment client is a module singleton.
- `postJson` never checks `response.ok`, and has no timeout, retry or offline queue.
- The backend payload has no `appId`, `userId`, timestamp or event id, and the core `AnalyticsEvent` wire type goes unused.
- Screen names and event names share one namespace.
- `transformers` read `userId` and key on `login`/`signup`, while core's typed auth events use `customerId`, `customerLogIn` and `customerRegistered`.
- 2 `any`.

### Gaps for this app

- A preview/web gate.
- An offline queue, so the burst at the end of a live show isn't lost.
- Segment on web, if wanted.
- An automatic bridge from sdk-shopify and live-selling events.
- A OneSignal id resolver provided by `sdk-tile-notification`.

---

## 9. `@tiledev/sdk-tile-notification`

**Purpose.** OneSignal (`react-native-onesignal` v5) push for Tile apps. It maps commerce events to OneSignal tags and outcomes for the dashboard's audience automations. It is real on iOS and Android and a no-op on web.

### Version and build

- 0.1.0 on `main`, 5 commits (2026-08-04).
- **HEAD changed the peer to `^5.5.3` without a version bump.** npm 0.1.0 still has `>=5.0.0 <6.0.0`, and the lockfile is out of sync.
- The superseded packages `@tiledev/onesignal@0.1.0` and `sdk-tile-notification@0.1.0` are live and not deprecated.
- `dist/` is gitignored, and `prepublishOnly` runs build then test. `exports`: `.`, `./types`, `./eventMap`.

### Public API

**Singleton `onesignal`** (`types.ts:144-176`)
- `init(config)` (async, idempotent)
- `trackEvent(name, data?)`, `identify(identity)`, `clearIdentity()`
- `getPermissionStatus()` → `'granted' | 'denied' | 'undetermined'`
- `getSubscriptionId()`, `isReady()`, `isNoop`

**`OneSignalConfig`**
- `appId`, which is fetched at runtime from `/api/runtime/onesignal-app-id?appId=` according to the docs
- `reOptInPeriodDays` (default 0)
- `onDeeplink(url)`, `storage`, `logger`, `logLevel`

**Permission prompt**
- Automatic inside `init()`, using `requestPermission(true)`.
- **There is no public method to prompt later.**

**Tags** (`eventMap.ts:81-137`). The event union is **closed**, and there is no generic `setTag`.

| Event | What it does |
|---|---|
| `updateCartQuantity` | Sets `cart_update` to epoch seconds |
| `purchase` | Records the `Purchase` outcome and clears the cart tag |
| `login` / `signup` | Calls `OneSignal.login(customerId ?? email)` and tags `first_name` / `last_name` |
| `logout` | Calls `logout()` |
| `pageView` | Sets `store`, but only when `pageId === 'Home'` |

**Deep links.** `click` calls `onDeeplink(launchURL)`, and `additionalData` is ignored.

**Expo config plugin.** The package **ships none**. The dashboard's codegen writes `onesignal-expo-plugin` with `mode: "development"` into `app.json`, adds the dependencies, and generates `TileNotificationProvider.tsx` in the app (ARCHITECTURE.md:264-282).

### Dependencies

- `react-native-onesignal ^5.5.3`, an optional peer that is lazily `require`d.

### Web support

A **real no-op**, using a `provider.native.ts` / `provider.ts` split. `scripts/verify.js` checks that nothing reachable on web imports `react-native-onesignal`.

### Tests

`verify.js` checks the web import closure and the effects in the event map. The native provider itself is untested.

### Docs

- The README is good, `docs/ARCHITECTURE.md` is long, and the TSDoc is strict.
- Errors in the docs:
  - They say that without the SDK "every call is a no-op", but `init()` throws.
  - They describe `getSubscriptionId` as returning the subscription id.
  - They say it is "not published yet".
- "TilePacket" appears throughout.

### Quality issues

- **Wrong id.** `getSubscriptionId()` returns `User.getOnesignalId()`, the *user* id (`provider.native.ts:280-288`, confirmed). The dashboard's test send needs the push *subscription* id.
- **Settings prompt on every boot.** `requestPermission(true)` with `reOptInPeriodDays: 0` shows a "go to Settings" dialog on every boot for users who denied permission.
- **Destructuring breaks methods.** `this` inside `trackEvent` breaks when the method is destructured (`:235-236`).
- **Tags written before login are lost.** Tags set before `login()`, such as `cart_update`, are dropped when OneSignal v5 switches to an existing external id.
- **Wrong log level.** `verbose` maps to Debug.
- **Launch-URL suppression isn't set.** OneSignal may also open the URL in a browser.
- **Email as external id.** Using the email as the external id is PII, and it splits one person into two OneSignal users.
- **Home-only store tag.** `pageId === 'Home'` is hardcoded.
- **Deep links race startup.** There is no cold-start buffering, so a tap can arrive before the navigator is ready.

### Gaps for this app

- A generic `setTags` / `removeTags` API. If an app passes `shopifyCustomerId` as a tag, the SDK silently drops it (`eventMap.ts:95-104`).
- Live-selling events and tags: `live_reminder:<showId>`, `follows_host`, live-start pushes.
- A deferred or soft permission prompt.
- A foreground-display handler, to suppress a push while the viewer is already in the room.
- Router-aware deep links. The generated provider currently calls `Linking.openURL`, which opens the link externally.
- An in-app notification centre.
- An `sdk-analytics-core` adapter.
- A shipped config plugin, instead of per-app codegen.

---

## 10. `@tiledev/tile-fonts`

**Purpose.** Registers the font files that Live Layer `brand.fonts` lists, at runtime, through `expo-font`. It maps typography slots to the registered family names and ships no font data.

### Version and build

- 0.1.2 on `main`, 5 commits. npm matches the repo.
- `dist/` is gitignored and `prepublishOnly` only builds. There is no `noEmitOnError`.
- **The lockfile is out of sync** (expo-font), so `npm ci` fails.
- MIT.

### Public API

- `useBrandFonts(brand)` → `{ready: string[], resolve(family, weight) => string | null}`
- `ensureFonts(specs)` never rejects.
- `isFontReady(key)`
- `fontKey(family, weight)` → e.g. `PlayfairDisplay-700`
- `fontSpecsFromBrand`, `resolveBrandFontFamily` (snaps to the nearest weight)
- Types: `FontSpec`, `BrandFonts`, `UseBrandFonts`
- Subpath `./brand`

There is no config and no init; the Live Layer data is passed in. The registration key has to match the editor's `catalogFontKey`, a cross-repo contract with no test.

### Dependencies, web and tests

- **Peers:** `expo-font >=14`, `react >=18`, `react-native >=0.73`. `react-native` is declared but never imported.
- **Web:** real, through expo-font's `@font-face` loader. There is no `font-display` control.
- **Tests:** none.

### Docs

- The README is candid and useful: the Android italic trap, no WOFF2 on Android, why the family name is the key.
- **Its snippet contradicts its own warning.** It never drops `fontStyle`, which it says is mandatory (`README.md:31` vs `:38`).
- The snippet uses `useLiveLayer` and `BRAND_CATS` without saying where they come from.
- The "Local development" section describes the legacy Snack-era preview.

### Quality issues

- `resolve` accepts only a numeric weight, while RN styles commonly use string weights (`'700'`, `'bold'`). Those silently fall back to 400 (`brand.ts:97`), a trap for `TTypography`.
- `ready` starts as `[]`, so the fallback font flashes on every mount.
- A failing URL is retried on every change of the `brand` object's identity, logged with `console.warn`, and has no backoff or error state.
- Any URL is accepted, with no allowlist.

### Gaps for this app

- A **typography-token layer**: a `TTypography` value becomes an RN style with the family resolved, including `$ref` token references.
- `fontStyle` / italic support.
- A provider with a "fonts ready" signal to gate the splash screen.
- Support for fonts bundled with `require()`.
- Load-failure reporting.

---

## 11. `@tiledev/tile-debug` (repo `tile-debug-overlay`)

**Purpose.** Two on-device debug components that take no props:
- `<TileDebug/>`: binary, OTA and Live Layer state behind floating buttons;
- `<TileUpdateModal/>`: a code-push progress and restart prompt.

### Version and build

- 0.2.0 on `main`. The repo and package names differ.
- `dist/` is committed and byte-identical to npm.
- There is no `exports` field. UNLICENSED, with no LICENSE file.
- `src/index.tsx` is 381 lines.

### Public API and data sources

- `TileDebug()` and `TileUpdateModal()`. Neither takes props, and no types are exported.

**Where the data comes from**
- The OTA SDK: **`@apptile/tile-push-react-native`** (`TilePush`, `TilePushDebug`, `useTilePushUpdate`; `src/index.tsx:48`, confirmed). This is the legacy package, and **it is incompatible with `@tiledev/tile-updater`**, which renamed these to `TileUpdater`, `useTileUpdaterUpdate` and `TileUpdaterDebug`.
- The Live Layer:
  - `Constants.expoConfig.extra.tile.{liveLayerEnv, liveLayerEndpoint, liveLayerAppId}`;
  - AsyncStorage keys `liveLayer.manifest.<appId>.<env>` and `liveLayer.blobs.<appId>.<env>`. **No provider we found writes these keys**, so it would always show "nothing cached".
- The panel also dumps `extra.tile` raw.

**Actions:** re-read the cache, open the OTA network log, reload JS.

`TileUpdateModal` shows the download percentage, then **Restart now** / **Later**. The copy and theme are hardcoded, and it has no callbacks or mandatory mode.

### Dependencies

- Peers: `@apptile/tile-push-react-native >=0.2.0` (required), `@react-native-async-storage/async-storage` (optional), `expo-constants`, `react >=18`, `react-native >=0.70`.
- It was built against RN 0.86 and expo-constants 57.

### Web, tests and docs

- **Web:** it renders stub values. **The buttons appear in the dashboard preview** unless the app gates them.
- **Tests:** none.
- **Docs:** the README is short. It says "two floating buttons", but `TilePushDebug` adds a third "HU" button.

### Quality issues

- **No production gating: there is no `__DEV__` or flag check anywhere.** Any shopper can see the `extra.tile` dump and use "Reload JS". `TilePushDebug` is mounted without `readOnly` or `redact`, so cohort, reload and crash-history actions are open.
- The update modal pops over live streams in production. Its dismissal is keyed by stage, not by bundle, so a second update in the same session never prompts.
- Positions are hardcoded (`bottom: 96/148`, `zIndex 9999`) with no safe-area handling, so they clash with the tab bar, the live controls and PiP.
- It makes synchronous native calls on every render and parses the whole blob cache just to count it.

### Gaps for this app

- A port to `@tiledev/tile-updater`.
- A `visible` / `enabled` prop, with a hidden trigger (long-press, shake or deep link) that only works in non-store builds.
- The **dev/prod environment switch**, which `00-platform-context.md` assigns to tile-debug.
- A category-taxonomy switcher, a live key/value inspector, and manifest re-fetch with the last-poll status.
- Push, analytics and live ids: the OneSignal subscription id, Segment's `anonymousId` and the Zego room.
- Configurable position.

---

## 12. `tile-cli` repo and `@tiledev/tile-cli`

**The cloned repo is not the CLI the platform describes.** There are two separate codebases:

| | `tiledev/tile-cli` repo (cloned) | `@tiledev/tile-cli` on npm (the real Tile CLI) |
|---|---|---|
| name / version | unscoped `tile-cli@2.0.0` (on npm as `tile-cli@2.0.0`, "Apptile command line utility", repo URL `AptileIo/tile-cli`) | `@tiledev/tile-cli@0.2.0-beta.3` (2026-09-23), installed globally on this machine (`~/.nvm/.../bin/tile`) |
| last change | `f905356` "tile cli v2", 2026-06-05 | 3 betas, Sept 2026 |
| backend | `https://api.apptile.io` only, hardcoded (`source/constants.ts:1,16`) | `https://demo.tile.dev` by default; `TILE_API_URL` or `tile config use local\|demo\|<url>` override it |
| source | here | **not available.** It is built from a monorepo (`@tile/core: workspace:*`, `tile-packet-sdk: file:../../../tile-packet-sdk` in devDeps). `sdk-tile-notification/docs/ARCHITECTURE.md:22` calls it `tile-cli-v2`. |
| license | MIT (declared; no LICENSE file) | `UNLICENSED` |

### A. Cloned repo `tile-cli@2.0.0` (legacy Apptile CLI)

- **Stack:** commander 12 + @inquirer/prompts + ora + chalk. `tsc`-only build to ESM; there is no `dist/` in the repo.
- **Node version:** `engines.node ">=16"` is wrong. `open@11` needs Node ≥20.
- **Commands.** These 6 are the whole surface:

| Command | Flags | Does | Touches |
|---|---|---|---|
| `tile login` | none | Google OAuth through a localhost:3333 callback, which yields an `apptileplatformuser` cookie stored in `~/.tile/state.json` | auth |
| `tile logout` | none | clears the state file | auth |
| `tile clone <appId>` | none | clone-permission check, then git-clones the app repo or `apptile-seed`, then `npm install` | source |
| `tile create` | none (interactive only) | scaffolds an Apptile **plugin** (`remoteCode/plugins/<name>/` with `metadata.json {name, editableFilePath, entry}`) or a **navigator** | legacy "tiles" |
| `tile run web` | none | webpack watch plus an Express plugin server on :3100 for the Apptile dashboard | local dev |
| `tile push` | none (1 prompt + 3 confirms) | builds web + iOS + Android bundles, uploads them to `/api/v2/app/:id/upload`, makes them live immediately (`PUT …/deploy/:bundleId`), then `git add -A`, commit and push | **OTA (Apptile's own, not hot-updater)** |
| `tile connect --platform github` | `--platform` | GitHub device flow, creates a private repo, **deletes `.git`** with no confirmation | git |

- **Live Layer, native builds, hot-updater:** none. **meta.json / tile.json:** none. **Tile publish:** none. The v1.9 `marketplace publish` was deleted in v2 (see `git show 0d4e5f7:source/commands/marketplace.tsx`).
- **Agent-friendliness:** poor.
  - No `--json`, `--yes` or non-interactive mode.
  - Cancelled prompts exit **0**.
  - Errors are coloured prose on stdout.
  - Login needs a browser.
- **Security:**
  - A **hardcoded shared build-system token** is shipped in the package and in git history (`source/constants.ts:18-19`, sent as `x-api-token` by `fetchBuildConfig.ts:5-11`). **Rotate it.**
  - GitHub tokens are embedded in git remote URLs (`gitClone.ts:11-23`, `gitOps.ts:75-77`), so they persist in `.git/config`.
  - TLS verification is disabled for `*.local` hosts (`lib/api.ts:6`).
  - Production web bundles are built with `mode: 'development'` (`webpackConfig.ts:60`).
- **Tests / docs:** none, and there is no README.
- **Verdict:** for this app, the repo is dead code. Archive it, or rename it so nobody confuses it with `@tiledev/tile-cli`.

### B. Published `@tiledev/tile-cli@0.2.0-beta.3` (what this app should use)

Inspected through `tile --help`, `tile <group> --help` and `tile guide` on the installed binary; no network calls or login were made. It is commander-based.

- **Global flags:** `--json` ("stdout = pure JSON, hints → stderr"), `--app <appId>`, `-v`.
- **Exit codes:** documented and stable. `ExitCode = {OK:0, ERROR:1, USAGE:2, AUTH:3, NOT_FOUND:4, CONFLICT:5, NETWORK:6, UNSUPPORTED:7}`. Errors are a typed `TileError(msg, code, hint)`.
- **Auth:** `tile login` (email + password), or `TILE_TOKEN`. The token lives in `~/.config/tile/credentials.json` (0600).
- **App resolution:** `--app`, then `tile.json`, then `TILE_APP`, then `tile use`.
- **Environment resolution:** `--env`, then `tile.json`, then `TILE_ENV`, then global config.
- **Other state:** `~/.config/tile/config.json` and `~/.config/tile/projects.json`.
- **`tile.json` format** (per repo; written by `tile init`): `{ "appId": "...", "name": "...", "env": "..." }`. That is only identity. It carries no tile metadata.

| Group | Subcommands | Touches |
|---|---|---|
| auth | `login [email]`, `register`, `logout`, `whoami` | auth |
| apps | `app create/list/get/delete [--remote]`, `use <appId>`, `projects\|ls`, `where\|path`, `unlink`, `status`, `code` | apps |
| source | `init [--name --dir --blueprint --bare --ota --no-harness]`, `blueprints`, `pull`, `save [-m --branch --checkpoint --force -y -i]`, `saves`, `show`, `diff`, `revert`, `restore\|promote`, `travel`, `checkpoint(s)\|refs`, `merge status/resolve/abort/continue` | source (Tile's own versioned file store; `saves` are commits) |
| github | `gh status/connect/disconnect/repos/use/push/pull/drift` | source mirror |
| **live layer** (**hidden** from `tile --help`, alias `ll`) | `ll get [path]`, `ll set k=v…`, `ll rm <paths…>`, `ll publish --file\|--stdin`, `ll layers`, `ll rm-layer <category>`, `ll versions`, `ll rollback`, `ll pull --out assets/tile-live-layer.json`. All take `--app --env --category <cat/sub>`. | **Live Layer.** Backend `/api/apps/:id/live-layer/:env/{publish,layers,versions,rollback}`; public read from `https://storage.googleapis.com/tile-livelayer-configs` (GCS). |
| **OTA** | `ota deploy [-p -t -c --rollout --disabled --silent -m]`, `ota rollback <channel>`, `ota enable/disable <bundle>`, `ota bundle list/show/enable/disable/update/promote/delete`, `ota channel`, `ota fingerprint`, `ota policy show/set/disable/enable/history/rollback`, `ota preflight`, `ota whoami/provision/config/wire/doctor/info/console` | **OTA** (forwards to `tile-push`); update-gate endpoints `/api/update-gate/v1/:id…` |
| **native builds** | `build create/list/status/logs -f/cancel/rerun/download/qr/submit/submissions/test/tests/devices/store-check/eas-config`, `build credentials set-android-keystore/set-ios-key/…`, `build env`, `build versioning` | **builds** (cloud runners) |
| web | `web deploy/status/list/logs/cancel` | web build |
| preview / agent loop | `dev`, `preview [--mobile]`, `qr`, `screens`, `screen <name>`, `shot`, `find`, `inspect`, `tap`, `logs`, `verify [--wait --gate --mark --session-start]`, `check`, `harness init/status/uninstall` (writes `.claude/skills/tile-harness/SKILL.md` + hooks), `wizard`, `guide` | agent tooling |
| tests | `test [--local --remote --lint --flows]`, `test run/status/list/cancel` | Maestro |
| other | `integrations connect/list/resolve/disconnect` (supabase, shopify, custom; `resolve` prints secrets), `assets upload/list/delete`, `config get/set/unset/use` | — |

- **Tile publish:** **none.** None of `tile tile …`, `tile publish` or `tile tiles` exist. No endpoint in the bundle mentions tiles (we extracted every `/api/...` string). **`meta.json`:** never referenced. **`live-layer.schema.json`:** never referenced. So the whole tile lifecycle (create, validate, thumbnail, publish, list, pull into app) has no CLI surface. That matches Layers.md: "publishing tile is a manual process right now, it lives in db".
- **Agent-friendliness:** good, and much better than the repo.
  - `--json` everywhere; documented exit codes; `tile guide`; "Next:" hints.
  - `-y` on destructive commands, with a refusal to proceed without it (for example `rm-android-keystore`).
  - `TILE_TOKEN`, `TILE_APP`, `TILE_ENV`, `TILE_API_URL` env vars.
  - A `harness` that installs a Claude skill and verify hooks.
  - Gaps:
    - `live-layer` is hidden from `--help` and missing from `tile guide`, although the README advertises it.
    - `integrations connect` prompts for credentials and has no flag form.
    - `ll set` "auto-infers types", so there is no schema validation against `live-layer.schema.json`.
    - There is no `ll diff`, and `ll publish` replaces the whole category without a dry run.
    - `--env` values are free text ("preview/dev/prod"), with no enum.
    - It has no README beyond 50 lines, and its `AGENTS.md` / `SKILL.md` are referenced but not shipped in the tarball.
- **Tests:** none visible.

### Gaps for this app
1. `tile tile create|validate|publish|pull` built on a documented `meta.json` schema (props → `@tiledev/types` → schema entries, thumbnail, category, description, dependencies, screens), with **no human in the loop needed for publish**.
2. `tile ll validate --schema live-layer.schema.json` and `tile ll diff`, plus a `--dry-run` on `publish`/`set`.
3. Un-hide `live-layer` and document it in `guide`.
4. A single "release" command that publishes OTA and the Live Layer together and records the bundle id in the Live Layer version (Layers.md: they are published in parallel with no binding).
5. Align the default hosts: the CLI defaults to `demo.tile.dev`, while tile-updater defaults to `ota.tile.dev`.

---

## 13. `@tiledev/types` (npm only, no repo)

- **Purpose:** type-only aliases a tile author uses to mark props as Live-Layer-editable. The platform's auto-wire step (`autoWireLiveLayer.ts`, `T_TYPE_MAP`) reads the type identifier at the declaration site and emits a `live-layer.schema.json` field plus a `useLiveLayer` binding.
- **Version:** `0.1.0` (published 2026-09-18). No repo was found. The source is byte-identical to `@apptile/types@0.2.0` (checked with a diff), so the rename also moved the version backwards, from 0.2.0 to 0.1.0.
- **Shape:** 3 files (`README.md`, `package.json`, `src/index.ts`, 161 lines). It ships raw `.ts` (`main`/`types`/`exports` → `./src/index.ts`) with no build. There is no LICENSE file, though `license: MIT` is declared.
- **Docs issues:**
  - The README and the file header still say `@apptile/types` and "TilePacket editor", and the README's install line is `npm install @apptile/types`.
  - Every alias in the README links to `docs/T*.md`, and none of those files ship (`files: ["src"]`). All 25 links are broken.
  - The README points at `autoWireLiveLayer.ts`, `api/liveLayer.ts`, `FieldRow.tsx` and `runFilesAstSync.ts`, which are in the platform repo and not visible to consumers.
- **Web:** type-only, so no runtime.
- **Tests:** none. **Agent docs:** none.

### Every T* alias and the Live Layer control it maps to

"Schema `type`" is the field `type` string the auto-wire writes. The **observed** values come from counting field types across `themes/velvet-petal/live-layer.schema.json` (1,134 fields) and `amore-ui-kit/live-layer.schema.json`. The rest are **inferred**: `T_TYPE_MAP` is not published, so we could not check it.

| Alias | Runtime value | LL control (per README) | Schema `type` | Seen in schemas? |
|---|---|---|---|---|
| `TText` | `string` | single-line text input | `text` | yes (most common) |
| `TTextArea` | `string` | multi-line text | `textarea` | yes (1) |
| `TMarkdown` | `string` | markdown body editor | `markdown`? | no |
| `TNumber` | `number` | number input, "optional min/max" | `number` | yes |
| `TBoolean` | `boolean` | toggle | `boolean` | yes |
| `TColor` | `string` (`#hex`, `rgb()`, or a theme token such as `colors.primary`) | colour picker (hex **or** token) | `color` | yes |
| `TImage` | `string` asset URI | image modal / asset library | `image` | yes |
| `TUrl` | `string` absolute URL | URL input | `url` | yes (1) |
| `TDeeplink` | `string` `scheme://…` | deeplink input | `deeplink`? | no |
| `TAspectRatio` | `string` like `'16:9'` | ratio picker | `aspectRatio` | yes |
| `TShopifyCollection` | `string` collection **handle** | Shopify collection picker | `shopifyCollection` | yes. The schemas also contain a separate `collection` type (6 fields) that no alias produces, so it is a legacy or duplicate type. |
| `TFormatText<'phone'\|'email'\|'address'>` | `string & { __format?: F }` | validated text with that input mode | `text` + `format`? | no |
| `TTypography` (= `TTypographyValue`) | `{ $ref?, fontFamily?, fontWeight?, fontStyle?, fontSize?, letterSpacing?, lineHeight?, textTransform?, textDecorationLine?, overrides? }` | typography composite (family / weight / size…); `$ref` points at a theme token | `typography` | yes |
| `TList<T>` | `readonly T[]` | repeater; the item's `T*` fields become columns | `list` | yes. The observed `list` entries carry **no item shape**, e.g. `account.menu.items`. |
| `TEnum<'a'\|'b'>` | the chosen literal | dropdown; the literals become `options` | `enum` + `options` | yes |
| `TSlider` | `number` | bounded slider | `slider`? | no |
| `TAngle` | `number` (degrees) | rotation dial | `angle`? | no |
| `TDimension` (= `TDimensionValue`) | `number \| 'auto' \| string` | px / % / auto input | `dimension`? | no |
| `TSpacing` (= `TSpacingValue`) | `{ padding*, margin* }` (8 RN keys) | padding + margin block | `spacing` | yes |
| `TBorder` (= `TBorderValue`) | `{ borderWidth, borderColor, borderRadius, per-corner radii, borderStyle }` | border control | `border` | yes |
| `TShadow` (= `TShadowValue`) | `{ shadowColor, shadowOffsetX/Y, shadowOpacity, shadowRadius, elevation }` | shadow control | `shadow`? | **no**, even though velvet-petal has 144 `TShadow` usages. Either `T_TYPE_MAP` does not wire it or the schema is stale. |
| `TTransform` (= `TTransformValue`) | `{ translateX, translateY, rotate, scale }` | transform control | `transform`? | no |
| `TFlex` (= `TFlexValue`) | `{ flexDirection, justifyContent, alignItems, alignContent, flexWrap }` | flexbox control | `flex`? | no |
| `TFlexAlign` | single alignment literal | single-axis alignment picker | `flexAlign`? | no |
| `TPosition` (= `TPositionValue`) | `{ top, right, bottom, left }` (number or string) | inset control | `position`? | no |

That is 25 public aliases. The 8 `*Value` interfaces are exported alongside them. Across Amore, amore-ui-kit and velvet-petal, `TText` is used 1,424 times and `TColor` 1,273 times, while `TTextArea`, `TMarkdown`, `TDeeplink`, `TFormatText`, `TSlider`, `TAngle`, `TDimension`, `TTransform`, `TFlex`, `TFlexAlign` and `TPosition` are used **zero** times. Existing apps import from both `@tiledev/types` (135 imports) and `@apptile/types` (64 imports).

### Issues and gaps for this app
1. **Commerce pickers are missing.** There is no `TShopifyProduct`, `TShopifyProductList`, `TShopifyVariant`, `TShopifyBlog`/`TShopifyArticle`, `TShopifyMetaobject` or `TFont`/`TFontFamily`. Layers.md already agrees to add product picker, collection picker, list and font. `TShopifyCollection` returns a handle, not an id, and nothing documents that choice.
2. **Constraints cannot be declared in the type.** `TNumber` "min/max", `TSlider` bounds and step, `TList` item labels or max length, and `TImage` aspect all have no carrier in the type. The schema can only get them from somewhere else that is undocumented. A generic form (`TSlider<{min:0,max:100,step:5}>`) or a JSDoc tag convention (`/** @ll min=0 max=100 */`) is needed.
3. **Loose runtime types.** `TDimension` accepts any string (we checked that `'banana'` typechecks). `TFormatText` uses an optional phantom field while the package claims "no phantom brands". `TColor` gives no hint that it may carry a token reference (`colors.primary`) that the Live Layer provider resolves.
4. **No machine-readable manifest.** There is no JSON export of alias → schema `type` → control → options. Agents and tile-cli cannot validate a tile's props or a `meta.json` without reading platform source. Publish `T_TYPE_MAP` (or a `schema.json`) from this package.
5. **Package hygiene:** ship `docs/`, fix the name in the README and header, add a LICENSE, and bump to ≥0.2.1 so it is not "older" than `@apptile/types@0.2.0`.

---

## 14. `@tiledev/tile-updater` (npm only, no repo; public API)

- **Purpose:** the runtime OTA SDK. It is a thin multi-tenant wrapper over `@hot-updater/react-native` 0.32 and adds:
  - a tenant URL builder (`/api/check-update/v2/t/{appId}/…`)
  - client-side cohort rollout
  - a binary "update gate" (a minimum store version wall)
  - built-in overlay, banner and toast UI
  - a debug panel
  - an Expo config plugin that injects the fingerprint, channel and iOS build timestamp
- **Version and source:** `0.5.1` (2026-09-18). It is built with tsdown from a pnpm monorepo (`workspace:*`, `catalog:tools` in devDeps), and that source is not available to us.
- **What ships:**
  - `dist/` as CJS + ESM + a web build
  - `app.plugin.js`
  - a 38 KB README, which is the best README of any Tile package
  - LICENSE (MIT)
- **Peers:**
  - `@hot-updater/core ~0.32.0`, `@hot-updater/react-native ~0.32.0`
  - `react >=18`, `react-native >=0.73`
  - `expo-application`, `expo-constants` (both `*`, optional)
- **Exports** (`.` with `browser` / `react-native` / `import` / `require` conditions; also `./gate`, `./app.plugin.js`)
  - **Singleton `TileUpdater`:**
    - setup: `wrap(config)` (HOC; the main path), `init(config)` (manual, no engine)
    - checks and updates: `checkForUpdate({updateStrategy})`, `checkNow()` → `TileUpdaterCheckOutcome` (`up-to-date | downloaded | error | skipped`), `updateBundle`, `reload`
    - identity: `getBundleId`, `getMinBundleId`, `getAppVersion`, `getFingerprintHash`
    - cohort and channel: `getCohort` / `setCohort`, `getChannel`, `getDefaultChannel`, `isChannelSwitched`, `resetChannel`
    - debug panel: `openDebug`, `closeDebug`
    - `gate.{getSnapshot, refresh, openStore, subscribe}`
  - **Hooks:** `useTileUpdater()` (status, progress, update, error, currentBundleId, channel, fingerprint, lastCheckedAt, checkNow, applyNow, dismissError), `useTileUpdaterUpdate()`, `useTileUpdaterError()`, `useUpdateGate()`
  - **Components:** `TileUpdaterOverlay`, `TileUpdaterBanner`, `TileUpdaterToast`, `TileUpdaterDebug` (`fab`, `visible`, `onClose`, `readOnly`, `redact`), `UpdateGateProvider`, `UpdateGateBoundary`
  - **Gate helpers:** `createUpdateGate`, `evaluateUpdateGate`
  - **Errors:** `TileUpdaterErrorCode` (13 native codes), `describeTileUpdaterError`, `isTileUpdaterNativeError`, `extractSignatureFailure`, `isSignatureVerificationError`, `dismissTileUpdaterError`
  - **Upstream and constants:** `HotUpdater` (upstream re-export), `DEFAULT_API_URL` (`https://ota.tile.dev`)
  - **Types:** about 45 exported types
- **Config** (`TileUpdaterConfig`)
  - required: `appId`, `updateStrategy` (`'fingerprint' | 'appVersion'`)
  - network: `apiUrl`, `requestHeaders`, `requestTimeout` (30 s)
  - behaviour: `checkOnForeground`, `reloadOnForceUpdate`
  - UI: `updateUI` (`false | 'default' | 'banner' | Component | {…}`), `updateGate` (`true | false | {ui, policy, dev, …}`), `fallbackComponent`
  - callbacks: `onStatusChange`, `onCheckOutcome`, `onSuccess`, `onError`, `onProgress`, `onNotifyAppReady`
- **Web:** real no-op. `browser` points at `index.web.mjs`, where every method is inert and the hooks stay `idle`. Two problems with it:
  - **The web build is not a full mirror.** It lacks `TileUpdater.gate`, `UpdateGateProvider`, `UpdateGateBoundary`, `useUpdateGate`, `createUpdateGate`, `evaluateUpdateGate`, `describeTileUpdaterError` and `DEFAULT_API_URL`. Code that uses the gate compiles against the native types and then crashes in the web preview. We compared the export lists of `index.mjs` and `index.web.mjs`.
  - Web `.d.ts` types every component as `React.FC<any>` and every config as `any`.
- **Tests:** none shipped; none visible.
- **Docs:**
  - The README links `OTA-PROGRESS-STORM.md`, which does not ship.
  - It documents `tile ota …` and `tile init --ota` from `@tiledev/tile-cli`, which exist in the published CLI (see tile-cli below).
- **Agent docs:** none.
- **Gaps for this app:**
  - Its default `apiUrl` is `https://ota.tile.dev`, but the CLI defaults to `https://demo.tile.dev` (see cross-SDK issues).
  - Nothing ties an OTA bundle to a Live Layer version. Layers.md says both are published in parallel, with no binding.
  - `tile-debug` depends on the old `@apptile/tile-push-react-native`, not on this package.

---

## 15. `@tiledev/tile-push-cli` / `@tiledev/hot-updater` (npm only)

- **`@tiledev/hot-updater@0.32.0`:** an MIT fork or re-publish of gronxb/hot-updater (bin `hot-updater`; peers on the `@hot-updater/*` storage plugins and `@expo/fingerprint`).
- **`@tiledev/tile-push-cli@0.1.0`:** bin `tile-push`. It depends on `hot-updater: npm:@tiledev/hot-updater@0.32.0`. It provides `tilePushStorage` and `tilePushDatabase` for `tile-push.config.ts` and the fingerprint command the config plugin shells out to. `tile ota …` forwards to it.
- Its repository field points at upstream `gronxb/hot-updater`, not at a Tile repo. We did not audit it further (out of scope). It must be a project devDependency, and it must agree with `TileUpdater.wrap({updateStrategy})` and the config plugin: that is three places that have to match.

---

## (a) Cross-SDK issues

### Versions, releases and repo drift
1. **Published code with no source on `main`, or no repo at all.**
   - ui-kit 0.4.0 was published from a feature branch.
   - live-selling has two different 0.6.4s.
   - The notification SDK's HEAD peer fix is unpublished.
   - `@tiledev/tile-cli`, `types`, `tile-updater`, `tile-push-cli` and `hot-updater` have no repo we could find.
   - The `tile-cli` repo is a different product that publishes as unscoped `tile-cli`.
   - `@tiledev/types@0.1.0` equals `@apptile/types@0.2.0`.
   - Git tags are missing almost everywhere. Only sdk-shopify ≤0.1.9 and ui-kit v0.4.0 have them.
2. **Peer ranges that are wrong or unbounded.**
   - ui-kit → live-selling `<0.5`, but the SDK is at 0.6.4.
   - live-selling → native pinned to exactly `0.1.0`, but native is at 0.1.1.
   - tile-debug → `@apptile/tile-push-react-native`, a legacy package that doesn't work with tile-updater.
   - cart-hold and cart-sync → sdk-shopify `>=0.1.0`, which has no upper bound. cart-sync doesn't even import it.
   - The `react-native` peers are vestigial: declared but never imported.
   - "Optional" peers are statically imported: Zego in live-selling, Segment in analytics-apptile, and all six optional peers in the ui-kit. So they are required in practice.
3. **Dev toolchains disagree.**
   - SDK devDeps use React 18.2 and RN 0.76.
   - The apps, the ui-kit and the tile-updater peers use React 19 and RN 0.81.
   - tile-debug was built against RN 0.86 and expo-constants 57.
4. **Release contracts are ignored.** live-selling promises that a minor bump means a native change, yet 0.4, 0.5 and 0.6 were JS-only minors.

### Packaging
5. **Output is CJS-only everywhere.** Every package that has a `module` field points it at CJS. Nothing tree-shakes on web.
6. **Build hygiene is inconsistent.**
   - `dist/` is committed in analytics-core and tile-debug. analytics-core also commits `node_modules` (245 files).
   - `prepublishOnly` is missing from sdk-shopify, cart-hold, cart-sync, analytics-apptile, live-selling `main` and native.
   - Source maps point at `src/`, which is not shipped.
   - `export type *` forces consumers onto TS 5 or later.
7. **The web preview bundler resolves only package roots** (sdk-shopify `index.ts:43-46`, ui-kit `index.ts:6-13`).
   - So SDKs re-export everything from the root, the root pulls in React, and every consumer evaluates the whole ui-kit, including about 340 KB of base64 art.
   - Wildcard subpaths also skip platform extensions (live-selling).
   - **This is a platform limitation shaping every package.**

### Configuration and initialisation
8. **Eight different init styles.**

   | Style | Used by |
   |---|---|
   | `shopify.init()` or `<ShopifyProvider>` | sdk-shopify |
   | `liveSelling.configure()` or `<LiveSellingProvider>` | live-selling |
   | `onesignal.init()` | sdk-tile-notification |
   | `configureCartHold()` + `getCartHoldClient()` | cart-hold |
   | `configureCartSync()` + `getCartSyncClient()` | cart-sync |
   | Factory `createApptileAnalyticsAdapter()` | analytics-apptile |
   | Data passed in, no init (`useBrandFonts(brand)`) | tile-fonts |
   | Implicit `expo-constants` read, no props | tile-debug |
   | HOC `TileUpdater.wrap()` | tile-updater |
   | `UIKitThemeBridge` plus three `configure*()` globals | ui-kit |

9. **The same concept has different names.**
   - URLs: `apiUrl`, `managerUrl`, `reservationUrl`, `mergeApiUrl`, `analyticsUrl`, `eventsUrl` and `baseUrl`.
   - `appId` means four different things:
     - the Tile tenant (tile-updater, tile-cli);
     - the **legacy Apptile engine app id** (cart-hold, cart-sync, and the `x-shopify-app-id` header);
     - the events-api app;
     - the OneSignal app.
   - Shop: `storeDomain`, `shop: {shop,countryCode,languageCode}`, `shop: string` and `x-shopify-shop-domain`.
   - `companyId` is the live-selling tenant.
10. **Every runtime SDK is a module singleton**, and some keep caches that are never reset or keyed:
    - shop money format and country;
    - live-selling flags;
    - `resolveLiveTarget`;
    - the Segment client.

    Config changes need a remount. Nothing supports two tenants in one JS runtime, which is exactly the dashboard preview case.

### Errors, logging, timeouts
11. **There is no shared error model.**
    - Error classes vary:
      - `ShopifyError` (exported as a type only; drops `extensions.code`);
      - `LiveSellingError(status)`;
      - `TileCreditError` (with codes);
      - `TileUpdaterErrorCode` plus `describeError` (the best model);
      - the CLI's `TileError` plus exit codes.
    - Error behaviour varies:
      - thrown (`addLine`);
      - resolved as `false` (`login`);
      - silent no-op (`placeBid` without a moderator, `enterGiveaway` without a customer);
      - swallowed (`shop.load`, Segment `createClient`, cart-hold claim `catch → {ok:true}`).
12. **Logging is inconsistent.**
    - Injectable `logger` or `onError`: notification, live-selling, cart-hold, cart-sync, ui-kit `configureErrorReporter`.
    - Raw `console.*`: analytics-apptile logs on every event on web, tile-fonts, cart-sync debug.
13. **Timeouts exist only in** Tile Credit, cart-hold, cart-sync and tile-updater. **Retries exist nowhere except** tile-updater's native download. There is no 429 or backoff handling anywhere.
14. **`this` inside object-literal methods breaks destructuring** in sdk-shopify (`customer.signup`, `orderById`), notification (`trackEvent`) and live-selling (`streams.ongoing`, `guest.acceptInvite`).

### Storage and identity
15. **There are four storage interfaces:**
    - sdk-shopify `WishlistStorageAdapter`: sync or async, with `removeItem`;
    - cart-hold and cart-sync `KeyValueStorage`: Promise-only, with two copies of the same type (and passing `localStorage` breaks cart-hold);
    - live-selling: AsyncStorage-shaped, defaulting to `localStorage` and then memory;
    - notification: AsyncStorage-shaped.

    tile-debug reads AsyncStorage directly.
16. **No storage key is namespaced by shop, company or app.** Examples:
    - `shopify:cart-id:v1`, `shopify:customer-token:v1`, `tile:shopify:wishlist:v1`
    - `cartAssist:spent:v1`, `tiledev.onesignal.permissionDeniedAt`
    - live-selling `viewer`, `guest`, `poll` and `auction` keys
    - `liveLayer.manifest.<appId>.<env>`, which nothing writes

    The customer token is stored in plaintext.
17. **Customer identity comes in four forms:** a GID (analytics-core, sdk-shopify), a numeric id (cart-sync), `userId` (analytics-apptile transformers), and email as the OneSignal external id. **The Customer Account API is needed** by cart-sync's down direction and by live-selling's unpaid-wins read, **but sdk-shopify only has classic `customerAccessToken`**.

### Web and preview
18. **Four web strategies:**
    - `.native.ts` / `.ts` split (live-selling, notification, analytics-apptile, native PiP)
    - `.web.ts` (cart-sync hooks, live-selling React)
    - the `browser` export condition (tile-updater)
    - none (cart-hold, which is broken by the unbound `fetch`; ui-kit)

    The no-op flags have different names: `isNoop`, `isSupported`, `isLivePipSupported`, `isNativeVideoSupported`.
19. **No SDK has a preview mode.** The dashboard preview:
    - posts events to production events-api;
    - would make real stock claims once the cart-hold `fetch` is fixed;
    - shows empty live tiles, because there are no fixtures;
    - renders tile-debug buttons;
    - can't tell a preview from a real web user.

    tile-updater's web build is missing the gate exports.

### Naming, docs, licensing
20. **Naming is inconsistent.**
    - Package names:
      - `sdk-analytics-apptile` versus `sdk-apptile-cart-*`;
      - the `tile-debug` package lives in the `tile-debug-overlay` repo;
      - the CLI publishes as unscoped `tile-cli`;
      - `@apptile/*` names remain in the types README, the tile-debug peer and the ui-kit error string.
    - `DEFAULT_MESSAGES` is exported by three packages with different contents.
    - "Cart Sync" and "Cart Assist" are the same thing.
    - ui-kit components carry `01`/`02` suffixes, or none.
    - "Host" means both the app developer and the stream presenter.
    - "TilePacket" and "theme" appear in about 8 packages.
21. **Money and locale: there are three formatters.**
    - sdk-shopify `formatMoney(Money)`: Liquid `moneyFormat` plus 7 symbols;
    - ui-kit `utils/money` `(amount, code)`: no grouping;
    - inline in `RedeemCreditSheet01`.

    No package uses `Intl`. Copy is English-only outside sdk-shopify's alerts.
22. **Docs point at things that don't exist.**
    - Packages: `@tiledev/sdk-analytics-{firebase,segment,onesignal,klaviyo,…}`.
    - Files that aren't shipped: `@tiledev/types docs/*.md`, tile-updater `OTA-PROGRESS-STORM.md`, sdk-shopify `docs/tile-credit-integration.md`.
    - Stale subpath instructions, and internal URLs (a Cloud Run URL with a GCP project number).
    - **No package ships AGENTS.md, llms.txt or CLAUDE.md.**
23. **Licensing contradicts "open source".**
    - MIT: sdk-shopify, tile-fonts, types, tile-updater, tile-push-cli, hot-updater, and the tile-cli repo.
    - `UNLICENSED` or "Proprietary and confidential" while published publicly: ui-kit, live-selling and native, cart-hold, cart-sync, both analytics packages, notification, tile-debug, and `@tiledev/tile-cli`.
24. **Hosts and environments are not aligned.**
    - tile-updater defaults to `https://ota.tile.dev`, while the CLI defaults to `https://demo.tile.dev`.
    - `tile ll pull` reads `https://storage.googleapis.com/tile-livelayer-configs` (GCS), while the platform doc says S3 + CDN.
    - Environment names: the OTA channel is `production`, the CLI `--env` examples are `preview/dev/prod`, the Live Layer uses `dev/prod`, and tile-debug reads `extra.tile.liveLayerEnv`.
    - The legacy Apptile backends are hardcoded: `cart-hold.apptile.io`, `tile-credit.apptile.io`, `events-api.apptile.io`, and `api.apptile.io` in the legacy CLI.
25. **Tests and CI.**
    - No repo has CI.
    - Tests exist only in sdk-shopify (and `npm test` is broken there), the ui-kit (54 pure-logic evals) and notification (`verify.js`).
    - live-selling deleted its suite.
    - Nothing renders a component on react-native-web.
    - Nothing runs native code on a device.

---

## (b) Recommended SDK changes for this app (ranked)

The ranking is by how much each change blocks or de-risks this app, given the rules in `00-platform-context.md`:
- critical logic goes in versioned SDKs and the kit, as headless hooks plus default components;
- writes go through kit hooks;
- every tile renders on web;
- Live Layer values are untrusted and checked against their `T*` type;
- one `env` covers both the Live Layer and OTA;
- agents publish tiles end to end.

### P0: before the app build starts

1. **Make repo = npm, and give every package a home.**
   - Merge `live-shopify-ui-kit` `feat/auction-clock-0.3.0` (0.4.0, the bid-cap fix) and live-selling `release/0.6.4` (`prepublishOnly`).
   - Publish notification 0.1.1.
   - Import the source of `@tiledev/tile-cli`, `types`, `tile-updater`, `tile-push-cli` and `hot-updater` into `clearsight-dev` repos.
   - Archive or rename the legacy `tile-cli` repo, and rotate its embedded build token (`source/constants.ts:18-19`).
   - Add CI (typecheck, test, build, `npm pack` check), `prepublishOnly: build && test`, and git tags per release.
   - **The app pins exact versions.**
2. **Fix the version graph.**
   - ui-kit peer → `@tiledev/sdk-apptile-live-selling ^0.6`.
   - live-selling → native `~0.1.1`.
   - tile-debug → `@tiledev/tile-updater`.
   - cart-hold → `@tiledev/sdk-shopify ^0.4`; drop the peer from cart-sync.
   - Unify devDeps on React 19 / RN 0.81 (this app's stack).
   - Make optional peers truly optional with separate entry points.
3. **Add a platform-wide preview and web mode, and fix the known web breakages.**
   - One shared signal (for example `@tiledev/runtime` `isTilePreview()`, set by the preview host) that every SDK honours:
     - analytics: no production POSTs;
     - cart-hold: no claims;
     - live-selling: fixture sessions;
     - notification: no-op;
     - tile-debug: hidden.
   - Bind `fetch` in cart-hold and cart-sync (`client.ts:73` / `:56`).
   - Give tile-updater's web build the gate exports.
   - Give the ui-kit `SignInSheet01` a web fallback.
   - Decide on the preview bundler. Either make it resolve subpaths and platform extensions, so packages can ship lean subpaths, or write "root entry only" into the SDK conventions and design for it.
4. **Harden sdk-shopify, the base of every commerce tile.**
   - Configurable API version, defaulting to a currently supported one (not `2024-10`).
   - A runtime `ShopifyError` that keeps `code`, `status` and `retryable`.
   - Timeouts and `AbortSignal`, plus THROTTLED/429 backoff.
   - Fix `npm test`, and add GraphQL codegen or schema validation.
   - Fix the bugs:
     - the wishlist refresh race;
     - stale-closure cart logic: use a single `ensureCartId` promise and ref-based state;
     - the `loading` counter;
     - `redeemAndApplyToCart` wiping buyer identity;
     - `useTileCredit` user switch;
     - the `language` enum;
     - `reportOrderPlaced` putting data on `event.error`;
     - signup emitting `loginFailed`.
   - Fix the **guard lifecycle** together with cart-hold:
     - release on `limit` and on `ensureCartId` failure;
     - keep caller attributes on increase;
     - never release unclaimed units;
     - notify on reset and adopt.
   - Namespace storage keys by shop, and add a secure-store option for the customer token.
5. **Fix live-selling reliability** before any live screen is built.
   - Handle every entry in batched Zego messages.
   - Add a join retry, and un-wedge the engine (`joinNow` / `leaveNow`).
   - Renew the Zego token (`roomTokenWillExpire`).
   - Add fetch timeouts.
   - Read the `identity` and `commerce` adapters through refs.
   - Detach every listener.
   - Get a **winner user id** into `BID_WINNER_ANNOUNCEMENT` and giveaway results. This needs a backend change.
   - Restore the deleted test suite.
   - Run PiP on iOS and Android devices.

### P1: the headless layer this app's screens need

6. **sdk-shopify headless hooks.** These replace logic now scattered through the ui-kit:
   - `useProduct(handle)`, `useVariantSelection` (moved from the kit; swatches, availability, more than 100 variants), `useSellingPlans`.
   - `usePrice`, plus **one `Intl`-aware `formatMoney` that every package uses**. Delete the kit's version.
   - `useCart`, extended with attributes, gift cards, single discount add/remove, `warnings`, `discountAllocations`, per-line pending state and optimistic updates.
   - `useCheckout` handoff: WebView or Checkout Sheet Kit on native, a new tab on web, order detection, buyer-identity sync on login and logout.
   - `useSearch` with predictive search, `useCollections`, `useOrders` / `useOrder`.
   - `useMetafields` / `useMetaobject` (salvage the sparkl branch), `useMenu` / `usePage` / `usePolicies`.
   - Split the single context, or move to an external store with selectors, so wishlist grids stop re-rendering on cart changes.
7. **Customer Account API support in sdk-shopify.** First confirm whether the store uses classic or new customer accounts. This unblocks cart-sync's down direction and live-selling's `customerAccountRequest` (unpaid auction wins).
8. **Granular live-selling hooks and fixtures.**
   - `useLiveComments` (virtualisation-friendly), `useAuctionRound`, `useCustomBid`, `useGiveaway`, `useLiveProducts`, `useLivePoll`, each with selectors, so small tiles don't re-render at 5 Hz.
   - The bid-cap, increment, round-reset and outbid rules move from the kit into `useCustomBid` / `useAuctionBid` (03f).
   - Fixture data for the dashboard preview.
   - Document `autoPip` and the Android full-bleed PiP contract.
9. **Re-architect the ui-kit into "production-grade" default components on top of those hooks.**
   - A typed token contract, shared with the app's theme provider: `muted`, `surface`, `success`, `danger`, `live` and `bid` colours; spacing, radius, type scale and motion; typed `getThemeValue`.
   - Export `*Props` from the root. Ship ESM. Load art lazily or from a CDN.
   - Remove the merchant residue.
   - Accessibility: no nested pressables, `accessibilityViewIsModal`, reduce-motion support, live regions for countdowns and comments.
   - Per-component `meta.json`, preview props and a thumbnail.
   - RN-web render tests.
   - Fix the bugs listed in 03b–03f.
10. **Build an analytics runtime.**
    - An `AnalyticsProvider` / `useAnalytics` / registry that is async-safe (it catches rejected promises) and has a consent gate, a preview gate and an offline queue.
    - **Auto-bridge** sdk-shopify `onEvent` and live-selling `LiveEvent` into `DefaultEvents`.
    - Add live-commerce events: stream join, product pin, bid, win, poll vote, replay, hold.
    - Normalise event names to one style, with typed props for every event.
    - Fix `init(ctx)`.
    - Fix analytics-apptile:
      - check `response.ok`;
      - add timeouts;
      - key the transformers to the typed events;
      - implement `logError`;
      - stop logging `console.error` on every event.
    - Remove the references to adapter packages that don't exist.
11. **Release `@tiledev/types` 0.2.**
    - **Runtime validators or parsers per alias** (`parseTColor`, `isTSpacing`, …). The rule "LL values are untrusted and checked against their `T*` type" needs them.
    - A published JSON map from alias to schema `type`, control and options.
    - Commerce pickers: `TShopifyProduct`, `TShopifyProductList`, `TShopifyVariant`, `TShopifyBlog` / `TShopifyArticle`, `TShopifyMetaobject`.
    - `TFont`.
    - Constraint generics (`TSlider<{min,max,step}>`, number bounds, `TList` item label and max).
    - Document that `TColor` accepts token references.
    - Confirm that `TShadow` is wired into the schema.
    - Ship the docs and fix the package name.
12. **Notification 0.2.**
    - Generic `setTags` / `removeTags`.
    - Fix `getSubscriptionId`.
    - A deferred or soft permission prompt; don't send users to Settings on every boot.
    - A foreground display handler, cold-start deep-link buffering and a router adapter.
    - Live events such as `live_reminder:<showId>` and "show started".
    - A shipped config plugin.
    - An analytics adapter.
    - External id = customer GID, never the email.
13. **Cart-hold for live shows.**
    - Make the non-2xx policy explicit and fail open by default, as documented.
    - Make `enabled` a real kill switch.
    - Add `useHoldCountdown` plus a default timer component.
    - Renew lapsed holds, and add a checkout gate.
    - Take the Tile app id instead of the legacy engine `appId`.
    - Route copy through sdk-shopify messages.
14. **tile-debug 1.0.**
    - Port it to tile-updater.
    - Gate it to non-store builds, with a hidden trigger.
    - Add **the one `env` switch (dev/prod) that drives both the Live Layer and the OTA channel.**
    - Add a taxonomy switcher, a Live Layer inspector showing the last poll, a configurable position, and the push, analytics and live ids.
15. **tile-fonts.**
    - A `TTypography` → RN style resolver that handles `$ref`, italics and string weights.
    - A fonts provider with a ready signal for the splash screen.
    - Support for bundled fonts.

### P2: platform and agent tooling

16. **tile-cli tile lifecycle.**
    - `tile tile create|validate|publish|pull|list`, with a published `meta.json` JSON Schema. Tile props map to `@tiledev/types` and then to schema entries; the file also holds thumbnail, category, description, dependencies and screens.
    - `tile ll validate` against `live-layer.schema.json`, `tile ll diff`, and `--dry-run`.
    - Un-hide `live-layer`, and add it to `tile guide`.
    - A `tile release` that publishes OTA and the Live Layer together and records the bundle id in the Live Layer version.
    - A non-interactive `integrations connect`.
    - Ship AGENTS.md and SKILL.md.
17. **One environment and host vocabulary.**
    - `env ∈ {dev, prod}` everywhere: the Live Layer, OTA channels (map `production`), CLI `--env` and tile-debug.
    - `{cdn}/{appId}/{env}/manifest.json`.
    - Aligned default hosts (`ota.tile.dev` vs `demo.tile.dev`).
    - Settle the GCS vs S3 documentation mismatch.
18. **An SDK conventions doc and template repo, applied to every package.** This removes most of section (a).
    - `createXClient(config)` factories plus an optional Provider, with no hidden module singletons.
    - One `KeyValueStorage` interface (sync or async) with a required namespace.
    - One `TileSdkError {code, status, retryable, cause}`.
    - An injectable `logger`.
    - `isNoop` / `preview` naming.
    - Default timeouts and retry policy.
    - CJS + ESM builds.
    - Tests and CI.
    - A CHANGELOG.
    - **AGENTS.md + llms.txt** per package, with an API catalogue and examples.
    - The terminology fix: host → developer, theme → app, TilePacket → Tile.
19. **Licensing.** MIT for every public `@tiledev/*` package, per "open source", including the ui-kit's "Proprietary" LICENSE.
20. **Move off the legacy Apptile backends.** The dependencies on the legacy engine `appId`, `requestSource 'APPTILE'` and `*.apptile.io` should be replaced by Tile-tenant-scoped endpoints with auth. Claims, bids and giveaway entries are anonymous today.
