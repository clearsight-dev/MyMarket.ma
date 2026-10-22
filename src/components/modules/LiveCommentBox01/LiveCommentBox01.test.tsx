import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, Keyboard, Platform, StyleSheet, TextInput } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveCommentBox01, { type LiveCommentBox01Props } from "./index";

/** The comment box: the field a shopper types into. */
const field = (label = "Add a comment") => screen.getByLabelText(label);
/** The name sheet's window; undefined while it's closed. */
const nameSheet = () =>
  drawnByTile()
    .flatMap((drawn) => (typeof drawn === "string" ? [] : drawn.children))
    .find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal" && drawn.props.visible !== false);

/** The tile with the screen's callbacks, which the test watches. */
async function renderBox(props: LiveCommentBox01Props = {}) {
  const onSend = jest.fn<(text: string) => void>();
  const onSaveName = jest.fn(async (_name: string) => true);
  const onSaveAccountName = jest.fn(async (_firstName: string, _lastName: string) => true);
  const callbacks = { onSend, onSaveName, onSaveAccountName };
  const view = await renderTile(<LiveCommentBox01 {...callbacks} {...props} />);
  const rerender = (next: LiveCommentBox01Props) => view.rerender(<LiveCommentBox01 {...callbacks} {...next} />);
  return { onSend, onSaveName, onSaveAccountName, rerender };
}

