import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, Platform, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { blouse, fixtures } from "./fixtures";
import LiveGiveawayButton01, { SETTLE_FALLBACK_MS, type LiveGiveawayButton01Props } from "./index";

const root = () => drawnByTile()[0] as HostElement;
const pill = (name = "GIVEAWAY, 12 entries") => screen.getByRole("button", { name });
const enterButton = (name = "Enter Giveaway") => screen.getByRole("button", { name });
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}
/** The sheet's own layer: only there while the sheet is open. */
const sheetModal = () => allOfType("Modal")[0];
/** The sheet itself: the panel the title row sits in. */
const sheetPanel = (title = "Giveaway") => screen.getByRole("header", { name: title }).parent?.parent as HostElement;
/** Where the pill is across the screen: its slide in from the left edge. */
const pillOffset = (name?: string) =>
  ((StyleSheet.flatten(pill(name).parent?.props.style) ?? {}) as { transform?: { translateX: number }[] }).transform?.[0]?.translateX;

/** The tile with the screen's callbacks, which the test watches. */
async function renderGiveaway(props: LiveGiveawayButton01Props) {
  const callbacks = {
    onOpenSheet: jest.fn(),
    onCloseSheet: jest.fn(),
    onEnter: jest.fn<(name?: string) => void>(),
    onEnterWithAccountName: jest.fn<(firstName: string, lastName: string) => void>(),
    onSignInToEnter: jest.fn(),
  };
  await renderTile(<LiveGiveawayButton01 {...callbacks} {...props} />);
  return callbacks;
}

