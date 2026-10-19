import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { Customer, ProfileChanges } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TText, TTypography } from "@tiledev/types";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { EditProfileSheet } from "./EditProfileSheet";

export type AccountProfileStatus = "restoring" | "signedOut" | "signedIn";

export interface AccountProfile01Props {
  llPath?: string;
  /**
   * `restoring` while the stored session is read on app open: neither state is drawn, so a returning
   * shopper never sees "You are not signed in." flash before their name.
   */
  status?: AccountProfileStatus;
  /**
   * The signed-in shopper, from sdk-shopify's `useCustomer().customer` (null until it has loaded). Signed
   * in, the tile shows their first and last name, or their email when the store has no name, or
   * `welcomeTitle` when it has neither. Edit Profile's sheet starts from their names, email and
   * email-marketing consent (`acceptsMarketing`).
   */
  customer?: Customer | null;
  /** Sign-in is in progress (the sheet is open, or the code is being exchanged). */
  busy?: boolean;
  /** The last sign-in couldn't reach the store. */
  error?: boolean;

  signedOutTitle?: TText;
  signInLabel?: TText;
  /** Shown when the signed-in shopper has no name or email yet (offline on app open). */
  welcomeTitle?: TText;
  editProfileLabel?: TText;
  errorText?: TText;
  /** The spinner's name for screen readers while the stored session is read. Empty keeps the default. */
  loadingLabel?: TText;
  showEditProfile?: TBoolean;

  textColor?: TColor;
  buttonColor?: TColor;
  buttonTextColor?: TColor;
  /** The store-unreachable message, and the Edit Profile sheet's message when saving fails. Default: "colors.destructive". */
  errorColor?: TColor;
  titleTypography?: TTypography;
  /** Button corner radius, 0–24. */
  buttonRadius?: TNumber;

  /**
   * `centred` (the default): the name over an Edit Profile or Sign In button. `card`: a banner picture
   * with a card pulled up over its foot, holding an avatar, the name and the email; the whole card is
   * the button (Edit Profile signed in, Sign In signed out). `banner`: the avatar, the name and the email
   * over the banner picture's foot, with no card; the whole banner is the button.
   */
  layout?: TEnum<"centred" | "card" | "banner">;
  /**
   * The picture across the top in the card and banner layouts: an https:// address. Empty: no picture; the
   * card isn't pulled up, and the banner layout's words stand alone.
   */
  bannerImage?: TImage;
  /** The banner's width over its height, 1–3 (default 1.8). */
  bannerAspectRatio?: TNumber;
  /** The card's fill. Default: "colors.surface". */
  cardColor?: TColor;
  /** The card's corner radius in the card layout, 0–24. Default: 0 (square). */
  cardRadius?: TNumber;
  /** A soft shadow under the card, in the card layout. Default: off. */
  showCardShadow?: TBoolean;
  /** The avatar's circle. Default: "colors.text". */
  avatarColor?: TColor;
  /** The person icon inside the avatar. Default: "colors.background". */
  avatarIconColor?: TColor;
  /** The thin ring round the avatar. Default: "colors.border". */
  avatarRingColor?: TColor;
  /** The email under the name in the card and banner layouts, signed in. Default: on. */
  showEmail?: TBoolean;
  /** The line under the name in the card and banner layouts: the email signed in, the Sign In words signed out. Default: "colors.muted". */
  emailColor?: TColor;
  emailTypography?: TTypography;

  onPressSignIn?: () => void;

  /**
   * The Edit Profile sheet's Update Profile (the sheet is part of this tile, §6.2 rule 13; each opening
   * starts from `customer` as it is then), with only the values the shopper changed: sdk-shopify's
   * `ProfileChanges`, for `useCustomer().updateProfile`. Resolve true when the store took them
   * (the sheet closes; the screen shows the success toast), false when it didn't (the sheet stays open
   * and says so). Without it there's no Edit Profile button.
   */
  onSaveProfile?: (changes: ProfileChanges) => Promise<boolean>;

