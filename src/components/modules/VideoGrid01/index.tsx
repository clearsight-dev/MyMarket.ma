import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TImage, TList, TNumber, TSpacing, TText, TTypography, TUrl } from "@tiledev/types";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** One video the PM lists: where it plays from, the picture on its card, and the words under it. */
export interface VideoGridItem {
  /** An https:// video: an HLS playlist (.m3u8) or an MP4. A video without one is left out. */
  videoUrl?: TUrl;
  /**
   * The picture on its card until it plays, and on the web, where it doesn't play. An https:// address or
   * a picture inside the app's code; anything else is none (the card's plain colour).
   */
  posterUrl?: TImage;
  /** Under its card. Empty: none. */
  caption?: TText;
}

export interface VideoGrid01Props {
  llPath?: string;
  /** The videos, in order, at most 10. None with a video (the default): the tile draws nothing. */
  videos?: TList<VideoGridItem>;
  /** `row` (the default): the cards in a sideways row. `grid`: two cards a line. */
  layout?: TEnum<"row" | "grid">;
  /** A heading above the cards. Empty: none. */
  title?: TText;
  /** `left` (default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Each card's width over its height, 0.4–2 (default 2/3, a portrait). Anything else: the default. */
  aspectRatio?: TAspectRatio;
  /** In the row, a card's width as a share of the screen, 0.3–0.9 (default 0.44: two and a little of the next). */
  cardWidthFraction?: TNumber;
  /** Between the cards, 0–24 (default 12). */
  gap?: TNumber;
  /** The cards' corners, 0–24 (default 12). */
  cornerRadius?: TNumber;
  /** Default: grey, #707070. */
  captionColor?: TColor;
  captionTypography?: TTypography;
  /** A caption's lines: "0" for no limit, else 1–3 (default 2). */
  captionLines?: TEnum<"0" | "1" | "2" | "3">;
  /** Default: on. */
  muted?: TBoolean;
  /** Starts again at its end. Default: on; off, it goes back to its card at its end. */
  loop?: TBoolean;
  /** The play button's disc. Default: see-through dark, rgba(17,17,17,0.45). */
  playButtonColor?: TColor;
  /** The play button's triangle. Default: white, #FFFFFF. */
  playIconColor?: TColor;
  /** The section's ground, behind its heading and cards. Default: none. */
  backgroundColor?: TColor;
  /** Padding and margin of the section. Default: 16 above and below. */
  spacing?: TSpacing;
  /** Default: off. */
  hide?: TBoolean;
  /** For screen readers: a card waiting for a tap. `{title}` becomes its caption. */
  playAccessibilityLabel?: TText;
  /** For screen readers: the card playing, which a tap stops. `{title}` becomes its caption. */
  stopAccessibilityLabel?: TText;
  /** For screen readers: the name of a video with no caption. `{number}` becomes its place. */
  untitledVideoLabel?: TText;
  /** The screen is on show (its focus), so a video may play. The screen passes it; anything but true stops it. */
  playing?: boolean;
}

const DEFAULTS = {
  aspectRatio: 2 / 3,
  cardWidthFraction: 0.44,
  playAccessibilityLabel: "Play: {title}",
  stopAccessibilityLabel: "Stop: {title}",
  untitledVideoLabel: "Video {number}",
};

/** The most videos the tile draws: every card at once, so a FlatList (FlashList is for more than 15). */
const MOST_VIDEOS = 10;
/** The section's room at the screen's sides: the heading's, and the cards'. */
const SIDE_ROOM = 16;

const SPACING: TSpacing = { paddingTop: 16, paddingBottom: 16 };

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

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}


/**
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return numberInRange(value, min, max, fallback);
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A template with `{name}` filled in. */
const fillIn = (template: string, name: string, value: string | number) => template.split(`{${name}}`).join(String(value));

/** A video the tile can draw: one with an https:// video, its poster and caption checked. */
interface DrawableVideo {
  key: string;
  address: string;
  poster: string | null;
  caption: string;
}