describe("LiveGiveawayButton01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("a pill with the entries so far, which opens the sheet; nothing opens by itself", async () => {
    const user = userEvent.setup();
    const { onOpenSheet } = await renderGiveaway(fixtures.open);
    expect(within(pill()).getByText("GIVEAWAY")).toBeOnTheScreen();
    expect(within(pill()).getByText("12")).toBeOnTheScreen();
    expect(within(pill()).getByText("Entries")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:gift-outline")).toBeOnTheScreen();
    expect(sheetModal()).toBeUndefined();
    await user.press(pill());
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  test("no entries yet is a real count; a count that arrives as words still shows", async () => {
    await renderGiveaway(fixtures.noEntriesYet);
    expect(pill("GIVEAWAY, 0 entries")).toBeOnTheScreen();
    await renderGiveaway(fixtures.countAsWords);
    expect(within(pill()).getByText("12")).toBeOnTheScreen();
  });

  test("the pill: the brand colour, square against the left edge and rounded on the right", async () => {
    await renderGiveaway(fixtures.open);
    expect(root()).toHaveStyle({ alignSelf: "flex-start", marginTop: 10 });
    expect(pill()).toHaveStyle({
      backgroundColor: THEME.colors.primary.light,
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      paddingVertical: 10,
      paddingLeft: 16,
      paddingRight: 10,
      gap: 8,
    });
    expect(within(pill()).getByText("GIVEAWAY")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 12, fontWeight: "700" });
    expect(within(pill()).getByText("12")).toHaveStyle({ fontSize: 12, fontWeight: "700" });
    expect(within(pill()).getByText("Entries")).toHaveStyle({ fontSize: 10, fontWeight: "600" });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("size", 22);
  });

  test("the pill slides in from beyond the left edge, once a giveaway; with reduce motion on it doesn't move", async () => {
    const spring = jest.spyOn(Animated, "spring");
    const view = await renderTile(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    expect(pillOffset()).toBe(-390);
    expect(spring).toHaveBeenCalledTimes(1);
    expect(spring.mock.calls[0][1]).toMatchObject({ toValue: 0, friction: 8, tension: 60 });
    // A new count doesn't slide it again; the next giveaway does.
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} entryCount={13} />);
    expect(spring).toHaveBeenCalledTimes(1);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    expect(spring).toHaveBeenCalledTimes(2);

    spring.mockClear();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const still = await renderTile(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await still.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    expect(spring).not.toHaveBeenCalled();
    // In place with no slide offset at all (SUP-1023 / ENG-1072).
    expect(pillOffset()).toBeUndefined();
  });

  test("SUP-1023: once the slide ends, or is stopped part way, the pill carries no slide offset; the next giveaway slides again", async () => {
    // React Native 0.88 exports no EndCallback type: the callback `start` takes.
    let finish: Parameters<Animated.CompositeAnimation["start"]>[0];
    const stop = jest.fn();
    jest.spyOn(Animated, "spring").mockImplementation(
      () => ({ start: (callback?: Parameters<Animated.CompositeAnimation["start"]>[0]) => (finish = callback), stop, reset: jest.fn() }) as unknown as Animated.CompositeAnimation,
    );
    const view = await renderTile(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    // Sliding: the offset is on the pill.
    expect(pillOffset()).toBe(-390);
    await act(async () => finish?.({ finished: true }));
    expect(pillOffset()).toBeUndefined();
    // A count changing keeps it in place, offset-free (the pill found by a sentinel label, not the tile's words).
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} entryCount={13} nudgeAccessibilityLabel="pill {count}" />);
    expect(pillOffset("pill 13")).toBeUndefined();
    // The next giveaway slides in again from the edge.
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    expect(pillOffset()).toBe(-390);
    // Stopped part way (the phone's reduce motion turned on mid-slide): stopped, and in place with no offset.
    let reduceMotionChanged: ((enabled: boolean) => void) | undefined;
    jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((_event: string, handler: (enabled: boolean) => void) => {
      reduceMotionChanged = handler;
      return { remove: jest.fn() };
    }) as unknown as typeof AccessibilityInfo.addEventListener);
    const second = await renderTile(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await second.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    expect(pillOffset()).toBe(-390);
    stop.mockClear();
    await act(async () => reduceMotionChanged?.(true));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(pillOffset()).toBeUndefined();
  });

  test("SUP-1023: a slide whose end never arrives is put in place by a SETTLE_FALLBACK_MS timer", async () => {
    // The fallback is two seconds: the slide (friction 8, tension 60) settles in about one.
    expect(SETTLE_FALLBACK_MS).toBe(2000);
    jest.spyOn(Animated, "spring").mockImplementation(
      () => ({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() }) as unknown as Animated.CompositeAnimation,
    );
    const realSetTimeout = global.setTimeout;
    const fallbacks: Array<() => void> = [];
    jest.spyOn(global, "setTimeout").mockImplementation(((handler: () => void, ms?: number, ...rest: unknown[]) => {
      if (ms === SETTLE_FALLBACK_MS) fallbacks.push(handler);
      return realSetTimeout(handler, ms === SETTLE_FALLBACK_MS ? 2 ** 31 - 1 : ms, ...rest);
    }) as unknown as typeof setTimeout);
    const view = await renderTile(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} />);
    // The spring never calls back: still sliding, one fallback armed.
    expect(pillOffset()).toBe(-390);
    expect(fallbacks).toHaveLength(1);
    await act(async () => fallbacks[0]());
    expect(pillOffset()).toBeUndefined();
    await view.rerender(<LiveGiveawayButton01 {...fixtures.open} visible={false} />);
  });

  test("the sheet: the prize card, the variant, the price struck through beside FREE, the description, the entries", async () => {
    await renderGiveaway(fixtures.sheetOpen);
    expect(sheetModal()).toHaveProp("visible", true);
    expect(screen.getByRole("header", { name: "Giveaway" })).toHaveStyle({ fontSize: 16, fontWeight: "700", letterSpacing: 0.5 });
    expect(screen.getAllByTestId("icon:gift")).toHaveLength(2);
    for (const gift of screen.getAllByTestId("icon:gift")) expect(gift).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByText("Join now for your chance to win big!")).toHaveStyle({ fontSize: 13 });
    const photo = allOfType("Image")[0];
    expect(photo).toHaveProp("source", { uri: blouse.imageUrl });
    expect(photo.parent).toHaveStyle({ width: 108, height: 135, borderRadius: 10 });
    expect(screen.getByText("LOT #226 - Flutter Sleeve Tie-Front Blouse")).toHaveStyle({ fontSize: 16, lineHeight: 21, fontWeight: "700" });
    expect(screen.getByText("Winning:")).toBeOnTheScreen();
    expect(screen.getByText("Navy / XL")).toHaveStyle({ fontSize: 14, fontWeight: "600" });
    expect(screen.getByText("Price:")).toBeOnTheScreen();
    expect(screen.getByText("$22.00")).toHaveStyle({ textDecorationLine: "line-through", fontSize: 13 });
    expect(screen.getByText("FREE")).toHaveStyle({ fontSize: 15, fontWeight: "700" });
    expect(screen.getByText("FREE").parent).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 8 });
    expect(screen.getByRole("header", { name: "About this prize" })).toBeOnTheScreen();
    expect(screen.getByText(/A breezy blouse/)).toBeOnTheScreen();
    expect(screen.getByTestId("icon:people-outline")).toBeOnTheScreen();
    expect(screen.getAllByText("Entries")).toHaveLength(2);
    expect(sheetPanel()).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 18, maxHeight: "82%", backgroundColor: THEME.colors.background.light });
    expect(enterButton()).toHaveStyle({ height: 48, borderRadius: 9999, backgroundColor: THEME.colors.primary.light });
    expect(within(enterButton()).getByText("Enter Giveaway")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 15, fontWeight: "600" });
  });

  test("before the catalogue answers: the record's photo and name, no price to strike, no description", async () => {
    await renderGiveaway(fixtures.recordOnly);
    expect(screen.getByText("LOT #226 - Flutter Sleeve Tie-Front Blouse")).toBeOnTheScreen();
    expect(screen.getByText("FREE")).toBeOnTheScreen();
    expect(screen.queryByText("$22.00")).not.toBeOnTheScreen();
    expect(screen.queryByText("About this prize")).not.toBeOnTheScreen();
    await renderGiveaway(fixtures.noPrizeYet);
    expect(screen.queryByText("FREE")).not.toBeOnTheScreen();
    expect(enterButton()).toBeEnabled();
  });

  test("Enter, signed in, enters", async () => {
    const user = userEvent.setup();
    const { onEnter, onSignInToEnter } = await renderGiveaway(fixtures.sheetOpen);
    await user.press(enterButton());
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onEnter).toHaveBeenCalledWith(undefined);
    expect(onSignInToEnter).not.toHaveBeenCalled();
  });

  test("Enter, signed out, closes the sheet and asks for a sign-in only once the sheet has gone", async () => {
    const user = userEvent.setup();
    const { onEnter, onCloseSheet, onSignInToEnter } = await renderGiveaway(fixtures.signedOut);
    const sheet = sheetModal();
    await user.press(enterButton());
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
    expect(onSignInToEnter).not.toHaveBeenCalled();
    await act(async () => {
      sheet.props.onDismiss?.();
    });
    expect(onSignInToEnter).toHaveBeenCalledTimes(1);
    expect(onEnter).not.toHaveBeenCalled();
  });

  test("if the sheet never says it has gone, the sign-in is asked for half a second later anyway, once", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const { onSignInToEnter } = await renderGiveaway(fixtures.signedOut);
    const sheet = sheetModal();
    await user.press(enterButton());
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(onSignInToEnter).toHaveBeenCalledTimes(1);
    await act(async () => {
      sheet.props.onDismiss?.();
    });
    expect(onSignInToEnter).toHaveBeenCalledTimes(1);
  });

  test("while a signed-in shopper's name loads, Enter waits", async () => {
    const user = userEvent.setup();
    const { onEnter } = await renderGiveaway(fixtures.waitingForName);
    expect(enterButton()).toBeDisabled();
    await user.press(enterButton());
    expect(onEnter).not.toHaveBeenCalled();
  });

  test("no name in the room: \"Entering As:\" asks for one above Enter, and Enter carries it", async () => {
    const user = userEvent.setup();
    const { onEnter } = await renderGiveaway(fixtures.askForName);
    expect(screen.getByText("Entering As:")).toBeOnTheScreen();
    const field = screen.getByLabelText("Enter your name");
    expect(field).toHaveProp("maxLength", 24);
    expect(enterButton()).toBeDisabled();
    await fireEvent.changeText(field, "  Jane  ");
    expect(enterButton()).toBeEnabled();
    await user.press(enterButton());
    expect(onEnter).toHaveBeenLastCalledWith("Jane");
    await fireEvent(field, "submitEditing");
    expect(onEnter).toHaveBeenCalledTimes(2);
  });

  // ENG-686, option A (decided 2026-10-19, Head of Engineering): the comment box's way, for giveaways too.
  test("an account with no first name: \"Entering As:\" asks for a first and a last name, starting from the account, and Enter carries both", async () => {
    const user = userEvent.setup();
    const { onEnter, onEnterWithAccountName } = await renderGiveaway(fixtures.askForAccountName);
    expect(screen.getByText("Entering As:")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Enter your name")).not.toBeOnTheScreen();
    const first = screen.getByLabelText("First name");
    const last = screen.getByLabelText("Last name");
    expect(first).toHaveProp("value", "");
    expect(last).toHaveProp("value", "Doe");
    expect(first).toHaveProp("maxLength", 24);
    expect(first).toHaveProp("returnKeyType", "next");
    expect(last).toHaveProp("returnKeyType", "done");
    // The first name is needed (spaces aren't one); the last isn't.
    expect(enterButton()).toBeDisabled();
    await fireEvent.changeText(first, "   ");
    expect(enterButton()).toBeDisabled();
    await fireEvent.changeText(first, " Jane ");
    await user.press(enterButton());
    expect(onEnterWithAccountName).toHaveBeenLastCalledWith("Jane", "Doe");
    await fireEvent.changeText(last, "");
    await fireEvent(last, "submitEditing");
    expect(onEnterWithAccountName).toHaveBeenLastCalledWith("Jane", "");
    expect(onEnter).not.toHaveBeenCalled();
  });

  test("a name that didn't go on the account says so, read out, and Enter can be tried again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    await renderGiveaway(fixtures.accountNameNotSaved);
    const message = screen.getByText("Couldn't save your name. Try again.");
    expect(message).toHaveProp("accessibilityRole", "alert");
    expect(message).toHaveStyle({ color: "#B3261E" });
    expect(announce).toHaveBeenCalledWith("Couldn't save your name. Try again.");
    await fireEvent.changeText(screen.getByLabelText("First name"), "Jane");
    expect(enterButton()).toBeEnabled();
  });

  test("the account's fields and its failure take their words from the Live Layer, their defaults when cleared", async () => {
    const words = { firstNamePlaceholder: "Given name", lastNamePlaceholder: "Family name", nameSaveFailedMessage: "Not saved" };
    await renderGiveaway({ ...fixtures.accountNameNotSaved, ...words });
    expect(screen.getByLabelText("Given name")).toBeOnTheScreen();
    expect(screen.getByLabelText("Family name")).toBeOnTheScreen();
    expect(screen.getByText("Not saved")).toBeOnTheScreen();
    await renderGiveaway({ ...fixtures.accountNameNotSaved, firstNamePlaceholder: "", lastNamePlaceholder: "", nameSaveFailedMessage: "" });
    expect(screen.getAllByLabelText("First name").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Last name").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Couldn't save your name. Try again.").length).toBeGreaterThan(0);
  });

  // Decided 2026-10-19 (Head of Engineering): nobody watching goes by the show's team's names.
  test("\"Entering As:\" refuses a name the show's team goes by as it is typed, with the reason read out", async () => {
    const user = userEvent.setup();
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    const isNameAllowed = (name: string) => name.toLowerCase() !== "moderator";
    const { onEnter } = await renderGiveaway({ ...fixtures.askForName, isNameAllowed });
    const field = screen.getByLabelText("Enter your name");
    await fireEvent.changeText(field, "Moderator");
    const message = screen.getByText("That name is kept for the show's team. Choose another.");
    expect(message).toHaveProp("accessibilityRole", "alert");
    expect(message).toHaveStyle({ color: "#B3261E" });
    expect(announce).toHaveBeenCalledWith("That name is kept for the show's team. Choose another.");
    expect(enterButton()).toBeDisabled();
    await fireEvent(field, "submitEditing");
    expect(onEnter).not.toHaveBeenCalled();
    await fireEvent.changeText(field, "Mo");
    expect(screen.queryByText("That name is kept for the show's team. Choose another.")).not.toBeOnTheScreen();
    await user.press(enterButton());
    expect(onEnter).toHaveBeenLastCalledWith("Mo");
  });

  test("with the account's two fields, the whole name is checked: a team name is refused, a real name with the word in it isn't", async () => {
    const isNameAllowed = (name: string) => name !== "Host";
    const { onEnterWithAccountName } = await renderGiveaway({ ...fixtures.askForAccountName, accountName: { firstName: "Host", lastName: "" }, isNameAllowed });
    expect(screen.getByText("That name is kept for the show's team. Choose another.")).toBeOnTheScreen();
    expect(enterButton()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Last name"), "Smith");
    expect(screen.queryByText("That name is kept for the show's team. Choose another.")).not.toBeOnTheScreen();
    await fireEvent(screen.getByLabelText("Last name"), "submitEditing");
    expect(onEnterWithAccountName).toHaveBeenLastCalledWith("Host", "Smith");
  });

  test("the team-name message takes its words from the Live Layer", async () => {
    await renderGiveaway({ ...fixtures.askForName, isNameAllowed: () => false, nameNotAllowedMessage: "Not that one" });
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "Host");
    expect(screen.getByText("Not that one")).toBeOnTheScreen();
  });

  test("the team-name message falls back to its default when cleared", async () => {
    await renderGiveaway({ ...fixtures.askForName, isNameAllowed: () => false, nameNotAllowedMessage: "" });
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "Host");
    expect(screen.getByText("That name is kept for the show's team. Choose another.")).toBeOnTheScreen();
  });

  test("while the entry is on its way, a labelled spinner takes the button's place", async () => {
    await renderGiveaway(fixtures.entering);
    expect(spinners()).toHaveLength(1);
    expect(screen.getByLabelText("Entering the giveaway")).toHaveProp("accessibilityRole", "progressbar");
    expect(screen.queryByRole("button", { name: "Enter Giveaway" })).not.toBeOnTheScreen();
  });

  test("entered: the message in the button's place", async () => {
    await renderGiveaway(fixtures.entered);
    expect(screen.getByText("You're officially part of the giveaway, good luck!")).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 14, fontWeight: "600" });
    expect(screen.queryByRole("button", { name: "Enter Giveaway" })).not.toBeOnTheScreen();
    expect(within(pill("GIVEAWAY, 13 entries")).getByText("13")).toBeOnTheScreen();
  });

  test("an entry that didn't go through says so, read out, and Enter can be tried again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    await renderGiveaway(fixtures.failed);
    const message = screen.getByText("Couldn't enter the giveaway. Try again.");
    expect(message).toHaveProp("accessibilityRole", "alert");
    expect(message).toHaveStyle({ color: "#B3261E" });
    expect(announce).toHaveBeenCalledWith("Couldn't enter the giveaway. Try again.");
    expect(enterButton()).toBeEnabled();
  });

  test("the description can be turned off", async () => {
    await renderGiveaway(fixtures.descriptionOff);
    expect(screen.queryByText("About this prize")).not.toBeOnTheScreen();
    expect(screen.queryByText(/A breezy blouse/)).not.toBeOnTheScreen();
  });

  test("the close button, the backdrop and Android's back close the sheet", async () => {
    const user = userEvent.setup();
    const { onCloseSheet } = await renderGiveaway(fixtures.sheetOpen);
    await user.press(screen.getByRole("button", { name: "Close" }));
    await user.press(sheetBackdrop("giveaway-sheet-backdrop"));
    await act(async () => {
      sheetModal().props.onRequestClose?.();
    });
    expect(onCloseSheet).toHaveBeenCalledTimes(3);
  });

  test("the sheet's Close is the only Close a screen reader finds: the backdrop is no button to it, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    const { onCloseSheet } = await renderGiveaway(fixtures.sheetOpen);
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("giveaway-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    await user.press(backdrop);
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("no control sits inside another", async () => {
    await renderGiveaway(fixtures.askForName);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });

  test("hidden by the screen (no giveaway open, drawn, or the show isn't on air): nothing renders", async () => {
    await renderGiveaway(fixtures.hidden);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with reduce motion on, the sheet appears without sliding", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderGiveaway(fixtures.sheetOpen);
    expect(sheetModal()).toHaveProp("animationType", "none");
  });

  test("takes its words from the Live Layer", async () => {
    await renderGiveaway(fixtures.relabelled);
    expect(pill("WIN IT giveaway with 12 in")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Win this" })).toBeOnTheScreen();
    for (const words of ["Free to enter", "Size:", "Worth:", "ON US", "Your name:"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Details" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Name")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Count me in" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    await renderGiveaway(fixtures.relabelledEntered);
    expect(screen.getByText("You're in!")).toBeOnTheScreen();
    await renderGiveaway(fixtures.relabelledFailed);
    expect(screen.getByText("Try that again")).toBeOnTheScreen();
    await renderGiveaway(fixtures.relabelledEntering);
    expect(screen.getByLabelText("One moment")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderGiveaway(fixtures.wordsCleared);
    expect(pill()).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Giveaway" })).toBeOnTheScreen();
    for (const words of ["Join now for your chance to win big!", "Winning:", "Price:", "FREE", "Entering As:"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "About this prize" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Enter your name")).toBeOnTheScreen();
    expect(enterButton()).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    await renderGiveaway({ ...fixtures.wordsCleared, entered: true });
    expect(screen.getByText("You're officially part of the giveaway, good luck!")).toBeOnTheScreen();
    await renderGiveaway({ ...fixtures.wordsCleared, entryFailed: true });
    expect(screen.getByText("Couldn't enter the giveaway. Try again.")).toBeOnTheScreen();
    await renderGiveaway({ ...fixtures.wordsCleared, entering: true });
    expect(screen.getByLabelText("Entering the giveaway")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderGiveaway(fixtures.restyled);
    expect(pill()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(within(pill()).getByText("GIVEAWAY")).toHaveStyle({ color: "#FFF8E1" });
    expect(root()).toHaveStyle({ marginTop: 4, marginLeft: 8 });
    expect(sheetPanel()).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Navy / XL")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(enterButton()).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(within(enterButton()).getByText("Enter Giveaway")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("FREE").parent).toHaveStyle({ backgroundColor: "#E2E2E2" });
  });

  test("the name's placeholder and the entry-failed message take the PM's colours; by default grey and red (§6.2 rule 17)", async () => {
    await renderGiveaway({ ...fixtures.askForName, ...fixtures.ownTextColors });
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#101010");
    await renderGiveaway({ ...fixtures.failed, ...fixtures.ownTextColors });
    expect(screen.getByText("Couldn't enter the giveaway. Try again.")).toHaveStyle({ color: "#202020" });
    await renderGiveaway(fixtures.askForName);
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#707070");
    await renderGiveaway(fixtures.failed);
    expect(screen.getByText("Couldn't enter the giveaway. Try again.")).toHaveStyle({ color: "#B3261E" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderGiveaway(fixtures.badColours);
    expect(pill()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(within(pill()).getByText("GIVEAWAY")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(sheetPanel()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("Navy / XL")).toHaveStyle({ color: THEME.colors.onBackground.light });
    for (const gift of screen.getAllByTestId("icon:gift")) expect(gift).toHaveProp("color", THEME.colors.primary.light);
    expect(enterButton()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(within(enterButton()).getByText("Enter Giveaway")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("FREE").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    await renderGiveaway({ ...fixtures.askForName, ...fixtures.badColours });
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#707070");
    await renderGiveaway({ ...fixtures.failed, ...fixtures.badColours });
    expect(screen.getByText("Couldn't enter the giveaway. Try again.")).toHaveStyle({ color: "#B3261E" });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderGiveaway(fixtures.badLiveLayerValues);
    expect(pill()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(root()).toHaveStyle({ marginTop: 10 });
    expect(root()).not.toHaveStyle({ marginLeft: -1 });
    expect(enterButton()).toBeOnTheScreen();
    expect(screen.getByText("Navy / XL")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("header", { name: "About this prize" })).toBeOnTheScreen();
  });
});

describe("LiveGiveawayButton01, its sheet asking for a name over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    await renderGiveaway(fixtures.askForName);
    await layOutKeyboardRoom();
    expect(keyboardRoomPadding()).toBe(0);
    await keyboard.up(300);
    // React Native's height leaves out the navigation bar under the keyboard: the safe area's 34 goes back on.
    expect(keyboardRoomPadding()).toBe(300 + 34);
    // Android says it went with the visible area's height, which left KeyboardAvoidingView a gap: none now.
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });

  test("on iOS, KeyboardAvoidingView lifts it by what the keyboard covers, as before", async () => {
    const keyboard = fakeKeyboard();
    await renderGiveaway(fixtures.askForName);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
