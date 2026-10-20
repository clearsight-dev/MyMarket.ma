import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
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
