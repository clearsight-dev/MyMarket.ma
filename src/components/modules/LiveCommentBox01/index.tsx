import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";
import { NameSheet, type AccountName } from "./NameSheet";

/** A name tapped in the chat, to reply to. A new `key` for every tap, so tapping the same name twice still puts it in. */
export interface LiveCommentMention {
  name: string;
  key: number;
}

/** A signed-in shopper's name on their account, as the screen passes it (`accountName`). */
export interface NameOnAccount {
  firstName?: string | null;
  lastName?: string | null;
}

export interface LiveCommentBox01Props {
  llPath?: string;
  /** The screen shows the comment box now (the show is on air and takes comments). Nothing renders otherwise. */
  visible?: boolean;
  /**
   * The room has no name for this shopper yet (signed out and never asked, or signed in with no name on
   * their account): their first Send asks for one ("Commenting As:") and the comment goes out under it.
   */
  askForName?: boolean;
  /**
   * Signed in: the name on the shopper's account. "Commenting As:" then asks for a first and a last
   * name (the last optional), starting from these, and Save puts them on the account
   * (`onSaveAccountName`). Null or unset: one name, which the room keeps on this phone (`onSaveName`).
   */
  accountName?: NameOnAccount | null;
  /** A signed-in shopper's name is still loading: Send waits for it, so nothing goes out as "Anonymous". */
  waitingForName?: boolean;
  /** The shopper isn't signed in (and no stored sign-in is being read). Only "Sign in to comment" reads it. */
  signedOut?: boolean;
  /** An auction show: `signInToCommentOnAuctions` decides, not `signInToComment`. */
  auction?: boolean;
  /** A new number brings the keyboard up in the box: the shopper is back from signing in to comment. */
  keyboardRequest?: number;
  /** A tap on the box while "Sign in to comment" is on and the shopper is signed out: the screen signs them in. */
  onSignInToComment?: () => void;
  /** A comment is on its way: the box and Send are locked until it has gone. */
  sending?: boolean;
  /** A name tapped in the chat: "@name" goes in front of what is typed, and the keyboard comes up. */
  mention?: LiveCommentMention | null;
  /** The longest name the room takes (the SDK's `MAX_VIEWER_NAME`). */
  nameMaxLength?: number;
  /** Send: the comment, trimmed and at most 200 characters. */
  onSend?: (text: string) => void | Promise<void>;
  /** Save in "Commenting As:", signed out: true once the name is saved, and the waiting comment then goes out. */
  onSaveName?: (name: string) => Promise<boolean>;
  /**
   * Save in "Commenting As:", signed in: true once the name is on the account, and the waiting comment
   * then goes out. False: the sheet says it didn't go through and stays open.
   */
  onSaveAccountName?: (firstName: string, lastName: string) => Promise<boolean>;
  /**
   * False for a name nobody watching may use (the show's team's: Host, Moderator, or the app's list).
   * "Commenting As:" says so as it is typed, and Save stays off. Unset: every name is allowed.
   */
  isNameAllowed?: (name: string) => boolean;
  /**
   * The box started or stopped taking typing (its keyboard came up or went). The screen lifts its bottom
   * group for this keyboard only: a keyboard from another page or sheet (Shopify's sign-in, the name
   * sheet) must not move it.
   */
  onTypingChange?: (typing: boolean) => void;

  placeholder?: TText;
  /** "Commenting As:", the name sheet's title. */
  nameTitle?: TText;
  namePlaceholder?: TText;
  /** Signed in, the account's name: its two fields. */
  firstNamePlaceholder?: TText;
  lastNamePlaceholder?: TText;
  /** Under the name, when Save didn't go through. */
  nameSaveFailedText?: TText;
  /** Under the name, when it is one the show's team goes by. */
  nameNotAllowedText?: TText;
  saveNameLabel?: TText;
  /** For screen readers: the comment box. */
  fieldLabel?: TText;
  /** For screen readers: the Send button. */
  sendLabel?: TText;
  /** For screen readers: the name sheet's close button and its backdrop. */
  closeLabel?: TText;
  /** For screen readers: Save while the name is being saved. */
  savingLabel?: TText;
  /** For screen readers: the count near the limit. `{count}` becomes how many characters are left. */
  charactersLeftLabel?: TText;
  /** For screen readers: the box, when a tap on it signs the shopper in. */
  signInToCommentLabel?: TText;

