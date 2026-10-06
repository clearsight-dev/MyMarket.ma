# Audit: ui-kit live-selling surfaces

This audit covers `src/live/` (`LiveVideoSurface`, `PipBubble`) and 14 live modules in `@tiledev/live-shopify-ui-kit` v0.3.0:

- `LiveOverlay01`, which also exports `LiveHeader01`, `ActiveProductCard01` and `LiveStatusOverlay01`
- `CommentList01`, which also exports `HideCommentsToggle01`, `SoldChips01` and `CartChips01`
- `CommentAsSheet01`, `LiveBottomBar01`, `ReactionPicker01`, `FloatingReactions01`, `Confetti01`
- `LiveJoinCta01`, `LiveNowHero01`, `LiveBanner01`, `LivePoll01`
- `VideoCartButton01`, `LiveShopSheet01`, `LiveCartHoldTimer01`

The audit was read-only. This file is a condensed copy of a sub-agent report, and line references point into `JOB2/tiledev/live-shopify-ui-kit/src`.

## Top findings

1. **The "presentational" claim fails for 5 files.**
   - `LiveVideoSurface` reads the SDK session from context (`useLiveSession`). It also decides who owns the video (`focused && pipMode==="none" && !reclaiming`) and rebinds when AppState changes.
   - `CommentList01` applies moderation (only HOST/MODERATOR comments get tappable links and cards), parses links, detects bids with a `$`-only regex and rewrites the "You" author to the host name.
   - `CommentAsSheet01` runs the guest vs signed-in identity flow and the Shopify name write, and reports errors through telemetry.
   - `LiveBottomBar01` enforces the comment-length policy and pre-warms the iOS keyboard.
   - `FloatingReactions01` sheds particles to keep load down.
2. **Confirmed bug: the reaction CDN is frozen at module load.** `LIVE_REACTIONS[*].reactionUrl` is built while `CDN` is still `""`, `configureReactionsCdn()` changes nothing, and nothing calls it anyway. So reaction URLs are always relative, and absolute-URL reactions fall back to remote images.
3. **`LiveStatusOverlay01` hides its poster.** The status body is filled with full-opacity `onBackground`, so the thumbnail underneath is invisible.
4. **iOS VoiceOver can't reach nested buttons.**
   - `ActiveProductCard01`: Buy, Favourite and Share sit inside the card Pressable.
   - `LiveBottomBar01`: Send and the TextInput sit inside the "Add a comment" Pressable.
5. **In the web preview, live surfaces render blank but don't crash.** The SDK's web entry stubs the video target and the session (status "ended"). `LiveNowHero01` drops its poster whenever `videoSurface` is passed, so the hero card is blank in the dashboard. `CommentAsSheet01` logs a reanimated warning on web (`useAnimatedKeyboard`).
6. **No reduce-motion support anywhere in the kit, and no `accessibilityLiveRegion`.** This affects Confetti01 (80 pieces), FloatingReactions01, ReactionPicker01 and the Modal slide animations. New comments and the cart-hold expiry are never announced.
7. **Animation and render costs are unguarded.**
   - The "40-particle budget" in `FloatingReactions01` is not a ceiling: the worst case is about 73 concurrent Animated.Views, and when more than 18 reactions arrive, bursts pop out mid-air.
   - `Confetti01` rebuilds 560 interpolation nodes on every render, and its parent re-renders on every auction tick.
   - `CommentList01` renders up to 300 comments in a ScrollView with `.map`. There is no virtualisation and no memo, and the regex runs on every render while the SDK re-renders every second.
8. **Optional peers are effectively required.** `@tiledev/sdk-apptile-live-selling` and `expo-linear-gradient` are marked optional, but the root barrel imports them at runtime. The kit's SDK peer range is `>=0.4.3 <0.5`, while the SDK repo is at **0.6.4**.
9. **`withAlpha` silently returns the colour unchanged** for anything that isn't 3- or 6-digit hex (`rgb()`, named colours, `#RGBA`, `#RRGGBBAA`). Every live scrim would then go opaque.
10. **Merchant leftovers.**
    - "K Marie" in LiveNowHero01 and LiveBanner01.
    - `#00FF26` bid green, dated as a merchant's instruction of 2026-09-14.
    - Another app's CDN namespace, "fpstaging", in `lib/liveReactions.ts`.
    - "mocha".
    - Auction marketing copy as a default ("Join the Fun – It's Bidding Time! 🔔").

## Other notable bugs

- **PipBubble:** the drag is never clamped to the screen, so the bubble can be dragged off-screen for good. `TAB_BAR = 48` is tied to the host app's tab bar.
- **CommentAsSheet01:**
  - The guest path passes an untrimmed name, which contradicts its doc.
  - The raw exception message is shown to the shopper.
  - An account refresh overwrites what the shopper typed.
  - Placeholder, border, error text and typed text are all the same colour.
- **LivePoll01:**
  - A fast double tap can fire `onVote` twice.
  - The percent width has no NaN guard.
  - The displayed `totalVotes` is inflated by a host multiplier, while the percentages use raw counts.
- **LiveBanner01:** the accessibility label is hardcoded and ignores the overridden title and message.
- **VideoCartButton01:** "Cart, 1 items".
- **LiveCartHoldTimer01:**
  - The `label` prop and the Ionicons import are dead.
  - The accessibility label may be ignored on iOS, because the view isn't marked `accessible`.
- **LiveNowHero01:** its relative time goes stale, it imports from a sibling tile (NotificationRow01), and `LIVE_RED` isn't red.
- **LiveOverlay01:**
  - 9 of 19 accessibility and copy strings can't be overridden.
  - Fonts mix raw sizes with `fs()`.
  - Its money formatter isn't Intl-aware and renders JPY as "JPY 1500.00".
- **LiveVideoSurface:** imports the root barrel, creating a circular import.

## Duplication

- **Sheet chrome:** LiveShopSheet01, LivePollSheet01 and CommentAsSheet01 each hand-roll their own instead of using `BottomSheet01`, with three different radii and inset strategies.
- **Duration formatters:** 5 separate implementations.
- **Bid green:** the `"#00FF26"` literal appears in 3 files, even though `theme/auctionGreen.ts` exists to replace them.
- **LIVE badge:** 4 visual treatments.
- **Shop pill:** 2 versions.
- **Poster under video:** 5 separate layers.
- **Alphas:** the same values are repeated across files.
- **Font scale:** `REM = 14`, `fs()` and raw sizes are mixed.

## Implications for Amber v2

- Move live logic into the SDK or into kit hooks: video ownership, moderation, identity and name write, comment policy, particle budget. Keep the live tiles render-only.
- Give every live tile a web-preview state, such as a poster or placeholder, so the dashboard shows something useful.
- Add reduce-motion support and live regions to the kit.
- Virtualise the comment list.
- Align the kit's SDK peer range with live-selling 0.6.x.
