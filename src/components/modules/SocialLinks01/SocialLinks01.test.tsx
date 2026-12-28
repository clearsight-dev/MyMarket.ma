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
    expect(screen.getByRole("header", { name: "Follow Us" })).toHaveStyle({ color: colors.onBackground.light });
    expect(linkNames()).toEqual(["Facebook", "X", "Instagram", "YouTube", "TikTok", "Discord"]);
    for (const logo of ["logo-facebook", "logo-x", "logo-instagram", "logo-youtube", "logo-tiktok", "logo-discord"]) {
      expect(screen.getByTestId(`icon:${logo}`)).toHaveProp("size", 28);
    }
    expect(screen.getByTestId("icon:logo-x")).toHaveProp("color", colors.onBackground.light);
    expect(band()).toHaveStyle({ backgroundColor: "#F1F1F1", justifyContent: "space-evenly", columnGap: 0 });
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

  test("LinkedIn, Reddit, Twitch, Vimeo and Tumblr come after the first ten, each with its logo, and a tap reports its page", async () => {
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SocialLinks01 {...fixtures.allNetworks} onPressUrl={onPressUrl} />);
    expect(linkNames()).toEqual([
      "Facebook", "X", "Instagram", "YouTube", "TikTok", "Discord", "Pinterest", "Threads", "Snapchat", "WhatsApp",
      "LinkedIn", "Reddit", "Twitch", "Vimeo", "Tumblr",
    ]);
    for (const logo of ["logo-linkedin", "logo-reddit", "logo-twitch", "logo-vimeo", "logo-tumblr"]) {
      expect(screen.getByTestId(`icon:${logo}`)).toHaveProp("size", 24);
    }
    await user.press(screen.getByRole("link", { name: "LinkedIn" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://www.linkedin.com/company/examplestore");
    await user.press(screen.getByRole("link", { name: "Tumblr" }));
    expect(onPressUrl).toHaveBeenLastCalledWith("https://examplestore.tumblr.com");
  });

  test("a new network's link that isn't https is left out", async () => {
    await renderTile(<SocialLinks01 linkedinUrl="http://www.linkedin.com/company/examplestore" twitchUrl="https://www.twitch.tv/examplestore" />);
    expect(linkNames()).toEqual(["Twitch"]);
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

  test("the PM's colours written out", async () => {
    await renderTile(<SocialLinks01 {...fixtures.ownColours} />);
    expect(screen.getByRole("header", { name: "Follow Us" })).toHaveStyle({ color: "#6C5444" });
    expect(screen.getByTestId("icon:logo-x")).toHaveProp("color", "rgba(0,0,0,0.7)");
    expect(band()).toHaveStyle({ backgroundColor: "#FFF8E1" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderTile(<SocialLinks01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Follow Us" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:logo-x")).toHaveProp("color", colors.onBackground.light);
    expect(band()).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("bad Live Layer values fall back to the defaults", async () => {
    await renderTile(<SocialLinks01 {...fixtures.badLiveLayerValues} />);
    expect(linkNames()).toHaveLength(6);
    expect(band()).toHaveStyle({ justifyContent: "space-evenly", columnGap: 0 });
    expect(screen.getByTestId("icon:logo-facebook")).toHaveProp("size", 28);
    expect(band().parent).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
  });
});
