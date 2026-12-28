import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import type { ProfileChanges } from "@tiledev/sdk-shopify";
import { AccessibilityInfo, Keyboard, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { BANNER, fixtures } from "./fixtures";
import AccountProfile01 from "./index";

const { colors } = THEME;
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
    expect(screen.getByText("Sign in to see your orders and store credit.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log In" })).toBeOnTheScreen();
    expect(screen.getByText("We couldn't reach Example Store. Try again in a moment.")).toBeOnTheScreen();
  });
});

describe("AccountProfile01, the profile photo", () => {
  const PHOTO = "https://bcdn.apptile.io/1/profileImages/7001/abcd1234/256.webp";

  test("signed in, the photo fills the card's circle", async () => {
    await renderTile(<AccountProfile01 {...fixtures.withPhoto} />);
    expect(screen.getByTestId("account-photo").props.source).toEqual({ uri: PHOTO });
  });

  test("an http address is no photo: the person icon", async () => {
    await renderTile(<AccountProfile01 {...fixtures.withHttpPhoto} />);
    expect(screen.queryByTestId("account-photo")).not.toBeOnTheScreen();
  });

  test("signed out, no photo even if one is passed", async () => {
    await renderTile(<AccountProfile01 {...fixtures.signedOutWithPhoto} />);
    expect(screen.queryByTestId("account-photo")).not.toBeOnTheScreen();
  });

  test("the sheet's photo row: Change photo opens the picker, Remove photo removes it", async () => {
    const user = userEvent.setup();
    const onChoosePhoto = jest.fn();
    const onRemovePhoto = jest.fn();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} photoUrl={PHOTO} onSaveProfile={saveProfile()} onChoosePhoto={onChoosePhoto} onRemovePhoto={onRemovePhoto} />);
    const sheet = await openSheet(user);
    await user.press(sheet.getByRole("button", { name: "Change photo" }));
    expect(onChoosePhoto).toHaveBeenCalledTimes(1);
    await user.press(sheet.getByRole("button", { name: "Remove photo" }));
    expect(onRemovePhoto).toHaveBeenCalledTimes(1);
  });

  test("no photo yet: Add photo, and no Remove photo; a failure is said under the photo", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} onChoosePhoto={jest.fn()} onRemovePhoto={jest.fn()} photoError="That photo is too big. Choose a smaller one." />);
    const sheet = await openSheet(user);
    expect(sheet.getByRole("button", { name: "Add photo" })).toBeOnTheScreen();
    expect(sheet.queryByRole("button", { name: "Remove photo" })).not.toBeOnTheScreen();
    expect(sheet.getByText("That photo is too big. Choose a smaller one.")).toBeOnTheScreen();
  });

  test("without the screen's photo handlers (an older SDK, or no photo service), the sheet has no photo row", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const plain = await openSheet(user);
    expect(plain.queryByRole("button", { name: "Add photo" })).not.toBeOnTheScreen();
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

/** The pictures drawn: the card layout's banner, when it has one. */
function pictures(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Image" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : pictures(child)))];
}

describe("AccountProfile01, the card layout", () => {
  test("signed in: the banner edge to edge, the card pulled up 48 over its foot and 20 in; an avatar, the name, then the email; the card opens Edit Profile", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.cardSignedIn} onSaveProfile={onSaveProfile} />);
    const [banner] = pictures();
    expect(pictures()).toHaveLength(1);
    expect(banner).toHaveProp("source", { uri: BANNER });
    expect(banner).toHaveProp("resizeMode", "cover");
    expect(banner).toHaveStyle({ width: "100%", aspectRatio: 1.8 });

    // The whole card is the one button: no Edit Profile button beside it.
    const card = screen.getByRole("button", { name: "Sarah Mitchell, sarah.mitchell@example.com, Edit Profile" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText("Edit Profile")).not.toBeOnTheScreen();
    expect(card).toHaveStyle({ flexDirection: "row", padding: 18, backgroundColor: "#F1F1F1" });
    expect(card.parent).toHaveStyle({ marginTop: -48, paddingHorizontal: 20 });
    expect(card).toHaveTextContent("Sarah Mitchellsarah.mitchell@example.com");

    const person = screen.getByTestId("icon:person");
    expect(person.props).toMatchObject({ size: 26, color: colors.background.light });
    expect(person.parent).toHaveStyle({
      width: "13%",
      aspectRatio: 1,
      borderWidth: 1,
      backgroundColor: colors.onBackground.light,
      borderColor: "#E2E2E2",
    });
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ color: colors.onBackground.light, fontWeight: "700" });
    expect(screen.getByText("sarah.mitchell@example.com")).toHaveStyle({ color: "#707070", fontSize: 14 });

    await user.press(card);
    expect(within(sheet()).getByRole("header", { name: "Edit Profile" })).toBeOnTheScreen();
    expect(onSaveProfile).not.toHaveBeenCalled();
  });

  test("signed out: the title over the Sign In words; the whole card signs in, with a spinner at its right while that runs", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.cardSignedOut} onPressSignIn={onPressSignIn} />);
    const card = screen.getByRole("button", { name: "Sign In" });
    expect(card).toHaveTextContent("You are not signed in.Sign In");
    expect(screen.getByText("Sign In")).toHaveStyle({ color: "#707070" });
    expect(spinners()).toHaveLength(0);
    await user.press(card);
    expect(onPressSignIn).toHaveBeenCalledTimes(1);

    await renderTile(<AccountProfile01 {...fixtures.cardSigningIn} onPressSignIn={onPressSignIn} />);
    const busyCard = screen.getByRole("button", { name: "Sign In" });
    expect(busyCard).toBeBusy();
    expect(busyCard).toBeDisabled();
    expect(screen.getByText("You are not signed in.")).toBeOnTheScreen();
    expect(spinners()).toHaveLength(1);
    expect(spinners()[0].parent).toBe(busyCard);
    expect(busyCard.children.at(-1)).toBe(spinners()[0]);
    await user.press(busyCard);
    expect(onPressSignIn).toHaveBeenCalledTimes(1);
  });

  test("while the stored session is read: the avatar and a spinner screen readers announce, neither state, nothing to tap", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardReadingStoredSession} />);
    const spinner = screen.getByRole("progressbar", { name: "Loading your account" });
    expect(insideAnotherControl(spinner)).toBe(false);
    expect(spinners()).toHaveLength(1);
    expect(screen.getByTestId("icon:person")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
  });

  test("without a banner the card isn't pulled up; the store-unreachable message sits under it", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardWithoutBanner} />);
    expect(pictures()).toHaveLength(0);
    // Without a way to save, the card is no button.
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.getByText("Sarah Mitchell").parent?.parent?.parent).toHaveStyle({ marginTop: 8, paddingHorizontal: 20 });

    await renderTile(<AccountProfile01 {...fixtures.cardSignInFailed} />);
    const message = screen.getByText("Couldn't reach the store. Check your connection and try again.");
    expect(message).toHaveProp("accessibilityLiveRegion", "polite");
    expect(message).toHaveStyle({ marginTop: 8, color: "#B3261E" });
    expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
  });

  test("the email shows once for a shopper known only by email, and the PM can hide it", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardByEmail} />);
    expect(screen.getAllByText("sarah.mitchell@example.com")).toHaveLength(1);
    await renderTile(<AccountProfile01 {...fixtures.cardEmailHidden} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: "Sarah Mitchell, Edit Profile" })).toBeOnTheScreen();
    expect(screen.queryByText("sarah.mitchell@example.com")).not.toBeOnTheScreen();
  });

  test("takes the PM's banner shape, card and avatar colours, and type", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardInPmLook} onSaveProfile={saveProfile()} />);
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 2.5 });
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle({ backgroundColor: "#F2F2F2" });
    expect(screen.getByTestId("icon:person").props).toMatchObject({ color: "#F9F9F9" });
    expect(screen.getByTestId("icon:person").parent).toHaveStyle({ backgroundColor: "#000000", borderColor: "#C7C7C7" });
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ fontSize: 20, fontWeight: "700" });
    expect(screen.getByText("sarah.mitchell@example.com")).toHaveStyle({ color: "#555555", fontSize: 15 });
  });

  test("the card's fields set while the layout is centred draw nothing new: no banner, avatar or email", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardFieldsWithoutLayout} onSaveProfile={saveProfile()} />);
    expect(pictures()).toHaveLength(0);
    expect(screen.queryByTestId("icon:person")).not.toBeOnTheScreen();
    expect(screen.queryByText("sarah.mitchell@example.com")).not.toBeOnTheScreen();
    expect(screen.getByText("Sarah Mitchell")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Edit Profile" })).toBeOnTheScreen();
  });

  test("a bad publish: an unknown layout is centred, a banner that isn't https isn't drawn, and its shape keeps 1.8 or is held to 3", async () => {
    await renderTile(<AccountProfile01 {...fixtures.badLayout} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: "Edit Profile" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:person")).not.toBeOnTheScreen();

    await renderTile(<AccountProfile01 {...fixtures.badBanner} />);
    expect(pictures()).toHaveLength(0);
    expect(screen.getByText("Sarah Mitchell").parent?.parent?.parent).toHaveStyle({ marginTop: 8 });

    await renderTile(<AccountProfile01 {...fixtures.badBannerShape} />);
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 1.8 });
    await renderTile(<AccountProfile01 {...fixtures.badBannerShapeTooWide} />);
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 3 });
  });
});

