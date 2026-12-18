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

/** The card layout's banner picture. */
export const BANNER = "https://cdn.example.com/account-banner.png";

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
    errorText: "We couldn't reach Example Store. Try again in a moment.",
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
  // The sheet's words in the PM's own colours (§6.2 rule 17); its save error in the tile's error colour.
  editProfileOwnTextColors: {
    status: "signedIn",
    customer: sarah,
    editProfileSheetTextColor: "#101010",
    editProfileSheetLabelColor: "#202020",
    editProfileSheetPlaceholderColor: "#303030",
    editProfileSheetButtonTextColor: "#404040",
    errorColor: "#505050",
  },

  // The card layout: a banner, the card pulled up over its foot, the whole card the button.
  cardSignedIn: { layout: "card", bannerImage: BANNER, status: "signedIn", customer: sarah },
  cardSignedOut: { layout: "card", bannerImage: BANNER, status: "signedOut" },
  cardSigningIn: { layout: "card", bannerImage: BANNER, status: "signedOut", busy: true },
  cardReadingStoredSession: { layout: "card", bannerImage: BANNER, status: "restoring" },
  // Without a banner the card isn't pulled up.
  cardWithoutBanner: { layout: "card", status: "signedIn", customer: sarah },
  cardSignInFailed: { layout: "card", status: "signedOut", error: true },
  cardEmailHidden: { layout: "card", status: "signedIn", customer: sarah, showEmail: false },
  // Known only by email: the email is the name, shown once.
  cardByEmail: { layout: "card", status: "signedIn", customer: sarahByEmail },
  cardInPmLook: {
    layout: "card",
    bannerImage: BANNER,
    bannerAspectRatio: "5:2",
    status: "signedIn",
    customer: sarah,
    cardColor: "#F2F2F2",
    avatarColor: "#000000",
    avatarIconColor: "#F9F9F9",
    avatarRingColor: "#C7C7C7",
    emailColor: "#555555",
    emailTypography: { fontSize: 15, lineHeight: 21 },
    titleTypography: { fontSize: 20, lineHeight: 28, fontWeight: "700" },
  },
  // The card's fields set while the layout is centred: none of them is drawn.
  cardFieldsWithoutLayout: { status: "signedIn", customer: sarah, bannerImage: BANNER, showEmail: true },
  // What a bad publish could send to the card: an unknown layout, a banner that isn't https, and a word
  // and a number out of 1–3 for the banner's shape.
  badLayout: { layout: "grid" as unknown as "card", status: "signedIn", customer: sarah },
  badBanner: { layout: "card", bannerImage: "http://cdn.example.com/account-banner.png", status: "signedIn", customer: sarah },
  badBannerShape: { layout: "card", bannerImage: BANNER, bannerAspectRatio: "wide" as never, status: "signedOut" },
  badBannerShapeTooWide: { layout: "card", bannerImage: BANNER, bannerAspectRatio: "9:1", status: "signedOut" },

  // The card rounded, its words in spaced capitals (the old Profile Banner 01).
  cardRounded: {
    layout: "card",
    bannerImage: BANNER,
    status: "signedOut",
    signedOutTitle: "Hello Guest!",
    signInLabel: "Log in",
    cardColor: "colors.background",
    cardRadius: 12,
    titleTypography: { textTransform: "uppercase", letterSpacing: 1.5 },
  },
  // The same card with its soft shadow (the old Profile Banner 01 exactly, 2026-10-19).
  cardRoundedWithShadow: {
    layout: "card",
    bannerImage: BANNER,
    status: "signedOut",
    signedOutTitle: "Hello Guest!",
    signInLabel: "Log in",
    cardColor: "colors.background",
    cardRadius: 12,
    showCardShadow: true,
    titleTypography: { textTransform: "uppercase", letterSpacing: 1.5 },
  },
  cardWithShadowSignedIn: { layout: "card", bannerImage: BANNER, status: "signedIn", customer: sarah, showCardShadow: true },
  // A bad publish keeps the card flat; the banner layout has no card, so no shadow.
  badCardShadow: { layout: "card", status: "signedOut", showCardShadow: "yes" as unknown as boolean },
  bannerWithCardShadow: { layout: "banner", bannerImage: BANNER, status: "signedOut", showCardShadow: true },
  // What a bad publish could send to the card's corners: a word, and a number past 24.
  badCardRadius: { layout: "card", status: "signedIn", customer: sarah, cardRadius: "round" as unknown as number },
  badCardRadiusTooLarge: { layout: "card", status: "signedIn", customer: sarah, cardRadius: 99 },

  // The banner layout (2026-10-18): the avatar, the name and the line over the picture's foot, no card;
  // the whole banner is the button (the old Profile Banner - Menu).
  bannerSignedOut: {
    layout: "banner",
    bannerImage: BANNER,
    bannerAspectRatio: "7:5",
    status: "signedOut",
    signedOutTitle: "Hello Guest",
    signInLabel: "Login",
    avatarColor: "transparent",
    avatarIconColor: "colors.onBackground",
    avatarRingColor: "colors.onBackground",
  },
  bannerSignedIn: { layout: "banner", bannerImage: BANNER, status: "signedIn", customer: sarah },
  // The PM's colours as the theme's: the six names, on the profile, its sheet and the card.
  themeColours: {
    status: "signedIn",
    customer: sarah,
    textColor: "colors.primary",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
    editProfileSheetBackgroundColor: "colors.primary",
    editProfileSheetTextColor: "colors.onPrimary",
    editProfileSheetLabelColor: "colors.onPrimary",
    editProfileSheetPlaceholderColor: "colors.onPrimary",
    editProfileSheetAccentColor: "colors.accent",
    editProfileSheetButtonTextColor: "colors.onAccent",
    editProfileSheetFieldBorderColor: "colors.onPrimary",
  },
  cardInThemeColours: {
    layout: "card",
    bannerImage: BANNER,
    status: "signedIn",
    customer: sarah,
    textColor: "colors.onPrimary",
    cardColor: "colors.primary",
    avatarColor: "colors.onPrimary",
    avatarIconColor: "colors.primary",
    avatarRingColor: "colors.accent",
    emailColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    status: "signedIn",
    customer: sarah,
    textColor: "#12",
    buttonColor: "grey-ish",
    buttonTextColor: "  ",
    errorColor: 7 as unknown as string,
    editProfileSheetBackgroundColor: "colors.",
    editProfileSheetTextColor: "#GGGGGG",
    editProfileSheetLabelColor: "",
    editProfileSheetPlaceholderColor: "faint",
    editProfileSheetAccentColor: "brand",
    editProfileSheetButtonTextColor: "#1",
    editProfileSheetFieldBorderColor: "line",
  },
  cardInBadColours: {
    layout: "card",
    bannerImage: BANNER,
    status: "signedIn",
    customer: sarah,
    cardColor: "#12",
    avatarColor: "grey-ish",
    avatarIconColor: "  ",
    avatarRingColor: "colors.",
    emailColor: 7 as unknown as string,
  },
  signInFailedInBadColours: { status: "signedOut", error: true, errorColor: "red-ish", buttonColor: "#1", buttonTextColor: "white-ish", textColor: "ink" },
  bannerSigningIn: { layout: "banner", bannerImage: BANNER, status: "signedOut", busy: true },
  bannerReadingStoredSession: { layout: "banner", bannerImage: BANNER, status: "restoring" },
  bannerSignInFailed: { layout: "banner", bannerImage: BANNER, status: "signedOut", error: true },
  // Without a picture the words stand alone; with no way to edit, nothing to tap.
  bannerWithoutPicture: { layout: "banner", status: "signedIn", customer: sarah },
  // The card's own fields don't reach the banner: no card colour or corners.
  bannerWithCardFields: { layout: "banner", bannerImage: BANNER, status: "signedOut", cardColor: "#F2F2F2", cardRadius: 12 },

  // The Edit Profile sheet without the email-marketing switch.
  withProfileNoConsent: { status: "signedIn", customer: sarah, showMarketingConsent: false },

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
  // The profile photo (sdk-shopify 0.28): in the card's circle and the sheet; an http address is no photo.
  withPhoto: { status: "signedIn", customer: sarah, layout: "card", photoUrl: "https://bcdn.apptile.io/shopper-avatars/1/7001/abcd1234/256.webp" },
  withHttpPhoto: { status: "signedIn", customer: sarah, layout: "card", photoUrl: "http://example.com/me.png" },
  signedOutWithPhoto: { status: "signedOut", layout: "card", photoUrl: "https://bcdn.apptile.io/shopper-avatars/1/7001/abcd1234/256.webp" },
} satisfies Record<string, AccountProfile01Props>;
