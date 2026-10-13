import type { Customer } from "@tiledev/sdk-shopify";
import type { TTypography } from "@tiledev/types";
import type { AccountProfile01Props } from "./index";

/** Sarah as sdk-shopify's `useCustomer().customer` has her: she hasn't agreed to marketing email. */
const sarah: Customer = {
  id: "gid://shopify/Customer/7001",
  email: "sarah.mitchell@example.com",
  firstName: "Sarah",
  lastName: "Mitchell",
  phone: null,
  defaultAddress: null,
  acceptsMarketing: false,
};

/** Signed in by email only: the store has no names for her. */
const sarahByEmail: Customer = { ...sarah, firstName: null, lastName: null };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Signed out (the default).
  readingStoredSession: { status: "restoring" },
  readingStoredSessionInPmWords: { status: "restoring", loadingLabel: "Signing you back in" },
  signedOut: { status: "signedOut" },
  signingIn: { status: "signedOut", busy: true },
  signInFailed: { status: "signedOut", error: true },
  signedOutInPmWords: {
    status: "signedOut",
    error: true,
    signedOutTitle: "Sign in to see your orders and waitlist.",
    signInLabel: "Log In",
    errorText: "We couldn't reach Amber Marie and Company. Try again in a moment.",
  },
  // Words a PM cleared in the Live Layer.
  loadingLabelCleared: { status: "restoring", loadingLabel: "" },
  signInLabelCleared: { status: "signedOut", signInLabel: "" },
  errorTextCleared: { status: "signedOut", error: true, errorText: "" },

  // Signed in.
  signedIn: { status: "signedIn", customer: sarah },
  signedInByEmail: { status: "signedIn", customer: sarahByEmail },
  // Only a first name, or only a last name: that name alone.
  signedInFirstNameOnly: { status: "signedIn", customer: { ...sarah, lastName: null } },
  signedInLastNameOnly: { status: "signedIn", customer: { ...sarah, firstName: "" } },
  signedInNameNotLoadedYet: { status: "signedIn", customer: null },
  // A shopper that isn't the right shape (names and email that aren't words): Welcome, never junk.
  signedInBadCustomer: { status: "signedIn", customer: { ...sarah, firstName: 7, lastName: {}, email: null } as unknown as Customer },
  signedInInPmWords: { status: "signedIn", customer: null, welcomeTitle: "Welcome back", editProfileLabel: "My Details" },
  editProfileHidden: { status: "signedIn", customer: sarah, showEditProfile: false },
  editProfileLabelCleared: { status: "signedIn", customer: sarah, editProfileLabel: "" },

  // The Edit Profile sheet (its button needs `onSaveProfile`, which each test passes).
  withProfile: { status: "signedIn", customer: sarah },
  withProfileSubscribed: { status: "signedIn", customer: { ...sarah, acceptsMarketing: true } },
  // Spaces the store kept around a name: untouched, they aren't a change.
  withProfileSpaces: { status: "signedIn", customer: { ...sarah, firstName: " Sarah ", lastName: "Mitchell " } },
  // Signed in by email only: no names, and consent the store never recorded (missing, not false).
  withProfileEmailOnly: { status: "signedIn", customer: { ...sarahByEmail, acceptsMarketing: null as unknown as boolean } },
  // Offline on app open: the profile hasn't loaded.
  withProfileNotLoadedYet: { status: "signedIn", customer: null },
  editProfileInPmWords: {
    status: "signedIn",
    customer: sarah,
    editProfileTitle: "My Details",
    informationTitle: "About You",
    firstNameLabel: "Given Name",
    lastNameLabel: "Family Name",
    emailLabel: "Email Address",
    marketingLabel: "Send me news about drops and offers.",
    saveLabel: "Save",
    saveErrorText: "We couldn't save that. Try again in a moment.",
    closeLabel: "Close My Details",
    savingLabel: "Saving your details",
  },
  // Every word of the sheet a PM cleared: each falls back to its default.
  editProfileWordsCleared: {
    status: "signedIn",
    customer: sarah,
    editProfileTitle: "",
    informationTitle: "",
    firstNameLabel: "",
    lastNameLabel: "",
    emailLabel: "",
    marketingLabel: "",
    saveLabel: "",
    saveErrorText: "",
    closeLabel: "",
    savingLabel: "",
  },

  // What a bad publish could send: a word, and numbers outside 0–24, for the corner radius.
  badButtonRadius: {
    status: "signedOut",
    buttonRadius: "round" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
  },
  badButtonRadiusTooLarge: { status: "signedIn", customer: sarah, buttonRadius: 99 },
  badButtonRadiusBelowZero: { status: "signedOut", buttonRadius: -6 },
  // The same for the Edit Profile sheet's top corners.
  badSheetCornerRadius: { status: "signedIn", customer: sarah, editProfileSheetCornerRadius: "round" as unknown as number },
  badSheetCornerRadiusTooLarge: { status: "signedIn", customer: sarah, editProfileSheetCornerRadius: 99 },
  badSheetCornerRadiusBelowZero: { status: "signedIn", customer: sarah, editProfileSheetCornerRadius: -6 },
} satisfies Record<string, AccountProfile01Props>;
