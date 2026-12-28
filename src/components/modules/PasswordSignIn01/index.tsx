import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SheetPanel, useTheme } from "@/core/providers";

type Mode = "signIn" | "signUp" | "reset";

export interface PasswordSignUpInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

/** What the panel can remember between openings: never the password. */
export interface SignInDetails {
  email: string;
  firstName: string;
  lastName: string;
}

export interface PasswordSignIn01Props {
  llPath?: string;
  /**
   * The Sign In page is showing the other way to sign in: nothing renders, and Android's back button is
   * left to the page. The page always places this tile, so the dashboard lists it.
   */
  hidden?: boolean;
  /** A request is running: the button shows a spinner and the form waits. */
  busy?: boolean;
  /** Bottom safe-area inset; the page passes it. */
  bottomInset?: number;
  /** Closes the page (it goes back). The backdrop, the close button and Android's back button call it. */
  onClose?: () => void;
  /**
   * Resolve true when signed in (the page closes), false when the store said no (its toast says why).
   * Throw when the store can't be reached: the panel shows `networkErrorText`.
   */
  onSignIn?: (email: string, password: string) => Promise<boolean>;
  onSignUp?: (input: PasswordSignUpInput) => Promise<boolean>;
  /** Resolves once the reset email is requested; the panel goes back to sign-in. */
  onResetPassword?: (email: string) => Promise<void>;
  /**
   * What the shopper typed last time (never the password): the fields start with it, so a shopper who
   * closed the page by mistake doesn't type it again (decided 2026-10-04, Head of Engineering).
   */
  rememberedDetails?: SignInDetails;
  /** The email and names as they're typed, for the page to remember for the next opening. */
  onDetailsChange?: (details: SignInDetails) => void;

  signInTitle?: TText;
  signUpTitle?: TText;
  resetTitle?: TText;
  resetHint?: TText;
  emailLabel?: TText;
  passwordLabel?: TText;
  firstNameLabel?: TText;
  lastNameLabel?: TText;
  signInLabel?: TText;
  signUpLabel?: TText;
  resetLabel?: TText;
  forgotLabel?: TText;
  createAccountLabel?: TText;
  backToSignInLabel?: TText;
  networkErrorText?: TText;
  closeLabel?: TText;
  /** "Create an account". Off by default: an app that creates accounts must also let them be deleted (App Store 5.1.1(v)). */
  showCreateAccount?: TBoolean;
  showForgotPassword?: TBoolean;

  /** The panel. Default: the theme's background. */
  backgroundColor?: TColor;
  /** The heading, what is typed and the links. Default: the theme's onBackground. */
  textColor?: TColor;
  /** The reset hint and every field's placeholder. Default: grey, #707070. */
  hintColor?: TColor;
  /** The message when the store can't be reached. Default: red, #B3261E. */
  errorColor?: TColor;
  /** The wash behind the panel. Default: black at 20%, rgba(0,0,0,0.2). */
  backdropColor?: TColor;
  /** The button's fill. Default: the theme's primary. */
  accentColor?: TColor;
  /** The button's words and spinner, on `accentColor`'s fill. Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** The fields' outline. Default: grey, #D4D4D4. */
  inputBorderColor?: TColor;
  headingTypography?: TTypography;
  /** Panel top corners, 0–24. */
  borderRadius?: TNumber;
  /** Input and button corners, 0–26. */
  controlRadius?: TNumber;
}

const DEFAULTS = {
  signInTitle: "Sign In",
  signUpTitle: "Create Account",
  resetTitle: "Reset Password",
  resetHint: "Enter your email and we'll send you a link to reset your password.",
  emailLabel: "Email",
  passwordLabel: "Password",
  firstNameLabel: "First name",
  lastNameLabel: "Last name",
  signInLabel: "Sign In",
  signUpLabel: "Create Account",
  resetLabel: "Send Reset Link",
  forgotLabel: "Forgot password?",
  createAccountLabel: "Create an account",
  backToSignInLabel: "Back to sign in",
  networkErrorText: "Couldn't reach the store. Check your connection and try again.",
  closeLabel: "Close",
};

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * Email-and-password sign-in, the Sign In page's content when the app signs in this way: a panel at
 * the bottom over a dimmed backdrop, to sign in, reset the password, and (optionally) create an
 * account. The page is presented as a see-through card over the screen it opened from, so this draws
 * into the page, not into a Modal. The store's answers (wrong password, email taken, reset sent) come
 * back as toasts, which the page shows; this panel only shows what a toast can't: the store being
 * unreachable.
 */
