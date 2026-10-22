import { describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveAuctionWin01 from "./index";

const words = (shown: string) => screen.getByText(shown, { includeHiddenElements: true });
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

describe("LiveAuctionWin01", () => {
  test("someone won: their initial on the disc under the crown, their name and the winning bid, over a faint scrim, taking no touch", async () => {
    await renderTile(<LiveAuctionWin01 {...fixtures.someoneWon} />);
    expect(words("J")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 77, fontWeight: "700" });
    expect(words("Jane")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 22, fontWeight: "700" });
    expect(words("won the auction for $45.00")).toHaveStyle({ fontSize: 14, fontWeight: "500" });
    const layer = drawnByTile()[0];
    expect(layer).toHaveProp("pointerEvents", "none");
    expect(words("J").parent).toHaveStyle({ width: 130, height: 130, borderWidth: 3, borderColor: "#EBAE06" });
  });

  test("the shopper who won gets a success tap on the phone, once", async () => {
    const success = jest.spyOn(liveHaptics, "success").mockImplementation(() => undefined);
    await renderTile(<LiveAuctionWin01 {...fixtures.youWon} />);
    await wait(50);
    expect(success).toHaveBeenCalledTimes(1);
    success.mockRestore();
  });

  test("no tap for someone else's win, or with the phone's taps turned off", async () => {
    const success = jest.spyOn(liveHaptics, "success").mockImplementation(() => undefined);
    await renderTile(<LiveAuctionWin01 {...fixtures.someoneWon} />);
    await renderTile(<LiveAuctionWin01 {...fixtures.youWonNoHaptics} />);
    expect(success).not.toHaveBeenCalled();
    success.mockRestore();
  });

  test("the winner is told it's them: 'You won the auction for …'", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<LiveAuctionWin01 {...fixtures.youWon} />);
    expect(words("You")).toBeOnTheScreen();
    expect(words("won the auction for $60.00")).toBeOnTheScreen();
    expect(screen.queryByText("Jess", { includeHiddenElements: true })).not.toBeOnTheScreen();
    // Their own initial on the disc.
    expect(words("J")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("You won the auction for $60.00");
    announce.mockRestore();
  });

  test("everyone else hears who won, once", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<LiveAuctionWin01 {...fixtures.someoneWon} />);
    expect(announce).toHaveBeenCalledWith("Jane won the auction for $45.00");
    expect(drawnByTile()[0]).toHaveProp("accessibilityElementsHidden", true);
    announce.mockRestore();
  });

  test("it plays, then says so (the screen clears the win)", async () => {
    const onDone = jest.fn();
    await renderTile(<LiveAuctionWin01 {...fixtures.someoneWon} onDone={onDone} />);
    await wait(9_500);
    expect(onDone).toHaveBeenCalledTimes(1);
  }, 15_000);

  test("no win: nothing", async () => {
    await renderTile(<LiveAuctionWin01 {...fixtures.nothing} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and colours from the Live Layer; cleared words fall back", async () => {
    await renderTile(<LiveAuctionWin01 {...fixtures.relabelled} />);
    expect(words("takes it home for $45.00")).toHaveStyle({ color: "#FFC107" });
    expect(words("J").parent).toHaveStyle({ borderColor: "#C0C0C0" });
    await renderTile(<LiveAuctionWin01 {...fixtures.relabelled} winner={{ ...fixtures.youWon.winner }} />);
    expect(words("Yay, you")).toBeOnTheScreen();
    await renderTile(<LiveAuctionWin01 {...fixtures.wordsCleared} />);
    expect(words("You")).toBeOnTheScreen();
    expect(words("won the auction for $60.00")).toBeOnTheScreen();
  });

  test("a bad publish still draws the winner", async () => {
    await renderTile(<LiveAuctionWin01 {...fixtures.badLiveLayerValues} />);
    expect(words("Jane")).toBeOnTheScreen();
    expect(words("won the auction for $45.00")).toBeOnTheScreen();
    expect(words("J").parent).toHaveStyle({ borderColor: "#EBAE06" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a name cut short", async () => {
    await renderTile(<LiveAuctionWin01 {...fixtures.badColours} />);
    expect(words("J").parent).toHaveStyle({ borderColor: "#EBAE06" });
    expect(words("J")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(words("Jane")).toHaveStyle({ color: THEME.colors.background.light });
  });
});