  /** On a live show, a signed-out shopper's tap on the box signs them in, in place of "Commenting As:". Off by default. */
  signInToComment?: TBoolean;
  /** The same, on an auction show. Off by default. */
  signInToCommentOnAuctions?: TBoolean;

  /** The comment box's fill. */
  fieldColor?: TColor;
  /** What is typed, the count and the Send icon. */
  textColor?: TColor;
  /** The placeholder. None: the text colour at 65%. */
  placeholderColor?: TColor;
  textTypography?: TTypography;
  /** The name sheet's background. */
  sheetColor?: TColor;
  /** The name sheet's title ("Commenting As:") and the typed name. Default: "colors.text". */
  sheetTextColor?: TColor;
  /** The name field's placeholder. Default: "colors.muted". */
  sheetPlaceholderColor?: TColor;
  saveButtonColor?: TColor;
  saveButtonTextColor?: TColor;
  /** Padding and margin. Default: none. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The comment box's words, and its name sheet's.
  placeholder: "Add a Comment ...",
  nameTitle: "Commenting As:",
  namePlaceholder: "Enter your name",
  firstNamePlaceholder: "First name",
  lastNamePlaceholder: "Last name",
  nameSaveFailedText: "Couldn't save your name. Try again.",
  nameNotAllowedText: "That name is kept for the show's team. Choose another.",
  saveNameLabel: "Save",
  fieldLabel: "Add a comment",
  sendLabel: "Send comment",
  closeLabel: "Close",
  savingLabel: "Saving your name",
  charactersLeftLabel: "{count} characters left",
  signInToCommentLabel: "Sign in to comment",
};

/**
 * The longest comment: past this a comment fills the chat and pushes
 * every other voice off it, and the room's messages are cut at 1024 bytes.
 */
const MAX_COMMENT_LENGTH = 200;
/** How close to the limit the count of characters left appears. */
const COUNT_FROM = 20;
/** The SDK's `MAX_VIEWER_NAME`, used when the screen doesn't pass it. */
const NAME_MAX_LENGTH = 24;

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** The account's name as the sheet starts from it: each part trimmed, words or nothing. */
function accountNameOf(accountName: NameOnAccount | null | undefined): AccountName | null {
  if (!accountName || typeof accountName !== "object") return null;
  const part = (words: unknown) => (typeof words === "string" ? words.trim() : "");
  return { firstName: part(accountName.firstName), lastName: part(accountName.lastName) };
}

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * What is typed, trimmed and cut to the limit. The box's own limit stops
 * typing only: a name put in front by a tap is never checked by it. A cut never splits an emoji in
 * half (a lone half draws as a box in everyone's chat, for good).
 */
function commentToSend(typed: string): string {
  return typed
    .trim()
    .slice(0, MAX_COMMENT_LENGTH)
    .replace(/[\uD800-\uDBFF]$/, "")
    .trimEnd();
}

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * The live show's comment box and Send, with "Commenting As:" inside it (§6.2 rule 13).
 *
 * - **Anyone can comment** (decided, Head of Engineering). A shopper the room has
 *   no name for is asked for one on their first Send; the comment waits behind the sheet and goes out
 *   under the name once it is saved. Closing the sheet sends nothing and leaves the words in the box,
 *   and the next Send asks again. A signed-in shopper comments under their account's name, so Send
 *   waits while it loads; with no name on the account they are asked for a first and a last name,
 *   which go on the account (ENG-686), so they are asked once. A Save that didn't go through says so in
 *   the sheet and sends nothing. A name the show's team goes by (`isNameAllowed`) is refused as it is
 *   typed, with the reason.
 * - **"Sign in to comment"** (decided 2026-10-19, Head of Engineering): two switches, one for live
 *   shows and one for auction shows, off by default. On, the box looks the same to a signed-out shopper,
 *   but a tap on it signs them in (`onSignInToComment`) in place of the name sheet; back signed in, the
 *   keyboard comes up in it (`keyboardRequest`).
 * - **200 characters at most:** the box stops typing there, the count of what is left
 *   shows over the last 20, and Send cuts anything longer (a reply's "@name" can push past).
 * - A name tapped in the chat goes in front of what is typed as "@name ", replacing an earlier one.
 * - The whole box takes a tap (the field fills it), with Send its one other control: no control inside
 *   another (rule 9). Send is 44 points to a finger.
 * - **The look:** a dark box (the page's ink) with light words, "Add a Comment ..." at 65%, and
 *   Send's arrow inside its right end; "Commenting As:" saves with the brand's colour.
 */
export default function LiveCommentBox01({
  visible = true,
  askForName = false,
  accountName,
  waitingForName = false,
  signedOut = false,
  auction = false,
  keyboardRequest,
  onSignInToComment,
  sending = false,
  mention = null,
  nameMaxLength,
  onSend,
  onSaveName,
  onSaveAccountName,
  isNameAllowed,
  onTypingChange,
  placeholder,
  nameTitle,
  namePlaceholder,
  firstNamePlaceholder,
  lastNamePlaceholder,
  nameSaveFailedText,
  nameNotAllowedText,
  saveNameLabel,
  fieldLabel,
  sendLabel,
  closeLabel,
  savingLabel,
  charactersLeftLabel,
  signInToCommentLabel,
  signInToComment = false,
  signInToCommentOnAuctions = false,
  fieldColor = "colors.text",
  textColor = "colors.background",
  placeholderColor,
  textTypography,
  sheetColor = "colors.elevated",
  sheetTextColor = "colors.text",
  sheetPlaceholderColor = "colors.muted",
  saveButtonColor = "colors.primary",
  saveButtonTextColor = "colors.onPrimary",
  spacing,
}: LiveCommentBox01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  const input = useRef<TextInput>(null);
  const [draft, setDraft] = useState("");
  /** The comment waiting behind "Commenting As:"; null while the sheet is closed. */
  const [waitingComment, setWaitingComment] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nameSaveFailed, setNameSaveFailed] = useState(false);

  // A tapped name goes in front, as "@name ", in place of the last one put there.
  const lastMention = useRef("");
  const mentionKey = mention?.key;
  const mentionName = typeof mention?.name === "string" ? mention.name.trim() : "";
  useEffect(() => {
    if (mentionKey == null || !mentionName) return;
    const handle = `${mentionName.startsWith("@") ? mentionName : `@${mentionName}`} `;
    setDraft((typed) => {
      const rest = lastMention.current && typed.startsWith(lastMention.current) ? typed.slice(lastMention.current.length) : typed;
      lastMention.current = handle;
      return `${handle}${rest.trimStart()}`.slice(0, MAX_COMMENT_LENGTH);
    });
    input.current?.focus();
    // Only a new tap puts a name in, so the key alone starts it.
  }, [mentionKey]);

  // Back from signing in to comment: the keyboard comes up in the box.
  useEffect(() => {
    if (keyboardRequest) input.current?.focus();
  }, [keyboardRequest]);

  if (!visible) return null;

  // Signed out, with this kind of show's switch on: a tap on the box signs the shopper in.
  const signInFirst = signedOut === true && (auction ? signInToCommentOnAuctions === true : signInToComment === true);
  const comment = commentToSend(draft);
  const canSend = comment.length > 0 && !sending && !waitingForName && !savingName;
  const charactersLeft = MAX_COMMENT_LENGTH - draft.length;
  const ink = getThemeValue(colorOr(textColor, "colors.background"));
  const placeholderInk = typeof placeholderColor === "string" && placeholderColor.trim() ? getThemeValue(placeholderColor) : withAlpha(ink, 0.65);

  const send = () => {
    if (!canSend) return;
    if (askForName) {
      setWaitingComment(comment);
      return;
    }
    lastMention.current = "";
    setDraft("");
    void onSend?.(comment);
  };

  /** Saves the name (`save`), then sends the comment that was waiting for it; or says it didn't go through. */
  const saveName = async (save: () => Promise<boolean> | undefined) => {
    const waiting = waitingComment;
    setSavingName(true);
    setNameSaveFailed(false);
    try {
      const saved = (await save()) ?? false;
      if (!saved) {
        setNameSaveFailed(true);
        return;
      }
      setWaitingComment(null);
      if (waiting) {
        lastMention.current = "";
        setDraft("");
        void onSend?.(waiting);
      }
    } finally {
      setSavingName(false);
    }
  };

  return (
    <View style={[styles.root, spacingStyle(spacing, {})]}>
      <View style={[styles.field, { backgroundColor: getThemeValue(colorOr(fieldColor, "colors.text")) }]}>
        {signInFirst ? (
          // The box as it looks empty, taking a tap to sign in rather than typing: nothing can be sent yet.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={textOr(signInToCommentLabel, DEFAULTS.signInToCommentLabel)}
            onPress={() => onSignInToComment?.()}
            style={styles.signInToComment}
          >
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: placeholderInk }, text("body", { size: 15 }, textTypography)]}>
              {textOr(placeholder, DEFAULTS.placeholder)}
            </Text>
          </Pressable>
        ) : (
          <TextInput
            allowFontScaling={fontScaling}
            ref={input}
            value={draft}
            onChangeText={setDraft}
            onFocus={() => onTypingChange?.(true)}
            onBlur={() => onTypingChange?.(false)}
            // Send is the return key, which also puts the keyboard away (the video is the show).
            onSubmitEditing={send}
            placeholder={textOr(placeholder, DEFAULTS.placeholder)}
            placeholderTextColor={placeholderInk}
            accessibilityLabel={textOr(fieldLabel, DEFAULTS.fieldLabel)}
            returnKeyType="send"
            maxLength={MAX_COMMENT_LENGTH}
            editable={!sending}
            style={[styles.input, { color: ink }, text("body", { size: 15 }, textTypography)]}
          />
        )}
        {/* Over the last 20 characters only, so an ordinary comment never sees a count. In the box the
            shopper is typing in, which the keyboard never covers (a toast was drawn behind it until 2026-10-19). */}
        {charactersLeft <= COUNT_FROM ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityLabel={textOr(charactersLeftLabel, DEFAULTS.charactersLeftLabel).replace("{count}", String(Math.max(0, charactersLeft)))}
            style={[styles.count, { color: ink, opacity: charactersLeft <= 0 ? 1 : 0.65 }, text("body", { size: 11, weight: "600" })]}
          >
            {Math.max(0, charactersLeft)}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textOr(sendLabel, DEFAULTS.sendLabel)}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          disabled={!canSend}
          onPress={send}
          style={[styles.send, { opacity: canSend ? 1 : 0.45 }]}
        >
          <Ionicons name="send" size={19} color={ink} />
        </Pressable>
      </View>
      <NameSheet
        visible={waitingComment !== null}
        saving={savingName}
        saveFailed={nameSaveFailed}
        maxLength={typeof nameMaxLength === "number" && nameMaxLength > 0 ? nameMaxLength : NAME_MAX_LENGTH}
        reduceMotion={reduceMotion}
        accountName={accountNameOf(accountName)}
        onSave={(name) => void saveName(() => onSaveName?.(name))}
        onSaveAccountName={(firstName, lastName) => void saveName(() => onSaveAccountName?.(firstName, lastName))}
        isNameAllowed={(name) => (typeof isNameAllowed === "function" ? isNameAllowed(name) : true)}
        onClose={() => {
          setWaitingComment(null);
          setNameSaveFailed(false);
        }}
        title={textOr(nameTitle, DEFAULTS.nameTitle)}
        placeholder={textOr(namePlaceholder, DEFAULTS.namePlaceholder)}
        firstNamePlaceholder={textOr(firstNamePlaceholder, DEFAULTS.firstNamePlaceholder)}
        lastNamePlaceholder={textOr(lastNamePlaceholder, DEFAULTS.lastNamePlaceholder)}
        saveFailedText={textOr(nameSaveFailedText, DEFAULTS.nameSaveFailedText)}
        notAllowedText={textOr(nameNotAllowedText, DEFAULTS.nameNotAllowedText)}
        saveLabel={textOr(saveNameLabel, DEFAULTS.saveNameLabel)}
        closeLabel={textOr(closeLabel, DEFAULTS.closeLabel)}
        savingLabel={textOr(savingLabel, DEFAULTS.savingLabel)}
        backgroundColor={colorOr(sheetColor, "colors.elevated")}
        textColor={colorOr(sheetTextColor, "colors.text")}
        placeholderColor={colorOr(sheetPlaceholderColor, "colors.muted")}
        buttonColor={colorOr(saveButtonColor, "colors.primary")}
        buttonTextColor={colorOr(saveButtonTextColor, "colors.onPrimary")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Takes the room in its row that the buttons beside it leave.
  root: { flexGrow: 1, flexShrink: 1 },
  // The box: 44 tall, 16 in from each end (Send's 44-point box sits in the last 4, its arrow 16 in).
  field: { height: 44, flexDirection: "row", alignItems: "center", borderRadius: 9999, paddingLeft: 16, paddingRight: 4 },
  // As tall as the box, so a tap anywhere on it brings the keyboard up.
  input: { flex: 1, height: "100%", paddingVertical: 0 },
  // The same room as the field it stands in for, its words where the field's placeholder sits.
  signInToComment: { flex: 1, height: "100%", justifyContent: "center" },
  count: { marginLeft: 8 },
  // 44 to a finger, all of it inside the box.
  send: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
