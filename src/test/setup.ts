/**
 * What every test runs with (jest.config.js `setupFiles`): stand-ins for the native modules jest-expo
 * doesn't mock. Each keeps the module's API, so a tile renders as it would, minus the native view.
 */
import { jest } from "@jest/globals";

// react-native-gesture-handler 3 (Expo SDK 58): its own Jest setup mocks the native module and its
// native-backed components, as tests mocked `lib/commonjs/RNGestureHandlerModule` by hand on 2.x.
require("react-native-gesture-handler/jestSetup");

// react-native-worklets 0.13 (under Reanimated 4.7, Expo SDK 58) starts its native runtime on import
// ("loadUnpackersWithCode" of undefined in Jest): its own mock runs worklets on the JS thread.
jest.mock("react-native-worklets", () => jest.requireActual("react-native-worklets/src/mock"));

// Native image views (Nuke/Coil): React Native's Image, which takes the same props.
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  // `usePrefetchImages` (0.3.0): the grids' photos for offline lists; nothing to cache in a test.
  return { Image, default: Image, usePrefetchImages: () => undefined };
});

// Icons are decoration here (tests find controls by their labels), and the real sets load fonts
// through expo-font. A stand-in that keeps the set's glyph map, says which icon it is, and keeps its
// size and colour. Ionicons, and the tab bar's three others.
jest.mock("@expo/vector-icons", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const glyphMaps = "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps";
  // A plain view that also carries the icon's size and colour for tests to read.
  const IconView = View as unknown as React.ComponentType<{ testID: string; size?: number; color?: string }>;
  const iconSet = (glyphMapFile: string) =>
    Object.assign(
      ({ name, size, color }: { name: string; size?: number; color?: string }) =>
        React.createElement(IconView, { testID: `icon:${name}`, size, color }),
      { glyphMap: jest.requireActual<Record<string, number>>(`${glyphMaps}/${glyphMapFile}`) },
    );
  return {
    Ionicons: iconSet("Ionicons.json"),
    Entypo: iconSet("Entypo.json"),
    Fontisto: iconSet("Fontisto.json"),
    MaterialCommunityIcons: iconSet("MaterialCommunityIcons.json"),
  };
});

// Brand fonts load through expo-font: the system face, as before a brand's fonts arrive.
jest.mock("@tiledev/tile-fonts", () => ({
  useBrandFonts: () => ({ ready: [], resolve: () => null }),
  ensureFonts: async () => undefined,
  isFontReady: () => false,
}));

// FlashList measures its frame and its items natively; here, a 400×900 list of 100pt items. (The
// package's own jestSetup.js also swaps FlashList for RecyclerView, which 2.0.2 doesn't export.)
jest.mock("@shopify/flash-list/dist/recyclerview/utils/measureLayout", () => {
  const actual = jest.requireActual<Record<string, unknown>>("@shopify/flash-list/dist/recyclerview/utils/measureLayout");
  const frame = (width: number, height: number) => () => ({ x: 0, y: 0, width, height });
  return {
    ...actual,
    measureParentSize: frame(400, 900),
    measureFirstChildLayout: frame(400, 900),
    measureItemLayout: frame(100, 100),
  };
});

// Video: see src/test/stand-ins/expoVideo.ts.
jest.mock("expo-video", () => require("./stand-ins/expoVideo"));

// Web views: see src/test/stand-ins/webView.ts.
jest.mock("react-native-webview", () => require("./stand-ins/webView"));

// Shopify's Checkout Kit (the checkout's native sheet): see src/test/stand-ins/checkoutSheetKit.ts.
jest.mock("@shopify/checkout-sheet-kit", () => require("./stand-ins/checkoutSheetKit"));

// Over-the-air updates: not supported here, so the app config takes the dev channel. A test that needs
// them supported sets `isSupported` on `jest.requireMock("@tiledev/tile-updater").TileUpdater`.
jest.mock("@tiledev/tile-updater", () => ({
  TileUpdater: { isSupported: false, getChannel: () => null, wrap: (options: unknown) => options, openDebug: () => undefined },
  TileUpdaterDebug: () => null,
  // Nothing checking, downloading or failed. A test that needs one replaces `useTileUpdater` on the mock.
  useTileUpdater: () => ({ isDownloading: false, progress: 0, error: null, dismissError: () => undefined }),
  // No force update: this version may run.
  useUpdateGate: () => ({ blocked: false, status: "ok", openStore: async () => false }),
}));

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// The window is the phone renderTile's safe area describes (React Native's own mock is 750×1334), so
// `useWindowDimensions` and the safe area agree.
const { Dimensions } = jest.requireActual<typeof import("react-native")>("react-native");
const phoneWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
Dimensions.set({ window: phoneWindow, screen: phoneWindow });

// The tests read the words as the code writes them, English; the app itself starts in French (languages.ts).
{
  const { LANGUAGES, setCurrentLanguage } = jest.requireActual<typeof import("@/core/language/languages")>("@/core/language/languages");
  setCurrentLanguage(LANGUAGES.find(({ code }) => code === "EN") ?? LANGUAGES[0]);
}

// A sheet closes at once: what a test checks after a tap is what the shopper sees once it has slid away.
jest.requireActual<typeof import("@/core/providers/sheetMotion")>("@/core/providers/sheetMotion").SHEET_MOTION.closeMs = 0;

// Fixture mode on: every fetch goes to sdkMock and fails closed unless a test gives its own fetch. A test that assigns
// global.fetch replaces it for its own file. install() also starts the fixture-control link listener (Linking.getInitialURL,
// addEventListener) in every suite: a test asserting Linking was never called clears its mocks first.
require("@/test/fixture").install({ on: true });
