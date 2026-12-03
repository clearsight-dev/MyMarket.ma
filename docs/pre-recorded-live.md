# Pre-recorded live shows

A merchant uploads a video and schedules it. At the start time it plays to every viewer at the same
moment, as if live, with comments, hearts, "added to cart" chips and a viewer count shared by everyone
watching, on the app and on the storefront.

The contract is apptile-live-selling's `docs/PRE_RECORDED_LIVE.md`. This page is how this app plays such
shows.

## Same APIs, one new field

A pre-recorded show is an ordinary live show to the gateway.

- **Lists.** The same calls list it (`/live-streaming/plugin/:companyId`, the SDK's `useLiveHubPage`,
  `useLiveRail`, `useUpcomingShows`). It is scheduled (1), on air (2) and over (3) like any show, so the
  Live tab, Home and the upcoming pages need nothing new.
- **What sets it apart.** Its record says `broadcast_mode: "pre_recorded"` and carries:
  - `pre_recorded.playback_url`: a Bunny Stream HLS address;
  - `comments.ws_url`: its comment room;
  - `meta.product_schedule`: which product is on screen when.
- **Where those fields are read.** sdk-apptile-live-selling maps a record to its `LiveStream` and keeps
  none of them, so the app reads the show's record itself (`src/core/services/preRecorded`). That is one
  `GET /live-streaming/plugin/stream-info/:id` per show, kept for the app run (`checkShow`).

## Pre Record Live, the page

A pre-recorded show plays on its own page, **Pre Record Live** (route `PreRecordLive`, link
`pre-record-live/:streamId`, `src/screens/PreRecordLive/index.tsx`). There is no Zego anywhere on it.

- **Same look and behaviour as Live.** It draws the Live screen's tiles, numbered as there, under its own
  Live Layer paths (`preRecordLive.tile1` …). Until the PM publishes settings for it, each tile shows its
  own defaults.
- **Wiring:** `usePreRecordedLivePage`.

How a shopper gets there:

- **From a card.** The Live tab's and Home's cards open Pre Record Live for a pre-recorded show
  (`useIsPreRecorded`). The Live tab and Home read the on-air show's record first, so opening it waits on
  nothing.
- **From a link to the Live screen.** A push, `live-selling/:streamId`, or the upcoming page going live
  all open the Live screen, which asks first (`usePreRecordedShow`):
  - a pre-recorded show goes on to Pre Record Live, in the Live screen's place, before anything is joined;
  - any other show plays as before, through the SDK's Zego session;
  - a record that fails to read, or takes longer than 3 s, also plays as before.
- **Not pre-recorded after all.** Pre Record Live sends such a show back to the Live screen, as it does
  a rehearsal this shopper may not see.

### Picture

- **The video.** It is the app's own (expo-video, `usePreRecordedPlayback`), drawn by `LivePlayer01` in
  the room's place (its `picture` prop).
- **Staying in step.** The moment everyone is at is the server's clock minus the show's start. The
  server's clock comes from each gateway answer (`server_time_ms`) and each room `hello`. Once a second
  the player is checked against that moment:
  - under 0.5 s off: left alone;
  - 0.5 s to 3 s off: played 5% faster or slower until within 0.25 s;
  - more than 3 s off: it seeks.
- **Under a sheet** (the variant page, Sign In), the video plays on.
- **Under another page, or with the app in the background,** it pauses, and seeks back to the shared
  moment on return.

### Room

`usePreRecordedRoom` and `commentRoom.ts` handle the show's comment room. It is one WebSocket to
comments.apptile.io, carrying two pipelines.

- **Comments.** The room's chat and its pinned comment. A reconnect replays only what was missed
  (`last_seq`). A send settles when the room sends the comment back.
