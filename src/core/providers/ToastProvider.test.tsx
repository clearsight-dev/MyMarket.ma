import { describe, expect, test } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ThemeProvider, ToastHost, showToast } from "@/core/providers";

/** The app's own host, and a sheet's host over it while the sheet is open. */
function AppWithSheet() {
  const [sheetOpen, setSheetOpen] = useState(true);
  return (
    <ThemeProvider>
      <View testID="app">
        <ToastHost />
      </View>
      {sheetOpen ? (
        <View testID="sheet">
          <ToastHost />
          <Pressable accessibilityRole="button" onPress={() => setSheetOpen(false)}>
            <Text>Close sheet</Text>
          </Pressable>
        </View>
      ) : null}
    </ThemeProvider>
  );
}

describe("toast hosts", () => {
  test("a toast shows once, in the newest host: the sheet's while it's open", async () => {
    await render(<AppWithSheet />);
    await act(async () => showToast("Added to cart"));
    expect(screen.getAllByText("Added to cart")).toHaveLength(1);
    expect(screen.getByTestId("sheet")).toHaveTextContent(/Added to cart/);
  });

  test("a toast still showing moves to the host underneath when its sheet closes", async () => {
    await render(<AppWithSheet />);
    await act(async () => showToast("Couldn't reach the store.", "error"));
    await fireEvent.press(screen.getByRole("button", { name: "Close sheet" }));
    expect(screen.queryByTestId("sheet")).not.toBeOnTheScreen();
    expect(screen.getByTestId("app")).toHaveTextContent(/Couldn't reach the store\./);
  });
});
