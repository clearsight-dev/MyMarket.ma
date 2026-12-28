import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, BackHandler } from "react-native";
import { showToast, THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import PasswordSignIn01, { type PasswordSignIn01Props, type PasswordSignUpInput, type SignInDetails } from "./index";

/** What React Native passes a back-button handler, and the press it hands over (Jest has no real one). */
type BackButtonHandler = Parameters<typeof BackHandler.addEventListener>[1];
const BACK_PRESS = { type: "hardwareBackPress", timeStamp: 0 };

const NETWORK_ERROR = "Couldn't reach the store. Check your connection and try again.";

/** What the page passes: each resolves once the store has answered. */
const signInWith = () => jest.fn<(email: string, password: string) => Promise<boolean>>().mockResolvedValue(true);
const signUpWith = () => jest.fn<(input: PasswordSignUpInput) => Promise<boolean>>().mockResolvedValue(true);
const resetWith = () => jest.fn<(email: string) => Promise<void>>().mockResolvedValue(undefined);

/** The panel itself: the view that holds the title. */
const panelTitled = (title: string) => {
  const panel = screen.getByRole("header", { name: title }).parent?.parent;
  if (!panel) throw new Error("the title isn't in a panel");
  return panel;
};

/**
 * Android's back button. Jest runs as iOS, where React Native's BackHandler does nothing, so this keeps
 * the handlers the tile asks for and calls them as Android does: newest first, until one takes the press.
 */
function androidBackButton() {
  const handlers: BackButtonHandler[] = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    handlers.push(handler);
    return {
      remove: () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
      },
    };
  });
  return {
    /** Presses back: true when the tile took the press, false when it's left to the app (the navigator goes back). */
    press: async () => {
      let taken = false;
      await act(async () => {
        for (const handler of [...handlers].reverse()) {
          if (handler(BACK_PRESS)) {
            taken = true;
            break;
          }
        }
      });
      return taken;
    },
  };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("PasswordSignIn01, on the Sign In page", () => {
  test("draws nothing while hidden (the page is showing Shopify's sign-in)", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("while hidden, Android's back button is left to the page", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    await renderTile(<PasswordSignIn01 {...fixtures.hidden} onClose={onClose} />);
    expect(await back.press()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("the close button, a tap on the backdrop and Android's back button close the page; a tap on the panel doesn't", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onClose={onClose} />);
    await user.press(screen.getByRole("header", { name: "Sign In" }));
    expect(onClose).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Close" }));
    await user.press(sheetBackdrop("sign-in-backdrop"));
    expect(await back.press()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  test("takes Android's back button only while on screen, and only when the page says how to close", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    expect(await back.press()).toBe(false);
    await screen.rerender(<PasswordSignIn01 {...fixtures.signIn} onClose={onClose} />);
    expect(await back.press()).toBe(true);
    await screen.unmount();
    expect(await back.press()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("leaves the store's answers to the page's toast: it has no toast surface of its own", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    await act(async () => showToast("Incorrect email or password.", "error"));
    expect(screen.queryByText("Incorrect email or password.")).not.toBeOnTheScreen();
  });

  test("each opening starts on sign-in with the password empty, and the email and names as last typed", async () => {
    const user = userEvent.setup();
    let remembered: SignInDetails | undefined;
    const remember = (details: SignInDetails) => {
      remembered = details;
    };
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onDetailsChange={remember} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22");
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    await screen.unmount();
    expect(remembered).toEqual({ email: "shopper@example.com", firstName: "", lastName: "" });
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} rememberedDetails={remembered} onDetailsChange={remember} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Email")).toHaveDisplayValue("shopper@example.com");
    expect(screen.getByLabelText("Password")).toHaveDisplayValue("");
  });

  test("with nothing remembered, the fields start empty", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    expect(screen.getByLabelText("Email")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Password")).toHaveDisplayValue("");
  });
});

describe("PasswordSignIn01, signing in", () => {
  test("opens on sign-in: email, password, Forgot password?, and no account creation unless the PM turns it on", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Email")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Password")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Sign In" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Create an account" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
  });

  test("Sign In waits until both an email and a password are typed", async () => {
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    await user.type(screen.getByLabelText("Password"), "rosewater 22");
    expect(screen.getByRole("button", { name: "Sign In" })).toBeDisabled();
    await user.type(screen.getByLabelText("Email"), "   ");
    expect(screen.getByRole("button", { name: "Sign In" })).toBeDisabled();
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
    await user.clear(screen.getByLabelText("Password"));
    expect(screen.getByRole("button", { name: "Sign In" })).toBeDisabled();
  });

  test("what's typed reaches onSignIn, the email trimmed and the password as typed", async () => {
    const onSignIn = signInWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onSignIn={onSignIn} />);
    await user.type(screen.getByLabelText("Email"), " shopper@example.com ");
    await user.type(screen.getByLabelText("Password"), "rosewater 22 ");
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(onSignIn).toHaveBeenCalledWith("shopper@example.com", "rosewater 22 ");
  });

  test("the keyboard's Go key on the password signs in too", async () => {
    const onSignIn = signInWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onSignIn={onSignIn} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22", { submitEditing: true });
    expect(onSignIn).toHaveBeenCalledWith("shopper@example.com", "rosewater22");
  });

  test("while a request runs: a spinner on the button, which takes no second sign-in", async () => {
    const onSignIn = signInWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.busy} onSignIn={onSignIn} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22", { submitEditing: true });
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign In" })).toBeBusy();
    expect(screen.getByRole("button", { name: "Sign In" })).toBeDisabled();
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onSignIn).not.toHaveBeenCalled();
  });

  test("when the store can't be reached, says so (and tells VoiceOver), and the next try clears it", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onSignIn = signInWith().mockRejectedValueOnce(new Error("Network request failed"));
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onSignIn={onSignIn} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22");
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByRole("alert", { name: NETWORK_ERROR })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(NETWORK_ERROR);
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onSignIn).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
  });

  test("a wrong password shows no error here: the store's toast says why", async () => {
    const onSignIn = signInWith().mockResolvedValue(false);
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onSignIn={onSignIn} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
  });

  test("screen readers reach each control on the panel on its own, Close the only Close: the backdrop is no button to them, and a tap on it still closes the page", async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onClose={onClose} />);
    for (const control of [
      screen.getByRole("button", { name: "Close" }),
      screen.getByLabelText("Email"),
      screen.getByLabelText("Password"),
      screen.getByRole("button", { name: "Sign In" }),
      screen.getByRole("link", { name: "Forgot password?" }),
    ]) {
      expect(insideAnotherControl(control)).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("sign-in-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    await user.press(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("keeps clear of the home indicator", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    expect(panelTitled("Sign In")).toHaveStyle({ paddingBottom: 42 });
  });
});

