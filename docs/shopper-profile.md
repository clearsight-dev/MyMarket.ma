# Shopper profile photo, synced favourites and shared wishlists

The full contract across the repos is `SHOPPER_PROFILE_DESIGN.md` in the Workspace_New folder. This
note covers the app's side.

## Where things live

- **The photo** is in the shopper's Shopify customer metafield `apptile.profile_photo` (type json:
  `{ pic, urls: { "96", "256", "512" }, updatedAt }`). sdk-shopify reads it with the customer.
  Uploads go to Apptile's shopper service (`shopper-actions` on Cloud Run, in the apptile-functions repo:
  `PUT /shopper-profile/photo`), which resizes the photo to WebP, puts it on `bcdn.apptile.io` (Bunny) and sets
  the metafield with the shopper's own Customer Account token. The first time a store's shopper writes, the
  service creates the store's customer-writable field definitions with the store's credentials. Its address is
  `SHOPPER_SERVICES.profileApi` in `src/config`, with the app's Apptile id (`apptileAppId`).
- **Only a Shopify sign-in** can see or change the photo. With the email and password sign-in (App Store
  review only), the SDK's `canEdit` is false, so the Edit Profile sheet has no photo row.
- **`pic`** = `"{shopId}/{customerId}/{version}"`. It travels with live comments (Zego barrage and
  the pre-recorded comments Worker), and becomes `{cdn}/{shopId}/profileImages/{customerId}/{version}/{size}.webp`
  (`src/core/shopper/pic.ts`).
- **Favourites sync to the shopper's account** (customer metafield `apptile.wishlist`) when they sign in with
  Shopify and 2 s after each change, so they follow the shopper to another phone. Merged product by product:
  the latest add or removal wins. Signed out, favourites stay on the phone.
- **A shared wishlist** is a snapshot (first name, photo, a card per product) in Bunny, at a link on the store's
  own site: `https://{store}/pages/wishlist?wishlistshare={code}`. The service creates the store's Wishlist page
  the first time anyone shares; its script draws the list on the web. The SDK re-shares when the favourites
  change, until the shopper stops sharing.

## In the app

- `src/integrations/shopperProfile.ts`: `useProfilePhoto()` (the system photo picker, cropped square,
  then the upload) and `useWishlistSharing()` (publish, open the share sheet, stop). Both wrap
  sdk-shopify 0.28's hooks, found by feature detection: on an older SDK they report unavailable and
  the screens draw nothing for them.
- **Account:** `AccountProfile01` shows the photo in the card's circle and gives the Edit Profile
  sheet a photo row (Add/Change photo, Remove photo, a spinner and the failure in the shopper's
  words). No photo handlers, no row.
- **Favorites:** `ListHeader01`'s optional action is Share (signed in, something saved). Once shared,
  a note says so and offers Stop sharing.
- **Shared wishlist:** `src/screens/SharedWishlist` with `useSharedFavourites` (`src/integrations/sharedWishlist.ts`):
  route `pages/wishlist`, the code as its `wishlistshare` param. The snapshot's cards draw at once, then the
  store's live products; one the store no longer sells is left out. A store link to it inside the app opens
  it (`screenForLink`), as does `amorefashion://pages/wishlist?wishlistshare={code}`. The store's own https link
  opens the app only once the app has universal links / app links for the store's domain (a native build).
  Its tiles are its own, `sharedWishlist.tile1–5` (header, grid, the sharer's heading, and the two empty
  states), as §6.4 has every screen's. Its first version read the Favorites tab's grid values (`favorites.tile2`)
  to look the same, which check:screens refused (fixed 2026-12-21). The store styles this grid on its own.
- **Live comments:** `LiveComments01` draws a 28 px photo beside each line, or the author's initial
  on a colour (setting "Photos", on by default). Zego comments get `avatarUrl` from
  sdk-apptile-live-selling 0.21; pre-recorded comments get it from the room's `pic`
  (`usePreRecordedRoom`).
- **Native:** `expo-image-picker` (needs a store build; it moves the update fingerprint).

## Versions

- sdk-shopify 0.29.0 (`profileApi` on `ShopifyProvider`; `shopperApi` is no longer used) and
  sdk-apptile-live-selling 0.21. `shopper-actions` is deployed; `shopper-photo` is to be deleted once no
  release uses it (Amore up to the 0.28.4 OTA does).
