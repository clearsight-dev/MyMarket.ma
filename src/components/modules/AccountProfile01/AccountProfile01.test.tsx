import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import type { ProfileChanges } from "@tiledev/sdk-shopify";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import AccountProfile01 from "./index";

const CONSENT = "I agree to receive promotional e-mail communications for products, services, and offers.";

type SaveProfile = (changes: ProfileChanges) => Promise<boolean>;

/** The screen's save: the store takes the changes (true), or doesn't (false). */
const saveProfile = (saved = true) => jest.fn<SaveProfile>(async () => saved);

/** A save the test finishes when it chooses: `finish(true)` or `finish(false)`. */
function saveThatWaits() {
  let resolveSave: (saved: boolean) => void = () => undefined;
  const onSaveProfile = jest.fn<SaveProfile>(() => new Promise<boolean>((resolve) => (resolveSave = resolve)));
  const finish = (saved: boolean) => act(async () => resolveSave(saved));
  return { onSaveProfile, finish };
}

/** The Edit Profile sheet's window, which Android's back button reaches; undefined while it's closed. */
const findSheet = () => drawnByTile().find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");

const sheet = () => {
  const window = findSheet();
  if (!window) throw new Error("the Edit Profile sheet isn't open");
  return window;
};

/** The sheet's panel: the view a screen reader keeps to while the sheet is open. */
function panel(element: HostElement = sheet()): HostElement | undefined {
  if (element.props.accessibilityViewIsModal) return element;
  for (const child of element.children) {
    const found = typeof child === "string" ? undefined : panel(child);
    if (found) return found;
  }
  return undefined;
}

/** Opens the sheet as a shopper does: a tap on Edit Profile (named `label`). */
async function openSheet(user: ReturnType<typeof userEvent.setup>, label = "Edit Profile") {
  await user.press(screen.getByRole("button", { name: label }));
  return within(sheet());
}

/** Every Text and TextInput drawn, the open sheet's included. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" || element.type === "TextInput" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

beforeEach(() => {
  jest.clearAllMocks();
});

/** Everything on screen that a screen reader announces when it changes. */
function liveRegions(element: HostElement = screen.container): HostElement[] {
  const own = element.props.accessibilityLiveRegion ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : liveRegions(child)))];
}

describe("AccountProfile01, signed out", () => {
  test("while the stored session is read, shows only a spinner that screen readers announce: no sign-in and no name", async () => {
    await renderTile(<AccountProfile01 {...fixtures.readingStoredSession} />);
    expect(screen.getByRole("progressbar", { name: "Loading your account" })).toBeOnTheScreen();
    expect(spinners()).toHaveLength(1);
    expect(screen.queryByText("You are not signed in.")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the spinner takes the PM's own words, and keeps the default when they're cleared", async () => {
    await renderTile(<AccountProfile01 {...fixtures.readingStoredSessionInPmWords} />);
    expect(screen.getByRole("progressbar", { name: "Signing you back in" })).toBeOnTheScreen();
    await renderTile(<AccountProfile01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading your account" })).toBeOnTheScreen();
  });

  test("says the shopper isn't signed in, and Sign In starts signing in", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.signedOut} onPressSignIn={onPressSignIn} />);
    expect(screen.getByText("You are not signed in.")).toBeOnTheScreen();
    expect(screen.getByText("Sign In")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onPressSignIn).toHaveBeenCalledTimes(1);
  });

  test("while signing in, Sign In is busy, shows a spinner and takes no second tap", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.signingIn} onPressSignIn={onPressSignIn} />);
    const signIn = screen.getByRole("button", { name: "Sign In" });
    expect(signIn).toBeBusy();
    expect(signIn).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    expect(screen.queryByText("Sign In")).not.toBeOnTheScreen();
    await user.press(signIn);
    expect(onPressSignIn).not.toHaveBeenCalled();
  });

  test("when the store can't be reached, says so and tells the screen reader, and Sign In still works", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signInFailed} />);
    expect(screen.getByText("Couldn't reach the store. Check your connection and try again.")).toHaveProp(
      "accessibilityLiveRegion",
      "polite",
    );
    expect(liveRegions()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
  });

  test("with the error message cleared, there's no empty message for a screen reader to announce", async () => {
    await renderTile(<AccountProfile01 {...fixtures.errorTextCleared} />);
    expect(liveRegions()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
  });

  test("a cleared Sign In label keeps the default: Sign In is the only way to sign in", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.signInLabelCleared} onPressSignIn={onPressSignIn} />);
    expect(screen.getByText("Sign In")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onPressSignIn).toHaveBeenCalledTimes(1);
  });

  test("shows the PM's own words in place of the defaults", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedOutInPmWords} />);
    expect(screen.getByText("Sign in to see your orders and waitlist.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log In" })).toBeOnTheScreen();
    expect(screen.getByText("We couldn't reach Amber Marie and Company. Try again in a moment.")).toBeOnTheScreen();
  });
});