- **Live data.**
  - The viewer count, times the show's view multiplier.
  - Hearts: a tap rises at once and goes out in batches. Each `heart` message says which reactions it
    was (`reactions`, keyed by the tapped reaction's emoji, or by its slot id such as `reaction5` when
    it has no emoji or one longer than 16 characters). Others' rise in their own reaction's picture when
    the room says which (`live` frames' `reactions.counts`), at most 10 a frame. They rise in the
    reaction button's first reaction when the room says only how many (an older room), when the
    reaction isn't in this tray, or for hearts the room counts but doesn't name.
  - Adds: "added to cart" chips, under the shopper's full chat name.
- **Adds that tell the room.** An add that lands on the variant page or through quick add, with the
  show's credit, is told to the room (`announcePreRecordedAdd`, `cartActivityOf`).
- **Who the shopper is.** They are known by the SDK's viewer id, and comment under the live session's
  name (the same "Commenting As:" and name sheet as on a Zego show). A new name takes a new ticket
  (`POST /live-streaming/plugin/comments-token`).
- **The comment that waited for a name.** The comment box sends it the moment the name's save
  resolves, before the session's new name reaches the page. So the page hands the saved name straight
  to the room (`rename`). The room drops the old socket at once and holds comments until the socket
  under the new ticket opens. Otherwise the first comment would go out under the old name ("Viewer").
  If that reconnect fails, the held comment is dropped rather than landing later.
- **In the background** the socket closes. On return it catches up.

### Products

- **The show's products** are its `product_info`, read through sdk-shopify (`useProductsById`).
- **The featured product** is the one `meta.product_schedule` has on screen by the shared clock, so it
  changes at the planned second for everyone. A show with no schedule features its first product.
- **Buying** goes through the variant page with the show's credit (`liveShowCredit`), as on a Zego show.

### What a pre-recorded show doesn't have

- Auctions, giveaways, polls.
- The floating bubble, or the phone's own picture-in-picture window. Back, and the cart, leave the show;
  back goes Home, as on every show.

### Where a link lands

- **A show more than a minute before its start:** its upcoming page.
- **A show that has ended:** its recording, once the server has made it.

The gateway makes the recording from the same video, with the schedule as its product segments.

## On the Live tab and Home

A pre-recorded show on air shows its poster on the card (`useIsPreRecorded`), because there is no Zego
picture to play there. The Live tab's card shows no viewer count.

The SDK's app-wide session leaves a pre-recorded show alone (sdk-apptile-live-selling 0.17.1): the
record's `broadcast_mode` maps to `isPreRecorded`, the session never joins its (empty) Zego room
(`shouldJoinRoom`), and `streams.ongoing()` doesn't follow it. `useOngoingLive` still lists it on air,
with `videoActive` off.

## Known gaps

- **An expo-video crash on iOS (not this page's code; patched).** expo-modules-core 3.0.30 (Expo SDK 54) races
  when two of a player's events convert the same `VideoTrack` on two threads. `fieldsOf` writes the
  field's `options` set without a lock, and the app segfaults (`EXC_BAD_ACCESS` in
  `Set._Variant.insert`). An HLS video loading (`sourceLoad`) while its track changes
  (`videoTrackChange`) does it. It crashed the simulator once in about four opens of a show. Every HLS
  player in the app is exposed (replays, clip reels, video banners), not only this page. Upstream main
  has fixed it: `Field` keeps its options behind a `Mutex` (`withOptions`).
  **Patched here:** `patches/expo-modules-core+3.0.30.patch` backports that fix with an `NSLock` (the
  pod targets iOS 15.1; `Mutex` needs iOS 18). patch-package applies it on every install
  (`postinstall`, so `npm ci` in CI too). Changing it needs a native rebuild. Drop the patch once Expo
  ships the fix: patch-package flags a patch whose version no longer matches.

## Tests

- `src/core/services/preRecorded/*.test.ts`: the clock, sync, schedule, record, live data, registry,
  gateway calls and the room client (a fake socket).
- `src/core/hooks/preRecordedHooks.test.tsx`: the show check, the playback's sync, and the room as the
  tiles read it.
- `src/screens/Live/Live.test.tsx`: which page a show gets.
- `src/screens/PreRecordLive/PreRecordLive.test.tsx`: the page's tiles, paths and hand-back to Live.

In tests the gateway calls are stood in (`src/test/stand-ins/preRecordedApi.ts`): no show is pre-recorded
unless a test names one.
