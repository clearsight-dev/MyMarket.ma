import type { Money } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { CustomerAccountDetails01Props } from "./index";

/** sdk-shopify's money, as `useStoreCredit` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  withStoreCredit: { storeCredit: usd("19.75") },
  signedOut: { storeCredit: null },
  // Zero is a balance too.
  zeroBalance: { storeCredit: usd("0.00") },
  // Written the shop's way, grouped as it groups it.
  bigBalance: { storeCredit: usd("1500") },
  // A balance that isn't money: no pill.
  notMoney: { storeCredit: { amount: "lots", currencyCode: "USD" } },
  balanceHidden: { storeCredit: usd("19.75"), showStoreCreditBalance: false },
  noStoreCredit: { storeCredit: usd("19.75"), showStoreCredit: false },
  orderHistoryHidden: { storeCredit: usd("19.75"), showOrderHistory: false },
  bothRowsHidden: { storeCredit: usd("19.75"), showOrderHistory: false, showStoreCredit: false },
  // Labels a PM cleared in the Live Layer.
  orderHistoryLabelCleared: { storeCredit: usd("19.75"), orderHistoryLabel: "" },
  storeCreditLabelCleared: { storeCredit: usd("19.75"), storeCreditLabel: "" },
  bothLabelsCleared: { storeCredit: usd("19.75"), orderHistoryLabel: "", storeCreditLabel: "" },
  noDividersOrArrows: { storeCredit: usd("19.75"), showDividers: false, showChevrons: false },
  pmWordsAndIcons: {
    storeCredit: usd("5.00"),
    orderHistoryLabel: "My Orders",
    storeCreditLabel: "Gift Balance",
    orderHistoryIcon: "receipt-outline",
    storeCreditIcon: "gift-outline",
  },
  // A box per row: outlined, filled and rounded, without icons.
  outlinedRows: { storeCredit: usd("19.75"), rowStyle: "outlined", rowColor: "colors.surface", rowCornerRadius: 8, showIcons: false },
  outlinedRowsWithoutLines: { storeCredit: usd("19.75"), rowStyle: "outlined", showDividers: false },
  // An unknown row style, and a word and a number out of 0–16 for the corners.
  badRowLook: { storeCredit: usd("19.75"), rowStyle: "boxed" as unknown as "outlined", rowCornerRadius: "round" as unknown as number },
  badRowCornersTooLarge: { storeCredit: usd("19.75"), rowStyle: "outlined", rowCornerRadius: 40 },
  // What a bad publish could send: icon names that don't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    storeCredit: usd("19.75"),
    orderHistoryIcon: "box",
    storeCreditIcon: 7 as unknown as string,
    rowSpacing: { paddingTop: "tall", paddingLeft: -8, marginBottom: "4" } as unknown as TSpacing,
  },
} satisfies Record<string, CustomerAccountDetails01Props>;
