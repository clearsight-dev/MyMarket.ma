import { Ionicons } from "@expo/vector-icons";
import { LiveGuestTiles, LiveVideoTarget, useLiveHostPlace } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

/** Where the show stands, as the player draws it. */
export type LivePlayerStatus = "connecting" | "waitingForHost" | "playing" | "ended" | "error";

export interface LivePlayer01Props {
  llPath?: string;
  /** The screen shows the player now. Nothing renders otherwise. */
  visible?: boolean;
  /** Where the show stands: joining, waiting for the host, playing, over, or failed to join. */
  status?: LivePlayerStatus;
  /** The show's poster: under the picture, and behind every cover while there is no picture. */
  posterUrl?: string | null;
  /** An auction show: the ended cover says the auction has ended. */
  isAuction?: boolean;
  /** This player takes the room's picture (the screen is on show and the show isn't in the bubble). */
  videoActive?: boolean;
  /**
   * How far down a Cloudflare show's co-host tiles start, so they sit under the screen's own top controls
   * (header, product card, giveaway and poll tags) rather than over them. The screen measures it.
   */
  guestTilesTop?: number;
  /**
   * When the app is put away, the show goes on in the phone's own floating window (iOS's
   * picture-in-picture, Android's picture-in-picture mode) instead of stopping. The screen says when:
   * while this player holds a picture that is playing.
   */
  systemWindowWhenAway?: boolean;
  /**
   * A picture of the screen's own, drawn where the room's goes, for a show with no room to play (a
   * pre-recorded show: its video, which the screen plays). The covers and scrims are drawn over it as
   * over the room's picture.
   */
  picture?: ReactNode;

  /** Over the poster while joining the room. */
  connectingTitle?: TText;
  connectingMessage?: TText;
  /** Over the poster while the room is joined but the host's camera is off. */
  waitingLabel?: TText;
  /** Over the poster once the show is over: a live show's words, then an auction's. */
  endedTitle?: TText;
  auctionEndedTitle?: TText;
  endedMessage?: TText;
  /** Over the poster when the room couldn't be joined. Read out to screen readers. */
  errorTitle?: TText;
  errorMessage?: TText;
  /** For screen readers: the spinner while joining. */
  loadingLabel?: TText;

  /** Behind the picture, where there is no poster. Default: the theme's onBackground. */
  backgroundColor?: TColor;
  /** The wash over the poster under the words. Default: see-through dark, rgba(17,17,17,0.45). */
  coverColor?: TColor;
  /** The "waiting for the host" pill. Default: the theme's onBackground at 55%. */
  waitingPillColor?: TColor;
  /** Darken the top and bottom of the picture, so the light controls over it read on any frame. */
  showScrims?: TBoolean;
  /** The scrims' colour at their darkest, fading to nothing. Default: the theme's onBackground at 55%. */
  scrimColor?: TColor;
  /** The words and icons over the poster. Default: the theme's background. */
  textColor?: TColor;
  titleTypography?: TTypography;
  messageTypography?: TTypography;
}