  // The Edit Profile sheet's words and look. A word the PM cleared falls back to its default.
  editProfileTitle?: TText;
  /** The heading over the fields. */
  informationTitle?: TText;
  firstNameLabel?: TText;
  lastNameLabel?: TText;
  emailLabel?: TText;
  /** Beside the email-marketing switch, and the switch's name for screen readers. */
  marketingLabel?: TText;
  /** The email-marketing switch in the sheet. Default: on. Off, the sheet never changes the consent. */
  showMarketingConsent?: TBoolean;
  saveLabel?: TText;
  /** Under the fields when the store didn't take the changes. */
  saveErrorText?: TText;
  /** For screen readers: the sheet's close button and its backdrop. */
  closeLabel?: TText;
  /** For screen readers: the spinner in place of Update Profile while saving. */
  savingLabel?: TText;
  editProfileSheetBackgroundColor?: TColor;
  /** The sheet's title, the heading over the fields, and the typed names. Default: "colors.text". */
  editProfileSheetTextColor?: TColor;
  /** The fields' labels, and the locked email. Default: "colors.muted". */
  editProfileSheetLabelColor?: TColor;
  /** The name fields' placeholder. Default: "colors.control". */
  editProfileSheetPlaceholderColor?: TColor;
  /** The field icons, the switch when on, and Update Profile when there's something to save. */
  editProfileSheetAccentColor?: TColor;
  /** Update Profile's words and its saving spinner, on the accent's fill. Default: "colors.onPrimary". */
  editProfileSheetButtonTextColor?: TColor;
  editProfileSheetFieldBorderColor?: TColor;
  /** The sheet's top corner radius, 0–24. */
  editProfileSheetCornerRadius?: TNumber;
}

const DEFAULTS = {
  signedOutTitle: "You are not signed in.",
  signInLabel: "Sign In",
  welcomeTitle: "Welcome",
  editProfileLabel: "Edit Profile",
  errorText: "Couldn't reach the store. Check your connection and try again.",
  loadingLabel: "Loading your account",
  // The Edit Profile sheet: production's Edit Profile page, its consent wording included.
  editProfileTitle: "Edit Profile",
  informationTitle: "Information",
  firstNameLabel: "First Name",
  lastNameLabel: "Last Name",
  emailLabel: "Email",
  marketingLabel: "I agree to receive promotional e-mail communications for products, services, and offers.",
  saveLabel: "Update Profile",
  saveErrorText: "Couldn't update your profile. Try again.",
  closeLabel: "Close",
  savingLabel: "Saving your profile",
};

/**
 * How far the card is pulled up over the banner's foot. A constant, not a spacing field: spacing can't be
 * negative. The card stays inside the tile's own bounds (the banner and the card are siblings), as
 * Android stops sending taps to a view drawn outside its parent.
 */
const CARD_OVER_BANNER = 48;

/**
 * The card's soft shadow (`showCardShadow`), drawn as the base's other shadows are (RewardsBubble01, the
 * toast): iOS draws the shadow* values, Android the elevation, and the web the shadow* values, which
 * React Native Web turns into a box-shadow. Its colour is the theme's text colour.
 */
const CARD_SHADOW = { shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 4 };

/** The PM's words, or the default when they're cleared (or aren't words at all). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** Words from the store, or empty for a value that isn't words. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value : "");

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/**
 * The name the account shows: the first and last name, or the email when the store has no name; null
 * for neither (or no shopper yet). A name or email that isn't words counts as none.
 */
function nameOf(customer: Customer | null | undefined): string | null {
  if (!customer || typeof customer !== "object") return null;
  return [wordsOf(customer.firstName), wordsOf(customer.lastName)].filter(Boolean).join(" ") || wordsOf(customer.email) || null;
}

/**
 * The top of the account screen: who is signed in, or the way to sign in. Signed in, Edit Profile opens
 * the Edit Profile sheet, which is part of this tile; the screen saves what it sends (`onSaveProfile`).
 * The screen passes sdk-shopify's customer as it is; the tile works out the name (2026-10-13, "Way 1").
 * Centred (the default), as a card under a banner, or over a banner picture's foot (`layout`), where the
 * card or the banner itself is the button.
 */
