# What the tile tests found (2026-10-04)

Writing unit tests for all 35 tiles (docs/ARCHITECTURE.md §6.2 rule 14, §12) turned up the problems below.

**Status: all fixed on 2026-10-04** (Head of Engineering: "Fix everything first"), each tile with its tests and its record, except the Account screen's Notifications pill (§1, last row), which waits for `usePushPermission`. Defaults kept today's words and look; the one visible change is Play Videos (docs/parity/changes.md). The tables below are the findings as found; "Decisions made while fixing" and "Found while fixing" at the end record what the fixes added.

Line numbers are in `src/components/modules/<Tile>/index.tsx` unless another file is named.

## 1. Bugs: the tile does the wrong thing

| Tile | Where | What happens | Fix |
|---|---|---|---|
| ProductMediaSlider01 | :391, :518 | "Play Videos" counts YouTube and Vimeo videos, which have no `videoUrl`. A product whose only video is on YouTube shows the button; tapping it lands on a still poster and the button stays. | `media.findIndex((item) => isVideoItem(item) && !!item.videoUrl)` |
| StoreHeader01 | :153–155 (fed by `src/core/hooks/useStoreHeader.ts:21–23`) | The logo's width and shape aren't checked. A word in the Theme panel's logo size gives a NaN size, and a shape of 0 a logo 0 wide: either way the logo disappears. | Clamp both, as `logoMaxHeight` is. |
| StoreHeader01 | :188 | The store name is drawn in `badgeColor`, so the PM's "Badge Color" also recolours the name. | A `titleColor` prop, default `colors.primary`. |
| StoreHeader01 | :72, :86–88 | Counts aren't rounded: 2.5 shows a "2.5" badge. | Round down, as SearchHeader01 (:109) does. |
| AccountProfile01 | :99, :115 | A PM who clears the Sign In or Edit Profile text gets a blank button with no label. Sign In is the only way to sign in. (`= DEFAULTS.x` only covers a missing value, not an empty one.) | `signInLabel \|\| DEFAULTS.signInLabel`; hide Edit Profile without a label. |
| AppSettings01, CustomerAccountDetails01 | :104, :121–124; :105, :122–125 | A row whose label is cleared is a blank row that can still be tapped; a screen reader says ", Enabled" or ", $19.75". | Skip a row without a label, as MenuLink01 does. |
| SettingsHeader01 | :82, :92 | A cleared back or cart label leaves the button unlabelled, or read as ", 2". | Fall back to DEFAULTS when empty. |
| LiveSalesRail01 | :64–69 | "5 minutes ago" is worked out when the tile renders, so it goes stale while the rail stays on screen. | The screen passes the text, refreshed; or the tile ticks. |
| FilterSheet01 | :132 | Until the shop's settings load, price hints read " 120.00" (no currency, a leading space). | Hide the hint until the currency is known. Minor. |
| Account screen | `src/screens/Account/index.tsx:155` | `notificationsValue` is never passed, so the Notifications row's Enabled/Disabled pill never shows and the PM's switch for it does nothing. Already listed under "Account today: still to do". | Pass it once `usePushPermission` exists. |

## 2. Accessibility (§6.2 rule 9)

