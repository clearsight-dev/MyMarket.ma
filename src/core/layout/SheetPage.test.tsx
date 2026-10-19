import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { hiddenFromScreenReaders, renderTile, sheetBackdrop } from "@/test/renderTile";
import { SheetPage } from "./SheetPage";

describe("SheetPage", () => {
  test("its close button and a tap on the backdrop close the page; a tap on the panel doesn't", async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <SheetPage onClose={onClose} closeLabel="Close">
        <Text>Linen Shirt Dress</Text>
      </SheetPage>,
    );
    await user.press(screen.getByText("Linen Shirt Dress"));
    expect(onClose).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Close" }));
    await user.press(sheetBackdrop("sheet-page-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  // 2026-10-20: labelled like the close button, the backdrop was a second, full-screen Close to Android's TalkBack.
  test("the close button is the only Close a screen reader finds: the backdrop is no button to it", async () => {
    await renderTile(
      <SheetPage onClose={jest.fn()} closeLabel="Close">
        <Text>Linen Shirt Dress</Text>
      </SheetPage>,
    );
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("sheet-page-backdrop"))).toBe(true);
  });
});
