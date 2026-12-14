import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import UpcomingLiveNotifyBar01 from "./index";

type Answer = "on" | "denied" | "failed";

/** The open window (the sheet), drawn by the tile; none while it is closed. */
const windows = () => drawnByTile().filter((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");

/** The open window holding `title`, as a shopper sees it. */
function windowWith(title: string) {
  const window = windows().find((open) => within(open).queryByRole("header", { name: title }));
  if (!window) throw new Error(`no open window titled "${title}"`);
  return window;
}

const callbacks = () => ({
  onOpenSettings: jest.fn<() => void>(),
  onAddToCalendar: jest.fn<() => void>(),
});

/** Remind me, then a Turn on the phone allows: the sheet that ends on "You're on the list". */
async function turnOnToTheList(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByRole("button", { name: "Remind me" }));
  await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
}

const allowed = jest.fn(async (): Promise<Answer> => "on");

describe("UpcomingLiveNotifyBar01", () => {
  test("one filled Remind me with a bell, on the theme's primary, 12 above the home bar", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.notReminded} />);
    const notify = screen.getByRole("button", { name: "Remind me" });
    expect(notify).toHaveTextContent("Remind me");
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.primary.light, height: 50, borderRadius: 12 });
    expect(screen.getByText("Remind me")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(notify.parent).toHaveStyle({ paddingBottom: 46, paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: "#E2E2E2" });
    expect(windows()).toHaveLength(0);
  });

  test("notifications on: the bar still reads Remind me, and opens You're on the list with Add to calendar", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} {...on} />);
    const remind = screen.getByRole("button", { name: "Remind me" });
    expect(within(remind).getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:calendar-outline")).not.toBeOnTheScreen();
    expect(windows()).toHaveLength(0);
    await user.press(remind);
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.queryByRole("button", { name: "Turn on notifications" })).not.toBeOnTheScreen();
    await user.press(sheet.getByRole("button", { name: "Add to calendar" }));
    expect(on.onAddToCalendar).toHaveBeenCalledTimes(1);
  });

  test("a bare GMT from the phone gets its offset (iOS writes India's zone as \"GMT\", ENG-1121)", async () => {
    const user = userEvent.setup();
    const toLocaleString = jest.spyOn(Date.prototype, "toLocaleString").mockReturnValue("Wednesday, December 2 at 2:42 AM GMT");
    const offset = jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-330);
    try {
      await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} onTurnOnPush={allowed} />);
      await turnOnToTheList(user);
      expect(within(windowWith("You're on the list")).getByText("Wednesday, December 2 at 2:42 AM GMT+5:30")).toBeVisible();
    } finally {
      toLocaleString.mockRestore();
      offset.mockRestore();
    }
  });

  test("Remind me reads the phone afresh: its answer decides the sheet, and a failed read falls back to notificationsOn", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.notReminded} checkNotificationsOn={async () => true} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    expect(windowWith("You're on the list")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Done" }));
    await rerender(<UpcomingLiveNotifyBar01 {...fixtures.reminded} checkNotificationsOn={async () => false} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    expect(windowWith("Want a ping when Jess goes live?")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Not now" }));
    await rerender(<UpcomingLiveNotifyBar01 {...fixtures.reminded} checkNotificationsOn={async () => Promise.reject(new Error("no push"))} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    expect(windowWith("You're on the list")).toBeTruthy();
  });

  test("a Remind me that ends with notifications on counts; the bar shows no count (the hero does)", async () => {
    const user = userEvent.setup();
    const onReminded = jest.fn(async (): Promise<number | null> => 42);
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.notReminded} checkNotificationsOn={async () => true} onReminded={onReminded} />);
    expect(screen.queryByText(/waiting/)).toBeNull();
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    expect(onReminded).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/42/)).toBeNull();
  });

  test("Turn on that the phone allows counts; Not now doesn't", async () => {
    const user = userEvent.setup();
    const onReminded = jest.fn(async (): Promise<number | null> => 7);
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} onTurnOnPush={allowed} onReminded={onReminded} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Not now" }));
    expect(onReminded).not.toHaveBeenCalled();
    await turnOnToTheList(user);
    expect(onReminded).toHaveBeenCalledTimes(1);
  });

  test("hidden renders nothing", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a Turn on the phone allows ends on You're on the list, with the show's summary; there is nothing to turn off", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} onTurnOnPush={allowed} />);
    await turnOnToTheList(user);
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.getByText("We'll let you know the moment Jess goes live.")).toBeOnTheScreen();
    expect(sheet.getByText("Holiday Gift Drop")).toBeOnTheScreen();
    const start = new Date(fixtures.undetermined.show.scheduledAtMs);
    // The tear-off is a picture of the full time below it, so a screen reader hears the time once.
    const day = sheet.getByText(String(start.getDate()), { includeHiddenElements: true });
    expect(sheet.getByText(start.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(), { includeHiddenElements: true })).toBeOnTheScreen();
    expect(day).not.toBeVisible();
    const when = start.toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    expect(sheet.getByText(when)).toBeVisible();
    expect(sheet.getByRole("button", { name: "Add to calendar" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Done" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(sheet.queryByRole("button", { name: /turn off/i })).not.toBeOnTheScreen();
  });

  test("Add to calendar in You're on the list asks the screen for the calendar entry; Done closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={allowed} />);
    await turnOnToTheList(user);
    await user.press(within(windowWith("You're on the list")).getByRole("button", { name: "Add to calendar" }));
    expect(on.onAddToCalendar).toHaveBeenCalledTimes(1);
    await user.press(within(windowWith("You're on the list")).getByRole("button", { name: "Done" }));
    expect(windows()).toHaveLength(0);
  });

  test("a show with no time sums up its title only", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.noTime} onTurnOnPush={allowed} />);
    await turnOnToTheList(user);
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.getByText("Holiday Gift Drop")).toBeOnTheScreen();
    expect(sheet.queryByText(/\d{1,2}:\d{2}/)).not.toBeOnTheScreen();
  });

  test("notifications not asked yet: Remind me asks first", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByText("Turn on notifications and we'll ping you when the show starts.")).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Add to calendar instead" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Not now" })).toBeOnTheScreen();
    expect(sheet.queryByRole("button", { name: "Open settings" })).not.toBeOnTheScreen();
  });

  test("Turn on that the phone allows turns the question into You're on the list", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    let answer: (value: Answer) => void = () => undefined;
    const onTurnOnPush = jest.fn(() => new Promise<Answer>((resolve) => { answer = resolve; }));
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(onTurnOnPush).toHaveBeenCalledTimes(1);

    // While the phone asks: a spinner, and nothing else takes a tap.
    expect(spinners()).toHaveLength(1);
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Turning on notifications");
    expect(sheetBackdrop("notify-sheet-backdrop")).toBeDisabled();
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Not now" }));
    expect(windowWith("Want a ping when Jess goes live?")).toBeDefined();

    await act(async () => answer("on"));
    expect(within(windowWith("You're on the list")).getByRole("button", { name: "Done" })).toBeOnTheScreen();
  });

  test("Turn on answered failed closes the question", async () => {
    const user = userEvent.setup();
    const onTurnOnPush = jest.fn(async (): Promise<Answer> => "failed");
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(windows()).toHaveLength(0);
  });

  test("Turn on answered denied (Android's not-decided after Don't allow) keeps the question, now Open settings", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(async (): Promise<Answer> => "denied");
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.queryByRole("button", { name: "Turn on notifications" })).not.toBeOnTheScreen();
    await user.press(sheet.getByRole("button", { name: "Open settings" }));
    expect(on.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(onTurnOnPush).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("a Turn on that throws counts as failed: the sheet closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(() => Promise.reject(new Error("no push here")));
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} onTurnOnPush={onTurnOnPush as () => Promise<Answer>} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Turn on notifications" }));
    expect(windows()).toHaveLength(0);
  });

  test("Not now closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Not now" }));
    expect(windows()).toHaveLength(0);
  });

  test("Add to calendar instead asks for the calendar entry and closes", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} {...on} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(within(windowWith("Want a ping when Jess goes live?")).getByRole("button", { name: "Add to calendar instead" }));
    expect(on.onAddToCalendar).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("notifications refused for good: Open settings in Turn on's place opens Settings", async () => {
    const user = userEvent.setup();
    const on = callbacks();
    const onTurnOnPush = jest.fn(async (): Promise<Answer> => "on");
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.denied} {...on} onTurnOnPush={onTurnOnPush} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.queryByRole("button", { name: "Turn on notifications" })).not.toBeOnTheScreen();
    await user.press(sheet.getByRole("button", { name: "Open settings" }));
    expect(on.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(onTurnOnPush).not.toHaveBeenCalled();
    expect(windows()).toHaveLength(0);
  });

  test("an unknown permission asks like one not asked yet, never with Open settings", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.unknownPermission} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toBeOnTheScreen();
    expect(sheet.queryByRole("button", { name: "Open settings" })).not.toBeOnTheScreen();
  });

  test("no host named: the store's name fills {host}", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.noHost} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    expect(windowWith("Want a ping when Sample Store goes live?")).toBeDefined();
  });

  test("the backdrop is no button to a screen reader, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} onTurnOnPush={allowed} />);
    await turnOnToTheList(user);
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

  test("on the question, the backdrop and Android's back are Not now", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await user.press(sheetBackdrop("notify-sheet-backdrop"));
    expect(windows()).toHaveLength(0);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    await fireEvent(windowWith("Want a ping when Jess goes live?"), "requestClose");
    expect(windows()).toHaveLength(0);
  });

  test("the show going away closes an open sheet, and it doesn't come back open", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.undetermined} />);
    await user.press(screen.getByRole("button", { name: "Remind me" }));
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
    await user.press(screen.getByRole("button", { name: "Remind me" }));
    const sheet = within(windowWith("Want a ping when Jess goes live?"));
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toHaveTextContent("Turn on notifications");
    expect(sheet.getByRole("button", { name: "Not now" })).toHaveTextContent("Not now");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.themeColours} />);
    const notify = screen.getByRole("button", { name: "Remind me" });
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("Remind me")).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(notify.parent).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    await user.press(notify);
    expect(within(windowWith("Want a ping when Jess goes live?")).getByRole("header", { name: "Want a ping when Jess goes live?" })).toHaveStyle({ color: THEME.colors.primary.light });
  });

  test("a bad publish draws the tile's own colours, corners and height", async () => {
    const user = userEvent.setup();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.badValues} />);
    const notify = screen.getByRole("button", { name: "Remind me" });
    expect(notify).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 12, height: 64 });
    expect(screen.getByText("Remind me")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(notify.parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    await user.press(notify);
    expect(sheetBackdrop("notify-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
  });
});