describe("PasswordSignIn01, resetting the password", () => {
  test("Forgot password? switches to the reset: its hint, the email alone, and a way back", async () => {
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    expect(screen.getByRole("header", { name: "Reset Password" })).toBeOnTheScreen();
    expect(screen.getByText("Enter your email and we'll send you a link to reset your password.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email")).toHaveDisplayValue("shopper@example.com");
    expect(screen.queryByLabelText("Password")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send Reset Link" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Forgot password?" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Back to sign in" }));
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
  });

  test("Send Reset Link sends the trimmed email, then goes back to sign-in", async () => {
    const onResetPassword = resetWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onResetPassword={onResetPassword} />);
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    expect(screen.getByRole("button", { name: "Send Reset Link" })).toBeDisabled();
    await user.type(screen.getByLabelText("Email"), "shopper@example.com ");
    await user.press(screen.getByRole("button", { name: "Send Reset Link" }));
    expect(onResetPassword).toHaveBeenCalledWith("shopper@example.com");
    expect(await screen.findByRole("header", { name: "Sign In" })).toBeOnTheScreen();
  });

  test("the keyboard's Send key on the email asks for the link too", async () => {
    const onResetPassword = resetWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onResetPassword={onResetPassword} />);
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    await user.type(screen.getByLabelText("Email"), "shopper@example.com", { submitEditing: true });
    expect(onResetPassword).toHaveBeenCalledWith("shopper@example.com");
  });

  test("when the store can't be reached, stays on the reset and says so", async () => {
    const onResetPassword = resetWith().mockRejectedValue(new Error("Network request failed"));
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} onResetPassword={onResetPassword} />);
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.press(screen.getByRole("button", { name: "Send Reset Link" }));
    expect(await screen.findByRole("alert", { name: NETWORK_ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Reset Password" })).toBeOnTheScreen();
  });

  test("the PM can hide Forgot password?", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.forgotPasswordHidden} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });
});

