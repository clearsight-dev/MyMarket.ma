import { Ionicons } from "@expo/vector-icons";
import type { TColor, TEnum, TImage, TNumber, TSpacing, TText } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { showToast, useTheme, withAlpha } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One reaction a shopper can send. */
export interface LiveReactionChoice {
  id: string;
  /** What the tray draws. */
  emoji: string;
  /** For screen readers ("Love it"); the emoji when empty. */
  label?: string;
  /** What the room is sent: the host's dashboard and the web viewer draw this picture. */
  reactionUrl: string;
}

export interface LiveReactionButton01Props {
  llPath?: string;
  /** The screen shows the button now (the show is on air and takes reactions). Nothing renders otherwise. */
  visible?: boolean;
  /** A reaction chosen: the screen sends it to the room. */
  onReact?: (reactionUrl: string) => void;
  /**
   * A tap past the reaction limit (sdk-apptile-live-selling 0.16.0, every app: 15 a visit, back up to at least
   * 6 each time the host features another product): nothing was sent, and the app's toast says so, once a
   * notice (`id`). From the screen (`page.chat.reactionButton`).
   */
  limitNotice?: { id: number; message: string } | null;
  /** The toast's words past the limit. Empty: the SDK's ("Please wait before reacting again."). */
  limitMessage?: TText;

  /*
   * The tray's reactions, top to bottom: six slots, each an emoji (what the tray draws), a name for
   * screen readers (the emoji when empty) and a picture's https address (what the room is sent: the
   * host's dashboard and the web viewer draw it). A slot shows when it has both an emoji and a
   * picture, so clearing its emoji removes it. Slots 1–4 default to the shared
   * four (`DEFAULT_REACTIONS`); 5 and 6 are empty. No reaction at all: no button.
   * `reactionChoicesOf` turns these into the list, for this tile and for `LiveReactions01`.
   */
  reaction1Emoji?: TText;
  reaction1Label?: TText;
  reaction1PictureUrl?: TImage;
  reaction2Emoji?: TText;
  reaction2Label?: TText;
  reaction2PictureUrl?: TImage;
  reaction3Emoji?: TText;
  reaction3Label?: TText;
  reaction3PictureUrl?: TImage;
  reaction4Emoji?: TText;
  reaction4Label?: TText;
  reaction4PictureUrl?: TImage;
  reaction5Emoji?: TText;
  reaction5Label?: TText;
  reaction5PictureUrl?: TImage;
  reaction6Emoji?: TText;
  reaction6Label?: TText;
  reaction6PictureUrl?: TImage;

  /**
   * What a tap does: `tray` (the default) opens the tray of reactions; `single` sends the first reaction
   * (reaction 1, or the next one when its emoji is cleared) at once, with no tray.
   */
  buttonStyle?: TEnum<"tray" | "single">;
  /** A picture (https only) in place of the icon, open or not. None: the icon. */
  buttonPictureUrl?: TImage;
  /** The picture's width and height, 20–40 (default 30). */
  pictureSize?: TNumber;
  /** An Ionicons name: the button's icon. None, or one Ionicons doesn't have: the smiley. */
  icon?: TText;
  /** An Ionicons name: the button's icon while the tray is open. None, or one Ionicons doesn't have: the filled smiley. */
  openIcon?: TText;
  /** For screen readers: the button. */
  buttonLabel?: TText;
  /** For screen readers: the space around the open tray, which closes it. */
  closeLabel?: TText;