/** The videos that can play, in order, at most 10. A publish may send anything, so each is checked. */
function drawableVideos(videos: unknown): DrawableVideo[] {
  if (!Array.isArray(videos)) return [];
  const out: DrawableVideo[] = [];
  for (const video of videos) {
    if (out.length === MOST_VIDEOS) break;
    if (!video || typeof video !== "object") continue;
    const { videoUrl, posterUrl, caption } = video as VideoGridItem;
    const address = wordsOf(videoUrl);
    if (!/^https:\/\//i.test(address)) continue;
    const poster = wordsOf(posterUrl);
    out.push({
      key: `${out.length}-${address}`,
      address,
      poster: /^https:\/\//i.test(poster) || /^data:image\//i.test(poster) ? poster : null,
      caption: wordsOf(caption),
    });
  }
  return out;
}

/** The look every card shares, worked out once. */
interface CardLook {
  shape: number;
  radius: number;
  lines: number;
  loops: boolean;
  silent: boolean;
  placeholder: string;
  playButtonColor: string;
  playIconColor: string;
  captionColor: string;
  captionTypography?: TTypography;
  playLabel: string;
  stopLabel: string;
  untitledLabel: string;
}

interface PlayingVideoProps {
  address: string;
  poster: string | null;
  loops: boolean;
  silent: boolean;
  /** At its end, when it doesn't loop. */
  onEnded: () => void;
}

/**
 * The one video playing, in its card: mounted only while it plays, so only one video loads at a time and
 * leaving lets its player go. Its poster covers it until its first frame (a video view can be black before).
 */
function PlayingVideo({ address, poster, loops, silent, onEnded }: PlayingVideoProps) {
  const [firstFrameShown, setFirstFrameShown] = useState(false);
  const player = useVideoPlayer(address, (instance) => {
    instance.loop = loops;
    instance.muted = silent;
  });
  useEffect(() => {
    player.loop = loops;
    player.muted = silent;
  }, [player, loops, silent]);
  // Plays from the shopper's tap; the hook lets the player go when the card stops, which stops it.
  useEffect(() => {
    player.play();
  }, [player]);
  useEffect(() => {
    if (loops) return undefined;
    const subscription = player.addListener("playToEnd", onEnded);
    return () => subscription.remove();
  }, [player, loops, onEnded]);
  return (
    <>
      <VideoView
        player={player}
        // A width and height, not just the four edges, so the video fills its card everywhere.
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => setFirstFrameShown(true)}
      />
      {!firstFrameShown && poster ? <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} /> : null}
    </>
  );
}

interface VideoCardProps {
  video: DrawableVideo;
  /** Its place in the list, from 1: a screen reader's name for it without a caption. */
  number: number;
  /** In the row, its width; in the grid, its cell's. */
  width?: number;
  /** It is the one playing (the shopper tapped it and the screen is on show). */
  active: boolean;
  look: CardLook;
  onToggle: (key: string) => void;
  onEnded: (key: string) => void;
}

/**
 * A card: the video's poster with a play button, its caption under it; the whole card one button. A tap
 * plays the video in its card, a tap on it playing stops it. On the web, where videos don't play, the
 * card is the poster with its play button, a picture.
 */
function VideoCard({ video, number, width, active, look, onToggle, onEnded }: VideoCardProps) {
  const { text, fontScaling } = useTheme();
  const onWeb = Platform.OS === "web";
  const name = video.caption || fillIn(look.untitledLabel, "number", number);
  const ended = useCallback(() => onEnded(video.key), [onEnded, video.key]);
  const frame = (
    <View style={[styles.frame, { aspectRatio: look.shape, borderRadius: look.radius, backgroundColor: look.placeholder }]}>
      {active && !onWeb ? (
        <PlayingVideo address={video.address} poster={video.poster} loops={look.loops} silent={look.silent} onEnded={ended} />
      ) : (
        <>
          {video.poster ? <Image source={{ uri: video.poster }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} /> : null}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.centre]}>
            <View style={[styles.playDisc, { backgroundColor: look.playButtonColor }]}>
              <Ionicons name="play" size={26} color={look.playIconColor} style={styles.playGlyph} />
            </View>
          </View>
        </>
      )}
    </View>
  );
  const caption = video.caption ? (
    <Text
      allowFontScaling={fontScaling}
      numberOfLines={look.lines || undefined}
      style={[styles.caption, { color: look.captionColor }, text("body", { size: 14, lineHeight: 20 }, look.captionTypography)]}
    >
      {video.caption}
    </Text>
  ) : null;
  const place = width !== undefined ? { width } : null;
  return onWeb ? (
    <View accessible accessibilityRole="image" accessibilityLabel={name} style={place}>
      {frame}
      {caption}
    </View>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fillIn(active ? look.stopLabel : look.playLabel, "title", name)}
      onPress={() => onToggle(video.key)}
      style={({ pressed }) => [place, pressed && styles.pressed]}
    >
      {frame}
      {caption}
    </Pressable>
  );
}

/**
 * Several videos the PM lists, each a card: its poster with a play button and its caption under it, in a
 * sideways row or two a line, under a heading if the PM gives one, on a ground of its own if wanted. A
 * tap plays that video in its card, muted unless the PM says otherwise; only one plays at a time, and
 * only while the screen is on show (`playing`): leaving stops it. Nothing plays by itself, so nothing
 * moves unless the shopper asks (the phone's less-motion setting is kept). On the web, where videos
 * don't play, the cards are their posters. Without a video it draws nothing.
 */
