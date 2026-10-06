import type { TSpacing } from "@tiledev/types";
import type { CustomerAccountDetails01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  withStoreCredit: { storeCreditValue: "$19.75" },
  signedOut: { storeCreditValue: null },
  balanceHidden: { storeCreditValue: "$19.75", showStoreCreditBalance: false },
  noStoreCredit: { storeCreditValue: "$19.75", showStoreCredit: false },
  orderHistoryHidden: { storeCreditValue: "$19.75", showOrderHistory: false },
  bothRowsHidden: { storeCreditValue: "$19.75", showOrderHistory: false, showStoreCredit: false },
  // Labels a PM cleared in the Live Layer.
  orderHistoryLabelCleared: { storeCreditValue: "$19.75", orderHistoryLabel: "" },
  storeCreditLabelCleared: { storeCreditValue: "$19.75", storeCreditLabel: "" },
  bothLabelsCleared: { storeCreditValue: "$19.75", orderHistoryLabel: "", storeCreditLabel: "" },
  noDividersOrArrows: { storeCreditValue: "$19.75", showDividers: false, showChevrons: false },
  pmWordsAndIcons: {
    storeCreditValue: "$5.00",
    orderHistoryLabel: "My Orders",
    storeCreditLabel: "Gift Balance",
    orderHistoryIcon: "receipt-outline",
    storeCreditIcon: "gift-outline",
  },
  // What a bad publish could send: icon names that don't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    storeCreditValue: "$19.75",
    orderHistoryIcon: "box",
    storeCreditIcon: 7 as unknown as string,
    rowSpacing: { paddingTop: "tall", paddingLeft: -8, marginBottom: "4" } as unknown as TSpacing,
  },
} satisfies Record<string, CustomerAccountDetails01Props>;
