import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, replays } from "./fixtures";
import UpcomingLiveLastReplay01 from "./index";

/** The pictures drawn, by address. */
function pictures(): unknown[] {
  const found: unknown[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element.props.source);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

const NOV_24 = new Date("2026-11-24T20:58:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric" });
const card = (title = "Holiday Jewelry Live, Part 2") => screen.getByRole("button", { name: `Watch the replay: ${title}` });

describe("UpcomingLiveLastReplay01", () => {
  test("shows the heading and a card for the newest recording: its cover, title and details", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.latest} />);
    expect(screen.getByRole("header", { name: "Can't wait? Catch the last one" })).toBeOnTheScreen();
    expect(card()).toBeOnTheScreen();
    expect(screen.getByText("Holiday Jewelry Live, Part 2")).toBeOnTheScreen();
    expect(screen.getByText(`Replay · ${NOV_24} · 3 items`)).toBeOnTheScreen();
    expect(pictures()).toEqual([{ uri: "https://cdn.example.com/replays/feed-301/cover.jpg" }]);
  });

  test("the card opens the recording", async () => {
    const onOpenReplay = jest.fn();
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.latest} onOpenReplay={onOpenReplay} />);
    await userEvent.press(card());
    expect(onOpenReplay).toHaveBeenCalledWith(replays.latest);
  });

  test("one product says one item; none leaves the count out", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.oneItem} />);
    expect(screen.getByText(`Replay · ${NOV_24} · 1 item`)).toBeOnTheScreen();
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.noProducts} />);
    expect(screen.getByText(`Replay · ${NOV_24}`)).toBeOnTheScreen();
  });

  test("with no cover the frame grab shows; with no picture and no date, the play mark and the word alone", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.frameOnly} />);
    expect(pictures()).toEqual([{ uri: "https://cdn.example.com/replays/feed-301/frame.jpg" }]);
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.noPicture} />);
    expect(pictures()).toEqual([]);
    expect(screen.getByText("Replay · 3 items")).toBeOnTheScreen();
  });

  test("draws nothing with no recording, or when hidden", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.none} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByText("Can't wait? Catch the last one")).not.toBeOnTheScreen();
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.hidden} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the heading can be turned off; the card stays", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.noHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(card()).toBeOnTheScreen();
  });

  test("the store's words and look", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.restyled} />);
    expect(screen.getByRole("header", { name: "Missed the last one?" })).toBeOnTheScreen();
    expect(screen.getByText(`Recorded · ${NOV_24} · 3 pieces`)).toHaveStyle({ color: "#BDBDBD" });
    expect(screen.getByText("Holiday Jewelry Live, Part 2")).toHaveStyle({ color: "#FFFFFF" });
    expect(StyleSheet.flatten(card().props.style)).toMatchObject({ backgroundColor: "#1B1B1B", borderRadius: 4 });
  });

  test("by default the card is light grey, its title the theme's words colour and its details grey", async () => {
    await renderTile(<UpcomingLiveLastReplay01 {...fixtures.latest} />);
    expect(StyleSheet.flatten(card().props.style)).toMatchObject({ backgroundColor: "#F6F6F6", borderRadius: 12 });
    expect(screen.getByText("Holiday Jewelry Live, Part 2")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText(`Replay · ${NOV_24} · 3 items`)).toHaveStyle({ color: "#707070" });
  });
});
