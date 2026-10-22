import type { Money } from "@tiledev/sdk-shopify";
import type { TSpacing, TTypography } from "@tiledev/types";
import type { StoreCreditBalance01Props } from "./index";

/** sdk-shopify's money, as `useStoreCredit` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  balance: { balance: usd("12.50") },
  // Zero is a balance, not an empty state.
  zeroBalance: { balance: usd("0.00") },
  // The first load (or the stored session being read): a spinner in place of the amount.
  firstLoad: { loading: true },
  // Store credit couldn't be loaded, and there's no balance to show.
  loadFailed: { error: true },
  // A balance from before, with a refresh that failed.
  loadFailedWithBalance: { balance: usd("12.50"), error: true },
  // Signed out: the screen asks the shopper to sign in instead.
  hidden: { hidden: true, balance: usd("12.50"), error: true },
  // Nothing loaded, nothing loading, nothing wrong: nothing to show.
  nothingYet: { balance: null },
  // A balance that isn't money (a missing amount, or one that isn't a number): no balance.
  notMoney: { balance: { amount: "", currencyCode: "USD" } },
  notMoneyWhileFailed: { balance: { amount: "lots", currencyCode: "USD" }, error: true },
  // Written the shop's way, grouped as it groups it.
  bigBalance: { balance: usd("1500") },
  pmWords: {
    balance: usd("12.50"),
    error: true,
    label: "Your credit",
    errorText: "We couldn't check your credit just now.",
  },
  pmLoadingLabel: { loading: true, loadingLabel: "Checking your credit" },
  // What's drawn on the card in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { spinnerColor: "#101010" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    balance: usd("12.50"),
    error: true,
    backgroundColor: "colors.primary",
    borderColor: "colors.accent",
    labelColor: "colors.onPrimary",
    balanceColor: "colors.onPrimary",
    errorColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    balance: usd("12.50"),
    error: true,
    backgroundColor: "#12",
    borderColor: "grey-ish",
    labelColor: "  ",
    balanceColor: 7 as unknown as string,
    errorColor: "colors.",
  },
  badSpinnerColour: { loading: true, spinnerColor: "blue-ish" },
  // Words a PM cleared in the Live Layer: each falls back to its default.
  wordsCleared: { balance: usd("12.50"), error: true, label: "", errorText: "", loadingLabel: "" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  // What a bad publish could send: a word for the corner radius and in the spacing, a negative side,
  // a number as text, and a size that isn't a number.
  badLiveLayerValues: {
    balance: usd("12.50"),
    borderRadius: "round" as unknown as number,
    spacing: { paddingTop: "lots", marginLeft: -4, marginTop: "8" } as unknown as TSpacing,
    balanceTypography: { fontSize: "huge" } as unknown as TTypography,
    label: 42 as unknown as string,
  },
  badRadiusTooLarge: { balance: usd("12.50"), borderRadius: 99 },
  badRadiusBelowZero: { balance: usd("12.50"), borderRadius: -6 },
} satisfies Record<string, StoreCreditBalance01Props>;