describe("UpcomingLiveNotifyBar01: subscribed", () => {
  const subscribedName = "Reminder set, tap for options";

  test("subscribed: outlined in the primary, a tick and Reminder set; a tap opens the sheet, where a small red Remove reminder takes it back", async () => {
    const onUnremind = jest.fn(async () => 4);
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} reminded onUnremind={onUnremind} />);
    const button = screen.getByRole("button", { name: subscribedName });
    expect(button).toHaveTextContent("Reminder set");
    expect(within(button).getByTestId("icon:checkmark-circle")).toBeOnTheScreen();
    expect(button).toHaveStyle({ borderColor: THEME.colors.primary.light, backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("Reminder set")).toHaveStyle({ color: THEME.colors.primary.light });
    await userEvent.setup().press(button);
    expect(onUnremind).not.toHaveBeenCalled();
    const sheet = windowWith("You're on the list");
    const remove = within(sheet).getByRole("button", { name: "Remove reminder" });
    expect(within(remove).getByText("Remove reminder")).toHaveStyle({ color: "#D92D20", fontSize: 13 });
    await userEvent.setup().press(remove);
    expect(onUnremind).toHaveBeenCalledTimes(1);
  });

  test("the PM's words and colour for Remove reminder apply", async () => {
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} reminded removeReminderLabel="Cancel reminder" removeColor="#B00020" />);
    await userEvent.setup().press(screen.getByRole("button", { name: subscribedName }));
    expect(within(windowWith("You're on the list")).getByText("Cancel reminder")).toHaveStyle({ color: "#B00020" });
  });

  test("not subscribed: the filled Remind me, as before; the PM's subscribed words apply once subscribed", async () => {
    const first = await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} remindedLabel="Reminded" />);
    expect(screen.getByRole("button", { name: "Remind me" })).toBeOnTheScreen();
    first.unmount();
    await renderTile(<UpcomingLiveNotifyBar01 {...fixtures.reminded} remindedLabel="Reminded" reminded />);
    expect(screen.getByRole("button", { name: subscribedName })).toHaveTextContent("Reminded");
  });
});
