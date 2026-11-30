import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import UpcomingLiveNotifyBar01 from "./index";

type Answer = "on" | "denied" | "failed";

/** The open windows (the sheet, the dialog), drawn by the tile; none while both are closed. */
const windows = () => drawnByTile().filter((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");

/** The open window holding `title`, as a shopper sees it. */
function windowWith(title: string) {
  const window = windows().find((open) => within(open).queryByRole("header", { name: title }));
  if (!window) throw new Error(`no open window titled "${title}"`);
  return window;
}

const callbacks = () => ({
  onRemind: jest.fn<() => void>(),
  onForget: jest.fn<() => void>(),
  onOpenSettings: jest.fn<() => void>(),
  onAddToCalendar: jest.fn<() => void>(),
});

describe("UpcomingLiveNotifyBar01", () => {
  test("not reminded: one filled Notify me with a bell, on the theme's primary, 12 above the home bar", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.notReminded} />);
    const notify = screen.getByRole("button", { name: "Notify me" });
    expect(notify).toHaveTextContent("Notify me");
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.primary.light, height: 50, borderRadius: 12 });
    expect(screen.getByText("Notify me")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(notify.parent).toHaveStyle({ paddingBottom: 46, paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: "#E2E2E2" });
    expect(windows()).toHaveLength(0);
  });

  test("reminded: an outlined You're on the list with a check", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} />);
    const reminded = screen.getByRole("button", { name: "You're on the list" });
    expect(reminded).toHaveStyle({ borderColor: THEME.colors.primary.light });
    expect(reminded).not.toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(reminded).toHaveProp("accessibilityHint", "Asks to turn off the reminder");
    expect(screen.getByTestId("icon:checkmark")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Notify me" })).not.toBeOnTheScreen();
  });

  test("hidden renders nothing", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("Notify me with notifications on keeps the reminder at once and opens You're on the list, with the show's summary", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.granted} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.getByText("We'll let you know the moment Jess goes live.")).toBeOnTheScreen();
    expect(sheet.getByText("Holiday Gift Drop")).toBeOnTheScreen();
    const start = new Date(fixtures.granted.show.scheduledAtMs);
    // The tear-off is a picture of the full time below it, so a screen reader hears the time once.
    const day = sheet.getByText(String(start.getDate()), { includeHiddenElements: true });
    expect(sheet.getByText(start.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(), { includeHiddenElements: true })).toBeOnTheScreen();
    expect(day).not.toBeVisible();
    const when = start.toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    expect(sheet.getByText(when)).toBeVisible();
    expect(sheet.getByRole("button", { name: "Add to calendar" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Done" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
  });

  test("Add to calendar in You're on the list asks the screen for the calendar entry; Done closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.granted} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("You're on the list")).getByRole("button", { name: "Add to calendar" }));
    expect(on.onAddToCalendar).toHaveBeenCalledTimes(1);
    await user.press(within(windowWith("You're on the list")).getByRole("button", { name: "Done" }));
    expect(windows()).toHaveLength(0);
    expect(on.onRemind).toHaveBeenCalledTimes(1);
  });

  test("a show with no time sums up its title only", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.noTime} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.getByText("Holiday Gift Drop")).toBeOnTheScreen();
    expect(sheet.queryByText(/\d{1,2}:\d{2}/)).not.toBeOnTheScreen();
  });

  test("notifications not asked yet: Notify me asks first, without keeping the reminder yet", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByText("Turn on notifications and we'll ping you when the show starts.")).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Add to calendar instead" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Not now" })).toBeOnTheScreen();
    expect(sheet.queryByRole("button", { name: "Open settings" })).not.toBeOnTheScreen();
    expect(on.onRemind).not.toHaveBeenCalled();
  });

  test("Turn on that the phone allows keeps the reminder and turns the question into You're on the list", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    let answer: (value: Answer) => void = () => undefined;
    const onTurnOnPush = jest.fn(() => new Promise<Answer>((resolve) => { answer = resolve; }));
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(onTurnOnPush).toHaveBeenCalledTimes(1);

    // While the phone asks: a spinner, and nothing else takes a tap.
    expect(spinners()).toHaveLength(1);
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Turning on notifications");
    expect(sheetBackdrop("notify-sheet-backdrop")).toBeDisabled();
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Not now" }));
    expect(on.onRemind).not.toHaveBeenCalled();

    await act(async () => answer("on"));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(within(windowWith("You're on the list")).getByRole("button", { name: "Done" })).toBeOnTheScreen();
  });

  test.each(["denied", "failed"] as const)("Turn on answered %s still keeps the reminder and closes", async (result) => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(async () => result);
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("a Turn on that throws counts as failed: the reminder is kept and the sheet closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(() => Promise.reject(new Error("no push here")));
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush as () => Promise<Answer>} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("Not now keeps the reminder and closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Not now" }));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("Add to calendar instead keeps the reminder, asks for the calendar entry and closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Add to calendar instead" }));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(on.onAddToCalendar).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("notifications refused for good: Open settings in Turn on's place keeps the reminder and opens Settings", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(async (): Promise<Answer> => "on");
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.denied} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.queryByRole("button", { name: "Turn on notifications" })).not.toBeOnTheScreen();
    await user.press(sheet.getByRole("button", { name: "Open settings" }));
    expect(on.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(onTurnOnPush).not.toHaveBeenCalled();
    expect(windows()).toHaveLength(0);
  });

  test("an unknown permission asks like one not asked yet, never with Open settings", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.unknownPermission} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toBeOnTheScreen();
    expect(sheet.queryByRole("button", { name: "Open settings" })).not.toBeOnTheScreen();
  });

  test("no host named: the store's name fills {host}", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.noHost} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    expect(windowWith("Want a ping when Sample Store goes live?")).toBeDefined();
  });

  test("You're on the list asks before turning the reminder off; Turn off forgets it", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} {...on} />);
    await user.press(screen.getByRole("button", { name: "You're on the list" }));
    const dialog = within(windowWith("Turn off the reminder?"));
    expect(dialog.getByText("We won't let you know when Jess goes live.")).toBeOnTheScreen();
    expect(on.onForget).not.toHaveBeenCalled();
    await user.press(dialog.getByRole("button", { name: "Turn off" }));
    expect(on.onForget).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("Keep, the backdrop and Android's back leave the reminder on", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} {...on} />);
    const reminded = () => screen.getByRole("button", { name: "You're on the list" });

    await user.press(reminded());
    await user.press(within(windowWith("Turn off the reminder?")).getByRole("button", { name: "Keep" }));
    expect(windows()).toHaveLength(0);

    await user.press(reminded());
    await user.press(sheetBackdrop("confirm-dialog-backdrop"));
    expect(windows()).toHaveLength(0);

    await user.press(reminded());
    await fireEvent(windowWith("Turn off the reminder?"), "requestClose");
    expect(windows()).toHaveLength(0);

    expect(on.onForget).not.toHaveBeenCalled();
  });

  test("the backdrops are no buttons to a screen reader, and a tap on one still closes its window", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.granted} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const backdrop = sheetBackdrop("notify-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    expect(screen.getAllByRole("button", { name: "Done", includeHiddenElements: true })).toHaveLength(1);
    for (const name of ["Add to calendar", "Done"]) {
      expect(insideAnotherControl(within(windowWith("You're on the list")).getByRole("button", { name }))).toBe(false);
    }
    await user.press(backdrop);
    expect(windows()).toHaveLength(0);
  });

  test("the confirmation's backdrop is no button to a screen reader either: Keep is its one way out", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} />);
    await user.press(screen.getByRole("button", { name: "You're on the list" }));
    const backdrop = sheetBackdrop("confirm-dialog-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    expect(screen.getAllByRole("button", { name: "Keep", includeHiddenElements: true })).toHaveLength(1);
    for (const name of ["Keep", "Turn off"]) {
      expect(insideAnotherControl(within(windowWith("Turn off the reminder?")).getByRole("button", { name }))).toBe(false);
    }
  });

  test("on the question, the backdrop and Android's back are Not now: the reminder is kept", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await user.press(sheetBackdrop("notify-sheet-backdrop"));
    expect(on.onRemind).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await fireEvent(windowWith("Want a ping when Jess goes live?"), "requestClose");
    expect(on.onRemind).toHaveBeenCalledTimes(2);
    expect(windows()).toHaveLength(0);
  });

  test("the show going away closes an open sheet, and it doesn't come back open", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    await rerender(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} hidden />);
    expect(drawnByTile()).toHaveLength(0);
    await rerender(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} />);
    expect(windows()).toHaveLength(0);
  });

  test("the PM's own words, {host} filled in; an emptied message draws none", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.pmWords} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    const sheet = within(windowWith("Hear from Jess?"));
    expect(sheet.queryByText("Turn on notifications and we'll ping you when the show starts.")).not.toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Maybe later" })).toBeOnTheScreen();
  });

  test("buttons whose words a PM empties keep their default names", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.wordsCleared} />);
    await user.press(screen.getByRole("button", { name: "Notify me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toHaveTextContent("Turn on notifications");
    expect(sheet.getByRole("button", { name: "Not now" })).toHaveTextContent("Not now");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.themeColours} />);
    const notify = screen.getByRole("button", { name: "Notify me" });
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("Notify me")).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(notify.parent).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    await user.press(notify);
    expect(within(windowWith("You're on the list")).getByRole("header", { name: "You're on the list" })).toHaveStyle({ color: THEME.colors.primary.light });
  });

  test("a bad publish draws the tile's own colours, corners and height", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.badValues} />);
    const notify = screen.getByRole("button", { name: "Notify me" });
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 12, height: 64 });
    expect(screen.getByText("Notify me")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(notify.parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    await user.press(notify);
    expect(sheetBackdrop("notify-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
  });
});
