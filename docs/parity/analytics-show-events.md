# For the data team: the show events (SDK move 7, 2026-10-06)

From the first amore-v2 build with SDK move 7 (sdk-analytics-core 0.3.0, sdk-analytics-apptile 0.5.0,
sdk-shopify 0.10), the app reports a show's sales with Freckled Poppy's event names. Decided
2026-10-06 by the Head of Engineering. They go to Segment, the Apptile events-api and OneSignal, like
every other event. Amber gets the same when it is re-copied from amore-v2.

**One event is renamed, two are new, and nothing else changes.** Every other event keeps its name,
its fields and their values. That was checked against snapshots of what the app sent before the move:
the 28 payload builders, a 31-event shopper run through the cart, wishlist and sign-in, and three
launches with their page views.

## Renamed: an add from a show's recording is `replayAddToCart`

| | Before | From SDK move 7 |
| --- | --- | --- |
| An add during a **live** show | `streamAddToCart`, `streamType: "live-stream"` | unchanged |
| An add from a show's **recording** (a replay) | `streamAddToCart`, `streamType: "replay"` | **`replayAddToCart`**, `streamType: "replay"` |

The fields are the same as before, with the same values:
- `currency`, `price`, `productId`, `quantity` (always 1), `title`, `variantId`, `variantTitle`;
- `streamId`: for a replay, **the recording's feed id** (`Replay.id`); for a live show, its streaming id;
- `streamType`.

Each is sent beside the ordinary `addToCart`, only for an add that landed.

**What it means for queries:**
- From this build on, `streamAddToCart` means live adds only.
- What the recordings sold is `replayAddToCart`.
- Older `streamAddToCart` rows with `streamType = "replay"` stay as they were. A report that spans the change has to count those together with `replayAddToCart`.
- A show's whole lifetime is `streamAddToCart` + `replayAddToCart`, joined on `streamId` / `streamType`.

## New: `streamCheckout` and `streamPurchase`

They're sent only when the cart holds units a show put there (the cart's `_apptile_attribution`, which
the app has written since SDK move 6), **beside** the ordinary event, never instead of it:

| Event | Sent | Fields |
| --- | --- | --- |
| `streamCheckout` | right after `initiateCheckout`, when Checkout is tapped on the Cart | `initiateCheckout`'s (`currency`, `totalItems`, `totalValue`, `items`) plus `streamIds`, `replayIds` |
| `streamPurchase` | right after `purchase`, when the order is placed (the shopping cart only; an auction wins checkout sends neither) | `purchase`'s (`items`, `orderId`, `orderName`, `totalValue`, `currency`, `totalItems`, `taxPrice`) plus `streamIds`, `replayIds` |

- **`streamIds`** lists the live shows the cart holds units from. **`replayIds`** lists the shows whose recordings it holds units from.
- **Both are lists of the shows' streaming ids**, because a replay is counted under the show it records. That isn't the recording's feed id that `replayAddToCart.streamId` carries. To join a `streamPurchase` to that recording's `replayAddToCart` rows, go through the show: a recording's feed record has its `streamingId`.
- One cart can hold units from several shows, so each list can have several ids. Both lists are never empty together.
- The totals are the whole cart's, as in `initiateCheckout` and `purchase`, not just the show's units. The cart's `_apptile_attribution` (in the order's note attributes) has the per-variant counts for each show.
- `orderId` and `orderName` are the cart's id, as in `purchase` (the engine's choice, kept).

## Where it lives

- The names are `DefaultEvents.REPLAY_ADD_TO_CART`, `STREAM_CHECKOUT` and `STREAM_PURCHASE` in `@tiledev/sdk-analytics-core`.
- The payloads come from `showAddToCartEvent`, `streamCheckoutParams` and `streamPurchaseParams`. The shows in a cart come from sdk-shopify's `showsInCart`.
- In the app: `src/core/hooks/useQuickAdd.ts` and `useVariantSelectorPage.ts` (the adds), `useCartPage.ts` (`streamCheckout`) and `useCheckoutPage.ts` (`streamPurchase`).
