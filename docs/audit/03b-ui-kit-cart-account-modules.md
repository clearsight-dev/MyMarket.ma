# Audit: ui-kit cart, order, credit, settings and account modules

Scope: 22 modules in `@tiledev/live-shopify-ui-kit` (repo at `JOB2/tiledev/live-shopify-ui-kit`, `src/modules/*`, 4,428 lines), read-only. Condensed from a sub-agent report. The line references are to that repo.

## Headline findings

1. **The "props in, callbacks out" claim is false for 4 modules.**
   - `SignInSheet01` runs an OAuth WebView flow: redirect capture, an https gate, popups and cookie policy (`:199-272`).
   - `CartLineRow01` does cart math: discounts, free-gift detection, savings %, the pre-order paid/due split and the stock ceiling (`:196-270`).
   - `RedeemCreditSheet01` parses and clamps money (`:83-146`).
   - `OrderNote01` owns an async save lifecycle (`:49-75`).
2. **Three money formatters.**
   - The cart path uses the SDK `formatMoney(money)`, which honours `moneyFormat`, groups thousands and knows JPY.
   - The order path uses the kit's `utils/money.formatMoney`: `toFixed(2)` with no grouping.
   - `RedeemCreditSheet01:254` formats inline.
   - Result: `$1,234.50` in the cart and `$1234.50` in order history.
3. **Web-preview blockers.**
   - `SignInSheet01` depends on `react-native-webview`, which has no web implementation, and it is exported from the root barrel. So an optional peer is required by every importer. The same applies to `react-native-svg` through `RewardsBubble01`.
   - `__DEV__` is used in `SignInSheet01` and `BottomSheet01`. That throws if the preview bundler doesn't define it.
4. **Visual bugs.**
   - In `CartLineRow01`, disabled icons are painted in `colors.background`, so they are invisible: the `+` at the stock limit (`:394`) and remove-while-busy (`:420`).
   - A sold-out line shows "Only 0 in stock".
   - The pre-order chip mixes the variant price and the plan currency.
   - Every $0 line is labelled "Free Gift".
5. **`muted` === `ink`.** Both resolve to `colors.onBackground` in 16 of the 22 files. The theme has too few tokens for muted text or a success colour.
6. **Merchant and vendor leftovers.**
   - K Marie, shopkmarieboutique.com, Smile, Redo (with an exported `REDO_ROW_BORDER_ALPHA`), `freckled-poppy`
   - Host-app paths (`screens/Checkout`, `navigation/linking.js`)
   - Ticket IDs ENG-584 and ENG-598
   - "mocha"
   - More than 80 lines of "legacy", "source app" and "engine" wording
7. **The API surface is incomplete.** No `*Props` type (or `BillDetailsRow`/`BillDetailsGroup`) is exported from the barrel. Consumers must deep-import `./modules/*`.

## Bugs worth fixing before this app depends on these

- **RedeemCreditSheet01:**
  - `text.replace(",", ".")` makes "1,500.00" parse as 1.5.
  - `Math.round(x*100)` rounds 1.005 to 100.
  - A parent re-render overwrites what the user typed.
  - The scrim turns white in dark mode, where `MODAL_SCRIM` should be used.
  - It re-implements BottomSheet01 and bypasses its one-sheet guard.
- **OrderNote01:** a rejected `onSave` becomes an unhandled rejection with no error UI, and `busy` doesn't disable Save.
- **SignInSheet01:**
  - The WebView is likely clipped (`maxHeight` equals the body height plus BottomSheet chrome).
  - On Android the https gate is probably bypassed for `http://` popups.
  - There is no error or retry UI.
  - The redirect match is a prefix match.
  - It imports RN `Text` instead of `ui/Text`, so dynamic font size doesn't apply.
- **Colliding React keys:** `key={info.label}` and `key={attribute}`, and duplicate discount codes in BillDetailsSheet01.

## Cross-cutting issues

- **Types.**
  - `getThemeValue` and `withAlpha` return `any`, so every theme colour is effectively `any`.
  - There are 16 `as string` and 6 unchecked `as IconName` casts.
  - `React.ReactNode` is used without importing React.
- **Accessibility.**
  - 2 of 3 TextInputs have no label (OrderNote01, ProfileField01).
  - No heading uses the header role.
  - Some disabled buttons have no `accessibilityState`.
- **Copy and localisation.** Many hardcoded English strings can't be overridden: stock sentences, accessibility templates, plurals, gift-card statuses, relative time. There is no `Intl` anywhere.
- **Duplication.**
  - Money formatters (3) and relative-time helpers (2).
  - Section headings (3 versus `theme/sectionHeading.ts`).
  - `AccountRow01` duplicates `ListRow01`.
  - 14 direct uses of `<Modal>`.
  - `const REM = 14` ×26 and a redeclared `IconName` ×28.
- **Two font scales.** REM(14) in order, settings and account modules; absolute `fs(13–22)` in cart and credit modules.
- **Live Layer reach.**
  - OrderNote01, BillDetailsSheet01 and SignInSheet01 have no styling props.
  - CartLineRow01 exposes only `borderColor`.
  - Data props are mostly plain types rather than `T*`.
- **TSDoc.** About 38% of props are documented, and many of those comments are stale.

## Implications for this app

- Move cart math, money parsing and the auth flow into SDK hooks: `useCartLine`, `useStoreCreditRedeem`, `useCustomerSignIn`. The kit then renders only.
- Use one money formatter (the SDK one) and delete `utils/money.formatMoney`.
- Split native-only or optional-peer modules (WebView, svg) out of the root barrel into subpath exports, each with a web fallback.
- Add semantic tokens: `muted`, `success`, `danger` and `surface`, separate from `background`.
- Remove merchant and vendor names from generic modules, or move them into clearly vendor-scoped packages.