  /** The button's fill. Default: none, transparent (the icon sits on the video). */
  buttonColor?: TColor;
  /**
   * The button's fill while the tray is open. Default: the theme's background at 22%, a faint disc on
   * the video. Until 2026-10-19 it was `iconColor`'s at 22%: a fill never takes the icon's field (§6.2
   * rule 17), so a PM who sets the icon's colour sets this beside it.
   */
  openButtonColor?: TColor;
  /** Default: the theme's background. */
  iconColor?: TColor;
  /** The open tray's fill. Default: the theme's onBackground at 55%. */
  trayColor?: TColor;
  /** Padding and margin. Default: none. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The button's and the tray's words, and the icon.
  icon: "happy-outline",
  openIcon: "happy",
  buttonLabel: "Reactions",
  closeLabel: "Close reactions",
};

/**
 * Where the default pictures live: Apptile's CDN, under the old app's Apptile app (`c6a46a39-…`).
 * Other live-selling apps send these same addresses, so every app shares them.
 */
const REACTIONS_CDN = "https://cdn.apptile.io/c6a46a39-83b1-4306-871a-fd2050d9c641";

/** The shared four (moved here from the app's `src/core/liveReactions.ts`, 2026-10-11). */
const DEFAULT_REACTIONS: Partial<LiveReactionButton01Props> = {
  reaction1Emoji: "❤️",
  reaction1Label: "Love it",
  reaction1PictureUrl: `${REACTIONS_CDN}/64d4af30-bbd0-4f5a-b7e7-ef1f4505eca6/original-480x480.png`,
  reaction2Emoji: "🔥",
  reaction2Label: "Fire",
  reaction2PictureUrl: `${REACTIONS_CDN}/c85b09fe-6923-4a6e-8b9a-54a64a8ec564/original-480x480.png`,
  reaction3Emoji: "😍",
  reaction3Label: "Heart eyes",
  reaction3PictureUrl: `${REACTIONS_CDN}/73392450-b147-481e-a67d-66c92904b233/original-480x480.png`,
  reaction4Emoji: "🤯",
  reaction4Label: "Mind blown",
  reaction4PictureUrl: `${REACTIONS_CDN}/c3dd1799-84cf-44e6-80b4-3792579b6f1d/original.png`,
};

const SLOTS = [1, 2, 3, 4, 5, 6] as const;

/**
 * A slot's field: the PM's text when there is some (an empty one included: that's how a reaction is
 * removed), else the default, for a field never set or a bad publish (a number, an object).
 */
function slotValue(props: LiveReactionButton01Props, slot: number, field: "Emoji" | "Label" | "PictureUrl"): string {
  const key = `reaction${slot}${field}` as keyof LiveReactionButton01Props;
  const value = typeof props[key] === "string" ? props[key] : DEFAULT_REACTIONS[key];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * The reactions the tray offers, top to bottom, from the six slots: each with an emoji and an https
 * picture. The Live screen passes the same list to `LiveReactions01`, so a reaction this app sends
 * floats up as its emoji.
 */
export function reactionChoicesOf(props: LiveReactionButton01Props): LiveReactionChoice[] {
  return SLOTS.flatMap((slot) => {
    const emoji = slotValue(props, slot, "Emoji");
    const reactionUrl = slotValue(props, slot, "PictureUrl");
    if (!emoji || !/^https:\/\//i.test(reactionUrl)) return [];
    return [{ id: `reaction${slot}`, emoji, label: slotValue(props, slot, "Label") || undefined, reactionUrl }];
  });
}

/** The button, and each reaction in the tray: a thumb's width, so the tray lines up over the button. */
const SIZE = 44;
const TRAY_PADDING = 6;
const TRAY_GAP = 2;
/** Between the button and the tray above it. */
const ABOVE_BUTTON = 8;
/** The icon's size. */
const ICON_SIZE = 26;
/** The picture's size in place of the icon, by default. */
const PICTURE_SIZE = 30;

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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** The PM's icon when Ionicons has it (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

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

/** Where the button is on the screen, so the tray opens just above it. */
interface ButtonPlace {
  x: number;
  y: number;
  width: number;
}

/**
 * The live show's reaction button and the tray it opens (inside the button's tile: §6.2 rule 13). The
 * tray rises from the button, one reaction a row; a tap sends it to the room and closes the tray, and
 * so does a tap anywhere else
 * (no dimming: the video is what the shopper is reacting to). No sign-in needed.
 *
 * The tray is drawn in a see-through window of its own, so it can sit above the bar and catch the tap
 * outside it; it fades in, or appears at once with reduce motion on.
 *
 * The look: the smiley in the page's light colour on the video, filled on a faint disc while
 * the tray is open; the tray a column in the page's ink at 55%.
 *
 * Off by default: a picture in place of the smiley, and a button that sends the first reaction at
 * once, with no tray (`buttonStyle` "single").
 */
export default function LiveReactionButton01(props: LiveReactionButton01Props) {
  const {
    visible = true,
    onReact,
    buttonStyle = "tray",
    buttonPictureUrl,
    pictureSize,
    icon,
    openIcon,
    buttonLabel,
    closeLabel,
    buttonColor,
    openButtonColor,
    iconColor,
    trayColor,
    spacing,
    limitNotice,
    limitMessage,
  } = props;
  const { getThemeValue, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  const button = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<ButtonPlace | null>(null);

  // Past the reaction limit: the app's toast, once a notice.
  const lastNotice = useRef<number | null>(null);
  useEffect(() => {
    if (!limitNotice || lastNotice.current === limitNotice.id) return;
    lastNotice.current = limitNotice.id;
    showToast(textOr(limitMessage, limitNotice.message), "info");
  }, [limitNotice, limitMessage]);

  const reactions = reactionChoicesOf(props);
  if (!visible || reactions.length === 0) return null;
  // Anything but "single" (a bad publish included) keeps the tray.
  const opensTray = buttonStyle !== "single";
  const picture = typeof buttonPictureUrl === "string" && /^https:\/\//i.test(buttonPictureUrl.trim()) ? buttonPictureUrl.trim() : "";
  const pictureSide = clamp(pictureSize, 20, 40, PICTURE_SIZE);

  // Where the button is, read when it is laid out and again as the tray opens: the bar moves up with
  // the keyboard without the button being laid out again.
  const measure = () =>
    button.current?.measureInWindow((x, y, width) => {
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(width)) setPlace({ x, y, width });
    });
  const openTray = () => {
    measure();
    setOpen(true);
  };
  const close = () => setOpen(false);
  const react = (reactionUrl: string) => {
    onReact?.(reactionUrl);
    close();
  };
  // The tray's button opens the tray; a single button sends the first reaction.
  const press = opensTray ? openTray : () => onReact?.(reactions[0].reactionUrl);

  const ink = getThemeValue(iconColor, "colors.background");
  // The open button: the filled smiley on a faint disc of the page's colour (the icon's own default).
  const buttonFill = open
    ? getThemeValue(openButtonColor, withAlpha(getThemeValue("colors.background"), 0.22))
    : getThemeValue(buttonColor, "transparent");
  const trayFill = getThemeValue(trayColor, withAlpha(getThemeValue("colors.onBackground"), 0.55));
  const trayHeight = reactions.length * SIZE + (reactions.length - 1) * TRAY_GAP + TRAY_PADDING * 2;
  // Over the button, centred on it; bottom right of the screen when its place couldn't be read.
  const trayPlace = place
    ? { left: place.x + (place.width - SIZE) / 2, top: Math.max(0, place.y - ABOVE_BUTTON - trayHeight) }
    : { right: 12, bottom: 120 };

  return (
    <View style={spacingStyle(spacing, {})}>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={textOr(buttonLabel, DEFAULTS.buttonLabel)}
        accessibilityState={opensTray ? { expanded: open } : undefined}
        hitSlop={8}
        onLayout={measure}
        onPress={press}
        style={({ pressed }) => [styles.button, { backgroundColor: buttonFill }, pressed && styles.pressed]}
      >
        {picture ? (
          <Image source={{ uri: picture }} resizeMode="contain" style={{ width: pictureSide, height: pictureSide }} />
        ) : (
          <Ionicons name={open ? iconOr(openIcon, DEFAULTS.openIcon as IconName) : iconOr(icon, DEFAULTS.icon as IconName)} size={ICON_SIZE} color={ink} />
        )}
      </Pressable>
      {/* A single button sends at once: it has no tray. */}
      {opensTray ? (
        <Modal visible={open} transparent animationType={reduceMotion ? "none" : "fade"} statusBarTranslucent onRequestClose={close}>
          {/* The space around the tray closes it; see-through, so the show stays in view. The tray is
              drawn beside it, not inside it, so each reaction is a control of its own. */}
          <Pressable accessibilityRole="button" accessibilityLabel={textOr(closeLabel, DEFAULTS.closeLabel)} onPress={close} style={StyleSheet.absoluteFill} />
          <View style={[styles.tray, trayPlace, { backgroundColor: trayFill }]}>
            {reactions.map((choice) => (
              <Pressable
                key={choice.id}
                accessibilityRole="button"
                accessibilityLabel={textOr(choice.label, choice.emoji)}
                hitSlop={4}
                onPress={() => react(choice.reactionUrl)}
                style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
              >
                {/* Emoji draw in the system's face, not the brand's. */}
                <Text allowFontScaling={fontScaling} style={styles.emoji}>
                  {choice.emoji}
                </Text>
              </Pressable>
            ))}
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
  tray: { position: "absolute", width: SIZE, borderRadius: SIZE / 2, alignItems: "center", paddingVertical: TRAY_PADDING, gap: TRAY_GAP },
  choice: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  choicePressed: { transform: [{ scale: 1.25 }] },
  emoji: { fontSize: 26 },
});