describe("LiveCommentBox01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("tells the screen when the box takes typing and when it lets go (the screen lifts only for this keyboard)", async () => {
    const onTypingChange = jest.fn();
    await renderBox({ ...fixtures.named, onTypingChange });
    await fireEvent(field(), "focus");
    expect(onTypingChange).toHaveBeenLastCalledWith(true);
    await fireEvent(field(), "blur");
    expect(onTypingChange).toHaveBeenLastCalledWith(false);
  });

  test("Send sends what is typed, trimmed, and empties the box; so does the keyboard's return key", async () => {
    const user = userEvent.setup();
    const { onSend } = await renderBox(fixtures.named);
    expect(field()).toHaveProp("placeholder", "Add a Comment ...");
    await fireEvent.changeText(field(), "  Size M please ");
    await user.press(screen.getByRole("button", { name: "Send comment" }));
    expect(onSend).toHaveBeenLastCalledWith("Size M please");
    expect(field()).toHaveProp("value", "");
    await fireEvent.changeText(field(), "Love it");
    await fireEvent(field(), "submitEditing");
    expect(onSend).toHaveBeenLastCalledWith("Love it");
    expect(onSend).toHaveBeenCalledTimes(2);
  });

  test("nothing typed (or only spaces): Send is off", async () => {
    const user = userEvent.setup();
    const { onSend } = await renderBox(fixtures.named);
    const send = screen.getByRole("button", { name: "Send comment" });
    expect(send).toHaveProp("accessibilityState", { disabled: true, busy: false });
    await fireEvent.changeText(field(), "   ");
    await user.press(send);
    expect(onSend).not.toHaveBeenCalled();
  });

  test("200 characters at most: the box stops there, and the count of what's left shows over the last 20", async () => {
    await renderBox(fixtures.named);
    expect(field()).toHaveProp("maxLength", 200);
    await fireEvent.changeText(field(), "a".repeat(179));
    expect(screen.queryByText("21")).not.toBeOnTheScreen();
    await fireEvent.changeText(field(), "a".repeat(185));
    expect(screen.getByText("15")).toBeOnTheScreen();
    expect(screen.getByLabelText("15 characters left")).toBeOnTheScreen();
    await fireEvent.changeText(field(), "a".repeat(200));
    expect(screen.getByLabelText("0 characters left")).toHaveStyle({ opacity: 1 });
  });

  test("a tapped name goes in front as \"@name\", replacing the last one; Send cuts a reply that ran past 200", async () => {
    const user = userEvent.setup();
    const { onSend, rerender } = await renderBox(fixtures.named);
    await fireEvent.changeText(field(), "love that");
    await rerender({ mention: { name: "Priya", key: 1 } });
    expect(field()).toHaveProp("value", "@Priya love that");
    await rerender({ mention: { name: "Dana Lee", key: 2 } });
    expect(field()).toHaveProp("value", "@Dana Lee love that");
    // An @handle isn't given a second @; the same name tapped again still goes in.
    await rerender({ mention: { name: "@maria", key: 3 } });
    expect(field()).toHaveProp("value", "@maria love that");
    await rerender({ mention: { name: "@maria", key: 4 } });
    expect(field()).toHaveProp("value", "@maria love that");
    await fireEvent.changeText(field(), `@maria ${"b".repeat(199)}`);
    await user.press(screen.getByRole("button", { name: "Send comment" }));
    expect(onSend.mock.calls[0][0]).toHaveLength(200);
  });

  test("a shopper without a name is asked for one on their first Send; Save names them, then the comment goes out", async () => {
    const user = userEvent.setup();
    const { onSend, onSaveName } = await renderBox(fixtures.needsAName);
    expect(nameSheet()).toBeUndefined();
    await fireEvent.changeText(field(), "Hello from Leeds");
    await user.press(screen.getByRole("button", { name: "Send comment" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(nameSheet()).toBeDefined();
    expect(screen.getByRole("header", { name: "Commenting As:" })).toBeOnTheScreen();
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveProp("accessibilityState", { disabled: true });
    const name = screen.getByLabelText("Enter your name");
    expect(name).toHaveProp("maxLength", 24);
    expect(name).toHaveProp("autoCorrect", false);
    await fireEvent.changeText(name, "Jess");
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSaveName).toHaveBeenCalledWith("Jess");
    expect(onSend).toHaveBeenCalledWith("Hello from Leeds");
    // The name is saved before the comment goes out, so it carries the name.
    expect(onSaveName.mock.invocationCallOrder[0]).toBeLessThan(onSend.mock.invocationCallOrder[0]);
    expect(nameSheet()).toBeUndefined();
    expect(field()).toHaveProp("value", "");
  });

  test("closing the name sheet sends nothing and keeps the words in the box; its Close is the only Close, the backdrop no button to a screen reader", async () => {
    const user = userEvent.setup();
    const { onSend, onSaveName } = await renderBox(fixtures.needsAName);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    // A tap on the backdrop still closes the sheet.
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("name-sheet-backdrop"))).toBe(true);
    await user.press(sheetBackdrop("name-sheet-backdrop"));
    expect(nameSheet()).toBeUndefined();
    await fireEvent(field(), "submitEditing");
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(nameSheet()).toBeUndefined();
    expect(onSaveName).not.toHaveBeenCalled();
    expect(onSend).not.toHaveBeenCalled();
    expect(field()).toHaveProp("value", "Hello");
  });

  test("signed in with no name on the account: a first and a last name, saved to the account, then the comment goes out", async () => {
    const user = userEvent.setup();
    const { onSend, onSaveName, onSaveAccountName } = await renderBox(fixtures.accountWithoutAName);
    await fireEvent.changeText(field(), "Hello from Leeds");
    await user.press(screen.getByRole("button", { name: "Send comment" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole("header", { name: "Commenting As:" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Enter your name")).not.toBeOnTheScreen();
    const first = screen.getByLabelText("First name");
    const last = screen.getByLabelText("Last name");
    expect(first).toHaveProp("maxLength", 24);
    expect(last).toHaveProp("maxLength", 24);
    expect(first).toHaveProp("returnKeyType", "next");
    expect(last).toHaveProp("returnKeyType", "done");
    // The last name is optional; the first isn't (blank or spaces).
    await fireEvent.changeText(last, "Doe");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProp("accessibilityState", { disabled: true });
    await fireEvent.changeText(first, "   ");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProp("accessibilityState", { disabled: true });
    await fireEvent.changeText(first, "Jane");
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSaveAccountName).toHaveBeenCalledWith("Jane", "Doe");
    expect(onSaveName).not.toHaveBeenCalled();
    expect(onSend).toHaveBeenCalledWith("Hello from Leeds");
    expect(onSaveAccountName.mock.invocationCallOrder[0]).toBeLessThan(onSend.mock.invocationCallOrder[0]);
    expect(nameSheet()).toBeUndefined();
  });

  test("signed in, the sheet starts from the account's name: a last name already there needn't be typed again", async () => {
    const { onSaveAccountName } = await renderBox(fixtures.accountWithALastName);
    await fireEvent.changeText(field(), "Hi");
    await fireEvent(field(), "submitEditing");
    expect(screen.getByLabelText("First name")).toHaveProp("value", "");
    expect(screen.getByLabelText("Last name")).toHaveProp("value", "Doe");
    await fireEvent.changeText(screen.getByLabelText("First name"), "Jane");
    await fireEvent(screen.getByLabelText("Last name"), "submitEditing");
    expect(onSaveAccountName).toHaveBeenCalledWith("Jane", "Doe");
  });

  test("a Save that didn't go through says so in the sheet, sends nothing, and can be tried again", async () => {
    const user = userEvent.setup();
    const onSaveAccountName = jest.fn(async (_firstName: string, _lastName: string) => false);
    const onSend = jest.fn<(text: string) => void>();
    await renderTile(<LiveCommentBox01 {...fixtures.accountWithoutAName} onSaveAccountName={onSaveAccountName} onSend={onSend} />);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("First name"), "Jane");
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(nameSheet()).toBeDefined();
    const failed = screen.getByRole("alert");
    expect(failed).toHaveTextContent("Couldn't save your name. Try again.");
    expect(failed).toHaveProp("accessibilityLiveRegion", "polite");
    // Changing the name puts the message away; the next Save that goes through sends the comment.
    await fireEvent.changeText(screen.getByLabelText("First name"), "Janet");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    onSaveAccountName.mockResolvedValueOnce(true);
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSaveAccountName).toHaveBeenLastCalledWith("Janet", "");
    expect(onSend).toHaveBeenCalledWith("Hello");
    expect(nameSheet()).toBeUndefined();
  });

  test("a name the show's team goes by is refused as it is typed, with the reason, signed in or not", async () => {
    const user = userEvent.setup();
    const isNameAllowed = (name: string) => !["host", "moderator"].includes(name.toLowerCase());
    const { onSaveName } = await renderBox({ ...fixtures.needsAName, isNameAllowed });
    await fireEvent.changeText(field(), "Hi");
    await fireEvent(field(), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "Host");
    expect(screen.getByRole("alert")).toHaveTextContent("That name is kept for the show's team. Choose another.");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProp("accessibilityState", { disabled: true });
    await fireEvent(screen.getByLabelText("Enter your name"), "submitEditing");
    expect(onSaveName).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "Hostess");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSaveName).toHaveBeenCalledWith("Hostess");
  });

  test("signed in, the account's name is checked whole: a team name there is said at once", async () => {
    const isNameAllowed = (name: string) => name !== "Moderator";
    const { onSaveAccountName } = await renderBox({ askForName: true, accountName: { firstName: "Moderator", lastName: "" }, isNameAllowed });
    await fireEvent.changeText(field(), "Hi");
    await fireEvent(field(), "submitEditing");
    expect(screen.getByRole("alert")).toHaveTextContent("That name is kept for the show's team. Choose another.");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProp("accessibilityState", { disabled: true });
    await fireEvent.changeText(screen.getByLabelText("Last name"), "Jones");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await fireEvent(screen.getByLabelText("Last name"), "submitEditing");
    expect(onSaveAccountName).toHaveBeenCalledWith("Moderator", "Jones");
  });

  test("a name the room refuses (nothing left of it) keeps the sheet open and sends nothing", async () => {
    const user = userEvent.setup();
    const onSaveName = jest.fn(async (_name: string) => false);
    const onSend = jest.fn<(text: string) => void>();
    await renderTile(<LiveCommentBox01 {...fixtures.needsAName} onSaveName={onSaveName} onSend={onSend} />);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "x");
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(nameSheet()).toBeDefined();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save your name. Try again.");
    // Closed and opened again: the message is gone with the name that failed.
    await user.press(screen.getByRole("button", { name: "Close" }));
    await fireEvent(field(), "submitEditing");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("while the name saves, Save is a spinner and the sheet can't be closed", async () => {
    let finishSaving: (saved: boolean) => void = () => undefined;
    const onSaveName = jest.fn(() => new Promise<boolean>((resolve) => (finishSaving = resolve)));
    const onSend = jest.fn<(text: string) => void>();
    await renderTile(<LiveCommentBox01 {...fixtures.needsAName} onSaveName={onSaveName} onSend={onSend} />);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("Enter your name"), "Jess");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    const spinner = screen.getByRole("progressbar", { name: "Saving your name" });
    expect(insideAnotherControl(spinner)).toBe(false);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
    await act(async () => finishSaving(true));
    expect(onSend).toHaveBeenCalledWith("Hello");
  });

  test("a signed-in shopper's name still loading: Send waits; a comment on its way locks the box", async () => {
    const user = userEvent.setup();
    const { onSend, rerender } = await renderBox(fixtures.nameLoading);
    await fireEvent.changeText(field(), "Hi!");
    await user.press(screen.getByRole("button", { name: "Send comment" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(nameSheet()).toBeUndefined();
    await rerender(fixtures.sending);
    expect(field()).toHaveProp("editable", false);
    expect(screen.getByRole("button", { name: "Send comment" })).toHaveProp("accessibilityState", { disabled: true, busy: true });
  });

  // Decided 2026-10-19 (Head of Engineering): a Live Layer switch per kind of show, off by default.
  test("\"Sign in to comment\" on, signed out: the box looks the same, and a tap on it signs the shopper in instead of asking a name", async () => {
    const user = userEvent.setup();
    const onSignInToComment = jest.fn();
    const { onSend } = await renderBox({ ...fixtures.signInToComment, onSignInToComment });
    expect(screen.queryByLabelText("Add a comment")).not.toBeOnTheScreen();
    const box = screen.getByRole("button", { name: "Sign in to comment" });
    expect(within(box).getByText("Add a Comment ...")).toBeOnTheScreen();
    await user.press(box);
    expect(onSignInToComment).toHaveBeenCalledTimes(1);
    expect(nameSheet()).toBeUndefined();
    expect(onSend).not.toHaveBeenCalled();
    expect(insideAnotherControl(box)).toBe(false);
  });

  test("each kind of show has its own switch; off, or signed in, the box takes typing as before", async () => {
    // On for auctions only: a live show's box takes typing, an auction show's signs in.
    await renderBox({ signedOut: true, askForName: true, signInToCommentOnAuctions: true });
    expect(field()).toBeOnTheScreen();
    const { rerender } = await renderBox(fixtures.signInToCommentOnAuctions);
    expect(screen.getAllByRole("button", { name: "Sign in to comment" }).length).toBeGreaterThan(0);
    // Signed in (or the switch off): the field.
    await rerender({ ...fixtures.signInToCommentOnAuctions, signedOut: false });
    expect(screen.getAllByLabelText("Add a comment").length).toBeGreaterThan(0);
  });

  test("back from signing in, the keyboard comes up in the box", async () => {
    const { rerender } = await renderBox({ ...fixtures.signInToComment });
    await rerender({ ...fixtures.signInToComment, signedOut: false, askForName: false });
    // React Native's test copy of the field shares one `focus` mock between every field.
    const typing = TextInput.prototype as unknown as { focus: jest.Mock };
    typing.focus.mockClear();
    await rerender({ ...fixtures.signInToComment, signedOut: false, askForName: false, keyboardRequest: 1 });
    expect(typing.focus).toHaveBeenCalledTimes(1);
    // The same request again doesn't; a new one does.
    await rerender({ ...fixtures.signInToComment, signedOut: false, askForName: false, keyboardRequest: 1 });
    expect(typing.focus).toHaveBeenCalledTimes(1);
  });

  test("hidden by the screen (the show isn't on air), nothing renders", async () => {
    await renderBox(fixtures.hidden);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words from the Live Layer", async () => {
    await renderBox(fixtures.relabelled);
    expect(field("Write a comment")).toHaveProp("placeholder", "Say hi");
    await fireEvent.changeText(field("Write a comment"), "a".repeat(190));
    expect(screen.getByLabelText("10 left")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Post" }));
    expect(screen.getByRole("header", { name: "Your name in the chat" })).toBeOnTheScreen();
    expect(screen.getByLabelText("First name")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Not now" })).toBeOnTheScreen();
  });

  test("the box that signs in takes its screen-reader words from the Live Layer, its default when cleared", async () => {
    const { rerender } = await renderBox({ ...fixtures.relabelled, ...fixtures.signInToComment });
    expect(screen.getByRole("button", { name: "Log in to chat" })).toBeOnTheScreen();
    await rerender({ ...fixtures.wordsCleared, ...fixtures.signInToComment });
    expect(screen.getByRole("button", { name: "Sign in to comment" })).toBeOnTheScreen();
  });

  test("signed in, the account's fields and the failure take their words from the Live Layer", async () => {
    const user = userEvent.setup();
    const onSaveAccountName = jest.fn(async (_firstName: string, _lastName: string) => false);
    const isNameAllowed = (name: string) => name !== "Host";
    await renderTile(<LiveCommentBox01 {...fixtures.relabelled} {...fixtures.accountWithoutAName} onSaveAccountName={onSaveAccountName} isNameAllowed={isNameAllowed} />);
    await fireEvent.changeText(field("Write a comment"), "Hi");
    await fireEvent(field("Write a comment"), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("Given name"), "Jane");
    expect(screen.getByLabelText("Family name")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Not saved, try once more");
    await fireEvent.changeText(screen.getByLabelText("Given name"), "Host");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a name that isn't the host's");
  });

  test("signed in, the account's fields and the failure fall back to their defaults when cleared", async () => {
    const user = userEvent.setup();
    const onSaveAccountName = jest.fn(async (_firstName: string, _lastName: string) => false);
    await renderTile(<LiveCommentBox01 {...fixtures.wordsCleared} {...fixtures.accountWithoutAName} onSaveAccountName={onSaveAccountName} isNameAllowed={(name) => name !== "Host"} />);
    await fireEvent.changeText(field(), "Hi");
    await fireEvent(field(), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("First name"), "Jane");
    expect(screen.getByLabelText("Last name")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save your name. Try again.");
    await fireEvent.changeText(screen.getByLabelText("First name"), "Host");
    expect(screen.getByRole("alert")).toHaveTextContent("That name is kept for the show's team. Choose another.");
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderBox(fixtures.wordsCleared);
    expect(field()).toHaveProp("placeholder", "Add a Comment ...");
    await fireEvent.changeText(field(), "a".repeat(190));
    expect(screen.getByLabelText("10 characters left")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send comment" }));
    expect(screen.getByRole("header", { name: "Commenting As:" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Enter your name")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });

  test("the look: a dark box with light words, Send's arrow inside it, 44 to a finger; Save in the brand's colour", async () => {
    await renderBox(fixtures.needsAName);
    expect(field().parent).toHaveStyle({ height: 44, borderRadius: 9999, paddingLeft: 16, backgroundColor: THEME.colors.onBackground.light });
    expect(field()).toHaveStyle({ color: THEME.colors.background.light, fontSize: 15 });
    expect(field()).toHaveProp("placeholderTextColor", `${THEME.colors.background.light}a6`);
    const send = screen.getByRole("button", { name: "Send comment" });
    expect(send).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId("icon:send")).toHaveProp("color", THEME.colors.background.light);
    expect(screen.getByTestId("icon:send")).toHaveProp("size", 19);
    await fireEvent.changeText(field(), "Size M please");
    await fireEvent.press(send);
    expect(screen.getByRole("button", { name: "Save" })).toHaveStyle({ height: 54, borderRadius: 10, backgroundColor: THEME.colors.primary.light });
    expect(screen.getByRole("header", { name: "Commenting As:" }).parent?.parent).toHaveStyle({ paddingTop: 24, paddingHorizontal: 20, gap: 14 });
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderBox(fixtures.restyled);
    expect(field().parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(field()).toHaveStyle({ color: "#FFF8E1" });
    expect(field()).toHaveProp("placeholderTextColor", "#CCCCCC");
    expect(drawnByTile()[0]).toHaveStyle({ marginRight: 8 });
  });

  test("the name sheet's title, typed name and placeholder take the PM's colours; by default ink and muted (§6.2 rule 17)", async () => {
    await renderBox(fixtures.ownTextColors);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    expect(screen.getByRole("header", { name: "Commenting As:" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByLabelText("Enter your name")).toHaveStyle({ color: "#101010" });
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#202020");
    await renderBox(fixtures.needsAName);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    expect(screen.getByRole("header", { name: "Commenting As:" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByLabelText("Enter your name")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#707070");
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderBox(fixtures.badColours);
    expect(field().parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(field()).toHaveStyle({ color: THEME.colors.background.light });
    expect(field()).toHaveProp("placeholderTextColor", `${THEME.colors.background.light}a6`);
    expect(screen.getByTestId("icon:send")).toHaveProp("color", THEME.colors.background.light);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    const title = screen.getByRole("header", { name: "Commenting As:" });
    expect(title).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(title.parent?.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByLabelText("Enter your name")).toHaveProp("placeholderTextColor", "#707070");
    expect(screen.getByLabelText("Enter your name")).toHaveStyle({ borderColor: "#E2E2E2" });
    expect(screen.getByRole("button", { name: "Save" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Save")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderBox(fixtures.badLiveLayerValues);
    expect(field()).toHaveProp("placeholder", "Add a Comment ...");
    expect(field().parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(field()).toHaveStyle({ color: THEME.colors.background.light });
    // The broken spacing is dropped side by side: the box keeps no margin at all.
    expect(StyleSheet.flatten((drawnByTile()[0] as HostElement).props.style)).toEqual({ flexGrow: 1, flexShrink: 1 });
  });
});

describe("LiveCommentBox01, its name sheet over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    await renderBox(fixtures.needsAName);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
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
    await renderBox(fixtures.needsAName);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });

  test("on Android, a sheet that opens with the keyboard already up starts above it", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    fakeKeyboard();
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    jest.spyOn(Keyboard, "metrics").mockReturnValue({ height: 300, width: 390, screenX: 0, screenY: 544 });
    await renderBox(fixtures.needsAName);
    await fireEvent.changeText(field(), "Hello");
    await fireEvent(field(), "submitEditing");
    expect(keyboardRoomPadding()).toBe(300 + 34);
  });
});