describe("AccountProfile01, the card's corners", () => {
  test("rounded by the PM (the old Profile Banner 01), square by default, held to 0–24", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardRounded} />);
    const card = screen.getByRole("button", { name: "Log in" });
    expect(card).toHaveStyle({ borderRadius: 12, backgroundColor: colors.background.light });
    expect(screen.getByText("Hello Guest!")).toHaveStyle({ textTransform: "uppercase" });
    await renderTile(<AccountProfile01 {...fixtures.cardSignedOut} />);
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ borderRadius: 12 });
    await renderTile(<AccountProfile01 {...fixtures.badCardRadius} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle({ flexDirection: "row", padding: 18 });
    await renderTile(<AccountProfile01 {...fixtures.badCardRadiusTooLarge} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle({ borderRadius: 24 });
  });
});

describe("AccountProfile01, the card's border", () => {
  test("a thin line in the PM's colour; none by default", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardSignedOut} cardBorderColor="#EEEEEE" />);
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ borderWidth: 1, borderColor: "#EEEEEE" });
    await renderTile(<AccountProfile01 {...fixtures.cardSignedOut} />);
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ borderWidth: 1 });
  });
});

describe("AccountProfile01, the card's shadow (2026-10-19)", () => {
  /** The shadow's values: shadow* for iOS and the web, elevation for Android. */
  const SHADOW = { shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 };

  test("a soft shadow under the rounded card, in the theme's text colour (the old Profile Banner 01)", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardRoundedWithShadow} />);
    expect(screen.getByRole("button", { name: "Log in" })).toHaveStyle({ ...SHADOW, shadowColor: colors.onBackground.light, borderRadius: 12 });
    await renderTile(<AccountProfile01 {...fixtures.cardWithShadowSignedIn} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle(SHADOW);
  });

  test("off by default and on a bad publish; the banner layout has no card to shadow", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardSignedOut} />);
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ elevation: 4 });
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ shadowOpacity: 0.12 });
    await renderTile(<AccountProfile01 {...fixtures.badCardShadow} />);
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ elevation: 4 });
    await renderTile(<AccountProfile01 {...fixtures.bannerWithCardShadow} />);
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ elevation: 4 });
  });
});

