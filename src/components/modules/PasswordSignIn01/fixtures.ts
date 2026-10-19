import type { PasswordSignIn01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The Sign In page is showing Shopify's sign-in instead.
  hidden: { hidden: true },
  signIn: { bottomInset: 34 },
  busy: { busy: true },
  withCreateAccount: { showCreateAccount: true },
  forgotPasswordHidden: { showForgotPassword: false },
  relabelled: {
    showCreateAccount: true,
    signInTitle: "Welcome Back",
    signUpTitle: "Join Example Store",
    resetTitle: "Forgot Your Password?",
    resetHint: "We'll email you a link to choose a new one.",
    emailLabel: "Email address",
    passwordLabel: "Your password",
    firstNameLabel: "Given name",
    lastNameLabel: "Family name",
    signInLabel: "Log In",
    signUpLabel: "Join Now",
    resetLabel: "Email Me a Link",
    forgotLabel: "Trouble signing in?",
    createAccountLabel: "New here? Join",
    backToSignInLabel: "I remember it",
    networkErrorText: "No connection. Try again in a moment.",
    closeLabel: "Dismiss",
  },
  // The PM cleared the close button's screen-reader label.
  emptiedCloseLabel: { closeLabel: "" },
  // The words on the panel and its button in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { textColor: "#101010", hintColor: "#202020", errorColor: "#303030", buttonTextColor: "#404040" },
  // What a bad publish could send: words and out-of-range numbers in the corner radii.
  badLiveLayerValues: {
    borderRadius: "round" as unknown as number,
    controlRadius: -5,
  },
} satisfies Record<string, PasswordSignIn01Props>;