export default function VideoGrid01({
  videos,
  layout = "row",
  title,
  titleAlign = "left",
  titleColor,
  titleTypography,
  aspectRatio,
  cardWidthFraction,
  gap,
  cornerRadius,
  captionColor,
  captionTypography,
  captionLines = "2",
  muted = true,
  loop = true,
  playButtonColor,
  playIconColor,
  backgroundColor,
  spacing,
  hide = false,
  playAccessibilityLabel,
  stopAccessibilityLabel,
  untitledVideoLabel,
  playing = false,
}: VideoGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // The video the shopper started, by its key: only one at a time.
  const [chosenKey, setChosenKey] = useState<string | null>(null);

  // Leaving the screen stops the video: back on it, every card waits for a tap again.
  useEffect(() => {
    if (playing !== true) setChosenKey(null);
  }, [playing]);
  // A tap counts only while the screen is on show, so a video never starts later without one.
  const toggle = useCallback(
    (key: string) => {
      if (playing === true) setChosenKey((current) => (current === key ? null : key));
    },
    [playing],
  );
  const stop = useCallback((key: string) => setChosenKey((current) => (current === key ? null : current)), []);

  // After every hook, so hiding never changes the hook order.
  if (hide === true) return null;
  const shown = drawableVideos(videos);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (shown.length === 0) return <EmptyTilePlaceholder tileName="VideoGrid01" height={240} />;

  const inGrid = layout === "grid";
  const gapBetweenCards = numberInRange(gap, 0, 24, 12);
  const playingKey = playing === true ? chosenKey : null;
  const look: CardLook = {
    shape: shapeOf(aspectRatio, 0.4, 2, DEFAULTS.aspectRatio),
    radius: numberInRange(cornerRadius, 0, 24, 12),
    lines: Math.round(numberInRange(captionLines, 0, 3, 2)),
    loops: loop !== false,
    silent: muted !== false,
    placeholder: "#F1F1F1",
    playButtonColor: getThemeValue(playButtonColor, "rgba(17,17,17,0.45)"),
    playIconColor: getThemeValue(playIconColor, "#FFFFFF"),
    captionColor: getThemeValue(captionColor, "#707070"),
    captionTypography,
    playLabel: wordsOf(playAccessibilityLabel) || DEFAULTS.playAccessibilityLabel,
    stopLabel: wordsOf(stopAccessibilityLabel) || DEFAULTS.stopAccessibilityLabel,
    untitledLabel: wordsOf(untitledVideoLabel) || DEFAULTS.untitledVideoLabel,
  };
  const titleWords = wordsOf(title);
  const ground = { backgroundColor: getThemeValue(backgroundColor) };
  const cardWidth = Math.round(screenWidth * numberInRange(cardWidthFraction, 0.3, 0.9, DEFAULTS.cardWidthFraction));

  const cards = inGrid ? (
    // At most 10 cards inside the page's own scroll: plain lines of two. Each cell carries half the gap on
    // each side, and the grid takes it back at its edges, so the cards are the gap apart.
    <View style={[styles.grid, { paddingHorizontal: SIDE_ROOM - gapBetweenCards / 2, rowGap: gapBetweenCards }]}>
      {shown.map((video, index) => (
        <View key={video.key} style={[styles.cell, { paddingHorizontal: gapBetweenCards / 2 }]}>
          <VideoCard video={video} number={index + 1} active={video.key === playingKey} look={look} onToggle={toggle} onEnded={stop} />
        </View>
      ))}
    </View>
  ) : (
    // At most 10 cards: FlatList (FlashList is for lists over 15), every card drawn at once.
    <FlatList
      horizontal
      data={shown}
      keyExtractor={(video) => video.key}
      extraData={playingKey}
      initialNumToRender={MOST_VIDEOS}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      // Each card carries the gap after it.
      renderItem={({ item, index }) => (
        <View style={index < shown.length - 1 && { paddingRight: gapBetweenCards }}>
          <VideoCard
            video={item}
            number={index + 1}
            width={cardWidth}
            active={item.key === playingKey}
            look={look}
            onToggle={toggle}
            onEnded={stop}
          />
        </View>
      )}
    />
  );

  return (
    <View style={[spacingStyle(spacing, SPACING), ground]}>
      {titleWords ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[
            styles.heading,
            titleAlign === "center" && styles.centred,
            { color: getThemeValue(titleColor, "colors.onBackground") },
            text("heading", { size: 20, weight: "500" }, titleTypography),
          ]}
        >
          {titleWords}
        </Text>
      ) : null}
      {cards}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  centred: { textAlign: "center" },
  row: { paddingHorizontal: SIDE_ROOM },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "50%" },
  frame: { alignSelf: "stretch", overflow: "hidden" },
  video: { width: "100%", height: "100%" },
  centre: { alignItems: "center", justifyContent: "center" },
  playDisc: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  // The triangle's glyph box leans left; nudged so it reads centred.
  playGlyph: { marginLeft: 3 },
  caption: { marginTop: 8 },
  pressed: { opacity: 0.85 },
});