| Tile | Where | What a screen-reader user meets | Fix |
|---|---|---|---|
| Spinners: ProductGrid01, WaitlistGrid01 :422, ClipReel01 :449, AccountProfile01 :87, RewardsBubble01 :92–94, ShopifySignInSheet01 `SignInPage.native.tsx:83, :86` | | Loading is never announced. | `accessibilityRole="progressbar"` and a label from DEFAULTS (one per tile, e.g. "Loading your account"). |
| AddToCartSheet01 :98/100, ConfirmDialog01 :86/88, PasswordSignInSheet01 :201/203, ProductPageBottomBar01 :518 | | The sheet's buttons sit inside the sheet's Pressable, inside the backdrop's. Pressables are accessible by default, so VoiceOver may not reach the buttons one by one (to confirm on a device). The backdrop has no role or label. | Backdrop as a labelled sibling Pressable, the sheet a plain View: FilterSheet01 already does it. |
| StoreHeader01 | :182, :184 | The header has a heading role and the store name as its label but isn't `accessible`, and the logo has no label: with a logo, the store name is never announced. | `accessible` on the header, a fallback name when `title` is empty. |
| AddToCartSheet01 :111, ProductPageBottomBar01 :531, ProductTitle01 :87, EmptyState01 :112 | | "Success!", the product name and the empty state's title aren't headings, so they can't be jumped to. | `accessibilityRole="header"`. |
| SettingsHeader01 :72–78, CollectionHeader01 :75–80 | | With no title, an empty heading is still drawn. | Draw the title only when there is one. |
| AnnouncementBar01 | :63 | A bar without a tap action is a disabled Pressable, read as "dimmed". | A plain View when there's no `onPress`. |
| PasswordSignInSheet01 :289, `SignInPage.native.tsx:69` | | Network errors use `accessibilityLiveRegion`, which only Android announces. | `accessibilityRole="alert"`, or `AccessibilityInfo.announceForAccessibility`. |
| PdpOverlayControls01 :131–138, ProductMediaSlider01 :267–279 | | The star doesn't say it's selected (only its label changes); the active dot doesn't say which item shows. | `accessibilityState={{ selected }}`. |
| LiveSalesRail01 :201, :220; PdpOverlayControls01 :77, :145; VariantSelector01 :141 | | A rail card reads only "Live: <title>" (not its time or viewers); the cart button only "Cart" (not the count); a chip's "6 Left" isn't part of its label. | Put them in the label. |
| ProductDescription01 | :85 | The bullet marker is read aloud as its own element. | Hide it from screen readers. Minor. |

## 3. English that isn't in DEFAULTS or a prop (§6.2 rules 9 and 10)

| Tile | Where | Text | Fix |
|---|---|---|---|
| ProductGrid01 | :158, :189 | "{title}, play video", "Add to favorites", "Remove from favorites" | `playVideoLabel`, `addFavoriteLabel`, `removeFavoriteLabel` in DEFAULTS and the record's screen-reader labels. |
| WaitlistGrid01 | :200, :223 | the same three | the same |
| ProductMediaSlider01 | :173, :270 | "Tap to zoom", "Go to media {n}" | `zoomHint`, `goToMediaLabel: "Go to media {number}"` |
| ProductZoom01 | `ZoomGallery.native.tsx:157, :314`; `ZoomGallery.tsx:40` | the "of" in "Photo 2 of 5" | `photoLabel: "Photo {number} of {count}"` |
| SearchResultsHeader01 :106, CollectionHeader01 :84 | | ", filters applied" | `filtersAppliedLabel` |
| LiveSalesRail01 | :64–74, :133–151 | "just now", "N minutes/hours/days ago", the "k" and "M" count endings; no DEFAULTS object (its words sit in the prop defaults) | Templates in DEFAULTS; a compact number format. |
| FilterSheet01 | :82–95 | its words sit in the prop defaults, not a DEFAULTS object | Move them into DEFAULTS. |
| ClipReel01 | :321 | the Buy button's label is `${buyLabel} ${title}`, so the word order is fixed | A template: `"Buy {title}"`. |
| SearchResultsHeader01 :41, :91; FloatingCartButton01 :30, :65 | | No singular: "found 1 items", "Cart, 1 items" | A one-item template (`countLabelOne`, `cartLabelOne`). |

## 4. A PM can't set it, or it isn't checked

| Tile | Where | What | Fix |
|---|---|---|---|
| LiveBanner01 | :79, :103 | The close icon's colour (#fff) and backdrop (#00000055) are fixed. | Colour props. |
| PdpOverlayControls01 | :129, :142 | The back and cart icon names aren't checked: a typo draws "?", an empty name nothing. | Fall back to the default, as EmptyState01 (:101) and MenuLink01 (:78) do. |
| AnnouncementBar01 | :13 | `numberOfLines` is typed as a number; the record makes it a list of the words "0"–"3". The tile copes (`Number()`); the type is wrong. | `TEnum<"0" \| "1" \| "2" \| "3">` |
| LiveSalesRail01 | :88 | The prop `a11yLabel` is an abbreviation (§13). | Rename `accessibilityLabel`. |

## 5. Decisions needed

