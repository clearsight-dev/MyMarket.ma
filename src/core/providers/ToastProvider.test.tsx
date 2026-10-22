import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, type KeyboardEvent } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, ToastHost, showToast } from "@/core/providers";

/** A 390×844 phone with this much safe area at its bottom: 34 on a Face ID iPhone, 48 under Android's three buttons. */
const phone = (bottomSafeArea: number) => ({
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: bottomSafeArea, left: 0 },
});

/** The app's own host, and a sheet's host over it while the sheet is open. */
function AppWithSheet() {
  const [sheetOpen, setSheetOpen] = useState(true);
  return (
    <SafeAreaProvider initialMetrics={phone(34)}>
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
    </SafeAreaProvider>
  );
}

/** The app's one host on a phone with this much safe area at its bottom. */
function AppOnPhone({ bottomSafeArea }: { bottomSafeArea: number }) {
  return (
    <SafeAreaProvider initialMetrics={phone(bottomSafeArea)}>
      <ThemeProvider>
        <ToastHost />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * The phone's keyboard as the toast hears it: the listeners it adds, and the keyboard going up (iOS's
 * "will" events, Android's "did" ones) and down.
 */
function fakeKeyboard() {
  const listeners: { event: string; listener: (event: KeyboardEvent) => void }[] = [];
  jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
    const added = { event, listener: listener as (event: KeyboardEvent) => void };
    listeners.push(added);
    return { remove: () => listeners.splice(listeners.indexOf(added), 1) } as unknown as ReturnType<typeof Keyboard.addListener>;
  });
  const tell = (event: string, height: number) =>
    act(async () => {
      const keyboard = { duration: 250, easing: "keyboard", endCoordinates: { height, width: 390, screenX: 0, screenY: 844 - height } };
      for (const added of listeners.filter((each) => each.event === event)) added.listener(keyboard as KeyboardEvent);
    });
  return {
    listening: () => listeners.map((added) => added.event),
    up: (height: number) => tell(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", height),
    down: () => tell(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", 0),
  };
}

/** How far above the bottom of the screen the toast saying this sits. */
function placeOf(message: string) {
  // The words, the pill around them, then the full-width row that places the pill.
  const row = screen.getByText(message).parent?.parent;
  return StyleSheet.flatten(row?.props.style).bottom;
}

afterEach(() => {
  jest.restoreAllMocks();
});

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

describe("where the toast sits", () => {
  test("on a phone with no safe area at its bottom, where it always sat: 96 up", async () => {
    fakeKeyboard();
    await render(<AppOnPhone bottomSafeArea={0} />);
    await act(async () => showToast("Saved to your favorites"));
    expect(placeOf("Saved to your favorites")).toBe(96);
  });

  test("on a Face ID iPhone, 64 above its safe area: 98 up", async () => {
    fakeKeyboard();
    await render(<AppOnPhone bottomSafeArea={34} />);
    await act(async () => showToast("Saved to your favorites"));
    expect(placeOf("Saved to your favorites")).toBe(98);
  });

  test("on Android, 96 under gesture navigation and 112 above three buttons, clear of the Live comment row", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    fakeKeyboard();
    const gestures = await render(<AppOnPhone bottomSafeArea={24} />);
    await act(async () => showToast("Saved to your favorites"));
    expect(placeOf("Saved to your favorites")).toBe(96);
    await gestures.unmount();
    await render(<AppOnPhone bottomSafeArea={48} />);
    await act(async () => showToast("Saved to your favorites"));
    expect(placeOf("Saved to your favorites")).toBe(112);
  });

  test("with a keyboard up, 64 above it, and back down when it goes", async () => {
    const keyboard = fakeKeyboard();
    await render(<AppOnPhone bottomSafeArea={34} />);
    await keyboard.up(336);
    await act(async () => showToast("Product removed from the Cart"));
    expect(placeOf("Product removed from the Cart")).toBe(336 + 64);
    await keyboard.down();
    expect(placeOf("Product removed from the Cart")).toBe(98);
    // A toast already showing rises with a keyboard that comes up under it.
    await keyboard.up(291);
    expect(placeOf("Product removed from the Cart")).toBe(291 + 64);
  });

  test("on Android the keyboard's height leaves out the navigation bar under it, so the toast adds it back", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    await render(<AppOnPhone bottomSafeArea={48} />);
    await act(async () => showToast("Saved to your favorites"));
    await keyboard.up(300);
    expect(placeOf("Saved to your favorites")).toBe(300 + 48 + 64);
    await keyboard.down();
    expect(placeOf("Saved to your favorites")).toBe(112);
  });

  test("a host that opens with a keyboard already up starts above it", async () => {
    fakeKeyboard();
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    jest.spyOn(Keyboard, "metrics").mockReturnValue({ height: 336, width: 390, screenX: 0, screenY: 508 });
    await render(<AppOnPhone bottomSafeArea={34} />);
    await act(async () => showToast("Saved to your favorites"));
    expect(placeOf("Saved to your favorites")).toBe(336 + 64);
  });

  test("each host stops listening to the keyboard when it closes", async () => {
    const keyboard = fakeKeyboard();
    const { unmount } = await render(<AppOnPhone bottomSafeArea={34} />);
    expect(keyboard.listening().sort()).toEqual(["keyboardWillHide", "keyboardWillShow"]);
    await unmount();
    expect(keyboard.listening()).toEqual([]);
  });
});
