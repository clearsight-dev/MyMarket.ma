import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CustomerAccountDetails01 from "./index";

const { colors } = THEME;

/** A row's own style, every layer flattened into one. */
const styleOf = (row: HostElement) => StyleSheet.flatten(row.props.style);

describe("CustomerAccountDetails01", () => {
  test("shows Order History, and Store Credit with its balance, each with its icon and arrow", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.withStoreCredit} />);
    expect(screen.getByRole("button", { name: "Order History" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Store Credit, $19.75" })).toBeOnTheScreen();
    expect(screen.getByText("$19.75")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:wallet-outline")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
  });

  test("each row tells the screen which row was tapped", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CustomerAccountDetails01 {...fixtures.withStoreCredit} onPressRow={onPressRow} />);
    await user.press(screen.getByRole("button", { name: "Order History" }));
    await user.press(screen.getByRole("button", { name: "Store Credit, $19.75" }));
    expect(onPressRow).toHaveBeenNthCalledWith(1, "orderHistory");
    expect(onPressRow).toHaveBeenNthCalledWith(2, "storeCredit");
  });

  test("signed out, Store Credit has no balance", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.signedOut} />);
    expect(screen.getByRole("button", { name: "Store Credit" })).toBeOnTheScreen();
    expect(screen.queryByText(/\$/)).not.toBeOnTheScreen();
  });

  test("zero is a balance: the pill says $0.00", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.zeroBalance} />);
    expect(screen.getByRole("button", { name: "Store Credit, $0.00" })).toBeOnTheScreen();
  });

  test("the balance is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.bigBalance} />);
    expect(screen.getByText("$1,500.00")).toBeOnTheScreen();
  });

  test("a balance that isn't money shows no pill, rather than junk", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.notMoney} />);
    expect(screen.getByRole("button", { name: "Store Credit" })).toBeOnTheScreen();
    expect(screen.queryByText(/lots|NaN|\$/)).not.toBeOnTheScreen();
  });

  test("the PM can hide the balance", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.balanceHidden} />);
    expect(screen.getByRole("button", { name: "Store Credit" })).toBeOnTheScreen();
    expect(screen.queryByText("$19.75")).not.toBeOnTheScreen();
  });

  test("the PM can hide either row: Store Credit for a store that doesn't offer it", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.noStoreCredit} />);
    expect(screen.getByRole("button", { name: "Order History" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Store Credit/ })).not.toBeOnTheScreen();

    await renderTile(<CustomerAccountDetails01 {...fixtures.orderHistoryHidden} />);
    expect(screen.getByRole("button", { name: "Store Credit, $19.75" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Order History" })).not.toBeOnTheScreen();
  });

  test("renders nothing with both rows hidden", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.bothRowsHidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a row whose label the PM cleared isn't drawn, so there's no blank row to tap", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.orderHistoryLabelCleared} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Store Credit, $19.75" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:cube-outline")).not.toBeOnTheScreen();

    await renderTile(<CustomerAccountDetails01 {...fixtures.storeCreditLabelCleared} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Order History" })).toBeOnTheScreen();
    expect(screen.queryByText("$19.75")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:wallet-outline")).not.toBeOnTheScreen();
  });

  test("renders nothing with both labels cleared", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.bothLabelsCleared} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("rows have dividers and arrows until the PM turns them off", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.withStoreCredit} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderBottomWidth: 1 });

    await renderTile(<CustomerAccountDetails01 {...fixtures.noDividersOrArrows} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });

  test("by default the rows are divided: a line under each only, no fill, square corners, each with its icon", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.withStoreCredit} />);
    for (const name of ["Order History", "Store Credit, $19.75"]) {
      const row = screen.getByRole("button", { name });
      expect(row).toHaveStyle({ borderBottomWidth: 1, borderBottomColor: "#E2E2E2", borderRadius: 0 });
      expect(styleOf(row).borderWidth).toBeUndefined();
      expect(styleOf(row).backgroundColor).toBeUndefined();
    }
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:wallet-outline")).toBeOnTheScreen();
  });

  test("outlined: a 1pt border round each row in the divider colour, the PM's fill and corners, and no icons; the arrows stay", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CustomerAccountDetails01 {...fixtures.outlinedRows} onPressRow={onPressRow} />);
    for (const name of ["Order History", "Store Credit, $19.75"]) {
      const row = screen.getByRole("button", { name });
      expect(row).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", backgroundColor: "#F1F1F1", borderRadius: 8 });
      expect(styleOf(row).borderBottomWidth).toBeUndefined();
    }
    expect(screen.queryByTestId("icon:cube-outline")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:wallet-outline")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: "Order History" }));
    expect(onPressRow).toHaveBeenCalledWith("orderHistory");

    await renderTile(<CustomerAccountDetails01 {...fixtures.outlinedRowsWithoutLines} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderWidth: 0 });
  });

  test("by default the words and icons are in the theme's onBackground, the balance's pill in its primary", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.withStoreCredit} />);
    expect(screen.getByText("Order History")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("$19.75")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("$19.75").parent).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.ownColours} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderBottomColor: "rgba(0,0,0,0.3)", backgroundColor: colors.background.light });
    expect(screen.getByText("Order History")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", "#6C5444");
    expect(screen.getByText("$19.75")).toHaveStyle({ color: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.badColours} />);
    const row = screen.getByRole("button", { name: "Order History" });
    expect(row).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(styleOf(row).backgroundColor).toBeUndefined();
    expect(screen.getByText("Order History")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("$19.75")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("$19.75").parent).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("a bad publish of the rows' look: an unknown style is divided, a word keeps square corners, and corners past 16 are held to 16", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.badRowLook} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderBottomWidth: 1, borderRadius: 0 });
    await renderTile(<CustomerAccountDetails01 {...fixtures.badRowCornersTooLarge} />);
    expect(screen.getByRole("button", { name: "Order History" })).toHaveStyle({ borderWidth: 1, borderRadius: 16 });
  });

  test("shows the PM's own labels and icons", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.pmWordsAndIcons} />);
    expect(screen.getByRole("button", { name: "My Orders" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gift Balance, $5.00" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:receipt-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:gift-outline")).toBeOnTheScreen();
  });

  test("a bad publish still draws both rows, with the default icons and its own spacing for sides it got wrong", async () => {
    await renderTile(<CustomerAccountDetails01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:wallet-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Store Credit, $19.75" })).toHaveStyle({
      paddingTop: 18,
      paddingLeft: 16,
      marginBottom: 4,
    });
  });
});