- **PasswordSignInSheet01 :145–151:** its comment says each opening starts "with nothing typed", but only the password is cleared; the email and names stay. Keeping the email is kinder to a shopper who closed the sheet by mistake. Which is intended? Then fix the comment or the code.
- **EmptyState01 :99–111:** with no words at all it still draws its icon circle, where ListHeader01 and MenuHeader01 render nothing. Should an empty EmptyState01 render nothing too?

## 6. Left for Maestro (a unit test can't see these)

- **ClipReel01:** real swiping, paging and snapping onto whole clips; HLS decoding and the poster giving way to the first frame; where a real seek lands; the loop point; real sound; the tab's focus pausing the reel; whether the tap area or the side buttons win.
- **ProductZoom01:** the fly-in and back, pinch and double-tap zoom, panning limits, swiping between photos, pull-down to close, Android's back button and its sharper zoom.
- **ProductMediaSlider01:** swiping slides, the dots scrolling past 7, real playback and sound, fullscreen, the measured frame a zoom grows from.
- **Elsewhere:** the keyboard on SearchHeader01 and the password sheet, sheet animations, the real Shopify sign-in page and its redirect, the rewards page, horizontal scrolling of the recommendation cards and option chips, and VoiceOver reaching the buttons inside sheets (§2).

## 7. Decisions made while fixing (2026-10-04)

- **PasswordSignInSheet01** keeps the email and names between openings; only the password clears (Head of Engineering). The comment was wrong, not the code.
- **EmptyState01** with no words keeps drawing its icon (Head of Engineering): a decorative empty state is valid.
- **StoreHeader01:** a logo width of 0 keeps today's meaning (sized by its height), not the 40 minimum; a word or NaN does the same. The shape is held to 0.25–10, so a logo is never 0 wide. With neither a logo nor a name the middle isn't a heading. `titleColor` defaults to the badge's colour, so nothing changed visibly.
- **PdpOverlayControls01:** `cartLabel` now means the label with items ("Cart, {count} items"), beside `cartLabelOne` and `emptyCartLabel`, as FloatingCartButton01. No published Live Layer value used the old meaning (the dev layer holds only `brand`).
- **ClipReel01:** the Buy button's spoken label is `buyAccessibilityLabel: "{buyLabel} {title}"`, so a PM who renames the button is read the same word.
- **LiveSalesRail01:** times and counts are templates (one and many); the rail redraws its times once a minute while it shows one; spoken counts are whole numbers ("1200 views"), the card shows "1.2k".
- **VariantSelector01:** a chip reads "Size M, 6 Left"; the note under it is hidden from screen readers so it isn't read twice.
- **ProductMediaSlider01:** "Tap to zoom" is two labels (`tapToZoomLabel`, `tapToZoomWithAltTextLabel: "{altText}, tap to zoom"`), as the words differ with and without alt text.
- **ProductZoom01:** `photoNumberLabel: "{photo} {number} of {count}"`, so a PM's existing `photoLabel` still works; its screen-reader fields moved into one "Screen Reader Labels" section (field ids are `<llPath>.<prop>`, so stored values are unaffected).
- **ConfirmDialog01:** the backdrop is disabled while the dialog is busy (it did nothing then already; screen readers now say so).
- **FilterSheet01:** price hints wait until the shop's currency is known.

## 8. Found while fixing, and fixed

- **iOS doesn't announce the alert role:** React Native 0.81 maps it to no trait on iOS. PasswordSignInSheet01 and ShopifySignInSheet01 also call `AccessibilityInfo.announceForAccessibility` on iOS when the network error appears (Android announces through the live region).
- **More cleared labels left buttons unnamed:** StoreHeader01 (account, notifications, search, cart), CollectionHeader01 and SearchResultsHeader01 (filter), FloatingCartButton01 (all three cart labels) now fall back to their defaults.
- **LiveBanner01** kept its words in the prop defaults (rule 10): moved into `DEFAULTS`.
- **The sheets' tests** found the backdrop with `[0]`, which can be the sheet's own button; `backdrop()` in `src/test/renderTile.tsx` finds the one only the hidden elements hold.

## 9. Still open

- The Account screen's Notifications pill (§1): needs `usePushPermission`.
- A PM who edits a plural template ("{count} items") but not its one-item twin gets the default wording at 1.
- Tiles were checked for cleared screen-reader labels where a test met one; a sweep of every tile for the same pattern hasn't been done.
