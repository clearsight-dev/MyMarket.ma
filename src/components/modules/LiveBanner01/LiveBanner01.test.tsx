import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveBanner01 from "./index";

const bannerName = "We are live now! Join us now for a live shopping experience.";

/** The banner's gradient: what its corners are drawn on. */
const gradient = () => screen.getByRole("button", { name: bannerName }).children[0];

describe("LiveBanner01", () => {
  test("while a show is on air, says so, and tapping the banner opens the show", async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBanner01 {...fixtures.onAir} onPress={onPress} onDismiss={onDismiss} />);
    expect(screen.getByText("We are live now!")).toBeOnTheScreen();
    expect(screen.getByText("Join us now for a live shopping experience.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: bannerName }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test("the close button dismisses the banner, without opening the show", async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBanner01 {...fixtures.onAir} onPress={onPress} onDismiss={onDismiss} />);
    await user.press(screen.getByRole("button", { name: "Dismiss live banner" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  test("renders nothing when no show is on air", async () => {
    await renderTile(<LiveBanner01 {...fixtures.offAir} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it, even on air", async () => {
    await renderTile(<LiveBanner01 {...fixtures.hiddenByPM} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM can stop shoppers dismissing it, and the copy takes the close button's room", async () => {
    await renderTile(<LiveBanner01 {...fixtures.onAir} />);
    expect(gradient()).toHaveStyle({ paddingRight: 36 });
    await renderTile(<LiveBanner01 {...fixtures.notDismissible} />);
    expect(screen.queryByRole("button", { name: "Dismiss live banner" })).not.toBeOnTheScreen();
    expect(gradient()).toHaveStyle({ paddingRight: 12 });
  });

  test("the PM's title, message and close label replace the defaults", async () => {
    await renderTile(<LiveBanner01 {...fixtures.storeWording} />);
    expect(screen.getByRole("button", { name: "Jamie is live! Shop the holiday ornaments drop with Sam." })).toBeOnTheScreen();
    expect(screen.getByText("Jamie is live!")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close the live banner" })).toBeOnTheScreen();
  });

  test("the close button is a white ✕ on a see-through dark circle, unless the PM sets its colours", async () => {
    await renderTile(<LiveBanner01 {...fixtures.onAir} />);
    expect(screen.getByRole("button", { name: "Dismiss live banner" })).toHaveStyle({ backgroundColor: "#00000055" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#fff");

    await renderTile(<LiveBanner01 {...fixtures.dismissButtonInStoreColors} />);
    expect(screen.getByRole("button", { name: "Dismiss live banner" })).toHaveStyle({ backgroundColor: "#ffffffcc" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#1a1a1a");
  });

  test("rounds its corners by 10 unless the PM sets them", async () => {
    await renderTile(<LiveBanner01 {...fixtures.onAir} />);
    expect(gradient()).toHaveStyle({ borderRadius: 10 });
    await renderTile(<LiveBanner01 {...fixtures.squareCorners} />);
    expect(gradient()).toHaveStyle({ borderRadius: 0 });
  });
});

describe("LiveBanner01, the strip", () => {
  const stripName = "We are LIVE NOW! Tap to watch";

  test("a full-width bar in one colour with the title centred: no camera, message, close button or corners", async () => {
    await renderTile(<LiveBanner01 {...fixtures.strip} />);
    const strip = screen.getByRole("button", { name: stripName });
    expect(strip).toHaveStyle({ backgroundColor: THEME.colors.primary.light, paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 });
    expect(strip.parent).not.toHaveStyle({ marginLeft: 12 });
    expect(screen.getByText(stripName)).toHaveStyle({ color: THEME.colors.onPrimary.light, textAlign: "center", fontSize: 15, fontWeight: "400" });
    expect(screen.queryByTestId("icon:videocam")).not.toBeOnTheScreen();
    expect(screen.queryByText("Join us now for a live shopping experience.")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Dismiss live banner" })).not.toBeOnTheScreen();
  });

  test("a tap opens the show; the PM can set the words left and the spacing", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBanner01 {...fixtures.strip} textAlign="left" spacing={{ paddingTop: 12, marginBottom: 4 }} onPress={onPress} />);
    const strip = screen.getByRole("button", { name: stripName });
    expect(screen.getByText(stripName)).toHaveStyle({ textAlign: "left" });
    expect(strip).toHaveStyle({ paddingTop: 12, paddingBottom: 8 });
    expect(strip.parent).toHaveStyle({ marginBottom: 4 });
    await user.press(strip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("LiveBanner01, a card's alignment and spacing", () => {
  test("by default the words are left, 12 round them (36 at the ✕), 12 in from the screen's sides", async () => {
    await renderTile(<LiveBanner01 {...fixtures.onAir} />);
    expect(screen.getByText("We are live now!")).toHaveStyle({ textAlign: "left" });
    expect(gradient()).toHaveStyle({ paddingTop: 12, paddingRight: 36, paddingBottom: 12, paddingLeft: 12 });
    expect(screen.getByRole("button", { name: bannerName }).parent).toHaveStyle({ marginLeft: 12, marginRight: 12 });
  });

  test("the PM can centre the words and change the spacing, side by side", async () => {
    await renderTile(<LiveBanner01 {...fixtures.centredCard} />);
    expect(screen.getByText("We are live now!")).toHaveStyle({ textAlign: "center" });
    expect(gradient()).toHaveStyle({ paddingTop: 16, paddingRight: 36, paddingBottom: 16, paddingLeft: 12 });
    expect(screen.getByRole("button", { name: bannerName }).parent).toHaveStyle({ marginLeft: 0, marginRight: 0 });
  });
});

describe("LiveBanner01, a bad publish", () => {
  test("keeps its corners between 0 and 20 when the radius is words or out of range", async () => {
    await renderTile(<LiveBanner01 {...fixtures.badRadiusInWords} />);
    expect(gradient()).toHaveStyle({ borderRadius: 10 });
    await renderTile(<LiveBanner01 {...fixtures.badRadiusTooBig} />);
    expect(gradient()).toHaveStyle({ borderRadius: 20 });
    await renderTile(<LiveBanner01 {...fixtures.badRadiusNegative} />);
    expect(gradient()).toHaveStyle({ borderRadius: 0 });
  });
});
