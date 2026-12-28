import { jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { Keyboard, Platform, StyleSheet, type KeyboardEvent } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, type LiveLayerEnvironment } from "@/core/providers";
import { LiveLayerEnvironmentContext } from "@/core/providers/LiveLayerProvider";

/** An iPhone 15's screen: 390×844, with its status bar and home indicator. */
const PHONE = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, right: 0, bottom: 34, left: 0 } };

/** What the app puts around every screen: the safe area and the theme. */
function AppProviders({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={PHONE}>
      <ThemeProvider>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Renders a tile as a screen does: inside the app's safe area and theme, with every value as a prop (a
 * tile never reads the Live Layer itself, so no Live Layer is needed). Query the result with `screen`.
 * `liveLayerEnvironment` is the Live Layer the app reads (default `prod`, a shopper's): on `dev` a tile with
 * nothing to show draws its placeholder (`EmptyTilePlaceholder`, 2026-10-19).
 */
export async function renderTile(tile: ReactElement, { liveLayerEnvironment = "prod" }: { liveLayerEnvironment?: LiveLayerEnvironment } = {}) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LiveLayerEnvironmentContext.Provider value={liveLayerEnvironment}>
      <AppProviders>{children}</AppProviders>
    </LiveLayerEnvironmentContext.Provider>
  );
  const result = await render(tile, { wrapper });
  await waitForFrame();
  return result;
}

/**
 * Lets a frame pass, inside `act`. A FlashList lays out twice: once to measure, then a frame later
 * with its items. `renderTile` waits for that frame; a test waits again after anything that mounts a
 * list later (a layout event, new data), so it sees the settled list, as a device would.
 */
export function waitForFrame() {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
}

/** An element a test finds on screen. */
export type HostElement = typeof screen.container;

/** The loading spinners on screen: React Native's spinner has no role or label to find it by. */
export function spinners(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "ActivityIndicator") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** What the tile drew, without the providers around it: empty when the tile renders nothing. */
export function drawnByTile(): (HostElement | string)[] {
  const providers = screen.container.children[0];
  return !providers || typeof providers === "string" ? [] : providers.children;
}

/**
 * A sheet's or dialog's backdrop, by its test id (`filter-sheet-backdrop`, …). A tap on it closes the
 * sheet, but it is no button to a screen reader (docs/ARCHITECTURE.md §6.2 rule 9), and it sits beside
 * a sheet that is modal to one, so it is found among the hidden elements.
 */
export function sheetBackdrop(testID: string): HostElement {
  return screen.getByTestId(testID, { includeHiddenElements: true });
}

/**
 * True when a backdrop is no button to a screen reader: not an accessibility element on either phone
 * (Android's TalkBack heard a labelled one as a second Close), with no role or name.
 */
export function hiddenFromScreenReaders(element: HostElement): boolean {
  return (
    element.props.accessible === false &&
    element.props.importantForAccessibility === "no" &&
    element.props.accessibilityRole === undefined &&
    element.props.accessibilityLabel === undefined
  );
}

/** True when a control sits inside another control, which a screen reader may read as one element. */
export function insideAnotherControl(control: HostElement): boolean {
  for (let parent = control.parent; parent; parent = parent.parent) if (parent.props.accessible) return true;
  return false;
}

/** A keyboard event as React Native sends it, on the 390×844 phone the tiles render on. */
function keyboardEvent(height: number, screenY: number): KeyboardEvent {
  return { duration: 250, easing: "keyboard", endCoordinates: { height, width: 390, screenX: 0, screenY } } as KeyboardEvent;
}

/**
 * The phone's keyboard as a sheet hears it (ENG-942): React Native's keyboard events, iOS's "will" ones and
 * Android's "did" ones (whichever `Platform.OS` says: set it first, `jest.replaceProperty(Platform, "OS",
 * "android")`), caught as the tile listens. Call it before rendering, and `jest.restoreAllMocks()` after.
 * - `up(height)`: the keyboard comes up, that tall. On Android it is React Native 0.81's height, which leaves
 *   out the navigation bar under the keyboard (the test phone's bottom safe area, 34): its top is that much
 *   higher on the screen.
 * - `down()`: it goes. Android says so with the visible area's height as `screenY`, short of the screen by
 *   its status and navigation bars, which left KeyboardAvoidingView padding the sheet by that much.
 */
export function fakeKeyboard() {
  const listeners: { event: string; listener: (event: KeyboardEvent) => void }[] = [];
  jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
    const added = { event, listener: listener as (event: KeyboardEvent) => void };
    listeners.push(added);
    return { remove: () => listeners.splice(listeners.indexOf(added), 1) } as unknown as ReturnType<typeof Keyboard.addListener>;
  });
  const tell = (event: string, keyboard: KeyboardEvent) =>
    act(async () => {
      for (const added of listeners.filter((each) => each.event === event)) added.listener(keyboard);
    });
  const ios = () => Platform.OS === "ios";
  return {
    up: (height: number) =>
      ios() ? tell("keyboardWillShow", keyboardEvent(height, 844 - height)) : tell("keyboardDidShow", keyboardEvent(height, 844 - 34 - height)),
    down: () => (ios() ? tell("keyboardWillHide", keyboardEvent(0, 844)) : tell("keyboardDidHide", keyboardEvent(0, 844 - 47 - 34))),
  };
}

/**
 * Lays a sheet's room for the keyboard (`RoomForKeyboard` in each tile with a sheet, ENG-942) out over the
 * whole phone, as a Modal is, so iOS's KeyboardAvoidingView can measure where it ends.
 */
export async function layOutKeyboardRoom() {
  const room = screen.getByTestId("keyboard-room", { includeHiddenElements: true });
  await act(async () => {
    fireEvent(room, "layout", { persist: () => undefined, nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
  });
}

/** How far a sheet's room for the keyboard lifts the sheet: its bottom padding, 0 when it has none. */
export function keyboardRoomPadding(): number {
  const room = screen.getByTestId("keyboard-room", { includeHiddenElements: true });
  return (StyleSheet.flatten(room.props.style)?.paddingBottom as number | undefined) ?? 0;
}
