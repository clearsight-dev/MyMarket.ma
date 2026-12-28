# Audit: ui-kit auction, giveaway and replay modules

**Scope.** 15 modules in `@tiledev/live-shopify-ui-kit`, read-only:

- **Auction:** AuctionBidBar01, AuctionInfo01, AuctionLeaderChip01, AuctionSheets01 (five sheets), AuctionCountdownStrip, UrgentPulse, AuctionWins01, FinalCountdown01
- **Giveaway:** GiveawayNudge01, GiveawaySheet01
- **Celebrations:** LiveCelebration01 (three celebrations)
- **Replay:** ReplayControls01, ReplayCard01, ReplayGrid01, ReplayNowCard01

This is a condensed copy of a sub-agent report on `main` @ b08bc88, v0.3.0. Line references are into `JOB2/tiledev/live-shopify-ui-kit/src/modules`.

## Headline findings

1. **The blank bid-cap bug is live on `main`.**
   - `Number(bidCap)` turns a blank `""` into 0 (`AuctionBidBar01:171,179,189`; `AuctionSheets01:498-500`). Every bid then counts as over the cap: the knob becomes "Bidding capped at $0.00", the Custom button disappears, and the custom-bid sheet goes dead.
   - The fix exists only on `origin/feat/auction-clock-0.3.0` (a116f69, "0.4.0"). It adds `lib/bidCap.ts` and 8 tests, and also fixes 2 CustomBidSheet01 colour bugs (warning text ignores `textColor`; the timer chip is white on white on dark sheets).
   - **That branch should be merged.**
2. **The FinalCountdown01 ring never shrinks.** Both arcs are uniform full circles, so rotating them changes nothing on screen.
3. **The ReplayControls01 drag maths cancels itself out.** `(locationX - dx)/w + dx/w` is just `locationX/w`, the exact value the comment calls unreliable. The drag handler is also rebuilt whenever the callbacks change.
4. **AuctionBidBar01 doesn't re-check the lock on release.** If the clock stops or a bid goes in flight mid-slide, lifting the finger still calls `onPlaceBid`.
5. **Screen-reader users cannot bid with the slider.** The knob is "adjustable" but has no accessibility actions. At the cap the Custom button is removed too, so there is no accessible way to bid at all.
6. **No reduce-motion and no announcements, kit-wide.**
   - UrgentPulse fades the timer text all the way to invisible.
   - FinalCountdown01 hides itself from screen readers because "the timer chip already announces it". The chip doesn't.
7. **Two money formatters.** The SDK one is used in the bid bar, info, sheets and celebrations. The local `utils/money` is used in GiveawaySheet01 and ReplayNowCard01. That is the "$14600.00 vs $14,600.00" split the code claims was removed.
8. **The bid green `#00FF26` is still hardcoded in 3 files.** `AUCTION_GREEN` exists but only AuctionLeaderChip01 uses it.
9. **Countdowns are formatted in 6+ places, and they round differently.** AuctionInfo01's two formats disagree by a second at the same moment. Its `formatTime` prints "-1h : -1m : -1s" for negative times.
10. **About 340 KB of base64 artwork runs at startup for every consumer.** It lives in `theme/auction{Crown,Flame,Flare,Gavel,Stars}.ts` and is pulled in through the root barrel. The 63 KB flame is drawn at 16×16.
11. **Business rules live inside "presentational" tiles:**
    - Quick-bid increments of +5/+20/+60/+100 in any currency
    - The "chance of winning" wording
    - The new-round reset rule and outbid detection
    - The cap rules and the ending-soon window
    - The giveaway roll shuffle
    - Haptics, on by default
    - A workaround for an SDK field-name bug (`GiveawaySheet01:184-191`)
    - `useGiveawayDraw`, which is kit orchestration
12. **No Props types in the barrel.** `formatClock`, `formatStreamDate`, `AuctionWins01RowSlot`, `AuctionTermsParagraph` and the `REPLAY_*` constants are missing too.

## Other notable bugs

- **CustomBidSheet01:**
  - A custom bid can still be sent after the clock stops (`canBid` ignores the clock).
  - `"100.005"` is accepted as an amount.
  - Quick picks above the cap are still offered.
  - It re-renders on every tick.
  - `useKeyboardInset` stays active while the sheet is hidden.
- **LiveCelebration01:**
  - The giveaway roll fires about 13 haptic pulses per second on Android, contradicting `utils/haptics.ts`.
  - `fastPerItemMs` can be as low as 1 ms.
  - The roll renders every entrant with no virtualisation, on every session tick.
  - The same winner at the same bid twice in a row won't replay.
- **ReplayCard01:**
  - `REPLAY_CARD_WIDTH` is computed from the screen width at import time, so in the web preview it freezes at about 518 px.
  - `fontFamily: "serif"` doesn't exist on iOS.
  - The `viewCount` and `streamingId` props are unused.
  - ReplayRow01 never passes `coverUrl`.
- **ReplayNowCard01:** the Favourite and Share buttons are nested inside the card button, so VoiceOver can't reach them.
- **AuctionCountdownStrip:** the only Pressable of the 32 without a role or label.
- **Loose number coercion:**
  - `Number(skipSeconds)` gives a 0 ms skip for `""` and NaN for `"abc"`.
  - A non-numeric `gutter` or `gap` in ReplayGrid01 makes `cardWidth` NaN.
  - A numeric-string `entryCount` in GiveawayNudge01 renders nothing.
- **Colours and sizing:**
  - "muted" is the same colour as the main text in 3 sheets.
  - AuctionInfo01 and GiveawaySheet01 font sizes bypass `fs()`.

## Duplication

- **Sheet scaffold:** repeated 6 times, 5 in AuctionSheets01 and 1 in GiveawaySheet01. `useSheetBottomInset` exists but these sheets don't use it.
- **Favourite star:** implemented twice.
- **`IconName`:** redeclared in 4 of these files.
- **Pressed opacities:** hardcoded instead of using `PRESS`.
- **Countdown formatting:** only AuctionCountdownStrip uses the shared ticker.

## Leftovers

- **Dated instructions:** "merchant's instruction (2026-09-14)" and "#FF5050 specified by the product owner".
- **Brand and app names:** "mocha" and "dusty rose", "freckled-poppy", "amore", "Krush Kandy", and the sample name "Priya".
- **Merchant legal text shipped as defaults,** including charity donations and complimentary repair (`AuctionSheets01:697-720`).
- **Tickets and app internals:** ENG-653 and ENG-705; app config keys (`home.auctionCountdown.*`); app-side hook names; engine-widget CDN URLs.
- **Missing files:** the headers reference files that don't exist (`brandWordmark.ts`, `DESIGN.md`, `palettes.ts`, `parity.json`).
- **Two meanings of "host":** it means the integrating app 10 times and the stream presenter or backend 21 times.

## Implications for this app

- Merge the bid-cap fix branch first.
- Move the auction rules into the live-selling SDK as a headless `useAuctionBid` / `useCustomBid`: cap, increments, round reset, outbid detection and clock gating.
- Keep all countdown formatting in one shared clock plus formatter, with the same rounding everywhere.
- Move the base64 artwork out of the root barrel into lazily loaded assets.
- Add reduce-motion, announcements and accessible bidding actions.
