import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import { Linking } from "react-native";
import { BuildInfoPanel, isBuildInfoLink } from "./BuildInfoPanel";

const { TileUpdater } = jest.requireMock<{ TileUpdater: { isSupported: boolean; openDebug: () => void } }>("@tiledev/tile-updater");

describe("BuildInfoPanel", () => {
  let openDebug: jest.Mock;
  let onLink: ((event: { url: string }) => void) | undefined;

  beforeEach(() => {
    // React Native's own Linking mock keeps its calls from test to test.
    jest.clearAllMocks();
    openDebug = jest.fn();
    TileUpdater.openDebug = openDebug;
    TileUpdater.isSupported = true;
    onLink = undefined;
    jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
    jest.spyOn(Linking, "addEventListener").mockImplementation(((_type: string, handler: (event: { url: string }) => void) => {
      onLink = handler;
      return { remove: jest.fn() };
    }) as unknown as typeof Linking.addEventListener);
  });

  afterEach(() => {
    TileUpdater.isSupported = false;
    jest.restoreAllMocks();
  });

  test("the build-info link opens the panel, on either scheme, while the app runs", async () => {
    await render(<BuildInfoPanel />);
    await act(async () => onLink?.({ url: "ambermarieandcompany://build-info" }));
    await act(async () => onLink?.({ url: "shop.68843864220.app://build-info" }));
    expect(openDebug).toHaveBeenCalledTimes(2);
  });

  test("a cold start from the link opens it too", async () => {
    jest.spyOn(Linking, "getInitialURL").mockResolvedValue("ambermarieandcompany://build-info");
    await render(<BuildInfoPanel />);
    await act(async () => undefined);
    expect(openDebug).toHaveBeenCalledTimes(1);
  });

  test("other links never open it, even a product whose handle has the words in it", async () => {
    await render(<BuildInfoPanel />);
    await act(async () => onLink?.({ url: "ambermarieandcompany://products/build-info-kit" }));
    await act(async () => onLink?.({ url: "ambermarieandcompany://home" }));
    expect(openDebug).not.toHaveBeenCalled();
    expect(isBuildInfoLink(null)).toBe(false);
  });

  test("where updates aren't supported (the web preview), it draws nothing and listens to nothing", async () => {
    TileUpdater.isSupported = false;
    const view = await render(<BuildInfoPanel />);
    expect(view.toJSON()).toBeNull();
    expect(Linking.addEventListener).not.toHaveBeenCalled();
  });
});