const DEFAULTS = {
  // The player's words (`LiveStatusOverlay01`, the live screen's `live.ended.*` defaults and the
  // waiting pill).
  connectingTitle: "Joining the live show",
  connectingMessage: "One moment",
  waitingLabel: "Waiting for the host to present",
  endedTitle: "The live show has ended",
  auctionEndedTitle: "The auction has ended",
  endedMessage: "Watch it back from the Live tab and shop everything the host held up.",
  errorTitle: "Could not join the live show",
  errorMessage: "Please try again in a moment",
  loadingLabel: "Joining the live show",
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/**
 * A live show full screen: the room's picture, through the
 * SDK's `LiveVideoTarget`, with the show's poster under it, so the screen is never black while the
 * picture arrives. While there is no picture the poster covers it too, with what is going on:
 *
 * - **joining** the room: a spinner, "Joining the live show";
 * - **waiting for the host** (joined, camera off): a "Waiting for the host to present" pill;
 * - **ended**: "The live show has ended", or "The auction has ended" on an auction show;
 * - **failed** to join: "Could not join the live show", read out to screen readers.
 *
 * The screen decides whether this player takes the picture (`videoActive`): one surface at a time,
 * so it lets go while the show is in the bubble or another screen is over it. It plays the shopper's
 * own sound setting (the header's button). The screen also says when putting the app away hands the
 * show to the phone's own floating window (`systemWindowWhenAway`). On the web (the Tile preview)
 * there is no live video: the poster and the ended words (rule 8).
 *
 * The look: the page's ink behind everything; the top and bottom of the picture darkened (scrims,
 * the ink at 55% fading out, 130 and 220 tall); the covers' words 24 and 14; the waiting pill in the
 * ink at 55% over a 45% wash. The covers don't hide the poster: it shows through the wash.
 */
export default function LivePlayer01({
  visible = true,
  status = "connecting",
  posterUrl = null,
  isAuction = false,
  videoActive = false,
  guestTilesTop,
  systemWindowWhenAway = false,
  picture,
  connectingTitle,
  connectingMessage,
  waitingLabel,
  endedTitle,
  auctionEndedTitle,
  endedMessage,
  errorTitle,
  errorMessage,
  loadingLabel,
  backgroundColor,
  coverColor,
  waitingPillColor,
  showScrims = true,
  scrimColor,
  textColor,
  titleTypography,
  messageTypography,
}: LivePlayer01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // No live video on the web: what a browser can honestly show is the poster and the ended words.
  const onWeb = Platform.OS === "web";
  const shown: LivePlayerStatus = onWeb ? "ended" : status;
  const failed = visible && shown === "error";
  const errorWords = [textOr(errorTitle, DEFAULTS.errorTitle), textOr(errorMessage, DEFAULTS.errorMessage)].join(". ");

  // Android reads the failure out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (failed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [failed, errorWords]);

  // Where the show's own picture goes beside a co-host's, as the host chose in the console. The whole player
  // on every show without one.
  const guestCorner = { top: guestTilesTop || GUEST_CORNER.top, right: GUEST_CORNER.right };
  const hostPlace = useLiveHostPlace(videoActive === true && visible && !onWeb && !picture, guestCorner);

  if (!visible) return null;

  const ink = getThemeValue(textColor, "colors.background");
  const pageInk = getThemeValue("colors.onBackground");
  const scrimDark = getThemeValue(scrimColor, withAlpha(pageInk, 0.55) ?? pageInk);
  // Fades to the same colour with nothing of it left (a plain "transparent" fades through grey on iOS).
  // The dark end usually carries its own alpha ("#RRGGBBAA", which `withAlpha` leaves alone), so the
  // clear end is built from its "#RRGGBB".
  const scrimDarkWithoutAlpha = /^#[0-9a-f]{8}$/i.test(scrimDark) ? scrimDark.slice(0, 7) : scrimDark;
  const scrimClear = withAlpha(scrimDarkWithoutAlpha, 0) ?? "transparent";
  const scrimEnd = scrimClear === scrimDark ? "transparent" : scrimClear;
  const poster = typeof posterUrl === "string" && posterUrl.trim() ? posterUrl : null;
  const posterImage = poster ? <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} /> : null;
  // The cover's words (LiveStatusOverlay01's): the title 24 on 30, bold; the message 14, 4 under it.
  const titleStyle = [styles.centred, { color: ink }, text("heading", { size: 24, weight: "700", lineHeight: 30 }, titleTypography)];
  const messageStyle = [styles.centred, styles.message, { color: ink }, text("body", { size: 14 }, messageTypography)];

  let cover = null;
  if (shown === "connecting") {
    cover = (
      <>
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
          color={ink}
          style={styles.spinner}
        />
        <Text allowFontScaling={fontScaling} style={titleStyle}>
          {textOr(connectingTitle, DEFAULTS.connectingTitle)}
        </Text>
        <Text allowFontScaling={fontScaling} style={messageStyle}>
          {textOr(connectingMessage, DEFAULTS.connectingMessage)}
        </Text>
      </>
    );
  } else if (shown === "waitingForHost") {
    cover = (
      <View
        style={[
          styles.waitingPill,
          { backgroundColor: getThemeValue(waitingPillColor, withAlpha(pageInk, 0.55)) },
        ]}
      >
        <Ionicons name="videocam-off-outline" size={14} color={ink} />
        <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.waitingWords, { color: ink }, text("body", { size: 15, weight: "600" })]}>
          {textOr(waitingLabel, DEFAULTS.waitingLabel)}
        </Text>
      </View>
    );
  } else if (shown === "ended") {
    cover = (
      <>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={titleStyle}>
          {isAuction ? textOr(auctionEndedTitle, DEFAULTS.auctionEndedTitle) : textOr(endedTitle, DEFAULTS.endedTitle)}
        </Text>
        <Text allowFontScaling={fontScaling} style={messageStyle}>
          {textOr(endedMessage, DEFAULTS.endedMessage)}
        </Text>
      </>
    );
  } else if (shown === "error") {
    cover = (
      // One alert for both lines, so a screen reader reads them together; Android also announces it as it appears.
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={errorWords} style={styles.errorWords}>
        <Text allowFontScaling={fontScaling} style={titleStyle}>
          {textOr(errorTitle, DEFAULTS.errorTitle)}
        </Text>
        <Text allowFontScaling={fontScaling} style={messageStyle}>
          {textOr(errorMessage, DEFAULTS.errorMessage)}
        </Text>
      </View>
    );
  }

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue(backgroundColor, "colors.onBackground") }]}>
      {/* Under the picture: the first frame paints over it, with nothing to time. */}
      {posterImage}
      {/* `autoPip`: the SDK arms the phone's own window while this player holds the picture. */}
      {/* A picture of the screen's own (a pre-recorded show's video) takes the room's place. */}
      {onWeb ? null : picture ?? <LiveVideoTarget active={videoActive} autoPip={systemWindowWhenAway} raised={hostPlace.raised} style={hostPlace.style} />}
      {/* A Cloudflare show's co-hosts, in the layout the host chose (a Zego or Bunny show has them in the
          picture, and this draws nothing there). Closed with the picture. */}
      {onWeb || picture ? null : <LiveGuestTiles followLayout enabled={videoActive} style={guestCorner} />}
      {/* Over the picture while there is none: a room with no frames can paint its view black, which
          would hide the poster beneath. Never over a picture that is playing. */}
      {cover ? (
        <View pointerEvents="none" style={styles.cover}>
          {posterImage}
          {/* The wash keeps the words readable on any poster, which still shows through it. */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue(coverColor, "rgba(17,17,17,0.45)") }]} />
          {cover}
        </View>
      ) : null}
      {/* The scrims: the top and bottom of the picture darkened, fading out, so the light header
          and the chat and bar over them read on any frame. Under every control, never taking a tap. */}
      {showScrims !== false ? (
        <>
          <LinearGradient pointerEvents="none" colors={[scrimDark, scrimEnd]} style={styles.topScrim} />
          <LinearGradient pointerEvents="none" colors={[scrimEnd, scrimDark]} style={styles.bottomScrim} />
        </>
      ) : null}
    </View>
  );
}

// Where a small picture sits: under the header and its scrim, clear of the chat and bar at the bottom.
const GUEST_CORNER = { top: 120, right: 12 };

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  spinner: { marginBottom: 12 },
  centred: { textAlign: "center" },
  message: { marginTop: 4 },
  // 130 down from the top, 220 up from the bottom.
  topScrim: { position: "absolute", top: 0, left: 0, right: 0, height: 130 },
  bottomScrim: { position: "absolute", bottom: 0, left: 0, right: 0, height: 220 },
  errorWords: { alignItems: "center" },
  waitingPill: {
    maxWidth: "86%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  waitingWords: { flexShrink: 1 },
});
