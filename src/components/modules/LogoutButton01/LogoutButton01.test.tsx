import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LogoutButton01 from "./index";

const MESSAGE = "Are you sure you want to log out? Sign in again to access your orders and waitlist.";

/** The confirmation's window, which Android's back button reaches; undefined while it's closed. */
const findConfirmation = () =>
  drawnByTile().find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");

const confirmation = () => {
  const window = findConfirmation();
  if (!window) throw new Error("the confirmation isn't open");
  return window;
};

/** Opens the confirmation as a shopper does: a tap on the button (named `label`). */
async function openConfirmation(user: ReturnType<typeof userEvent.setup>, label = "Logout") {
  await user.press(screen.getByRole("button", { name: label }));
  return within(confirmation());
}

describe("LogoutButton01", () => {
  test("signed in, shows Logout with its icon on the left, and the confirmation stays closed until a tap", async () => {
    await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    const logout = screen.getByRole("button", { name: "Logout" });
    expect(screen.getByText("Logout")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:log-out-outline")).toBeOnTheScreen();
    expect(logout).toHaveStyle({ justifyContent: "flex-start" });
    expect(findConfirmation()).toBeUndefined();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("renders nothing while signed out", async () => {
    await renderTile(<LogoutButton01 {...fixtures.signedOut} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM clears its text", async () => {
    await renderTile(<LogoutButton01 {...fixtures.textCleared} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM can hide the icon", async () => {
    await renderTile(<LogoutButton01 {...fixtures.iconHidden} />);
    expect(screen.getByRole("button", { name: "Logout" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:log-out-outline")).not.toBeOnTheScreen();
  });

  test("the PM can centre it", async () => {
    await renderTile(<LogoutButton01 {...fixtures.centred} />);
    expect(screen.getByRole("button", { name: "Logout" })).toHaveStyle({ justifyContent: "center" });
  });

  test("shows the PM's own text and icon", async () => {
    await renderTile(<LogoutButton01 {...fixtures.pmWordsAndIcon} />);
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:exit-outline")).toBeOnTheScreen();
  });

  test("a tap asks Confirm Logout, in the Account screen's words, with Cancel and Logout", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    const dialog = await openConfirmation(user);
    const title = dialog.getByRole("header", { name: "Confirm Logout" });
    expect(dialog.getByText(MESSAGE)).toBeOnTheScreen();
    expect(dialog.getByTestId("icon:log-out-outline")).toBeOnTheScreen();
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveTextContent("Cancel");
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveTextContent("Logout");
    expect(title.parent).toHaveTextContent(`Confirm Logout${MESSAGE}CancelLogout`);
  });

  test("Confirm asks the screen to sign out, and the confirmation waits for it", async () => {
    const onConfirmLogout = jest.fn<() => void>();
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} onConfirmLogout={onConfirmLogout} />);
    expect(onConfirmLogout).not.toHaveBeenCalled();
    const dialog = await openConfirmation(user);
    await user.press(dialog.getByRole("button", { name: "Logout" }));
    expect(onConfirmLogout).toHaveBeenCalledTimes(1);
    expect(within(confirmation()).getByRole("header", { name: "Confirm Logout" })).toBeOnTheScreen();
  });

  test("Cancel, a tap on the backdrop and Android's back close it without signing out; a tap on the panel doesn't", async () => {
    const onConfirmLogout = jest.fn<() => void>();
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} onConfirmLogout={onConfirmLogout} />);

    let dialog = await openConfirmation(user);
    await user.press(dialog.getByText(MESSAGE));
    await user.press(dialog.getByRole("header", { name: "Confirm Logout" }));
    expect(findConfirmation()).toBeDefined();
    await user.press(dialog.getByRole("button", { name: "Cancel" }));
    expect(findConfirmation()).toBeUndefined();

    await openConfirmation(user);
    await user.press(sheetBackdrop("confirm-dialog-backdrop"));
    expect(findConfirmation()).toBeUndefined();

    await openConfirmation(user);
    await fireEvent(confirmation(), "requestClose");
    expect(findConfirmation()).toBeUndefined();

    expect(onConfirmLogout).not.toHaveBeenCalled();
    dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toBeOnTheScreen();
  });

  test("screen readers reach Cancel and Confirm each on its own, Cancel the only Cancel: the backdrop is no button to them, and a tap on it still cancels", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    const dialog = await openConfirmation(user);
    for (const name of ["Cancel", "Logout"]) {
      expect(insideAnotherControl(dialog.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Cancel", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("confirm-dialog-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    expect(backdrop).toBeEnabled();
    await user.press(backdrop);
    expect(findConfirmation()).toBeUndefined();
  });

  test("while the screen signs out: a spinner on Confirm, and nothing takes a tap", async () => {
    const onConfirmLogout = jest.fn<() => void>();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.signedIn} onConfirmLogout={onConfirmLogout} />);
    await user.press((await openConfirmation(user)).getByRole("button", { name: "Logout" }));
    await rerender(<LogoutButton01 {...fixtures.loggingOut} onConfirmLogout={onConfirmLogout} />);

    const dialog = within(confirmation());
    expect(spinners()).toHaveLength(1);
    expect(dialog.getByRole("button", { name: "Logout" })).toBeBusy();
    expect(dialog.getByRole("button", { name: "Logout" })).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(sheetBackdrop("confirm-dialog-backdrop")).toBeDisabled();
    await user.press(dialog.getByRole("button", { name: "Logout" }));
    await user.press(dialog.getByRole("button", { name: "Cancel" }));
    await user.press(sheetBackdrop("confirm-dialog-backdrop"));
    await fireEvent(confirmation(), "requestClose");
    expect(onConfirmLogout).toHaveBeenCalledTimes(1);
    expect(within(confirmation()).getByRole("header", { name: "Confirm Logout" })).toBeOnTheScreen();
  });

  test("a sign-out that returns a promise: Confirm spins until it settles, with no `loggingOut` from the screen", async () => {
    let finish: () => void = () => undefined;
    const onConfirmLogout = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} onConfirmLogout={onConfirmLogout} />);
    await user.press((await openConfirmation(user)).getByRole("button", { name: "Logout" }));
    expect(within(confirmation()).getByRole("button", { name: "Logout" })).toBeBusy();
    await act(async () => finish());
    expect(within(confirmation()).getByRole("button", { name: "Logout" })).not.toBeBusy();
    expect(onConfirmLogout).toHaveBeenCalledTimes(1);
  });

  test("signed out, the confirmation goes with the tile, and signing in again doesn't bring it back", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.loggingOut} />);
    await openConfirmation(user);
    await rerender(<LogoutButton01 {...fixtures.signedOut} />);
    expect(drawnByTile()).toHaveLength(0);
    await rerender(<LogoutButton01 {...fixtures.signedIn} />);
    expect(screen.getByRole("button", { name: "Logout" })).toBeOnTheScreen();
    expect(findConfirmation()).toBeUndefined();
  });

  test("shows the PM's own words in the confirmation", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.pmConfirmation} />);
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Log Out?" })).toBeOnTheScreen();
    expect(dialog.getByText("You'll need to sign in again to see your orders and waitlist.")).toBeOnTheScreen();
    expect(dialog.getByRole("button", { name: "Log Out" })).toHaveTextContent("Log Out");
    expect(dialog.getByRole("button", { name: "Stay Signed In" })).toHaveTextContent("Stay Signed In");
    // The PM's word is Cancel's alone: the backdrop has no name.
    expect(screen.getAllByRole("button", { name: "Stay Signed In", includeHiddenElements: true })).toHaveLength(1);
  });

  test("a PM who empties the confirmation's words gets no heading or message, and buttons that keep their names", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.confirmationWordsCleared} />);
    const dialog = await openConfirmation(user);
    expect(dialog.queryByRole("header")).not.toBeOnTheScreen();
    expect(dialog.queryByText(MESSAGE)).not.toBeOnTheScreen();
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveTextContent("Logout");
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveTextContent("Cancel");
  });

  test("Confirm and the icon use the theme's primary colour over a light grey circle, and red over a soft grey one with Warning Colors", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(dialog.getByTestId("icon:log-out-outline")).toHaveProp("color", THEME.colors.primary.light);
    expect(dialog.getByTestId("icon:log-out-outline").parent).toHaveStyle({ backgroundColor: "#E2E2E2" });
    await rerender(<LogoutButton01 {...fixtures.confirmationWarningColors} />);
    expect(within(confirmation()).getByRole("button", { name: "Logout" })).toHaveStyle({ backgroundColor: "#B3261E" });
    expect(within(confirmation()).getByTestId("icon:log-out-outline")).toHaveProp("color", "#B3261E");
    expect(within(confirmation()).getByTestId("icon:log-out-outline").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("by default the button is dark grey, the confirmation white over a light wash, Cancel soft grey", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    expect(screen.getByText("Logout")).toHaveStyle({ color: "#585858" });
    expect(screen.getByTestId("icon:log-out-outline")).toHaveProp("color", "#585858");
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" }).parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.themeColours} />);
    expect(screen.getByText("Logout")).toHaveStyle({ color: THEME.colors.primary.light });
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toHaveStyle({ color: THEME.colors.primary.light });
    expect(dialog.getByRole("header", { name: "Confirm Logout" }).parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(dialog.getByText(MESSAGE)).toHaveStyle({ color: THEME.colors.accent.light });
    expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(dialog.getByText("Logout")).toHaveStyle({ color: THEME.colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.badColours} />);
    expect(screen.getByText("Logout")).toHaveStyle({ color: "#585858" });
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(dialog.getByRole("header", { name: "Confirm Logout" }).parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(dialog.getByText(MESSAGE)).toHaveStyle({ color: "#707070" });
    expect(sheetBackdrop("confirm-dialog-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(dialog.getByText("Logout")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    await rerender(<LogoutButton01 {...fixtures.badColoursWarning} />);
    expect(within(confirmation()).getByRole("button", { name: "Logout" })).toHaveStyle({ backgroundColor: "#B3261E" });
  });

  test("the confirmation's title, message and Confirm's words and spinner take the PM's colours (§6.2 rule 17)", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.signedIn} {...fixtures.ownTextColors} />);
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toHaveStyle({ color: "#101010" });
    expect(dialog.getByText(MESSAGE)).toHaveStyle({ color: "#202020" });
    expect(dialog.getByText("Logout")).toHaveStyle({ color: "#303030" });
    // Cancel's words keep their own colour.
    expect(dialog.getByText("Cancel")).toHaveStyle({ color: "#707070" });
    await rerender(<LogoutButton01 {...fixtures.loggingOut} {...fixtures.ownTextColors} />);
    expect(spinners()[0]).toHaveProp("color", "#303030");
  });

  test("by default the title is in the theme's onBackground, the message grey, and Confirm's words and spinner those that read on its fill", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<LogoutButton01 {...fixtures.signedIn} />);
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(dialog.getByText(MESSAGE)).toHaveStyle({ color: "#707070" });
    expect(dialog.getByText("Logout")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    await rerender(<LogoutButton01 {...fixtures.loggingOut} />);
    expect(spinners()[0]).toHaveProp("color", THEME.colors.onPrimary.light);
  });

  test("the PM can hide the confirmation's icon, and the button keeps its own", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.confirmationIconHidden} />);
    const dialog = await openConfirmation(user);
    expect(dialog.getByRole("header", { name: "Confirm Logout" })).toBeOnTheScreen();
    expect(dialog.queryByTestId("icon:log-out-outline")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:log-out-outline")).toHaveLength(1);
  });

  test("a bad publish still draws it on the left, with the default icons, its own spacing for sides it got wrong, and the confirmation's own corners", async () => {
    const user = userEvent.setup();
    await renderTile(<LogoutButton01 {...fixtures.badLiveLayerValues} />);
    const logout = screen.getByRole("button", { name: "Logout" });
    expect(screen.getByTestId("icon:log-out-outline")).toBeOnTheScreen();
    expect(logout).toHaveStyle({ justifyContent: "flex-start", paddingTop: 24, paddingLeft: 16, marginTop: 8 });

    const dialog = await openConfirmation(user);
    expect(dialog.getByTestId("icon:log-out-outline")).toBeOnTheScreen();
    expect(dialog.getByRole("header", { name: "Confirm Logout" }).parent).toHaveStyle({ borderRadius: 16 });
    expect(dialog.getByRole("button", { name: "Logout" })).toHaveStyle({ borderRadius: 24 });
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveStyle({ borderRadius: 24 });
  });
});
