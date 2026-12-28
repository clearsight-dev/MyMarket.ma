import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { SAVED_NOTE, fixtures } from "./fixtures";
import CartOrderNote01 from "./index";

const { colors } = THEME;
const ERROR = "Your note wasn't saved. Try again.";

/** A save the test ends when it chooses. */
function pendingSave() {
  let finish: (landed: boolean) => void = () => undefined;
  const promise = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  return { promise, finish: (landed: boolean) => act(async () => finish(landed)) };
}

/** The card: the one view the tile draws. */
const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the card isn't drawn");
  return drawn;
};
/** The note's field, named after the card's title. */
const field = (name = "Order Note") => screen.getByLabelText(name);
const button = (name: string) => screen.getByRole("button", { name });

/** Every Text and TextInput drawn. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" || element.type === "TextInput" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("CartOrderNote01", () => {
  test("with no note, production's closed card: the icon, Order Note and an outlined Add", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    expect(card()).toHaveStyle({
      backgroundColor: "#F1F1F1",
      borderColor: "#E2E2E2",
      borderWidth: 1,
      borderRadius: 12,
      marginTop: 16,
      marginRight: 16,
      marginBottom: 8,
      marginLeft: 16,
      paddingTop: 14,
      paddingLeft: 14,
    });
    expect(screen.getByTestId("icon:create-outline")).toHaveProp("size", 20);
    expect(screen.getByRole("header", { name: "Order Note" })).toHaveStyle({ fontSize: 14, fontWeight: "600", color: colors.onBackground.light });
    const add = button("Add");
    expect(add).toHaveStyle({ borderWidth: 1, borderRadius: 18, borderColor: colors.primary.light, paddingHorizontal: 14, paddingVertical: 7 });
    expect(screen.getByText("Add")).toHaveStyle({ fontSize: 12.25, fontWeight: "600", color: colors.primary.light });
    expect(screen.queryByLabelText("Order Note")).not.toBeOnTheScreen();
    expect(card()).toHaveTextContent("Order NoteAdd");
  });

  test("tells the screen when its field opens and closes, so the Cart keeps room for the keyboard only then (ENG-981)", async () => {
    const onEditingChange = jest.fn();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} onSave={async () => true} onEditingChange={onEditingChange} />);
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
    await act(async () => fireEvent.press(screen.getByLabelText("Add")));
    expect(onEditingChange).toHaveBeenLastCalledWith(true);
    await act(async () => fireEvent.press(screen.getByLabelText("Done")));
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });

  test("with a note, shows it in two muted lines with Edit", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.withNote} />);
    const preview = screen.getByText(SAVED_NOTE);
    expect(preview).toHaveProp("numberOfLines", 2);
    expect(preview).toHaveStyle({ fontSize: 11.375, lineHeight: 17.5, color: "#707070" });
    expect(button("Edit")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add" })).not.toBeOnTheScreen();
  });

  test("a note of only spaces is no note: Add, and no preview", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.blankNote} />);
    expect(button("Add")).toBeOnTheScreen();
    expect(card()).toHaveTextContent("Order NoteAdd");
  });

  test("Add opens the field: focused, several lines, at most 500 characters, with Done and the count", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    await user.press(button("Add"));
    const input = field();
    expect(input).toHaveProp("autoFocus", true);
    expect(input).toHaveProp("multiline", true);
    expect(input).toHaveProp("maxLength", 500);
    expect(input).toHaveProp("placeholder", "Anything we should know about this order?");
    expect(input).toHaveProp("placeholderTextColor", "#707070");
    expect(input).toHaveStyle({ borderWidth: 1, borderRadius: 8, minHeight: 70, borderColor: "#E2E2E2", fontSize: 14, color: colors.onBackground.light });
    expect(button("Done")).toHaveTextContent("Done");
    expect(screen.queryByRole("button", { name: "Add" })).not.toBeOnTheScreen();
    expect(screen.getByText("0/500")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(screen.queryByText("Saved")).not.toBeOnTheScreen();
  });

  test("Edit opens the field with the note in it, and hides the preview while it's open", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.withNote} />);
    await user.press(button("Edit"));
    expect(field()).toHaveProp("value", SAVED_NOTE);
    expect(screen.getByText(`${SAVED_NOTE.length}/500`)).toBeOnTheScreen();
    expect(screen.queryByText(SAVED_NOTE)).not.toBeOnTheScreen();
  });

  test("typing moves the count and saves nothing; Done saves the note trimmed, closes the field, and shows a named spinner until it lands", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>();
    const save = pendingSave();
    onSave.mockReturnValue(save.promise);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} onSave={onSave} />);
    await user.press(button("Add"));
    await fireEvent.changeText(field(), "  Gift wrap, please  ");
    expect(screen.getByText("21/500")).toBeOnTheScreen();
    expect(onSave).not.toHaveBeenCalled();

    await user.press(button("Done"));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("Gift wrap, please");
    expect(screen.queryByLabelText("Order Note")).not.toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Saving your note" })).toHaveProp("color", colors.primary.light);
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeOnTheScreen();

    await save.finish(true);
    expect(spinners()).toHaveLength(0);
    expect(screen.getByText("Gift wrap, please")).toBeOnTheScreen();
    await user.press(button("Edit"));
    expect(field()).toHaveProp("value", "Gift wrap, please");
    expect(screen.getByText("Saved")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("leaving the field saves too, and keeps it open; Saved shows once it lands and goes when the shopper types again", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValue(true);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} onSave={onSave} />);
    await user.press(button("Add"));
    await fireEvent.changeText(field(), "Leave it at the back door");
    await act(async () => fireEvent(field(), "blur"));
    expect(onSave).toHaveBeenCalledWith("Leave it at the back door");
    expect(field()).toBeOnTheScreen();
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    await fireEvent.changeText(field(), "Leave it at the back door, thanks");
    expect(screen.queryByText("Saved")).not.toBeOnTheScreen();
  });

  test("a blur then Done sends the note once, and a note that didn't change isn't sent at all", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValue(true);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.withNote} onSave={onSave} />);
    await user.press(button("Edit"));
    await act(async () => fireEvent(field(), "blur"));
    await user.press(button("Done"));
    expect(onSave).not.toHaveBeenCalled();

    await user.press(button("Edit"));
    await fireEvent.changeText(field(), "Gift wrap");
    await act(async () => fireEvent(field(), "blur"));
    await user.press(button("Done"));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("Gift wrap");
  });

  test("an emptied note is saved as none (null), and the card offers Add again", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValue(true);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.withNote} onSave={onSave} />);
    await user.press(button("Edit"));
    await fireEvent.changeText(field(), "   ");
    await user.press(button("Done"));
    expect(onSave).toHaveBeenCalledWith(null);
    expect(button("Add")).toBeOnTheScreen();
    expect(screen.queryByText(SAVED_NOTE)).not.toBeOnTheScreen();
  });

  test("when a save fails, the card says so (and tells VoiceOver), keeps what was written, and the next Done sends it again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.withNote} onSave={onSave} />);
    await user.press(button("Edit"));
    await fireEvent.changeText(field(), "Ring the bell twice");
    await user.press(button("Done"));

    const error = screen.getByRole("alert", { name: ERROR });
    expect(error).toHaveProp("accessibilityLiveRegion", "polite");
    expect(error).toHaveStyle({ fontSize: 12.25, color: "#B3261E" });
    expect(announce).toHaveBeenCalledWith(ERROR);
    expect(screen.getByText("Ring the bell twice")).toBeOnTheScreen();

    await user.press(button("Edit"));
    expect(field()).toHaveProp("value", "Ring the bell twice");
    expect(screen.queryByText("Saved")).not.toBeOnTheScreen();
    await user.press(button("Done"));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenNthCalledWith(2, "Ring the bell twice");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("a save that throws counts as failed", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockRejectedValue(new Error("offline"));
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} onSave={onSave} />);
    await user.press(button("Add"));
    await fireEvent.changeText(field(), "Gift wrap");
    await act(async () => fireEvent(field(), "blur"));
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(field()).toHaveProp("value", "Gift wrap");
    expect(spinners()).toHaveLength(0);
  });

  test("only the newest save's ending shows: an older one failing late doesn't undo it", async () => {
    const first = pendingSave();
    const second = pendingSave();
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} onSave={onSave} />);
    await user.press(button("Add"));
    await fireEvent.changeText(field(), "First");
    await act(async () => fireEvent(field(), "blur"));
    await fireEvent.changeText(field(), "Second");
    await act(async () => fireEvent(field(), "blur"));
    await second.finish(true);
    await first.finish(false);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("holds a note to 500 characters, and counts up to it", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    await user.press(button("Add"));
    expect(field()).toHaveProp("maxLength", 500);
    await fireEvent.changeText(field(), "a".repeat(500));
    expect(screen.getByText("500/500")).toBeOnTheScreen();
  });

  test("the PM can set a shorter limit; one past 500 or one that isn't a number keeps 500", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.shorterLimit} />);
    await user.press(button("Add"));
    expect(field()).toHaveProp("maxLength", 200);
    expect(screen.getByText("0/200")).toBeOnTheScreen();
    await renderTile(<CartOrderNote01 {...fixtures.limitTooHigh} />);
    await user.press(button("Add"));
    expect(field()).toHaveProp("maxLength", 500);
    await renderTile(<CartOrderNote01 {...fixtures.badLiveLayerValues} />);
    await user.press(button("Edit"));
    expect(field()).toHaveProp("maxLength", 500);
  });

  test("the PM can hide the count", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.counterHidden} />);
    await user.press(button("Add"));
    expect(screen.queryByText("0/500")).not.toBeOnTheScreen();
  });

  test("a note changed elsewhere (another device, a support agent) replaces the one shown", async () => {
    const { rerender } = await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    await rerender(<CartOrderNote01 note="Changed on the website" />);
    expect(screen.getByText("Changed on the website")).toBeOnTheScreen();
    expect(button("Edit")).toBeOnTheScreen();
  });

  test("renders nothing when hidden", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("screen readers reach each button on its own, and the field by the card's title", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    expect(insideAnotherControl(button("Add"))).toBe(false);
    await user.press(button("Add"));
    expect(insideAnotherControl(button("Done"))).toBe(false);
    expect(insideAnotherControl(field())).toBe(false);
  });

  test("the PM's words replace every word, on screen and to screen readers", async () => {
    const save = pendingSave();
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockReturnValue(save.promise);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.relabelled} onSave={onSave} />);
    expect(screen.getByRole("header", { name: "Gift Message" })).toBeOnTheScreen();
    await user.press(button("Write"));
    expect(field("Gift Message")).toHaveProp("placeholder", "Say something nice");
    expect(screen.getByText("0 of 500")).toBeOnTheScreen();
    await fireEvent.changeText(field("Gift Message"), "Happy birthday");
    await user.press(button("Finished"));
    expect(screen.getByRole("progressbar", { name: "Keeping your message" })).toBeOnTheScreen();
    await save.finish(false);
    expect(screen.getByRole("alert", { name: "That didn't stick. Try once more." })).toBeOnTheScreen();
    expect(button("Change")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back: every button and the field keep their names", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.wordsCleared} onSave={onSave} />);
    expect(screen.getByRole("header", { name: "Order Note" })).toBeOnTheScreen();
    await user.press(button("Add"));
    expect(field()).toHaveProp("placeholder", "Anything we should know about this order?");
    expect(screen.getByText("0/500")).toBeOnTheScreen();
    await fireEvent.changeText(field(), "Gift wrap");
    await act(async () => fireEvent(field(), "blur"));
    expect(screen.getByText("Saved")).toBeOnTheScreen();
    await fireEvent.changeText(field(), "Gift wrap, please");
    await user.press(button("Done"));
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(button("Edit")).toBeOnTheScreen();
    await renderTile(<CartOrderNote01 {...fixtures.editLabelCleared} />);
    expect(button("Edit")).toBeOnTheScreen();
  });

  test("the PM can pick the icon, colours, corners and spacing", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.pmLook} />);
    expect(card()).toHaveStyle({ backgroundColor: "#111111", borderColor: "#222222", borderRadius: 4, marginTop: 0, marginBottom: 24, marginLeft: 16 });
    expect(screen.getByTestId("icon:chatbubble-outline")).toHaveProp("color", "#333333");
    expect(screen.getByRole("header", { name: "Order Note" })).toHaveStyle({ color: "#333333", fontSize: 16 });
    expect(screen.getByText(SAVED_NOTE)).toHaveStyle({ color: "#444444" });
    expect(button("Edit")).toHaveStyle({ borderColor: "#555555" });
  });

  test("the PM's error colour", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValue(false);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.pmLook} onSave={onSave} />);
    await user.press(button("Edit"));
    await fireEvent.changeText(field(), "New");
    await user.press(button("Done"));
    expect(screen.getByRole("alert")).toHaveStyle({ color: "#666666" });
  });

  test("the PM's placeholder colour, on the card's own field (§6.2 rule 17); unset, the details' grey (ENG-952: the control grey was 1.3:1)", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.ownPlaceholderColor} />);
    await user.press(button("Add"));
    expect(field()).toHaveProp("placeholderTextColor", "#777777");
    expect(field()).toHaveStyle({ color: colors.onBackground.light });
    await renderTile(<CartOrderNote01 {...fixtures.noNote} />);
    await user.press(button("Add"));
    expect(field()).toHaveProp("placeholderTextColor", "#707070");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.themeColours} />);
    expect(card()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByRole("header", { name: "Order Note" })).toHaveStyle({ color: colors.primary.light });
    expect(button("Edit")).toHaveStyle({ borderColor: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex of no colour, words, blanks, a number", async () => {
    const onSave = jest.fn<(note: string | null) => Promise<boolean>>().mockResolvedValue(false);
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.badColours} onSave={onSave} />);
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1", borderColor: "#E2E2E2" });
    expect(screen.getByRole("header", { name: "Order Note" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(SAVED_NOTE)).toHaveStyle({ color: "#707070" });
    expect(button("Edit")).toHaveStyle({ borderColor: colors.primary.light });
    await user.press(button("Edit"));
    expect(field()).toHaveProp("placeholderTextColor", "#707070");
    await fireEvent.changeText(field(), "New");
    await user.press(button("Done"));
    expect(screen.getByRole("alert")).toHaveStyle({ color: "#B3261E" });
  });

  test("a bad publish still draws the card: its own corners, icon, words and spacing for what it got wrong", async () => {
    await renderTile(<CartOrderNote01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 24, paddingTop: 14, marginLeft: 16, marginBottom: 6 });
    expect(screen.getByTestId("icon:create-outline")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Order Note" })).toBeOnTheScreen();
    expect(screen.getByText(SAVED_NOTE)).toBeOnTheScreen();
  });

  test("every Text and the field follow the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    const user = userEvent.setup();
    await renderTile(<CartOrderNote01 {...fixtures.withNote} />);
    await user.press(button("Edit"));
    expect(textsDrawn().length).toBeGreaterThanOrEqual(4);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<CartOrderNote01 {...fixtures.withNote} />);
      await user.press(button("Edit"));
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
