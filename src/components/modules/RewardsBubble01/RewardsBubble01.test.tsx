import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import RewardsBubble01 from "./index";

const { colors } = THEME;
const rewardsPage = () => screen.queryByTestId("webview");
/** The rewards page's spinner, found by what a screen reader announces. */
const loadingSpinner = (name = "Loading rewards") => screen.queryByRole("progressbar", { name });

describe("RewardsBubble01, the bubble", () => {
  test("is a round button with a gift, named for screen readers", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    expect(screen.getByRole("button", { name: "Rewards" })).toHaveStyle({ width: 52, height: 52, borderRadius: 26 });
    expect(screen.getByTestId("icon:gift")).toBeOnTheScreen();
    expect(rewardsPage()).not.toBeOnTheScreen();
  });

  test("the PM can make it bigger", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.biggerBubble} />);
    expect(screen.getByRole("button", { name: "Rewards" })).toHaveStyle({ width: 60, height: 60, borderRadius: 30 });
  });

  test("renders nothing without a link", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.noLink} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing for a link that isn't https", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.plainHttpLink} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<RewardsBubble01 {...fixtures.scriptLink} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("an icon name that doesn't exist falls back to the gift", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.unknownIcon} />);
    expect(screen.getByTestId("icon:gift")).toBeOnTheScreen();
  });
});

describe("RewardsBubble01's colours", () => {
  const bubble = () => screen.getByRole("button", { name: "Rewards" });

  test("by default: the bubble in the theme's primary with its icon in onPrimary; the page's title and close in onBackground over a grey line; the spinner the bubble's colour", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    expect(bubble()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:gift")).toHaveProp("color", colors.onPrimary.light);
    await user.press(bubble());
    const title = screen.getByRole("header", { name: "Rewards" });
    expect(title).toHaveStyle({ color: colors.onBackground.light });
    expect(title.parent).toHaveStyle({ borderBottomColor: "#D4D4D4" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", colors.onBackground.light);
    expect(loadingSpinner()).toHaveProp("color", colors.primary.light);
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.ownColours} />);
    expect(bubble()).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByTestId("icon:gift")).toHaveProp("color", "#FFF8E1");
    await user.press(bubble());
    expect(loadingSpinner()).toHaveProp("color", colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.badColours} />);
    expect(bubble()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:gift")).toHaveProp("color", colors.onPrimary.light);
  });
});

describe("RewardsBubble01, the rewards page", () => {
  test("tapping the bubble opens the rewards page in the app, signed in to the store, with a spinner screen readers announce until it loads", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    expect(screen.getByRole("header", { name: "Rewards" })).toBeOnTheScreen();
    expect(rewardsPage()).toHaveProp("source", { uri: fixtures.bubble.url });
    expect(rewardsPage()).toHaveProp("sharedCookiesEnabled", true);
    expect(rewardsPage()).toHaveProp("thirdPartyCookiesEnabled", true);
    expect(loadingSpinner()).toBeOnTheScreen();
    await fireEvent(screen.getByTestId("webview"), "loadEnd");
    expect(spinners()).toHaveLength(0);
  });

  test("the close button closes the page and leaves the bubble", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    await user.press(screen.getByRole("button", { name: "Close rewards" }));
    expect(rewardsPage()).not.toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Rewards" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Rewards" })).toBeOnTheScreen();
  });

  test("Android's back button closes the page too", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    await fireEvent(screen.getByRole("header", { name: "Rewards" }), "requestClose");
    expect(rewardsPage()).not.toBeOnTheScreen();
  });

  test("opened again, it shows the spinner again until the page loads", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    await fireEvent(screen.getByTestId("webview"), "loadEnd");
    await user.press(screen.getByRole("button", { name: "Close rewards" }));
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    expect(loadingSpinner()).toBeOnTheScreen();
  });

  test("the PM's title, icon, close label and loading label replace the defaults", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.storeWording} />);
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Example Store Rewards" }));
    expect(screen.getByRole("header", { name: "Example Store Rewards" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close Example Store Rewards" })).toBeOnTheScreen();
    expect(loadingSpinner("Opening Example Store Rewards")).toBeOnTheScreen();
  });

  test("a cleared loading label keeps the default, so the spinner is never announced without a name", async () => {
    const user = userEvent.setup();
    await renderTile(<RewardsBubble01 {...fixtures.loadingLabelCleared} />);
    await user.press(screen.getByRole("button", { name: "Rewards" }));
    expect(loadingSpinner()).toBeOnTheScreen();
  });

  test("on the web, opens the rewards page in a new tab instead", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "web");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const user = userEvent.setup();
    try {
      await renderTile(<RewardsBubble01 {...fixtures.bubble} />);
      await user.press(screen.getByRole("button", { name: "Rewards" }));
      expect(openURL).toHaveBeenCalledWith(fixtures.bubble.url);
      expect(rewardsPage()).not.toBeOnTheScreen();
    } finally {
      openURL.mockRestore();
      platform.restore();
    }
  });
});

describe("RewardsBubble01, a bad publish", () => {
  test("a size in words keeps 52, and a number for the icon keeps the gift", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("button", { name: "Rewards" })).toHaveStyle({ width: 52, height: 52 });
    expect(screen.getByTestId("icon:gift")).toBeOnTheScreen();
  });

  test("keeps the bubble between 44 and 64 across", async () => {
    await renderTile(<RewardsBubble01 {...fixtures.badSizeTooBig} />);
    expect(screen.getByRole("button", { name: "Rewards" })).toHaveStyle({ width: 64, height: 64 });
    await renderTile(<RewardsBubble01 {...fixtures.badSizeTooSmall} />);
    expect(screen.getByRole("button", { name: "Rewards" })).toHaveStyle({ width: 44, height: 44 });
  });
});
