import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SocialLinks01 from "./index";

const { colors } = THEME;

/** The icons' names for screen readers, in order. */
const linkNames = () => screen.getAllByRole("link").map((link) => link.props.accessibilityLabel);

const band = () => screen.getByTestId("social-links-band");

describe("SocialLinks01", () => {
  test("each network's logo, spread evenly across a grey band under a heading at the left, in the tile's order", async () => {
    await renderTile(<SocialLinks01 {...fixtures.spreadOnBand} />);
    expect(screen.getByRole("header", { name: "Follow Us" })).not.toHaveStyle({ textAlign: "center" });
    expect(linkNames()).toEqual(["Facebook", "X", "Instagram", "YouTube", "TikTok", "Discord"]);
    for (const logo of ["logo-facebook", "logo-x", "logo-instagram", "logo-youtube", "logo-tiktok", "logo-discord"]) {
      expect(screen.getByTestId(`icon:${logo}`)).toHaveProp("size", 28);
    }
    expect(screen.getByTestId("icon:logo-x")).toHaveProp("color", colors.text.light);
    expect(band()).toHaveStyle({ backgroundColor: colors.surface.light, justifyContent: "space-evenly", columnGap: 0 });
  });

  test("a tap reports the network's page for the screen to open", async () => {
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SocialLinks01 {...fixtures.spreadOnBand} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "Instagram" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://www.instagram.com/examplestore");
    await user.press(screen.getByRole("link", { name: "Discord" }));
    expect(onPressUrl).toHaveBeenLastCalledWith("https://discord.gg/examplestore");
  });

  test("together in the middle, the PM's gap apart, in the brand colour on no band, under a centred heading", async () => {
    await renderTile(<SocialLinks01 {...fixtures.centredNoBand} />);
    expect(screen.getByRole("header", { name: "Join the Community" })).toHaveStyle({ textAlign: "center" });
    expect(linkNames()).toEqual(["Instagram", "TikTok", "Pinterest", "Threads"]);
    expect(band()).toHaveStyle({ backgroundColor: colors.background.light, justifyContent: "center", columnGap: 20 });
    expect(screen.getByTestId("icon:logo-threads")).toHaveProp("size", 24);
    expect(screen.getByTestId("icon:logo-threads")).toHaveProp("color", colors.primary.light);
  });

  test("together at the left, with no heading; a small icon still reaches a finger's width", async () => {
    await renderTile(<SocialLinks01 {...fixtures.leftNoHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(band()).toHaveStyle({ justifyContent: "flex-start", columnGap: 16 });
    // (44 − 22) ÷ 2 round each icon.
    expect(screen.getByRole("link", { name: "Facebook" })).toHaveProp("hitSlop", 11);
  });

  test("every network, large, wraps onto another line", async () => {
    await renderTile(<SocialLinks01 {...fixtures.everyNetwork} />);
    expect(linkNames()).toEqual(["Facebook", "X", "Instagram", "YouTube", "TikTok", "Discord", "Pinterest", "Threads", "Snapchat", "WhatsApp"]);
    expect(band()).toHaveStyle({ flexWrap: "wrap" });
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveProp("hitSlop", 2);
  });

  test("the PM's words for screen readers, with the network's name in them", async () => {
    await renderTile(<SocialLinks01 {...fixtures.spokenNames} />);
    expect(linkNames()).toEqual(["Follow us on Instagram", "Follow us on YouTube"]);
  });

  test("leaves out links that aren't https and opens a good one without the spaces round it; an emptied label falls back", async () => {
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SocialLinks01 {...fixtures.badLinks} onPressUrl={onPressUrl} />);
    expect(linkNames()).toEqual(["Instagram"]);
    await user.press(screen.getByRole("link", { name: "Instagram" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://www.instagram.com/examplestore");
  });

  test("draws nothing without a network that has a link", async () => {
    await renderTile(<SocialLinks01 {...fixtures.noLinks} />);
    expect(drawnByTile()).toEqual([]);
  });

  test("bad Live Layer values fall back to the defaults", async () => {
    await renderTile(<SocialLinks01 {...fixtures.badLiveLayerValues} />);
    expect(linkNames()).toHaveLength(6);
    expect(band()).toHaveStyle({ justifyContent: "space-evenly", columnGap: 0 });
    expect(screen.getByTestId("icon:logo-facebook")).toHaveProp("size", 28);
    expect(band().parent).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
  });
});