describe("PasswordSignIn01, creating an account", () => {
  test("once the PM turns it on: names, email and password reach onSignUp", async () => {
    const onSignUp = signUpWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.withCreateAccount} onSignUp={onSignUp} />);
    await user.press(screen.getByRole("link", { name: "Create an account" }));
    expect(screen.getByRole("header", { name: "Create Account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create Account" })).toBeDisabled();
    await user.type(screen.getByLabelText("First name"), " Jamie ");
    await user.type(screen.getByLabelText("Last name"), "Lee");
    await user.type(screen.getByLabelText("Email"), "jamie@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22");
    await user.press(screen.getByRole("button", { name: "Create Account" }));
    expect(onSignUp).toHaveBeenCalledWith({ email: "jamie@example.com", password: "rosewater22", firstName: "Jamie", lastName: "Lee" });
  });

  test("leaves blank names out of the new account", async () => {
    const onSignUp = signUpWith();
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.withCreateAccount} onSignUp={onSignUp} />);
    await user.press(screen.getByRole("link", { name: "Create an account" }));
    await user.type(screen.getByLabelText("First name"), "  ");
    await user.type(screen.getByLabelText("Email"), "jamie@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22", { submitEditing: true });
    expect(onSignUp).toHaveBeenCalledTimes(1);
    expect(onSignUp.mock.calls[0]?.[0]).toStrictEqual({
      email: "jamie@example.com",
      password: "rosewater22",
      firstName: undefined,
      lastName: undefined,
    });
  });

  test("Back to sign in returns from account creation", async () => {
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.withCreateAccount} />);
    await user.press(screen.getByRole("link", { name: "Create an account" }));
    await user.press(screen.getByRole("link", { name: "Back to sign in" }));
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("First name")).not.toBeOnTheScreen();
  });
});

describe("PasswordSignIn01, the words on its fills have fields of their own (§6.2 rule 17)", () => {
  /** Every word, hint, message and spinner on the panel and its button, through each of its modes, in these colours. */
  async function expectWordsIn(colours: { text: string; hint: string; error: string; onButton: string }, props: Partial<PasswordSignIn01Props> = {}) {
    const onSignIn = signInWith().mockRejectedValue(new Error("Network request failed"));
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.withCreateAccount} {...props} onSignIn={onSignIn} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toHaveStyle({ color: colours.text });
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveStyle({ color: colours.text });
    expect(screen.getByLabelText("Email")).toHaveProp("placeholderTextColor", colours.hint);
    expect(screen.getByLabelText("Password")).toHaveProp("placeholderTextColor", colours.hint);
    await user.type(screen.getByLabelText("Email"), "shopper@example.com");
    await user.type(screen.getByLabelText("Password"), "rosewater22");
    expect(screen.getByLabelText("Email")).toHaveStyle({ color: colours.text });
    expect(within(screen.getByRole("button", { name: "Sign In" })).getByText("Sign In")).toHaveStyle({ color: colours.onButton });
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByRole("alert", { name: NETWORK_ERROR })).toHaveStyle({ color: colours.error });

    await user.press(screen.getByRole("link", { name: "Create an account" }));
    expect(screen.getByLabelText("First name")).toHaveProp("placeholderTextColor", colours.hint);
    expect(screen.getByLabelText("Last name")).toHaveProp("placeholderTextColor", colours.hint);
    await user.press(screen.getByRole("link", { name: "Back to sign in" }));
    await user.press(screen.getByRole("link", { name: "Forgot password?" }));
    expect(screen.getByText("Enter your email and we'll send you a link to reset your password.")).toHaveStyle({ color: colours.hint });

    await renderTile(<PasswordSignIn01 {...fixtures.busy} {...props} />);
    expect(spinners()[0]).toHaveProp("color", colours.onButton);
  }

  test("the heading, what is typed and the links; the hint and placeholders; the error; the button's words and spinner", async () => {
    await expectWordsIn({ text: "#101010", hint: "#202020", error: "#303030", onButton: "#404040" }, fixtures.ownTextColors);
  });

  test("by default they keep today's: the theme's onBackground, grey, red, and the words for the brand colour", async () => {
    const { colors } = THEME;
    await expectWordsIn({ text: colors.onBackground.light, hint: "#707070", error: "#B3261E", onButton: colors.onPrimary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const { colors } = THEME;
    await expectWordsIn({ text: colors.onBackground.light, hint: "#707070", error: "#B3261E", onButton: colors.onPrimary.light }, fixtures.badColours);
  });
});

