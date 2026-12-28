import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SettingToggle01 from "./index";

const QUESTION = "Do you want to disable general notifications?";
const DESCRIPTION = "Push notifications about your orders,\ndeliveries, and account on your device.";

/** Flips the switch as a shopper's tap does: the native switch reports the value it moved to. */
async function flipSwitch(to: boolean, name?: string) {
  await fireEvent(screen.getByRole("switch", name ? { name } : undefined), "change", { nativeEvent: { value: to } });
}

/** The dialog's window, which Android's back button reaches; undefined while it's closed. */
const findDialog = () => {
  const visit = (element: HostElement): HostElement | undefined => {
    if (element.type === "Modal") return element;
    for (const child of element.children) {
      const found = typeof child === "string" ? undefined : visit(child);
      if (found) return found;
    }
    return undefined;
  };
  return visit(screen.container);
};

const dialog = () => {
  const window = findDialog();
  if (!window) throw new Error("the dialog isn't open");
  return window;
};

describe("SettingToggle01", () => {
  test("shows its label, its description and a switch named after the label, off or on", async () => {
    await renderTile(<SettingToggle01 {...fixtures.fontSizeOff} />);
    expect(screen.getByText("Dynamic Font Size")).toBeOnTheScreen();
    expect(screen.getByText("Uses your device settings to show bigger,\neasier-to-read text.")).toBeOnTheScreen();
    const fontSwitch = screen.getByRole("switch", { name: "Dynamic Font Size" });
    expect(fontSwitch).not.toBeChecked();
    expect(fontSwitch).toBeEnabled();
    expect(fontSwitch.props.accessibilityHint).toBe("Uses your device settings to show bigger,\neasier-to-read text.");

    await renderTile(<SettingToggle01 {...fixtures.fontSizeOn} />);
    expect(screen.getByRole("switch", { name: "Dynamic Font Size" })).toBeChecked();
  });

  test("a flip tells the screen what the shopper asked for, on or off, without asking first", async () => {
    const onChange = jest.fn();
    await renderTile(<SettingToggle01 {...fixtures.fontSizeOff} onChange={onChange} />);
    await flipSwitch(true);
    expect(onChange).toHaveBeenLastCalledWith(true);

    await renderTile(<SettingToggle01 {...fixtures.fontSizeOn} onChange={onChange} />);
    await flipSwitch(false);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(findDialog()).toBeUndefined();
  });

  test("without a description, shows the label and switch only", async () => {
    await renderTile(<SettingToggle01 {...fixtures.noDescription} />);
    expect(screen.getByRole("switch", { name: "Dynamic Font Size" }).props.accessibilityHint).toBeUndefined();
    expect(screen.queryByText(/device settings/)).not.toBeOnTheScreen();
  });

  test("disabled, the switch takes no flip", async () => {
    const onChange = jest.fn();
    await renderTile(<SettingToggle01 {...fixtures.notificationsNotKnownYet} onChange={onChange} />);
    expect(screen.getByRole("switch", { name: "General" })).toBeDisabled();
    await flipSwitch(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  test("renders nothing when the PM clears the label, the dialog included", async () => {
    await renderTile(<SettingToggle01 {...fixtures.labelCleared} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  describe("asking before turning off", () => {
    test("turning off asks in production's words, with Disable General Notifications above Cancel, and doesn't turn it off yet", async () => {
      const onChange = jest.fn();
      await renderTile(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);
      expect(findDialog()).toBeUndefined();
      await flipSwitch(false);
      const opened = within(dialog());
      const question = opened.getByText(QUESTION);
      expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveTextContent("Disable General Notifications");
      expect(opened.getByRole("button", { name: "Cancel" })).toHaveTextContent("Cancel");
      expect(question.parent).toHaveTextContent(`${QUESTION}Disable General NotificationsCancel`);
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole("switch", { name: "General" })).toBeChecked();
    });

    test("Confirm asks the screen to turn it off, and the dialog closes once it's off", async () => {
      const onChange = jest.fn();
      const user = userEvent.setup();
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);
      await flipSwitch(false);
      await user.press(within(dialog()).getByRole("button", { name: "Disable General Notifications" }));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(false);
      expect(within(dialog()).getByText(QUESTION)).toBeOnTheScreen();

      await rerender(<SettingToggle01 {...fixtures.notificationsOff} onChange={onChange} />);
      expect(findDialog()).toBeUndefined();
      expect(screen.getByRole("switch", { name: "General" })).not.toBeChecked();
    });

    test("Cancel, a tap on the backdrop and Android's back close it without turning it off; a tap on the panel doesn't", async () => {
      const onChange = jest.fn();
      const user = userEvent.setup();
      await renderTile(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);

      await flipSwitch(false);
      await user.press(within(dialog()).getByText(QUESTION));
      expect(findDialog()).toBeDefined();
      await user.press(within(dialog()).getByRole("button", { name: "Cancel" }));
      expect(findDialog()).toBeUndefined();

      await flipSwitch(false);
      await user.press(sheetBackdrop("confirm-dialog-backdrop"));
      expect(findDialog()).toBeUndefined();

      await flipSwitch(false);
      await fireEvent(dialog(), "requestClose");
      expect(findDialog()).toBeUndefined();

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByRole("switch", { name: "General" })).toBeChecked();
    });

    test("turning on never asks", async () => {
      const onChange = jest.fn();
      await renderTile(<SettingToggle01 {...fixtures.notificationsOff} onChange={onChange} />);
      await flipSwitch(true);
      expect(onChange).toHaveBeenCalledWith(true);
      expect(findDialog()).toBeUndefined();
    });

    test("while the screen turns it off: a spinner on Confirm, and nothing takes a tap", async () => {
      const onChange = jest.fn();
      const user = userEvent.setup();
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);
      await flipSwitch(false);
      await user.press(within(dialog()).getByRole("button", { name: "Disable General Notifications" }));
      await rerender(<SettingToggle01 {...fixtures.notificationsTurningOff} onChange={onChange} />);

      const opened = within(dialog());
      expect(spinners()).toHaveLength(1);
      expect(opened.getByRole("progressbar", { name: "Turning off" })).toBeOnTheScreen();
      const confirm = opened.getByRole("button", { name: "Disable General Notifications" });
      expect(confirm).toBeBusy();
      expect(confirm).toBeDisabled();
      expect(opened.getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(sheetBackdrop("confirm-dialog-backdrop")).toBeDisabled();
      await user.press(confirm);
      await user.press(opened.getByRole("button", { name: "Cancel" }));
      await user.press(sheetBackdrop("confirm-dialog-backdrop"));
      await fireEvent(dialog(), "requestClose");
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(within(dialog()).getByText(QUESTION)).toBeOnTheScreen();
    });

    test("when turning off fails (still on, no longer busy), the dialog stays open for another try or Cancel", async () => {
      const onChange = jest.fn();
      const user = userEvent.setup();
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);
      await flipSwitch(false);
      await rerender(<SettingToggle01 {...fixtures.notificationsTurningOff} onChange={onChange} />);
      await rerender(<SettingToggle01 {...fixtures.notificationsOn} onChange={onChange} />);
      expect(spinners()).toHaveLength(0);
      await user.press(within(dialog()).getByRole("button", { name: "Disable General Notifications" }));
      expect(onChange).toHaveBeenCalledTimes(1);
      await user.press(within(dialog()).getByRole("button", { name: "Cancel" }));
      expect(findDialog()).toBeUndefined();
    });

    test("screen readers reach Confirm and Cancel each on its own, Cancel the only Cancel: the backdrop is no button to them, and a tap on it still cancels", async () => {
      const user = userEvent.setup();
      await renderTile(<SettingToggle01 {...fixtures.notificationsOn} />);
      await flipSwitch(false);
      const opened = within(dialog());
      for (const name of ["Disable General Notifications", "Cancel"]) {
        expect(insideAnotherControl(opened.getByRole("button", { name }))).toBe(false);
      }
      expect(screen.getAllByRole("button", { name: "Cancel", includeHiddenElements: true })).toHaveLength(1);
      const backdrop = sheetBackdrop("confirm-dialog-backdrop");
      expect(hiddenFromScreenReaders(backdrop)).toBe(true);
      expect(backdrop).toBeEmptyElement();
      expect(backdrop).toBeEnabled();
      await user.press(backdrop);
      expect(findDialog()).toBeUndefined();
    });

    test("Confirm uses the theme's primary colour, and the dialog its own corners", async () => {
      await renderTile(<SettingToggle01 {...fixtures.notificationsOn} />);
      await flipSwitch(false);
      const opened = within(dialog());
      expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveStyle({
        backgroundColor: THEME.colors.primary.light,
        borderRadius: 8,
      });
      expect(opened.getByText(QUESTION).parent).toHaveStyle({ borderRadius: 16, backgroundColor: "#FFFFFF" });
      expect(opened.getByRole("button", { name: "Cancel" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
      expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    });

    test("the PM's colours can be the theme's: the six names", async () => {
      await renderTile(<SettingToggle01 {...fixtures.themeColours} />);
      const setting = screen.getByRole("switch", { name: "General" });
      expect(setting.props.onTintColor).toBe(THEME.colors.accent.light);
      expect(setting.props.tintColor).toBe(THEME.colors.onBackground.light);
      expect(screen.getByText("General")).toHaveStyle({ color: THEME.colors.primary.light });
      expect(screen.getByText(DESCRIPTION)).toHaveStyle({ color: THEME.colors.accent.light });
      await flipSwitch(false);
      const opened = within(dialog());
      expect(opened.getByText(QUESTION)).toHaveStyle({ color: THEME.colors.primary.light });
      expect(opened.getByText(QUESTION).parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
      expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
      expect(opened.getByText("Disable General Notifications")).toHaveStyle({ color: THEME.colors.onAccent.light });
      expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    });

    test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
      await renderTile(<SettingToggle01 {...fixtures.badColours} />);
      const setting = screen.getByRole("switch", { name: "General" });
      expect(setting.props.onTintColor).toBe(THEME.colors.primary.light);
      expect(setting.props.tintColor).toBe("#D4D4D4");
      expect(screen.getByText("General")).toHaveStyle({ color: THEME.colors.onBackground.light });
      expect(screen.getByText(DESCRIPTION)).toHaveStyle({ color: "#707070" });
      await flipSwitch(false);
      const opened = within(dialog());
      expect(opened.getByText(QUESTION)).toHaveStyle({ color: THEME.colors.onBackground.light });
      expect(opened.getByText(QUESTION).parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
      expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
      expect(opened.getByText("Disable General Notifications")).toHaveStyle({ color: THEME.colors.onPrimary.light });
      expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    });

    test("the question and Confirm's words and spinner take the PM's colours (§6.2 rule 17)", async () => {
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.ownTextColors} />);
      await flipSwitch(false);
      const opened = within(dialog());
      expect(opened.getByText(QUESTION)).toHaveStyle({ color: "#101010" });
      expect(opened.getByText("Disable General Notifications")).toHaveStyle({ color: "#202020" });
      // Cancel's words keep their own colour.
      expect(opened.getByText("Cancel")).toHaveStyle({ color: "#707070" });
      await rerender(<SettingToggle01 {...fixtures.ownTextColors} turningOff />);
      expect(within(dialog()).getByRole("progressbar", { name: "Turning off" })).toHaveProp("color", "#202020");
    });

    test("by default the question is in the theme's onBackground, and Confirm's words and spinner those that read on its fill", async () => {
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.notificationsOn} />);
      await flipSwitch(false);
      const opened = within(dialog());
      expect(opened.getByText(QUESTION)).toHaveStyle({ color: THEME.colors.onBackground.light });
      expect(opened.getByText("Disable General Notifications")).toHaveStyle({ color: THEME.colors.onPrimary.light });
      await rerender(<SettingToggle01 {...fixtures.notificationsTurningOff} />);
      expect(within(dialog()).getByRole("progressbar", { name: "Turning off" })).toHaveProp("color", THEME.colors.onPrimary.light);
    });

    test("shows the PM's own words, in the dialog and to screen readers", async () => {
      const onChange = jest.fn();
      const user = userEvent.setup();
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.pmWords} onChange={onChange} />);
      expect(screen.getByText("Offers & Drops")).toBeOnTheScreen();
      await flipSwitch(false, "Offers & Drops alerts");
      const opened = within(dialog());
      expect(opened.getByText("Stop hearing about offers?")).toBeOnTheScreen();
      expect(opened.getByRole("button", { name: "Keep Them On" })).toHaveTextContent("Keep Them On");
      // The PM's word is Cancel's alone: the backdrop has no name.
      expect(screen.getAllByRole("button", { name: "Keep Them On", includeHiddenElements: true })).toHaveLength(1);
      await user.press(opened.getByRole("button", { name: "Turn Off Offers" }));
      expect(onChange).toHaveBeenCalledWith(false);
      await rerender(<SettingToggle01 {...fixtures.pmWords} turningOff onChange={onChange} />);
      expect(within(dialog()).getByRole("progressbar", { name: "Saving" })).toBeOnTheScreen();
    });

    test("a PM who empties the words gets no question, and a switch, buttons and spinner that keep their names", async () => {
      const { rerender } = await renderTile(<SettingToggle01 {...fixtures.wordsCleared} />);
      await flipSwitch(false, "General");
      const opened = within(dialog());
      expect(opened.queryByText(QUESTION)).not.toBeOnTheScreen();
      expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveTextContent("Disable General Notifications");
      expect(opened.getByRole("button", { name: "Cancel" })).toHaveTextContent("Cancel");
      await rerender(<SettingToggle01 {...fixtures.wordsCleared} turningOff />);
      expect(within(dialog()).getByRole("progressbar", { name: "Turning off" })).toBeOnTheScreen();
    });

    test("without Ask Before Turning Off, no dialog is drawn at all", async () => {
      const onChange = jest.fn();
      await renderTile(<SettingToggle01 {...fixtures.fontSizeOn} turningOff onChange={onChange} />);
      await flipSwitch(false);
      expect(findDialog()).toBeUndefined();
      expect(onChange).toHaveBeenCalledWith(false);
    });
  });

  test("the switch is the theme's primary when on and its control grey when off, until the PM picks colours", async () => {
    await renderTile(<SettingToggle01 {...fixtures.fontSizeOn} />);
    let fontSwitch = screen.getByRole("switch", { name: "Dynamic Font Size" });
    expect(fontSwitch.props.onTintColor).toBe(THEME.colors.primary.light);
    expect(fontSwitch.props.tintColor).toBe("#D4D4D4");
    expect(screen.getByText("Dynamic Font Size")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 17.5, fontWeight: "600" });

    await renderTile(<SettingToggle01 {...fixtures.pmColors} />);
    fontSwitch = screen.getByRole("switch", { name: "General" });
    expect(fontSwitch.props.onTintColor).toBe("#123456");
    expect(fontSwitch.props.tintColor).toBe("#E2E2E2");
    expect(screen.getByText("General")).toHaveStyle({ color: THEME.colors.primary.light });
  });

  test("a bad publish still draws the setting, with its own spacing for sides it got wrong, a named switch, and the dialog's own corners", async () => {
    await renderTile(<SettingToggle01 {...fixtures.badLiveLayerValues} />);
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 16, paddingLeft: 16, paddingRight: 16, marginBottom: 6 });
    expect(screen.getByRole("switch", { name: "General" })).toBeChecked();
    expect(screen.getByText(DESCRIPTION)).toBeOnTheScreen();

    await flipSwitch(false);
    const opened = within(dialog());
    expect(opened.getByText(QUESTION).parent).toHaveStyle({ borderRadius: 16 });
    expect(opened.getByRole("button", { name: "Disable General Notifications" })).toHaveStyle({ borderRadius: 24 });
    expect(opened.getByRole("button", { name: "Cancel" })).toHaveStyle({ borderRadius: 24 });
  });
});
