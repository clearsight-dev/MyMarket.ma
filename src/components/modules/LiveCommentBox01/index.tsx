import { Ionicons } from "@expo/vector-icons";
import type { TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";
import { NameSheet } from "./NameSheet";

/** A name tapped in the chat, to reply to. A new `key` for every tap, so tapping the same name twice still puts it in. */
export interface LiveCommentMention {
  name: string;
  key: number;
}

export interface LiveCommentBox01Props {
  llPath?: string;
  /** The screen shows the comment box now (the show is on air and takes comments). Nothing renders otherwise. */
  visible?: boolean;
  /**
   * The room has no name for this shopper yet (signed out, never asked): their first Send asks for one
   * ("Commenting As:") and the comment goes out under it.
   */
  askForName?: boolean;
  /** A signed-in shopper's name is still loading: Send waits for it, so nothing goes out as "Anonymous". */
  waitingForName?: boolean;
  /** A comment is on its way: the box and Send are locked until it has gone. */
  sending?: boolean;
  /** A name tapped in the chat: "@name" goes in front of what is typed, and the keyboard comes up. */
  mention?: LiveCommentMention | null;
  /** The longest name the room takes (the SDK's `MAX_VIEWER_NAME`). */
  nameMaxLength?: number;
  /** Send: the comment, trimmed and at most 200 characters. */
  onSend?: (text: string) => void | Promise<void>;
  /** Save in "Commenting As:": true once the name is saved, and the waiting comment then goes out. */
  onSaveName?: (name: string) => Promise<boolean>;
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

  /** The comment box's fill. */
  fieldColor?: TColor;
  /** What is typed, the count and the Send icon. */
  textColor?: TColor;
  /** The placeholder. None: the text colour at 65%. */
  placeholderColor?: TColor;
  textTypography?: TTypography;
  /** The name sheet's background. */
  sheetColor?: TColor;
  saveButtonColor?: TColor;
  saveButtonTextColor?: TColor;
  /** Padding and margin. Default: none. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // Freckled Poppy's and old Amore's words (their `LiveBottomBar01` and `CommentAsSheet01`).
  placeholder: "Add a Comment ...",
  nameTitle: "Commenting As:",
  namePlaceholder: "Enter your name",
  saveNameLabel: "Save",
  fieldLabel: "Add a comment",
  sendLabel: "Send comment",
  closeLabel: "Close",
  savingLabel: "Saving your name",
  charactersLeftLabel: "{count} characters left",
};

/**
 * The longest comment (old Amore's `MAX_COMMENT_LENGTH`): past this a comment fills the chat and pushes
 * every other voice off it, and the room's messages are cut at 1024 bytes.
 */
const MAX_COMMENT_LENGTH = 200;
/** How close to the limit the count of characters left appears (old Amore's). */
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

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * What is typed, trimmed and cut to the limit (old Amore's `clampComment`). The box's own limit stops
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
 * The live show's comment box and Send (Freckled Poppy's and old Amore's, from their `LiveBottomBar01`),
 * with "Commenting As:" inside it (§6.2 rule 13).
 *
 * - **Anyone can comment** (decided, Head of Engineering: Freckled Poppy's rule). A shopper the room has
 *   no name for is asked for one on their first Send; the comment waits behind the sheet and goes out
 *   under the name once it is saved. Closing the sheet sends nothing and leaves the words in the box.
 *   A signed-in shopper comments under their account's name, so Send only waits while it loads.
 * - **200 characters at most** (old Amore's): the box stops typing there, the count of what is left
 *   shows over the last 20, and Send cuts anything longer (a reply's "@name" can push past).
 * - A name tapped in the chat goes in front of what is typed as "@name ", replacing an earlier one.
 * - The whole box takes a tap (the field fills it), with Send its one other control: no control inside
 *   another (rule 9). Send is 44 points to a finger.
 * - **Old Amore's look:** a dark box (the page's ink) with light words, "Add a Comment ..." at 65%, and
 *   Send's arrow inside its right end; "Commenting As:" saves with the brand's colour.
 */
export default function LiveCommentBox01({
  visible = true,
  askForName = false,
  waitingForName = false,
  sending = false,
  mention = null,
  nameMaxLength,
  onSend,
  onSaveName,
  onTypingChange,
  placeholder,
  nameTitle,
  namePlaceholder,
  saveNameLabel,
  fieldLabel,
  sendLabel,
  closeLabel,
  savingLabel,
  charactersLeftLabel,
  fieldColor = "colors.text",
  textColor = "colors.background",
  placeholderColor,
  textTypography,
  sheetColor = "colors.elevated",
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

  if (!visible) return null;

  const comment = commentToSend(draft);
  const canSend = comment.length > 0 && !sending && !waitingForName && !savingName;
  const charactersLeft = MAX_COMMENT_LENGTH - draft.length;
  const ink = getThemeValue(colorOr(textColor, "colors.background"));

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

  const saveName = async (name: string) => {
    const waiting = waitingComment;
    setSavingName(true);
    try {
      const saved = (await onSaveName?.(name)) ?? false;
      if (!saved) return;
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
          placeholderTextColor={typeof placeholderColor === "string" && placeholderColor.trim() ? getThemeValue(placeholderColor) : withAlpha(ink, 0.65)}
          accessibilityLabel={textOr(fieldLabel, DEFAULTS.fieldLabel)}
          returnKeyType="send"
          maxLength={MAX_COMMENT_LENGTH}
          editable={!sending}
          style={[styles.input, { color: ink }, text("body", { size: 15 }, textTypography)]}
        />
        {/* Over the last 20 characters only, so an ordinary comment never sees a count. A toast would
            be drawn behind the keyboard, which is up whenever the limit can be reached. */}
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
        maxLength={typeof nameMaxLength === "number" && nameMaxLength > 0 ? nameMaxLength : NAME_MAX_LENGTH}
        reduceMotion={reduceMotion}
        onSave={(name) => void saveName(name)}
        onClose={() => setWaitingComment(null)}
        title={textOr(nameTitle, DEFAULTS.nameTitle)}
        placeholder={textOr(namePlaceholder, DEFAULTS.namePlaceholder)}
        saveLabel={textOr(saveNameLabel, DEFAULTS.saveNameLabel)}
        closeLabel={textOr(closeLabel, DEFAULTS.closeLabel)}
        savingLabel={textOr(savingLabel, DEFAULTS.savingLabel)}
        backgroundColor={colorOr(sheetColor, "colors.elevated")}
        buttonColor={colorOr(saveButtonColor, "colors.primary")}
        buttonTextColor={colorOr(saveButtonTextColor, "colors.onPrimary")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Takes the room in its row that the buttons beside it leave.
  root: { flexGrow: 1, flexShrink: 1 },
  // Old Amore's box: 44 tall, 16 in from each end (Send's 44-point box sits in the last 4, its arrow 16 in).
  field: { height: 44, flexDirection: "row", alignItems: "center", borderRadius: 9999, paddingLeft: 16, paddingRight: 4 },
  // As tall as the box, so a tap anywhere on it brings the keyboard up.
  input: { flex: 1, height: "100%", paddingVertical: 0 },
  count: { marginLeft: 8 },
  // 44 to a finger (old Amore's reached 35), all of it inside the box.
  send: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