describe("AccountProfile01, signed in", () => {
  test("shows the shopper's name, and Edit Profile opens the Edit Profile sheet", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    expect(screen.queryByText("You are not signed in.")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Sign In" })).not.toBeOnTheScreen();
    expect(findSheet()).toBeUndefined();
    const editProfile = await openSheet(user);
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toBeOnTheScreen();
    expect(onSaveProfile).not.toHaveBeenCalled();
  });

  test("without a way to save (no onSaveProfile), there's no Edit Profile button, and the name stays", async () => {
    await renderTile(<AccountProfile01 {...fixtures.withProfile} />);
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("shows the email when that's all the store knows", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedInByEmail} />);
    expect(screen.getByText("sarah.mitchell@example.com")).toBeOnTheScreen();
  });

  test("says Welcome until the shopper's name has loaded", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedInNameNotLoadedYet} />);
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
  });

  test("the name is the first and last name the store has, or either one alone", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedIn} />);
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    await renderTile(<AccountProfile01 {...fixtures.signedInFirstNameOnly} />);
    expect(screen.getByText("Sarah")).toBeOnTheScreen();
    await renderTile(<AccountProfile01 {...fixtures.signedInLastNameOnly} />);
    expect(screen.getByText("Mitchell")).toBeOnTheScreen();
  });

  test("a shopper that isn't the right shape still draws: Welcome, never junk", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedInBadCustomer} />);
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
    expect(screen.queryByText(/7|object/)).not.toBeOnTheScreen();
  });

  test("shows the PM's own welcome and button text", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedInInPmWords} onSaveProfile={saveProfile()} />);
    expect(screen.getByText("Welcome back")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "My Details" })).toBeOnTheScreen();
  });

  test("the PM can hide Edit Profile, and the name stays", async () => {
    await renderTile(<AccountProfile01 {...fixtures.editProfileHidden} onSaveProfile={saveProfile()} />);
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("with its label cleared, Edit Profile isn't drawn rather than drawn blank, and the name stays", async () => {
    await renderTile(<AccountProfile01 {...fixtures.editProfileLabelCleared} onSaveProfile={saveProfile()} />);
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });
});

describe("AccountProfile01, a bad publish", () => {
  test("a word for the corner radius keeps the tile's own corners, and the button still draws", async () => {
    await renderTile(<AccountProfile01 {...fixtures.badButtonRadius} />);
    expect(screen.getByText("You are not signed in.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ borderRadius: 8 });
  });

  test("a corner radius outside 0–24 is held inside it", async () => {
    await renderTile(<AccountProfile01 {...fixtures.badButtonRadiusTooLarge} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: "Edit Profile" })).toHaveStyle({ borderRadius: 24 });
    await renderTile(<AccountProfile01 {...fixtures.badButtonRadiusBelowZero} />);
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ borderRadius: 0 });
  });
});