describe("PasswordSignIn01's panel colours", () => {
  const { colors } = THEME;

  test("by default: the theme's background over a light wash, grey field outlines, the button the theme's primary, the close button soft grey", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.signIn} />);
    expect(panelTitled("Sign In")).toHaveStyle({ backgroundColor: colors.background.light });
    expect(sheetBackdrop("sign-in-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByLabelText("Email")).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByRole("button", { name: "Close" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#707070");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.themeColours} />);
    expect(panelTitled("Sign In")).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(sheetBackdrop("sign-in-backdrop")).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByLabelText("Email")).toHaveStyle({ borderColor: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ backgroundColor: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.badColours} />);
    expect(panelTitled("Sign In")).toHaveStyle({ backgroundColor: colors.background.light });
    expect(sheetBackdrop("sign-in-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByLabelText("Email")).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ backgroundColor: colors.primary.light });
  });
});

describe("PasswordSignIn01, the PM's words", () => {
  test("every title, label and link is the PM's, and screen readers read the same", async () => {
    const onSignIn = signInWith().mockRejectedValue(new Error("Network request failed"));
    const user = userEvent.setup();
    await renderTile(<PasswordSignIn01 {...fixtures.relabelled} onSignIn={onSignIn} />);
    expect(screen.getByRole("header", { name: "Welcome Back" })).toBeOnTheScreen();
    // The PM's word is the close button's alone: the backdrop has no name.
    expect(screen.getAllByRole("button", { name: "Dismiss", includeHiddenElements: true })).toHaveLength(1);
    await user.type(screen.getByLabelText("Email address"), "shopper@example.com");
    await user.type(screen.getByLabelText("Your password"), "rosewater22");
    await user.press(screen.getByRole("button", { name: "Log In" }));
    expect(await screen.findByRole("alert", { name: "No connection. Try again in a moment." })).toBeOnTheScreen();

    await user.press(screen.getByRole("link", { name: "Trouble signing in?" }));
    expect(screen.getByRole("header", { name: "Forgot Your Password?" })).toBeOnTheScreen();
    expect(screen.getByText("We'll email you a link to choose a new one.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Email Me a Link" })).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "I remember it" }));

    await user.press(screen.getByRole("link", { name: "New here? Join" }));
    expect(screen.getByRole("header", { name: "Join Example Store" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Given name")).toBeOnTheScreen();
    expect(screen.getByLabelText("Family name")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Join Now" })).toBeOnTheScreen();
  });

  test("an emptied close label falls back to Close, so the close button keeps a name", async () => {
    await renderTile(<PasswordSignIn01 {...fixtures.emptiedCloseLabel} />);
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });
});

test("PasswordSignIn01 still draws when a bad publish sends words and out-of-range corner radii", async () => {
  await renderTile(<PasswordSignIn01 {...fixtures.badLiveLayerValues} />);
  expect(panelTitled("Sign In")).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16 });
  expect(screen.getByLabelText("Email")).toHaveStyle({ borderRadius: 0 });
  expect(screen.getByRole("button", { name: "Sign In" })).toHaveStyle({ borderRadius: 0 });
});