describe("AccountProfile01, the banner layout", () => {
  test("signed out: the picture with the avatar, the title and the Sign In words over its foot; the whole banner signs in", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.bannerSignedOut} onPressSignIn={onPressSignIn} />);
    const [picture] = pictures();
    expect(picture).toHaveProp("source", { uri: BANNER });
    expect(picture).toHaveStyle({ width: "100%", aspectRatio: 1.4 });
    const banner = screen.getByRole("button", { name: "Login" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(banner).toContainElement(picture);
    expect(banner).toHaveTextContent("Hello GuestLogin");
    const greeting = screen.getByText("Hello Guest").parent?.parent as HostElement;
    expect(greeting).toHaveStyle({ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", paddingHorizontal: 20 });
    expect(greeting).toContainElement(screen.getByTestId("icon:person"));
    // No card behind the words.
    expect(greeting).not.toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:person").parent).toHaveStyle({ backgroundColor: "transparent", borderColor: colors.onBackground.light });
    expect(screen.getByText("Login")).toHaveStyle({ color: "#707070" });
    await user.press(banner);
    expect(onPressSignIn).toHaveBeenCalledTimes(1);
  });

  test("signed in: the name and the email over the picture; the banner opens Edit Profile", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.bannerSignedIn} onSaveProfile={saveProfile()} />);
    const banner = screen.getByRole("button", { name: "Sarah Mitchell, sarah.mitchell@example.com, Edit Profile" });
    expect(banner).toContainElement(pictures()[0]);
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ color: colors.onBackground.light, fontWeight: "700" });
    await user.press(banner);
    expect(within(sheet()).getByRole("header", { name: "Edit Profile" })).toBeOnTheScreen();
  });

  test("while signing in: busy, a spinner at the words' right, no second tap", async () => {
    const onPressSignIn = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.bannerSigningIn} onPressSignIn={onPressSignIn} />);
    const banner = screen.getByRole("button", { name: "Sign In" });
    expect(banner).toBeBusy();
    expect(banner).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    expect(spinners()[0].parent?.children.at(-1)).toBe(spinners()[0]);
    await user.press(banner);
    expect(onPressSignIn).not.toHaveBeenCalled();
  });

  test("while the stored session is read: the avatar and an announced spinner over the picture, nothing to tap", async () => {
    await renderTile(<AccountProfile01 {...fixtures.bannerReadingStoredSession} />);
    expect(screen.getByRole("progressbar", { name: "Loading your account" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(pictures()).toHaveLength(1);
  });

  test("the store-unreachable message under the banner; without a picture the words stand alone; without a way to save, nothing to tap", async () => {
    await renderTile(<AccountProfile01 {...fixtures.bannerSignInFailed} />);
    const message = screen.getByText("Couldn't reach the store. Check your connection and try again.");
    expect(message).toHaveProp("accessibilityLiveRegion", "polite");
    expect(message).toHaveStyle({ marginTop: 8, paddingHorizontal: 20, color: "#B3261E" });
    expect(screen.getByRole("button", { name: "Sign In" })).not.toContainElement(message);

    await renderTile(<AccountProfile01 {...fixtures.bannerWithoutPicture} />);
    expect(pictures()).toHaveLength(0);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    const greeting = screen.getByText("Sarah Mitchell").parent?.parent as HostElement;
    expect(greeting).toHaveStyle({ flexDirection: "row", paddingVertical: 18 });
    expect(greeting).not.toHaveStyle({ position: "absolute" });
  });

  test("the card's fields don't reach it: no card colour or corners", async () => {
    await renderTile(<AccountProfile01 {...fixtures.bannerWithCardFields} />);
    const greeting = screen.getByText("You are not signed in.").parent?.parent as HostElement;
    expect(greeting).not.toHaveStyle({ backgroundColor: "#F2F2F2" });
    expect(screen.getByRole("button", { name: "Sign In" })).not.toHaveStyle({ borderRadius: 12 });
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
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

    const person = editProfile.getByTestId("icon:person-outline");
    expect(person.props).toMatchObject({ size: 26, color: colors.primary.light });
    expect(editProfile.getByTestId("icon:mail-outline").props).toMatchObject({ size: 26, color: colors.primary.light });
    // Last Name has no icon; its box keeps the 44 gutter so the boxes line up.
    expect(editProfile.getByLabelText("Last Name").parent).toHaveStyle({ marginLeft: 44, borderRadius: 8, borderColor: "#E2E2E2" });
    expect(editProfile.getByText("First Name")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(editProfile.getByLabelText("First Name")).toHaveStyle({ fontSize: 14, color: colors.onBackground.light });

    const email = editProfile.getByLabelText("Email");
    expect(email.parent).toHaveStyle({ backgroundColor: "#F1F1F1", paddingHorizontal: 14, paddingVertical: 8 });
    expect(email).toHaveStyle({ color: "#707070" });

    const consent = editProfile.getByText(CONSENT);
    expect(consent).toHaveStyle({ fontSize: 14, lineHeight: 22 });
    expect(consent.parent).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 8, padding: 16 });
    // The switch's track: the theme's primary when on, grey when off (iOS's names for trackColor).
    expect(editProfile.getByRole("switch", { name: CONSENT }).props).toMatchObject({ onTintColor: colors.primary.light, tintColor: "#D4D4D4" });

    const update = editProfile.getByRole("button", { name: "Update Profile" });
    expect(update).toHaveStyle({ backgroundColor: "#F1F1F1", height: 52, borderRadius: 8 });
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: "#707070" });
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
    await user.press(sheetBackdrop("edit-profile-sheet-backdrop"));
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
    await user.press(sheetBackdrop("edit-profile-sheet-backdrop"));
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
    expect(error).toHaveStyle({ color: "#B3261E", fontSize: 12.25 });
    expect(announce).toHaveBeenCalledWith("Couldn't update your profile. Try again.");
    // The edits stay, and Update Profile is back to try again.
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sara");
    expect(editProfile.getByLabelText("First Name")).toBeEnabled();
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.queryByRole("alert")).not.toBeOnTheScreen();
    await finish(true);
    expect(findSheet()).toBeUndefined();
  });

  // DEL-4089: on Android with the keyboard up the sheet's scrolling body is short, and an error at the foot of it
  // sat out of sight ("no error, the sheet just stays open"). The message is pinned by Update Profile instead.
  test("the failure message sits by Update Profile, outside the scrolling body, so it is never out of sight", async () => {
    const { onSaveProfile, finish } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    await finish(false);

    type Node = { type?: unknown; parent?: Node | null };
    const nameOf = (type: unknown) => (typeof type === "string" ? type : ((type as { displayName?: string; name?: string })?.displayName ?? (type as { name?: string })?.name ?? ""));
    const ancestors: string[] = [];
    for (let node: Node | null | undefined = editProfile.getByRole("alert"); node; node = node.parent) {
      ancestors.push(nameOf(node.type));
    }
    expect(ancestors.filter((name) => /ScrollView/.test(name))).toEqual([]);
  });

  // DEL-4089: the keyboard closes on Update Profile, so the sheet's footer (and its message) is in sight.
  test("Update Profile puts the keyboard away as the save starts", async () => {
    const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => undefined);
    const { onSaveProfile, finish } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    dismiss.mockClear();
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(onSaveProfile).toHaveBeenCalledTimes(1);
    await finish(true);
    dismiss.mockRestore();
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

  test("screen readers reach each control on its own, and the sheet's Close is the only Close: the backdrop is no button to them, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    const editProfile = await openSheet(user);
    expect(insideAnotherControl(editProfile.getByRole("button", { name: "Close" }))).toBe(false);
    expect(insideAnotherControl(editProfile.getByRole("button", { name: "Update Profile" }))).toBe(false);
    expect(insideAnotherControl(editProfile.getByRole("switch", { name: CONSENT }))).toBe(false);
    for (const label of ["First Name", "Last Name", "Email"]) expect(insideAnotherControl(editProfile.getByLabelText(label))).toBe(false);
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("edit-profile-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    expect(backdrop).toBeEnabled();
    await user.press(backdrop);
    expect(findSheet()).toBeUndefined();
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
    // The PM's name for the close button is the close button's alone: the backdrop has none.
    expect(screen.getAllByRole("button", { name: "Close My Details", includeHiddenElements: true })).toHaveLength(1);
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

  test("the PM can take the consent switch out: the sheet saves the names alone", async () => {
    const onSaveProfile = saveProfile();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfileNoConsent} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    expect(editProfile.queryByRole("switch")).not.toBeOnTheScreen();
    expect(editProfile.queryByText(CONSENT)).not.toBeOnTheScreen();
    expect(editProfile.getByLabelText("First Name")).toHaveDisplayValue("Sarah");
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(onSaveProfile).toHaveBeenCalledWith({ firstName: "Sara" });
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

describe("AccountProfile01's colours", () => {
  test("the PM's colours can be the theme's: the six names, on the profile and its sheet", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.themeColours} onSaveProfile={saveProfile()} />);
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByRole("button", { name: "Edit Profile" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Edit Profile")).toHaveStyle({ color: colors.onAccent.light });
    const editProfile = await openSheet(user);
    expect(panel()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toHaveStyle({ color: colors.onPrimary.light });
    expect(editProfile.getByText("First Name")).toHaveStyle({ color: colors.onPrimary.light });
    expect(editProfile.getByLabelText("First Name")).toHaveProp("placeholderTextColor", colors.onPrimary.light);
    expect(editProfile.getByLabelText("Last Name").parent).toHaveStyle({ borderColor: colors.onPrimary.light });
    expect(editProfile.getByTestId("icon:person-outline").props).toMatchObject({ color: colors.accent.light });
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("the card's colours can be the theme's too", async () => {
    await renderTile(<AccountProfile01 {...fixtures.cardInThemeColours} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:person").props).toMatchObject({ color: colors.primary.light });
    expect(screen.getByTestId("icon:person").parent).toHaveStyle({ backgroundColor: colors.onPrimary.light, borderColor: colors.accent.light });
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("sarah.mitchell@example.com")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.badColours} onSaveProfile={saveProfile(false)} />);
    expect(screen.getByText("Sarah Mitchell")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Edit Profile" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Edit Profile")).toHaveStyle({ color: colors.onPrimary.light });
    const editProfile = await openSheet(user);
    expect(panel()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(sheetBackdrop("edit-profile-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toHaveStyle({ color: colors.onBackground.light });
    expect(editProfile.getByText("First Name")).toHaveStyle({ color: "#707070" });
    expect(editProfile.getByLabelText("First Name")).toHaveProp("placeholderTextColor", "#D4D4D4");
    expect(editProfile.getByLabelText("Last Name").parent).toHaveStyle({ borderColor: "#E2E2E2" });
    expect(editProfile.getByTestId("icon:person-outline").props).toMatchObject({ color: colors.primary.light });
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    expect(editProfile.getByRole("button", { name: "Update Profile" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: colors.onPrimary.light });
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(editProfile.getByRole("alert")).toHaveStyle({ color: "#B3261E" });

    await renderTile(<AccountProfile01 {...fixtures.cardInBadColours} onSaveProfile={saveProfile()} />);
    expect(screen.getByRole("button", { name: /^Sarah Mitchell/ })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:person").props).toMatchObject({ color: colors.background.light });
    expect(screen.getByTestId("icon:person").parent).toHaveStyle({ backgroundColor: colors.onBackground.light, borderColor: "#E2E2E2" });
    expect(screen.getByText("sarah.mitchell@example.com")).toHaveStyle({ color: "#707070" });

    await renderTile(<AccountProfile01 {...fixtures.signInFailedInBadColours} />);
    expect(screen.getByText("You are not signed in.")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Sign In")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Couldn't reach the store. Check your connection and try again.")).toHaveStyle({ color: "#B3261E" });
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

describe("AccountProfile01, the words on the Edit Profile sheet have fields of their own (§6.2 rule 17)", () => {
  test("the title, the heading and the typed names; the labels and the locked email; the placeholder; Update Profile's words and spinner; the save error", async () => {
    const { onSaveProfile, finish } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.editProfileOwnTextColors} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toHaveStyle({ color: "#101010" });
    expect(editProfile.getByRole("header", { name: "Information" })).toHaveStyle({ color: "#101010" });
    expect(editProfile.getByLabelText("First Name")).toHaveStyle({ color: "#101010" });
    expect(editProfile.getByLabelText("First Name")).toHaveProp("placeholderTextColor", "#303030");
    expect(editProfile.getByText("First Name")).toHaveStyle({ color: "#202020" });
    expect(editProfile.getByLabelText("Email")).toHaveStyle({ color: "#202020" });
    // The consent card has a fill of its own (soft grey): its words keep the theme's onBackground.
    expect(editProfile.getByText(CONSENT)).toHaveStyle({ color: colors.onBackground.light });
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    expect(editProfile.getByText("Update Profile")).toHaveStyle({ color: "#404040" });
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(spinners()[0]).toHaveProp("color", "#404040");
    await finish(false);
    expect(editProfile.getByRole("alert")).toHaveStyle({ color: "#505050" });
  });

  test("unset, they keep today's: the theme's onBackground, grey for the placeholder, and onPrimary for the spinner", async () => {
    const { onSaveProfile } = saveThatWaits();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={onSaveProfile} />);
    const editProfile = await openSheet(user);
    expect(editProfile.getByRole("header", { name: "Edit Profile" })).toHaveStyle({ color: colors.onBackground.light });
    expect(editProfile.getByRole("header", { name: "Information" })).toHaveStyle({ color: colors.onBackground.light });
    expect(editProfile.getByLabelText("First Name")).toHaveProp("placeholderTextColor", "#D4D4D4");
    await fireEvent.changeText(editProfile.getByLabelText("First Name"), "Sara");
    await user.press(editProfile.getByRole("button", { name: "Update Profile" }));
    expect(spinners()[0]).toHaveProp("color", colors.onPrimary.light);
  });
});

describe("AccountProfile01, Edit Profile over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    await openSheet(user);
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
    const user = userEvent.setup();
    await renderTile(<AccountProfile01 {...fixtures.withProfile} onSaveProfile={saveProfile()} />);
    await openSheet(user);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