describe("AccountProfile01, the Edit Profile sheet", () => {
  test("shows Edit Profile, Information, the names, the email locked, the consent off, and Update Profile off", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const editProfile = await openSheet(user);
    const title = editProfile.getByRole("header", { name: "Edit Profile" });
    expect(editProfile.getByRole("header", { name: "Information" })).toBeOnTheScreen();
    expect(editProfile.getByText("First Name")).toBeOnTheScreen();
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sarah");
    expect(editProfile.getByText("Last Name")).toBeOnTheScreen();
    expect(editProfile.getByLabelText("Last Name")).toHaveDisplayValue("Mitchell");
    expect(editProfile.getByText("Email")).toBeOnTheScreen();
    expect(editProfile.getByLabelText("Email")).toHaveDisplayValue("sarah.mitchell@example.com");
    expect(editProfile.getByText(CONSENT)).toBeOnTheScreen();
    expect(editProfile.getByRole("switch", { name: CONSENT })).not.toBeChecked();
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toBeDisabled();
    expect(title.parent?.parent).toHaveTextContent(
      `Edit ProfileInformationFirst NameLast NameEmail${CONSENT}Update Profile`,
    );
  });

  test("looks like production's page: icons beside First Name and Email, locked email, consent card, a muted Update Profile until there's a change", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const editProfile = await openSheet(user);
    const { colors } = THEME;

    const person = editProfile.getByTestId("icon:person-outline");
    expect(person.props).toMatchObject({ size: 26, color: colors.primary.light });
    expect(editProfile.getByTestId("icon:mail-outline").props).toMatchObject({ size: 26, color: colors.primary.light });
    // Last Name has no icon; its box keeps the 44 gutter so the boxes line up.
    expect(editProfile.getByLabelText("Last Name").parent).toHaveStyle({ marginLeft: 44, borderRadius: 8, borderColor: colors.border.light });
    expect(editProfile.getByText("First Name")).toHaveStyle({ fontSize: 10.5, color: colors.muted.light });
    expect(editProfile.getByLabelText("First Name")).toHaveStyle({ fontSize: 14, color: colors.text.light });

    const email = editProfile.getByLabelText("Email");
    expect(email.parent).toHaveStyle({ backgroundColor: colors.surface.light, paddingHorizontal: 14, paddingVertical: 8 });
    expect(email).toHaveStyle({ color: colors.muted.light });

    const consent = editProfile.getByText(CONSENT);
    expect(consent).toHaveStyle({ fontSize: 14, lineHeight: 22 });
    expect(consent.parent).toHaveStyle({ backgroundColor: colors.surface.light, borderRadius: 8, padding: 16 });
    // The switch's track: `primary` when on, `control` when off (iOS's names for trackColor).
    expect(editProfile.getByRole("switch", { name: CONSENT }).props).toMatchObject({ onTintColor: colors.primary.light, tintColor: colors.control.light });

    const update = editProfile.getByRole("button", { name: "Update Profile" });
    expect(update).toHaveStyle({ backgroundColor: colors.surface.light, height: 52, borderRadius: 8 });
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: colors.muted.light });
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    expect(update).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the email is read-only: drawn locked, and typing doesn't change it", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    const email = editProfile.getByLabelText("Email");
    expect(email).toHaveProp("editable", false);
    expect(email).toBeDisabled();
    await fireEvent.changeText(email, "someone.else@example.com");
    expect(email).toHaveDisplayValue("sarah.mitchell@example.com");
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toBeDisabled();
  });

  test("the close button, a tap on the backdrop and Android's back close it without saving; a tap on the sheet doesn't", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);

    let editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("header", { name: "Information" }));
    await user.press(editProfile.getByText(CONSENT));
    expect(findSheet()).toBeDefined();
    await user.press(editProfile.getByRole("button", { name: "Close" }));
    expect(findSheet()).toBeUndefined();

    editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(backdrop("Close"));
    expect(findSheet()).toBeUndefined();

    editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await fireEvent(sheet(), "requestClose");
    expect(findSheet()).toBeUndefined();

    expect(onSaveProfile).not.toHaveBeenCalled();
  });

  test("each opening starts from the profile as it is then, not from the last opening's edits", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    let editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await fireEvent(editProfile.getByRole("switch", { name: CONSENT }), "change", { nativeEvent: { value: true } });
    await user.press(editProfile.getByRole("button", { name: "Close" }));

    editProfile = await openSheet(user);
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sarah");
    expect(editProfile.getByRole("switch", { name: CONSENT })).not.toBeChecked();
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toBeDisabled();
    await user.press(editProfile.getByRole("button", { name: "Close" }));

    await rerender(<AccountProfile01 {...fixtures.withProfileSubscribed} customer={{ ...fixtures.withProfileSubscribed.customer, firstName: "Sally" }} onSaveProfile={onSaveProfile} />);
    editProfile = await openSheet(user);
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sally");
    expect(editProfile.getByRole("switch", { name: CONSENT })).toBeChecked();
  });

  test("a profile that loads while the sheet is open doesn't change it, and an untouched field never becomes a change", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<AccountProfile01 {...fixtures.withProfileNotLoadedYet} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("");
    expect(editProfile.getByLabelText("Last Name")).toHaveDisplayValue("");
    expect(editProfile.getByLabelText("Email")).toHaveDisplayValue("");
    await rerender(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const fields = within(sheet());
    expect(fields.getByLabelText("First Name")).toHaveDisplayValue("");
    await fireEvent.changeText(fields.getByLabelText("First Name"), "Sarah");
    await user.press(fields.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenCalledWith({ firstName: "Sarah" });
  });

  test("Update Profile stays off until something changes, and goes off again when it's put back", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const editProfile = await openSheet(user);
    const update = () => editProfile.getByRole("button", { name: "Update Profile" });
    const firstName = editProfile.getByLabelText("First Name");
    const consent = editProfile.getByRole("switch", { name: CONSENT });

    expect(update()).toBeDisabled();
    await fireEvent.changeText(firstName, "Sara");
    expect(update()).toBeEnabled();
    await fireEvent.changeText(firstName, "Sarah");
    expect(update()).toBeDisabled();
    // Spaces around the same name aren't a change: names are trimmed.
    await fireEvent.changeText(firstName, "  Sarah ");
    expect(update()).toBeDisabled();
    await fireEvent(consent, "change", { nativeEvent: { value: true } });
    expect(update()).toBeEnabled();
    await fireEvent(consent, "change", { nativeEvent: { value: false } });
    expect(update()).toBeDisabled();
  });

  test("an off Update Profile takes no tap", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).not.toHaveBeenCalled();
    expect(findSheet()).toBeDefined();
  });

  test("Update Profile sends only what changed, the names trimmed, and the consent with them", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);

    let editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "  Sara  ");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenLastCalledWith({ firstName: "Sara" });

    editProfile = await openSheet(user);
    await fireEvent(editProfile.getByRole("switch", { name: CONSENT }), "change", { nativeEvent: { value: true } });
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenLastCalledWith({ acceptsMarketing: true });

    editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await fireEvent.changeText(editProfile.getByLabelText("Last Name"), " Mitchell-Jones ");
    await fireEvent(editProfile.getByRole("switch", { name: CONSENT }), "change", { nativeEvent: { value: true } });
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenLastCalledWith({ firstName: "Sara", lastName: "Mitchell-Jones", acceptsMarketing: true });
    expect(onSaveProfile).toHaveBeenCalledTimes(3);
  });

  test("spaces the store kept around a name aren't a change; a consent the store never recorded starts off", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfileSpaces} onSaveProfile={onSaveProfile} />);
    let editProfile = await openSheet(user);
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toBeDisabled();
    await user.press(editProfile.getByRole("button", { name: "Close" }));

    await renderTile(<AccountProfile01 {...fixtures.withProfileEmailOnly} onSaveProfile={onSaveProfile} />);
    editProfile = await openSheet(user);
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("");
    expect(editProfile.getByRole("switch", { name: CONSENT })).not.toBeChecked();
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toBeDisabled();
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sarah");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenCalledWith({ firstName: "Sarah" });
  });

  test("while saving: a spinner screen readers name in place of Update Profile, nothing can be changed, and nothing closes the sheet; true closes it", async () => {
    const { onSaveProfile, finish } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenCalledWith({ firstName: "Sara" });

    const spinner = editProfile.getByRole("progressbar", { name: "Saving your profile" });
    expect(insideAnotherControl(spinner)).toBe(false);
    expect(spinners()).toHaveLength(1);
    expect(editProfile.queryByRole("button", { name: "Update Profile" })).not.toBeOnTheScreen();

    const firstName = editProfile.getByLabelText("First Name");
    expect(firstName).toBeDisabled();
    await fireEvent.changeText(firstName, "Sally");
    expect(firstName).toHaveDisplayValue("Sara");
    expect(editProfile.getByLabelText("Last Name")).toBeDisabled();
    expect(editProfile.getByRole("switch", { name: CONSENT })).toBeDisabled();

    expect(editProfile.getByRole("button", { name: "Close" })).toBeDisabled();
    await user.press(editProfile.getByRole("button", { name: "Close" }));
    await user.press(backdrop("Close"));
    await fireEvent(sheet(), "requestClose");
    expect(findSheet()).toBeDefined();

    await finish(true);
    expect(findSheet()).toBeUndefined();
    expect(onSaveProfile).toHaveBeenCalledTimes(1);
  });

  test("when the store doesn't take the changes, the sheet stays open and says so (and tells VoiceOver); the next try clears it", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const { onSaveProfile, finish } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    await finish(false);

    expect(findSheet()).toBeDefined();
    const error = editProfile.getByRole("alert", { name: "Couldn't update your profile. Try again." });
    expect(error).toHaveProp("accessibilityLiveRegion", "polite");
    expect(error).toHaveStyle({ color: THEME.colors.destructive.light, fontSize: 12.25 });
    expect(announce).toHaveBeenCalledWith("Couldn't update your profile. Try again.");
    // The edits stay, and Update Profile is back to try again.
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sara");
    expect(editProfile.getByLabelText("First Name")).toBeEnabled();
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.queryByRole("alert")).not.toBeOnTheScreen();
    await finish(true);
    expect(findSheet()).toBeUndefined();
  });

  test("a save that fails outright (the request throws) says so too, and keeps the sheet open", async () => {
    const onSaveProfile = jest.fn<SaveProfile>(async () => {
      throw new Error("Network request failed");
    });
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent(editProfile.getByRole("switch", { name: CONSENT }), "change", { nativeEvent: { value: true } });
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("alert", { name: "Couldn't update your profile. Try again." })).toBeOnTheScreen();
    expect(findSheet()).toBeDefined();
  });

  test("a new opening after a failed save starts clean: no error, the profile's values", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile(false)} />);
    let editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("alert")).toBeOnTheScreen();
    await user.press(editProfile.getByRole("button", { name: "Close" }));
    editProfile = await openSheet(user);
    expect(editProfile.queryByRole("alert")).not.toBeOnTheScreen();
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sarah");
  });

  test("screen readers reach each control on its own; the backdrop is a Close button beside the sheet", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const editProfile = await openSheet(user);
    expect(insideAnotherControl(editProfile.getByRole("button", { name: "Close" }))).toBe(false);
    expect(insideAnotherControl(editProfile.getByRole("button", { name: "Update Profile" }))).toBe(false);
    expect(insideAnotherControl(editProfile.getByRole("switch", { name: CONSENT }))).toBe(false);
    for (const label of ["First Name", "Last Name", "Email"]) expect(insideAnotherControl(editProfile.getByLabelText(label))).toBe(false);
    expect(backdrop("Close")).toBeEmptyElement();
    expect(backdrop("Close")).toBeEnabled();
  });

  test("signed out, the sheet goes with the tile, and signing in again doesn't bring it back", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    await openSheet(user);
    await rerender(<AccountProfile01 {...fixtures.signedOut} onSaveProfile={onSaveProfile} />);
    expect(findSheet()).toBeUndefined();
    await rerender(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    expect(screen.getByRole("button", { name: "Edit Profile" })).toBeOnTheScreen();
    expect(findSheet()).toBeUndefined();
  });

  test("shows the PM's own words", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.editProfileInPmWords} onSaveProfile={saveProfile(false)} />);
    const editProfile = await openSheet(user);
    expect(editProfile.getByRole("header", { name: "My Details" })).toBeOnTheScreen();
    expect(editProfile.getByRole("header", { name: "About You" })).toBeOnTheScreen();
    expect(editProfile.getByLabelText("Given Name")).toHaveDisplayValue("Sarah");
    expect(editProfile.getByLabelText("Family Name")).toHaveDisplayValue("Mitchell");
    expect(editProfile.getByLabelText("Email Address")).toHaveDisplayValue("sarah.mitchell@example.com");
    expect(editProfile.getByRole("switch", { name: "Send me news about drops and offers." })).toBeOnTheScreen();
    expect(backdrop("Close My Details")).toBeOnTheScreen();
    await fireEvent.changeText(editProfile.getByLabelText("Given Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Save" }));
    expect(editProfile.getByRole("alert", { name: "We couldn't save that. Try again in a moment." })).toBeOnTheScreen();
  });

  test("the saving spinner takes the PM's own name", async () => {
    const { onSaveProfile } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.editProfileInPmWords} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("Given Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Save" }));
    expect(editProfile.getByRole("progressbar", { name: "Saving your details" })).toBeOnTheScreen();
  });

  test("every word a PM cleared falls back to its default: no blank heading, label, button or message", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.editProfileWordsCleared} onSaveProfile={saveProfile(false)} />);
    const editProfile = await openSheet(user);
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toBeOnTheScreen();
    expect(editProfile.getByRole("header", { name: "Information" })).toBeOnTheScreen();
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sarah");
    expect(editProfile.getByText("Last Name")).toBeOnTheScreen();
    expect(editProfile.getByText("Email")).toBeOnTheScreen();
    expect(editProfile.getByRole("switch", { name: CONSENT })).toBeOnTheScreen();
    expect(editProfile.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(backdrop("Close")).toBeOnTheScreen();
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("alert", { name: "Couldn't update your profile. Try again." })).toBeOnTheScreen();
  });

  test("a cleared saving name falls back too", async () => {
    const { onSaveProfile } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.editProfileWordsCleared} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("progressbar", { name: "Saving your profile" })).toBeOnTheScreen();
  });

  test("the sheet's top corners: 16 by default, a word keeps 16, and numbers outside 0–24 are held inside it", async () => {
    const user = userEvent.setup();
    const cases = [
      [fixtures.withProfile, 16],
      [fixtures.badSheetCornerRadius, 16],
      [fixtures.badSheetCornerRadiusTooLarge, 24],
      [fixtures.badSheetCornerRadiusBelowZero, 0],
    ] as const;
    for (const [props, radius] of cases) {
      await renderTile(<AccountProfile01 {...props} onSaveProfile={saveProfile()} />);
      await openSheet(user);
      expect(panel()).toHaveStyle({ borderTopLeftRadius: radius, borderTopRightRadius: radius });
    }
  });
});

describe("AccountProfile01, text size", () => {
  test("every Text and TextInput follows the Accessibility screen's font-size switch, off by default", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.signInFailed} />);
    expect(textsDrawn().length).toBeGreaterThan(0);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);

    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile(false)} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("alert")).toBeOnTheScreen();
    const texts = textsDrawn();
    expect(texts.filter((drawn) => drawn.type === "TextInput")).toHaveLength(3);
    for (const drawn of texts) expect(drawn).toHaveProp("allowFontScaling", false);
  });

  test("with Dynamic Font Size on, every Text and TextInput follows the phone's text size", async () => {
    saveFontScaling(true);
    try {
      const user = userEvent.setup();
      await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile(false)} />);
      const editProfile = await openSheet(user);
      await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
      await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
      expect(editProfile.getByRole("alert")).toBeOnTheScreen();
      expect(textsDrawn().length).toBeGreaterThan(0);
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
