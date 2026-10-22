import { describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveBiddingWar01 from "./index";

const words = (shown: string) => screen.getByText(shown, { includeHiddenElements: true });
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

describe("LiveBiddingWar01", () => {
  test("a war starts: the gold 'BIDDING WAR' over 'STARTS NOW!', the gavels and flares, taking no touch", async () => {
    await renderTile(<LiveBiddingWar01 {...fixtures.warStarts} />);
    expect(words("BIDDING WAR")).toHaveStyle({ color: "#F8DF7A", fontSize: 40, fontWeight: "900", textShadowRadius: 5 });
    expect(words("STARTS NOW!")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 26, fontWeight: "900", bottom: 20 });
    const layer = drawnByTile()[0];
    expect(layer).toHaveProp("pointerEvents", "none");
    expect(layer).toHaveStyle({ paddingBottom: 200 });
  });

  test("a screen reader hears it once, as it starts", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<LiveBiddingWar01 {...fixtures.warStarts} />);
    expect(announce).toHaveBeenCalledWith("BIDDING WAR, STARTS NOW!");
    expect(drawnByTile()[0]).toHaveProp("accessibilityElementsHidden", true);
    announce.mockRestore();
  });

  test("it plays once, then says so (the screen marks the war announced)", async () => {
    const onDone = jest.fn();
    await renderTile(<LiveBiddingWar01 {...fixtures.warStarts} onDone={onDone} />);
    await wait(5_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  }, 10_000);

  test("a knock on the phone as the war starts, once", async () => {
    const knock = jest.spyOn(liveHaptics, "knock").mockImplementation(() => undefined);
    await renderTile(<LiveBiddingWar01 {...fixtures.warStarts} />);
    await wait(50);
    expect(knock).toHaveBeenCalledTimes(1);
    knock.mockRestore();
  });

  test("no knock when the Live Layer turns the phone's taps off, or with no war", async () => {
    const knock = jest.spyOn(liveHaptics, "knock").mockImplementation(() => undefined);
    await renderTile(<LiveBiddingWar01 {...fixtures.noHaptics} />);
    await renderTile(<LiveBiddingWar01 {...fixtures.quiet} />);
    expect(knock).not.toHaveBeenCalled();
    knock.mockRestore();
  });

  test("no war: nothing", async () => {
    await renderTile(<LiveBiddingWar01 {...fixtures.quiet} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and colours from the Live Layer; cleared words fall back", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<LiveBiddingWar01 {...fixtures.relabelled} />);
    expect(words("PRICE WAR")).toHaveStyle({ color: "#FFC107" });
    expect(words("GO GO GO!")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(announce).toHaveBeenCalledWith("PRICE WAR! GO GO GO!");
    await renderTile(<LiveBiddingWar01 {...fixtures.wordsCleared} />);
    expect(words("BIDDING WAR")).toBeOnTheScreen();
    expect(words("STARTS NOW!")).toBeOnTheScreen();
    announce.mockRestore();
  });

  test("a bad publish still draws the banner", async () => {
    await renderTile(<LiveBiddingWar01 {...fixtures.badLiveLayerValues} />);
    expect(words("BIDDING WAR")).toHaveStyle({ color: "#F8DF7A" });
    expect(words("STARTS NOW!")).toHaveStyle({ color: THEME.colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words", async () => {
    await renderTile(<LiveBiddingWar01 {...fixtures.badColours} />);
    expect(words("BIDDING WAR")).toHaveStyle({ color: "#F8DF7A" });
    expect(words("STARTS NOW!")).toHaveStyle({ color: THEME.colors.background.light });
  });
});
