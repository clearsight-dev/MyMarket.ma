# Shopper profile photo and shared favourites

The full contract across the repos is `SHOPPER_PROFILE_DESIGN.md` in the Workspace_New folder. This
note covers the app's side.

## Where things live

- **The photo** is in the shopper's Shopify customer metafield `apptile.profile_photo` (type json:
  `{ pic, urls: { "96", "256", "512" }, updatedAt }`). sdk-shopify reads it with the customer.
  Uploads go to Apptile's photo service (`shopper-photo` on Cloud Run, in the apptile-functions repo:
  `PUT /shopper-profile/photo`), which resizes the photo to WebP, puts it on `bcdn.apptile.io` (Bunny) and sets
  the metafield. Its address is `SHOPPER_SERVICES.profileApi` in `src/config`.
- **`pic`** = `"{shopId}/{customerId}/{version}"`. It travels with live comments (Zego barrage and
  the pre-recorded comments Worker), and becomes `{cdn}/{shopId}/profileImages/{customerId}/{version}/{size}.webp`
  (`src/core/shopper/pic.ts`).
- **Shared favourites** are a snapshot of the favourites' products at a link on the live backend
  (`/live-streaming/shopper/w/{slug}`), a web page anyone can open. The SDK republishes it when the
  favourites change, until the shopper stops sharing.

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
- **Live comments:** `LiveComments01` draws a 28 px photo beside each line, or the author's initial
  on a colour (setting "Photos", on by default). Zego comments get `avatarUrl` from
  sdk-apptile-live-selling 0.21; pre-recorded comments get it from the room's `pic`
  (`usePreRecordedRoom`).
- **Native:** `expo-image-picker` (needs a store build; it moves the update fingerprint).

## Still to do

- Deploy `shopper-photo` (apptile-functions, `shopper-photo/README.md`). Until then, changing a photo
  fails with a connection error.

Once the SDKs are published:

- sdk-shopify 0.28: `shopperApi` and `profileApi` on `ShopifyProvider`, and the shopper headers on
  the pre-recorded comments ticket, so the Worker's token carries the shopper's `pic`.
- sdk-apptile-live-selling 0.21: bump it and delete its RN 0.88 patch (0.21 has the fix).