export default function PasswordSignIn01({ hidden = false, ...props }: PasswordSignIn01Props) {
  if (hidden) return null;
  return <PasswordSignInPanel {...props} />;
}

function PasswordSignInPanel({
  busy = false,
  bottomInset = 16,
  onClose,
  onSignIn,
  onSignUp,
  onResetPassword,
  rememberedDetails,
  onDetailsChange,
  signInTitle = DEFAULTS.signInTitle,
  signUpTitle = DEFAULTS.signUpTitle,
  resetTitle = DEFAULTS.resetTitle,
  resetHint = DEFAULTS.resetHint,
  emailLabel = DEFAULTS.emailLabel,
  passwordLabel = DEFAULTS.passwordLabel,
  firstNameLabel = DEFAULTS.firstNameLabel,
  lastNameLabel = DEFAULTS.lastNameLabel,
  signInLabel = DEFAULTS.signInLabel,
  signUpLabel = DEFAULTS.signUpLabel,
  resetLabel = DEFAULTS.resetLabel,
  forgotLabel = DEFAULTS.forgotLabel,
  createAccountLabel = DEFAULTS.createAccountLabel,
  backToSignInLabel = DEFAULTS.backToSignInLabel,
  networkErrorText = DEFAULTS.networkErrorText,
  closeLabel,
  showCreateAccount = false,
  showForgotPassword = true,
  backgroundColor,
  textColor,
  hintColor,
  errorColor,
  backdropColor,
  accentColor,
  buttonTextColor,
  inputBorderColor,
  headingTypography,
  borderRadius,
  controlRadius,
}: Omit<PasswordSignIn01Props, "hidden">) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A screen-reader label the PM emptied falls back to its default: the close button always has a name.
  const closeButtonName = closeLabel || DEFAULTS.closeLabel;
  // Every opening of the Sign In page mounts this panel afresh, on sign-in with the password empty.
  // The email and names start as the shopper last typed them (`rememberedDetails`): they stay between
  // openings (decided 2026-10-04, Head of Engineering).
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState(rememberedDetails?.email ?? "");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState(rememberedDetails?.firstName ?? "");
  const [lastName, setLastName] = useState(rememberedDetails?.lastName ?? "");
  useEffect(() => {
    onDetailsChange?.({ email, firstName, lastName });
    // Runs on what was typed only: the callback's identity changes on every render of the page.
  }, [email, firstName, lastName]);
  const [offline, setOffline] = useState(false);

  // Android's back button closes the page, as the close button does. A Modal offered this as
  // `onRequestClose`; on a page the tile asks for it while it's on screen. Its handler runs before the
  // navigator's own back, so the page's `onClose` is what runs. Without `onClose`, back stays the
  // navigator's.
  useEffect(() => {
    if (!onClose) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (offline && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(networkErrorText);
  }, [offline, networkErrorText]);

  const colors = {
    primary: getThemeValue(accentColor, "colors.primary"),
    text: getThemeValue(textColor, "colors.onBackground"),
    // The close button's ×, on its own soft grey circle.
    secondaryText: "#707070",
    hint: getThemeValue(hintColor, "#707070"),
    lightBackground: "#F1F1F1",
  };
  const onAccent = getThemeValue(buttonTextColor, "colors.onPrimary");
  const panelRadius = clamp(borderRadius, 0, 24, 16);
  const corner = clamp(controlRadius, 0, 26, 8);
  const body = text("body", { size: 15 });
  const input = [styles.input, { borderColor: getThemeValue(inputBorderColor, "#D4D4D4"), borderRadius: corner, color: colors.text }, body];

  const title = mode === "signIn" ? signInTitle : mode === "signUp" ? signUpTitle : resetTitle;
  const action = mode === "signIn" ? signInLabel : mode === "signUp" ? signUpLabel : resetLabel;
  const ready = email.trim().length > 0 && (mode === "reset" || password.length > 0);

  const switchTo = (next: Mode) => {
    setMode(next);
    setOffline(false);
  };

  const submit = async () => {
    if (!ready || busy) return;
    setOffline(false);
    const address = email.trim();
    try {
      if (mode === "reset") {
        await onResetPassword?.(address);
        switchTo("signIn");
      } else if (mode === "signUp") {
        await onSignUp?.({ email: address, password, firstName: firstName.trim() || undefined, lastName: lastName.trim() || undefined });
      } else {
        await onSignIn?.(address, password);
      }
    } catch {
      setOffline(true);
    }
  };

  const link = (label: string, onPress: () => void) => (
    <Text allowFontScaling={fontScaling} accessibilityRole="link" onPress={onPress} suppressHighlighting style={[styles.link, { color: colors.text }, text("body", { size: 14 })]}>
      {label}
    </Text>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes the page. The panel is a plain view drawn over it, not
            inside it, so a tap on the panel doesn't, and a screen reader reaches each of its controls. It is
            no button to a screen reader: the panel's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="sign-in-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue(backdropColor, "rgba(0,0,0,0.2)") }]}
        />
        <SheetPanel
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              backgroundColor: getThemeValue(backgroundColor, "colors.background"),
              borderTopLeftRadius: panelRadius,
              borderTopRightRadius: panelRadius,
              paddingBottom: Math.max(bottomInset, 16) + 8,
            },
          ]}
        >
          <View style={styles.header}>
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "600" }, headingTypography)]}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeButtonName}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={18} color={colors.secondaryText} />
            </Pressable>
          </View>

          {mode === "reset" ? <Text allowFontScaling={fontScaling} style={[{ color: colors.hint }, text("body", { size: 14, lineHeight: 21 })]}>{resetHint}</Text> : null}
          {mode === "signUp" ? (
            <View style={styles.names}>
              <TextInput
                allowFontScaling={fontScaling}
                style={[input, styles.name]}
                value={firstName}
                onChangeText={setFirstName}
                placeholder={firstNameLabel}
                placeholderTextColor={colors.hint}
                accessibilityLabel={firstNameLabel}
                autoComplete="given-name"
                textContentType="givenName"
              />
              <TextInput
                allowFontScaling={fontScaling}
                style={[input, styles.name]}
                value={lastName}
                onChangeText={setLastName}
                placeholder={lastNameLabel}
                placeholderTextColor={colors.hint}
                accessibilityLabel={lastNameLabel}
                autoComplete="family-name"
                textContentType="familyName"
              />
            </View>
          ) : null}
          <TextInput
            allowFontScaling={fontScaling}
            style={input}
            value={email}
            onChangeText={setEmail}
            placeholder={emailLabel}
            placeholderTextColor={colors.hint}
            accessibilityLabel={emailLabel}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType={mode === "signUp" ? "emailAddress" : "username"}
            returnKeyType={mode === "reset" ? "send" : "next"}
            onSubmitEditing={mode === "reset" ? submit : undefined}
          />
          {mode !== "reset" ? (
            <TextInput
              allowFontScaling={fontScaling}
              style={input}
              value={password}
              onChangeText={setPassword}
              placeholder={passwordLabel}
              placeholderTextColor={colors.hint}
              accessibilityLabel={passwordLabel}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={mode === "signUp" ? "new-password" : "current-password"}
              textContentType={mode === "signUp" ? "newPassword" : "password"}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          ) : null}

          {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
          {offline ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[{ color: getThemeValue(errorColor, "#B3261E") }, text("body", { size: 13 })]}
            >
              {networkErrorText}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action}
            accessibilityState={{ disabled: !ready || busy, busy }}
            disabled={!ready || busy}
            onPress={submit}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.primary, borderRadius: corner },
              !ready && styles.disabled,
              pressed && styles.pressedStrong,
            ]}
          >
            {busy ? <ActivityIndicator color={onAccent} /> : <Text allowFontScaling={fontScaling} style={[{ color: onAccent }, text("body", { size: 14, weight: "600" })]}>{action}</Text>}
          </Pressable>

          <View style={styles.links}>
            {mode === "signIn" && showForgotPassword ? link(forgotLabel, () => switchTo("reset")) : null}
            {mode === "signIn" && showCreateAccount ? link(createAccountLabel, () => switchTo("signUp")) : null}
            {mode !== "signIn" ? link(backToSignInLabel, () => switchTo("signIn")) : null}
          </View>
        </SheetPanel>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: "flex-end" },
  panel: { gap: 12, paddingHorizontal: 16, paddingTop: 16 },
  header: { alignItems: "center", justifyContent: "center", paddingBottom: 4 },
  close: {
    position: "absolute",
    right: 0,
    // Centred by the header (justifyContent: "center"). It was `top: "50%"` with a negative margin, which on
    // a phone resolved against the header's inner height and put the button above the sheet (fixed 2026-10-08).
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  names: { flexDirection: "row", gap: 12 },
  name: { flex: 1 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  button: { height: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
  links: { flexDirection: "row", justifyContent: "space-between", paddingTop: 4 },
  link: { textDecorationLine: "underline", paddingVertical: 4 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
