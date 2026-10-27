import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Keyboard, Platform, type EmitterSubscription, type KeyboardEvent } from "react-native";

// Reanimated's keyboard, as a test moves it: its two values, and the reaction the hook set on them,
// run the way the UI thread would after each move (with what it returned last time).
// Jest lets a mock factory read only names that start with "mock".
const mockKeyboard = { state: { value: 0 }, height: { value: 0 } };
let mockRunReaction: () => void = () => undefined;
/** How many times a hook started Reanimated's keyboard watcher. */
let mockWatchersStarted = 0;
jest.mock("react-native-reanimated", () => ({
  // Reanimated 4.1.7's values.
  KeyboardState: { UNKNOWN: 0, OPENING: 1, OPEN: 2, CLOSING: 3, CLOSED: 4 },
  useAnimatedKeyboard: () => {
    mockWatchersStarted += 1;
    return mockKeyboard;
  },
  useAnimatedReaction: <T>(prepare: () => T, react: (value: T, previous: T | null) => void) => {
    const React = jest.requireActual<typeof import("react")>("react");
    const previous = React.useRef<T | null>(null);
    mockRunReaction = () => {
      const value = prepare();
      react(value, previous.current);
      previous.current = value;
    };
  },
}));
jest.mock("react-native-worklets", () => ({ scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args) }));

/** React Native's keyboard events the hook listens to, by name; a test sends one with `reactNativeSays`. */
const reactNativeListeners = new Map<string, (event: KeyboardEvent) => void>();

beforeEach(() => {
  reactNativeListeners.clear();
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    reactNativeListeners.set(name, listener as (event: KeyboardEvent) => void);
    return { remove: () => reactNativeListeners.delete(name) } as unknown as EmitterSubscription;
  });
  mockKeyboard.state.value = 0;
  mockKeyboard.height.value = 0;
  mockRunReaction = () => undefined;
  mockWatchersStarted = 0;
});

const OPENING = 1;
const OPEN = 2;
const CLOSING = 3;
const CLOSED = 4;

type UseKeyboardHeight = () => number;

/**
 * The phone's file as Android loads it: it picks its hook once, as it loads (nothing in this file
 * imports it before this runs, so it loads here). Rendered with this test's own React.
 */
function phoneFileOnAndroid(): UseKeyboardHeight {
  jest.replaceProperty(Platform, "OS", "android");
  return jest.requireActual<{ useKeyboardHeight: UseKeyboardHeight }>("./useKeyboardHeight.native.ts").useKeyboardHeight;
}

/**
 * The phone's file as iOS loads it, in a module registry of its own (the one above already holds
 * Android's). Its answer there is a plain function, so it is called as is, outside any render.
 */
function phoneFileOnIos(): UseKeyboardHeight {
  let hook: UseKeyboardHeight = () => -1;
  jest.isolateModules(() => {
    jest.replaceProperty(jest.requireActual<typeof import("react-native")>("react-native").Platform, "OS", "ios");
    hook = jest.requireActual<{ useKeyboardHeight: UseKeyboardHeight }>("./useKeyboardHeight.native.ts").useKeyboardHeight;
  });
  return hook;
}

async function keyboardMoves(state: number, height: number) {
  mockKeyboard.state.value = state;
  mockKeyboard.height.value = height;
  await act(async () => mockRunReaction());
}

/** React Native's own keyboard event, as Android sends it after a layout (`height`: what it covers). */
async function reactNativeSays(name: "keyboardDidShow" | "keyboardDidHide", height = 0) {
  const event = { endCoordinates: { height, screenX: 0, screenY: 0, width: 0 } } as KeyboardEvent;
  await act(async () => reactNativeListeners.get(name)?.(event));
}

describe("useKeyboardHeight on Android", () => {
  test("only where the keyboard ends counts: open at its height, closed at 0", async () => {
    const { result } = await renderHook(phoneFileOnAndroid());
    expect(result.current).toBe(0);
    await keyboardMoves(OPENING, 120);
    expect(result.current).toBe(0);
    await keyboardMoves(OPEN, 300);
    expect(result.current).toBe(300);
    await keyboardMoves(CLOSING, 150);
    expect(result.current).toBe(300);
    await keyboardMoves(CLOSED, 0);
    expect(result.current).toBe(0);
  });

  test("the emoji panel: the keyboard grows while open (Reanimated calls the move \"closing\") and the height follows", async () => {
    const { result } = await renderHook(phoneFileOnAndroid());
    await keyboardMoves(OPEN, 300);
    await keyboardMoves(CLOSING, 400);
    expect(result.current).toBe(300);
    await keyboardMoves(OPEN, 436);
    expect(result.current).toBe(436);
    // Some keyboards change height with no move at all: Reanimated reports the new height, still open.
    await keyboardMoves(OPEN, 300);
    expect(result.current).toBe(300);
  });

  test("a keyboard that goes with no animation (the app switcher with it up, ENG-981): React Native's keyboardDidHide brings it to 0 though Reanimated still says open", async () => {
    const { result } = await renderHook(phoneFileOnAndroid());
    await keyboardMoves(OPEN, 300);
    // Back from the app switcher: Reanimated never heard the keyboard go, so it stays open at 300.
    await reactNativeSays("keyboardDidHide");
    expect(result.current).toBe(0);
    // The shopper taps the box again: from its stale height Reanimated calls the move "closing", then open.
    await keyboardMoves(CLOSING, 150);
    expect(result.current).toBe(0);
    await keyboardMoves(OPEN, 300);
    expect(result.current).toBe(300);
    await keyboardMoves(CLOSED, 0);
    expect(result.current).toBe(0);
  });

  test("React Native's keyboardDidShow gives a height only while Reanimated has none; Reanimated's replaces it", async () => {
    const { result } = await renderHook(phoneFileOnAndroid());
    await reactNativeSays("keyboardDidShow", 280);
    expect(result.current).toBe(280);
    await keyboardMoves(OPEN, 300);
    expect(result.current).toBe(300);
    // The emoji panel's taller height stays: React Native's own, without it, doesn't replace it.
    await keyboardMoves(OPEN, 436);
    await reactNativeSays("keyboardDidShow", 280);
    expect(result.current).toBe(436);
  });

  test("stops listening to React Native's keyboard events once unmounted", async () => {
    const { unmount } = await renderHook(phoneFileOnAndroid());
    expect([...reactNativeListeners.keys()].sort()).toEqual(["keyboardDidHide", "keyboardDidShow"]);
    await act(async () => unmount());
    expect(reactNativeListeners.size).toBe(0);
  });
});

test("on iOS the phone's file answers 0 and never starts Reanimated's keyboard watcher", () => {
  const useKeyboardHeight = phoneFileOnIos();
  mockKeyboard.state.value = OPEN;
  mockKeyboard.height.value = 300;
  expect(useKeyboardHeight()).toBe(0);
  expect(mockWatchersStarted).toBe(0);
});

test("the web twin (the Tile preview) answers 0", async () => {
  const { useKeyboardHeight } = jest.requireActual<{ useKeyboardHeight: UseKeyboardHeight }>("./useKeyboardHeight.ts");
  const { result } = await renderHook(useKeyboardHeight);
  expect(result.current).toBe(0);
  // The web file itself, not the phone's: no keyboard watcher started.
  expect(mockWatchersStarted).toBe(0);
});