export default function AccountProfile01({
  status = "signedOut",
  customer = null,
  busy = false,
  error = false,
  signedOutTitle = DEFAULTS.signedOutTitle,
  signInLabel = DEFAULTS.signInLabel,
  welcomeTitle = DEFAULTS.welcomeTitle,
  editProfileLabel = DEFAULTS.editProfileLabel,
  errorText = DEFAULTS.errorText,
  loadingLabel = DEFAULTS.loadingLabel,
  showEditProfile = true,
  textColor = "colors.text",
  buttonColor = "colors.primary",
  buttonTextColor = "colors.onPrimary",
  errorColor = "colors.destructive",
  titleTypography,
  buttonRadius,
  layout = "centred",
  bannerImage,
  bannerAspectRatio,
  cardColor = "colors.surface",
  cardRadius,
  showCardShadow = false,
  avatarColor = "colors.text",
  avatarIconColor = "colors.background",
  avatarRingColor = "colors.border",
  showEmail = true,
  emailColor = "colors.muted",
  emailTypography,
  onPressSignIn,
  onSaveProfile,
  editProfileTitle,
  informationTitle,
  firstNameLabel,
  lastNameLabel,
  emailLabel,
  marketingLabel,
  showMarketingConsent = true,
  saveLabel,
  saveErrorText,
  closeLabel,
  savingLabel,
  editProfileSheetBackgroundColor = "colors.background",
  editProfileSheetTextColor = "colors.text",
  editProfileSheetLabelColor = "colors.muted",
  editProfileSheetPlaceholderColor = "colors.control",
  editProfileSheetAccentColor = "colors.primary",
  editProfileSheetButtonTextColor = "colors.onPrimary",
  editProfileSheetFieldBorderColor = "colors.border",
  editProfileSheetCornerRadius = 16,
}: AccountProfile01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const name = nameOf(customer);
  // No button without a label: it would be a blank button. No button without a way to save either.
  const canEditProfile = status === "signedIn" && Boolean(showEditProfile) && Boolean(editProfileLabel) && Boolean(onSaveProfile);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  // Every opening mounts a new sheet (its `key`), so it starts from the profile as it is then; the
  // first opening mounts it, so it costs the tile's first frame nothing.
  const [editProfileOpenings, setEditProfileOpenings] = useState(0);
  const openEditProfile = () => {
    setEditProfileOpenings((openings) => openings + 1);
    setEditProfileOpen(true);
  };

  // Signed out (or the button gone), the sheet goes too, so signing in again doesn't bring it back open.
  useEffect(() => {
    if (!canEditProfile) setEditProfileOpen(false);
  }, [canEditProfile]);

  const colors = {
    primary: getThemeValue(buttonColor),
  };
  const onAccent = getThemeValue(buttonTextColor);
  const radius = clamp(buttonRadius, 0, 24, 8);
  const titleStyle = [{ color: getThemeValue(textColor) }, text("subheading", { size: 17.5, weight: "700" }, titleTypography)];
  const label = [{ color: onAccent }, text("body", { size: 14, weight: "600" })];
  // Sign In is the only way to sign in, so a cleared label keeps the default rather than a blank button.
  const signInText = signInLabel || DEFAULTS.signInLabel;

  const sheet =
    canEditProfile && onSaveProfile && editProfileOpenings > 0 ? (
      <EditProfileSheet
        key={editProfileOpenings}
        visible={editProfileOpen}
        customer={customer && typeof customer === "object" ? customer : null}
        onSave={onSaveProfile}
        onClose={() => setEditProfileOpen(false)}
        title={textOr(editProfileTitle, DEFAULTS.editProfileTitle)}
        informationTitle={textOr(informationTitle, DEFAULTS.informationTitle)}
        firstNameLabel={textOr(firstNameLabel, DEFAULTS.firstNameLabel)}
        lastNameLabel={textOr(lastNameLabel, DEFAULTS.lastNameLabel)}
        emailLabel={textOr(emailLabel, DEFAULTS.emailLabel)}
        marketingLabel={textOr(marketingLabel, DEFAULTS.marketingLabel)}
        showMarketingConsent={showMarketingConsent !== false}
        saveLabel={textOr(saveLabel, DEFAULTS.saveLabel)}
        saveErrorText={textOr(saveErrorText, DEFAULTS.saveErrorText)}
        closeLabel={textOr(closeLabel, DEFAULTS.closeLabel)}
        savingLabel={textOr(savingLabel, DEFAULTS.savingLabel)}
        backgroundColor={editProfileSheetBackgroundColor}
        textColor={editProfileSheetTextColor}
        labelColor={editProfileSheetLabelColor}
        placeholderColor={editProfileSheetPlaceholderColor}
        accentColor={editProfileSheetAccentColor}
        buttonTextColor={editProfileSheetButtonTextColor}
        fieldBorderColor={editProfileSheetFieldBorderColor}
        errorColor={errorColor}
        cornerRadius={editProfileSheetCornerRadius}
      />
    ) : null;
  const loadingSpinner = (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={loadingLabel || DEFAULTS.loadingLabel}
      color={colors.primary}
    />
  );
  const errorMessage = (style: object) =>
    error && errorText ? (
      <Text allowFontScaling={fontScaling} accessibilityLiveRegion="polite" style={[style, { color: getThemeValue(errorColor) }, text("body", { size: 13 })]}>
        {errorText}
      </Text>
    ) : null;

  if (layout === "card" || layout === "banner") {
    const banner = drawableAddress(bannerImage);
    const signedIn = status === "signedIn";
    // The email shows once: a shopper the store knows only by email has it as the name already.
    const email = signedIn && showEmail !== false && customer && typeof customer === "object" ? wordsOf(customer.email) : "";
    const title = signedIn ? name || welcomeTitle : signedOutTitle;
    const line = signedIn ? (email !== title ? email : "") : signInText;
    const corners = clamp(cardRadius, 0, 24, 0);
    const cardStyle = [
      styles.card,
      { backgroundColor: getThemeValue(cardColor) },
      corners > 0 ? { borderRadius: corners } : null,
      // Only a PM's "on" draws the shadow (a bad publish keeps the card flat).
      showCardShadow === true ? [CARD_SHADOW, { shadowColor: getThemeValue("colors.text") }] : null,
    ];
    const avatar = (
      <View style={[styles.avatar, { backgroundColor: getThemeValue(avatarColor), borderColor: getThemeValue(avatarRingColor) }]}>
        <Ionicons name="person" size={26} color={getThemeValue(avatarIconColor)} />
      </View>
    );
    const words = (
      <View style={styles.cardWords}>
        {title ? <Text allowFontScaling={fontScaling} numberOfLines={1} style={titleStyle}>{title}</Text> : null}
        {line ? (
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: getThemeValue(emailColor) }, text("body", { size: 14 }, emailTypography)]}>
            {line}
          </Text>
        ) : null}
      </View>
    );

    if (layout === "banner") {
      // The avatar, the name and the line over the picture's foot, with no card; the whole banner is the
      // button, as the card is in the card layout.
      const picture = banner ? (
        <Image source={{ uri: banner }} resizeMode="cover" style={[styles.banner, { aspectRatio: clamp(bannerAspectRatio, 1, 3, 1.8) }]} />
      ) : null;
      const greeting = (
        <View style={[styles.greeting, banner ? styles.greetingOverBanner : null]}>
          {avatar}
          {status === "restoring" ? <View style={styles.cardWords}>{loadingSpinner}</View> : words}
          {status !== "restoring" && !signedIn && busy ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
      );
      let block: ReactNode;
      if (status === "restoring" || (signedIn && !canEditProfile)) {
        // Neither state while the stored session is read, or nothing to edit: nothing to tap.
        block = (
          <View>
            {picture}
            {greeting}
          </View>
        );
      } else if (signedIn) {
        block = (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[title, line, editProfileLabel].filter(Boolean).join(", ")}
            onPress={openEditProfile}
            style={({ pressed }) => pressed && styles.pressed}
          >
            {picture}
            {greeting}
          </Pressable>
        );
      } else {
        // Signed out, the banner is named by what it does, as the Sign In button is.
        block = (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={signInText}
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={onPressSignIn}
            style={({ pressed }) => pressed && styles.pressed}
          >
            {picture}
            {greeting}
          </Pressable>
        );
      }
      return (
        <>
          <View style={styles.cardBlock}>
            {block}
            {status !== "restoring" && !signedIn ? errorMessage(styles.bannerError) : null}
          </View>
          {sheet}
        </>
      );
    }

    let card: ReactNode;
    if (status === "restoring") {
      // Neither state while the stored session is read: the spinner in the words' place, and nothing to tap.
      card = (
        <View style={cardStyle}>
          {avatar}
          <View style={styles.cardWords}>{loadingSpinner}</View>
        </View>
      );
    } else if (signedIn) {
      card = canEditProfile ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[title, line, editProfileLabel].filter(Boolean).join(", ")}
          onPress={openEditProfile}
          style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
        >
          {avatar}
          {words}
        </Pressable>
      ) : (
        <View style={cardStyle}>
          {avatar}
          {words}
        </View>
      );
    } else {
      // Signed out, the card is named by what it does, as the Sign In button is.
      card = (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={signInText}
          accessibilityState={{ disabled: busy, busy }}
          disabled={busy}
          onPress={onPressSignIn}
          style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
        >
          {avatar}
          {words}
          {busy ? <ActivityIndicator color={colors.primary} /> : null}
        </Pressable>
      );
    }

    return (
      <>
        <View style={styles.cardBlock}>
          {banner ? (
            <Image
              source={{ uri: banner }}
              resizeMode="cover"
              style={[styles.banner, { aspectRatio: clamp(bannerAspectRatio, 1, 3, 1.8) }]}
            />
          ) : null}
          <View style={[styles.cardInset, banner ? styles.cardOverBanner : styles.cardWithoutBanner]}>
            {card}
            {status !== "restoring" && !signedIn ? errorMessage(styles.cardError) : null}
          </View>
        </View>
        {sheet}
      </>
    );
  }

  if (status === "restoring") {
    return <View style={styles.block}>{loadingSpinner}</View>;
  }

  if (status === "signedIn") {
    return (
      <>
        <View style={styles.block}>
          <Text allowFontScaling={fontScaling} style={titleStyle}>{name || welcomeTitle}</Text>
          {canEditProfile ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editProfileLabel}
              onPress={openEditProfile}
              style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, borderRadius: radius }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={label}>{editProfileLabel}</Text>
            </Pressable>
          ) : null}
        </View>
        {sheet}
      </>
    );
  }

  return (
    <View style={styles.block}>
      <Text allowFontScaling={fontScaling} style={titleStyle}>{signedOutTitle}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={signInText}
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={onPressSignIn}
        style={({ pressed }) => [
          styles.button,
          styles.signIn,
          { backgroundColor: colors.primary, borderRadius: radius },
          pressed && styles.pressed,
        ]}
      >
        {busy ? <ActivityIndicator color={onAccent} /> : <Text allowFontScaling={fontScaling} style={label}>{signInText}</Text>}
      </Pressable>
      {errorMessage(styles.error)}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 8 },
  button: { marginTop: 4, paddingHorizontal: 20, paddingVertical: 12, minWidth: 96, alignItems: "center" },
  signIn: { paddingHorizontal: 24 },
  pressed: { opacity: 0.8 },
  error: { textAlign: "center" },
  // The card layout: the banner edge to edge, the card 20 in from the sides.
  cardBlock: { paddingBottom: 16 },
  banner: { width: "100%" },
  cardInset: { paddingHorizontal: 20 },
  cardOverBanner: { marginTop: -CARD_OVER_BANNER },
  cardWithoutBanner: { marginTop: 8 },
  card: { flexDirection: "row", alignItems: "center", gap: 16, padding: 18 },
  // 13% of the card's width, so it grows with the screen; a radius past half of any width keeps it round.
  avatar: { width: "13%", aspectRatio: 1, borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  cardWords: { flex: 1, alignItems: "flex-start", justifyContent: "center" },
  cardError: { marginTop: 8 },
  // The banner layout: the avatar and the words in a row, over the picture's foot when there is one.
  greeting: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 18 },
  greetingOverBanner: { position: "absolute", left: 0, right: 0, bottom: 0 },
  bannerError: { marginTop: 8, paddingHorizontal: 20 },
});
