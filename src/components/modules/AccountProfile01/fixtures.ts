import type { TTypography } from "@tiledev/types";
import type { AccountProfile01Props, ProfileDetails } from "./index";

/** Sarah's details as the store has them: she hasn't agreed to marketing email. */
const sarah: ProfileDetails = {
  firstName: "Sarah",
  lastName: "Mitchell",
  email: "sarah.mitchell@example.com",
  acceptsMarketing: false,
};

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
  signedIn: { status: "signedIn", name: "Sarah Mitchell" },
  signedInByEmail: { status: "signedIn", name: "sarah.mitchell@example.com" },
  signedInNameNotLoadedYet: { status: "signedIn", name: null },
  signedInInPmWords: { status: "signedIn", name: null, welcomeTitle: "Welcome back", editProfileLabel: "My Details" },
  editProfileHidden: { status: "signedIn", name: "Sarah Mitchell", showEditProfile: false },
  editProfileLabelCleared: { status: "signedIn", name: "Sarah Mitchell", editProfileLabel: "" },

  // The Edit Profile sheet (its button needs `onSaveProfile`, which each test passes).
  withProfile: { status: "signedIn", name: "Sarah Mitchell", profile: sarah },
  withProfileSubscribed: { status: "signedIn", name: "Sarah Mitchell", profile: { ...sarah, acceptsMarketing: true } },
  // Spaces the store kept around a name: untouched, they aren't a change.
  withProfileSpaces: { status: "signedIn", name: "Sarah Mitchell", profile: { ...sarah, firstName: " Sarah ", lastName: "Mitchell " } },
  // Signed in by email only: no names, and consent the store never recorded.
  withProfileEmailOnly: {
    status: "signedIn",
    name: "sarah.mitchell@example.com",
    profile: { firstName: null, lastName: null, email: "sarah.mitchell@example.com", acceptsMarketing: null },
  },
  // Offline on app open: the profile hasn't loaded.
  withProfileNotLoadedYet: { status: "signedIn", name: null, profile: null },
  editProfileInPmWords: {
    status: "signedIn",
    name: "Sarah Mitchell",
    profile: sarah,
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
    name: "Sarah Mitchell",
    profile: sarah,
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
  badButtonRadiusTooLarge: { status: "signedIn", name: "Sarah Mitchell", buttonRadius: 99 },
  badButtonRadiusBelowZero: { status: "signedOut", buttonRadius: -6 },
  // The same for the Edit Profile sheet's top corners.
  badSheetCornerRadius: { status: "signedIn", name: "Sarah Mitchell", profile: sarah, editProfileSheetCornerRadius: "round" as unknown as number },
  badSheetCornerRadiusTooLarge: { status: "signedIn", name: "Sarah Mitchell", profile: sarah, editProfileSheetCornerRadius: 99 },
  badSheetCornerRadiusBelowZero: { status: "signedIn", name: "Sarah Mitchell", profile: sarah, editProfileSheetCornerRadius: -6 },
} satisfies Record<string, AccountProfile01Props>;
