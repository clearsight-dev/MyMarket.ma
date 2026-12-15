// COPIED 2026-10-05 from ProductMediaSlider01/ZoomGallery.native.tsx, for the photo strip's own
// full-screen photo gallery (a tile never imports another: docs/ARCHITECTURE.md §6.2 rule 5). A fix to
// one must be made to both. What differs on purpose: a move to another photo calls `onPhotoChange`, and a
// new `origin` replaces the box a close lands in (shared.ts), so each photo closes into its own card.
import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type HostInstance,
  type ScrollViewInstance,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { Gallery, type GalleryRefType, type VerticalPullOptions } from "react-native-zoom-toolkit";
import { useTheme } from "@/core/providers";
import {
  BACKDROP,
  CHROME_INK,
  CHROME_WASH,
  DEFAULTS,
  THUMB_GAP,
  THUMB_RADIUS,
  clamp,
  containRect,
  decodeWidth,
  coverRect,
  lerpRect,
  photoAspect,
  photoNumberText,
  thumbOffset,
  type Rect,
  type ZoomGalleryProps,
  type ZoomPhoto,
} from "./shared";

const OPEN_MS = 320;
const CLOSE_MS = 260;
/** Fast out, soft landing. */
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** A pull this far (pt), or a flick this fast (pt/s), closes the gallery; less springs back. */
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;
const CHROME_MS = 180;
const STRIP_PADDING = 16;

type Phase = "opening" | "open" | "closing";

/** The page's box in the overlay's coordinates. Without one, the photo fades in from 90% of its size. */
function startRect(origin: Rect | null, offset: { x: number; y: number }, end: Rect): Rect {
  "worklet";
  if (!origin) {
    const inset = 0.05;
    return { x: end.x + end.width * inset, y: end.y + end.height * inset, width: end.width * 0.9, height: end.height * 0.9 };
  }
  return { x: origin.x - offset.x, y: origin.y - offset.y, width: origin.width, height: origin.height };
}

/** A pull fades the backdrop and chrome out over 40% of the screen height... */
function pullFade(pullDistance: number, height: number) {
  "worklet";
  return interpolate(Math.abs(pullDistance), [0, height * 0.4], [1, 0], Extrapolation.CLAMP);
}

/** ...and shrinks the photo, to 70% at a full screen height. */
function pullScale(pullDistance: number, height: number) {
  "worklet";
  return interpolate(Math.abs(pullDistance), [0, height], [1, 0.7], Extrapolation.CLAMP);
}

function ZoomItem({
  photo,
  stageWidth,
  stageHeight,
  zoom,
  label,
}: {
  photo: ZoomPhoto;
  stageWidth: number;
  stageHeight: number;
  zoom: number;
  label: string;
}) {
  // Without a known size the photo is square until it loads, then takes its real shape.
  const [aspect, setAspect] = useState(() => photoAspect(photo));
  const box = containRect(aspect, stageWidth, stageHeight);
  return (
    <Image
      source={{ uri: photo.url }}
      // The page's copy, still in memory: drawn at once, until the sharper one arrives.
      placeholder={{ memoryCacheKey: photo.previewUrl }}
      accessibilityLabel={photo.alt ?? label}
      // Sized to the photo, not the screen: the toolkit's pan limits are the photo's edges.
      style={{ width: box.width, height: box.height }}
      resizeMode="cover"
      // A zoomed photo is this view scaled up. Android decodes at the view's size unless told
      // otherwise, which would blur: decode for the deepest zoom, capped so it never crashes
      // (decodeWidth). iOS decodes at full size anyway.
      resize={Platform.OS === "android" ? decodeWidth(photo, box.width, zoom, PixelRatio.get()) : undefined}
      transition={120}
      onLoad={
        photo.width && photo.height
          ? undefined
          : (event) => {
              const { width, height } = event.nativeEvent.source;
              if (width && height) setAspect(width / height);
            }
      }
    />
  );
}

type ViewerProps = ZoomGalleryProps & { photos: ZoomPhoto[]; openId: string };

function Viewer({
  photos,
  openId,
  origin,
  onLifted,
  onPhotoChange,
  onClose,
  onClosed,
  topInset = 0,
  bottomInset = 0,
  showThumbnails = true,
  showCounter = true,
  thumbnailSize,
  maxZoom,
  backgroundColor,
  activeThumbnailColor,
  closeLabel = DEFAULTS.closeLabel,
  photoLabel = DEFAULTS.photoLabel,
  photoNumberLabel = DEFAULTS.photoNumberLabel,
}: ViewerProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const window = useWindowDimensions();
  const startIndex = Math.max(0, photos.findIndex((photo) => photo.id === openId));
  const startAspect = photoAspect(photos[startIndex]);

  const [stageSize, setStageSize] = useState({ width: window.width, height: window.height });
  const [index, setIndex] = useState(startIndex);
  const [phase, setPhase] = useState<Phase>("opening");
  const [chromeOn, setChromeOn] = useState(true);
  const rootRef = useRef<HostInstance>(null);
  const galleryRef = useRef<GalleryRefType>(null);
  const stripRef = useRef<ScrollViewInstance>(null);
  const indexRef = useRef(startIndex);
  const liftedRef = useRef(false);
  const closingRef = useRef(false);
  const chromeRef = useRef(true);

  const size = clamp(thumbnailSize, 40, 80, 56);
  const zoom = clamp(maxZoom, 2, 6, 4);
  const background = getThemeValue(backgroundColor, BACKDROP);
  const colors = {
    primary: getThemeValue(activeThumbnailColor, "colors.primary"),
  };
  const many = photos.length > 1;
  const label = (photoIndex: number) => photoNumberText(photoNumberLabel, photoLabel, photoIndex + 1, photos.length);

  // UI-thread state: everything a frame of the animation reads.
  const stage = useSharedValue(stageSize);
  const offset = useSharedValue({ x: 0, y: 0 });
  const from = useSharedValue<Rect | null>(origin ?? null);
  const aspect = useSharedValue(startAspect);
  const end = useSharedValue<Rect>(containRect(startAspect, stageSize.width, stageSize.height));
  const progress = useSharedValue(0);
  const heroShown = useSharedValue(1);
  const galleryShown = useSharedValue(0);
  const pull = useSharedValue(0);
  const closing = useSharedValue(false);
  const controlsOpacity = useSharedValue(1);

  // Not in the slider's file: the strip passes the box of the card of the photo on screen as it changes,
  // well before a close, so a close (the button's or a pull's) lands the photo in its own card.
  useEffect(() => {
    from.value = origin ?? null;
  }, [origin, from]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      setStageSize((current) => (current.width === width && current.height === height ? current : { width, height }));
      stage.value = { width, height };
      if (!closingRef.current) end.value = containRect(aspect.value, width, height);
      rootRef.current?.measureInWindow((x, y) => {
        offset.value = { x, y };
      });
    },
    [stage, end, aspect, offset],
  );

  // Open: the lifted photo draws over the page's copy in its first frame (from memory), so the
  // screen hides that copy and the photo grows into place. Then the gallery takes over in the same frame.
  const lift = useCallback(() => {
    if (liftedRef.current) return;
    liftedRef.current = true;
    onLifted?.();
    progress.value = withTiming(1, { duration: OPEN_MS, easing: EASE }, (finished) => {
      "worklet";
      if (!finished || closing.value) return;
      galleryShown.value = 1;
      heroShown.value = 0;
      scheduleOnRN(setPhase, "open");
    });
  }, [onLifted, progress, closing, galleryShown, heroShown]);

  const finish = useCallback(() => onClosed?.(), [onClosed]);

  const beginClose = useCallback(() => {
    closingRef.current = true;
    setPhase("closing");
    onClose?.(photos[indexRef.current].id);
  }, [onClose, photos]);

  // Close from the button or hardware back: the photo shrinks from wherever it is, zoomed or not.
  const close = useCallback(() => {
    if (closingRef.current) return;
    beginClose();
    const state = galleryRef.current?.getState();
    const scale = state?.scale ?? 1;
    const tx = state?.translateX ?? 0;
    const ty = state?.translateY ?? 0;
    scheduleOnUI(() => {
      "worklet";
      if (closing.value) return;
      closing.value = true;
      // Still opening: reverse from where it is. Open: start from the photo as the gallery shows it.
      if (galleryShown.value === 1) {
        const { width, height } = stage.value;
        const fullPhotoRect = containRect(aspect.value, width, height);
        const photoWidth = fullPhotoRect.width * scale;
        const photoHeight = fullPhotoRect.height * scale;
        end.value = { x: width / 2 + tx - photoWidth / 2, y: height / 2 + ty - photoHeight / 2, width: photoWidth, height: photoHeight };
        progress.value = 1;
      }
      galleryShown.value = 0;
      heroShown.value = 1;
      progress.value = withTiming(0, { duration: CLOSE_MS, easing: EASE }, (finished) => {
        "worklet";
        if (finished) scheduleOnRN(finish);
      });
    });
  }, [beginClose, closing, galleryShown, stage, aspect, end, progress, heroShown, finish]);

  // Pull down (or up) at 1×: the photo follows the finger, the backdrop fades. Let go far or fast
  // enough and it shrinks back into the page from where it was; otherwise the toolkit springs it back.
  const onVerticalPull = useCallback(
    ({ translateY, released, velocityY }: VerticalPullOptions) => {
      "worklet";
      if (closing.value) return;
      pull.value = translateY;
      if (!released) return;
      if (Math.abs(translateY) < DISMISS_DISTANCE && Math.abs(velocityY) < DISMISS_VELOCITY) return;
      closing.value = true;
      const { width, height } = stage.value;
      const fullPhotoRect = containRect(aspect.value, width, height);
      const pullShrink = pullScale(translateY, height);
      const photoWidth = fullPhotoRect.width * pullShrink;
      const photoHeight = fullPhotoRect.height * pullShrink;
      end.value = { x: width / 2 - photoWidth / 2, y: height / 2 + translateY * pullShrink - photoHeight / 2, width: photoWidth, height: photoHeight };
      galleryShown.value = 0;
      heroShown.value = 1;
      progress.value = withTiming(0, { duration: CLOSE_MS, easing: EASE }, (finished) => {
        "worklet";
        if (finished) scheduleOnRN(finish);
      });
      scheduleOnRN(beginClose);
    },
    [closing, pull, stage, aspect, end, galleryShown, heroShown, progress, finish, beginClose],
  );

  const showIndex = useCallback(
    (next: number) => {
      indexRef.current = next;
      setIndex(next);
      aspect.value = photoAspect(photos[next]);
      // Not in the slider's file: the strip moves its card into view and sends its box back as `origin`.
      onPhotoChange?.(photos[next].id);
    },
    [photos, aspect, onPhotoChange],
  );

  const onIndexChange = useCallback(
    (next: number) => {
      if (next !== indexRef.current) showIndex(next);
    },
    [showIndex],
  );

  const selectThumbnail = (next: number) => {
    if (next === indexRef.current) return;
    galleryRef.current?.setIndex(next);
    showIndex(next);
  };

  // A tap shows or hides the counter, close button and thumbnails.
  const toggleChrome = useCallback(() => {
    chromeRef.current = !chromeRef.current;
    setChromeOn(chromeRef.current);
    controlsOpacity.value = withTiming(chromeRef.current ? 1 : 0, { duration: CHROME_MS });
  }, [controlsOpacity]);

  // The active thumbnail stays centred in the bar.
  useEffect(() => {
    stripRef.current?.scrollTo({ x: thumbOffset(index, size, STRIP_PADDING, stageSize.width), animated: true });
  }, [index, size, stageSize.width]);

  const renderItem = useCallback(
    (photo: ZoomPhoto, photoIndex: number) => (
      <ZoomItem
        photo={photo}
        stageWidth={stageSize.width}
        stageHeight={stageSize.height}
        zoom={zoom}
        label={photoNumberText(photoNumberLabel, photoLabel, photoIndex + 1, photos.length)}
      />
    ),
    [stageSize.width, stageSize.height, zoom, photoNumberLabel, photoLabel, photos.length],
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * pullFade(pull.value, stage.value.height),
  }));

  const galleryStyle = useAnimatedStyle(() => ({
    opacity: galleryShown.value,
    transform: [{ scale: pullScale(pull.value, stage.value.height) }],
  }));

  // The photo in flight. The outer box is the stage, mapped by transforms onto the visible box
  // (the strip's card at 0, the whole photo at 1) and clipping to it; the inner image is scaled
  // back to the photo's own shape, so it starts cropped like the page and ends whole. Transforms
  // only: no layout runs while it moves.
  const heroOuterStyle = useAnimatedStyle(() => {
    const { width, height } = stage.value;
    const to = end.value;
    const visible = lerpRect(startRect(from.value, offset.value, to), to, progress.value);
    return {
      opacity: heroShown.value * (from.value ? 1 : progress.value),
      transform: [
        { translateX: visible.x + visible.width / 2 - width / 2 },
        { translateY: visible.y + visible.height / 2 - height / 2 },
        { scaleX: visible.width / width },
        { scaleY: visible.height / height },
      ],
    };
  });

  const heroInnerStyle = useAnimatedStyle(() => {
    const to = end.value;
    const start = startRect(from.value, offset.value, to);
    const visible = lerpRect(start, to, progress.value);
    const photo = lerpRect(coverRect(aspect.value, start), to, progress.value);
    return { transform: [{ scaleX: photo.width / visible.width }, { scaleY: photo.height / visible.height }] };
  });

  const chromeStyle = useAnimatedStyle(() => ({
    opacity:
      controlsOpacity.value *
      interpolate(progress.value, [0.5, 1], [0, 1], Extrapolation.CLAMP) *
      pullFade(pull.value, stage.value.height),
  }));

  const current = photos[index];

  // A Modal, because the strip sits in the page's ScrollView, which a full-screen view inside it can't
  // cover: no animation of its own (the photo's flight is the animation), see-through while the
  // backdrop fades in, and drawn under the status and navigation bars, so window coordinates are the
  // page's. Android's back button arrives as `onRequestClose`. On Android a Modal is a window of its
  // own, which gestures reach only through a gesture root inside it.
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={styles.gestureRoot}>
        <View
          ref={rootRef}
          onLayout={onLayout}
          // Blocks the page while the photo flies; the gallery takes touches once it is open.
          pointerEvents={phase === "open" ? "auto" : "box-only"}
          accessibilityViewIsModal
          style={styles.root}
        >
          <StatusBar barStyle="light-content" animated />
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: background }, backdropStyle]} />

          <Animated.View style={[StyleSheet.absoluteFill, galleryStyle]}>
            <Gallery
              ref={galleryRef}
              data={photos}
              keyExtractor={(photo) => photo.id}
              renderItem={renderItem}
              initialIndex={startIndex}
              windowSize={3}
              gap={24}
              maxScale={zoom}
              scaleMode="bounce"
              tapOnEdgeToItem={false}
              onIndexChange={onIndexChange}
              onTap={toggleChrome}
              onVerticalPull={onVerticalPull}
            />
          </Animated.View>

          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, heroOuterStyle]}>
            <Animated.View style={[StyleSheet.absoluteFill, heroInnerStyle]}>
              <Image
                source={{ uri: current.previewUrl }}
                // The page's copy, drawn from memory in the first frame: the flight can start on layout.
                placeholder={{ memoryCacheKey: current.previewUrl }}
                style={StyleSheet.absoluteFill}
                // Stretched to the stage, then scaled back to its shape by the transforms above.
                resizeMode="stretch"
                transition={0}
                onLayout={lift}
              />
            </Animated.View>
          </Animated.View>

          <Animated.View pointerEvents={chromeOn ? "box-none" : "none"} style={[StyleSheet.absoluteFill, chromeStyle]}>
            {showCounter && many && (
              <View style={[styles.counter, { top: topInset + 12 }]}>
                <Text allowFontScaling={fontScaling} style={[{ color: CHROME_INK }, text("body", { size: 14, weight: "600" })]}>
                  {index + 1} / {photos.length}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={10}
              onPress={close}
              style={({ pressed }) => [styles.close, { top: topInset + 8 }, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color={CHROME_INK} />
            </Pressable>

            {showThumbnails && many && (
              <View style={[styles.strip, { paddingBottom: bottomInset + 12 }]}>
                <ScrollView
                  ref={stripRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentOffset={{ x: thumbOffset(startIndex, size, STRIP_PADDING, stageSize.width), y: 0 }}
                  contentContainerStyle={styles.stripRow}
                >
                  {photos.map((photo, photoIndex) => {
                    const active = photoIndex === index;
                    return (
                      <Pressable
                        key={photo.id}
                        accessibilityRole="button"
                        accessibilityLabel={label(photoIndex)}
                        accessibilityState={{ selected: active }}
                        onPress={() => selectThumbnail(photoIndex)}
                        style={[
                          styles.thumb,
                          { width: size, height: size, borderColor: active ? colors.primary : "transparent" },
                          !active && styles.thumbIdle,
                        ]}
                      >
                        <Image source={{ uri: photo.thumbUrl }} style={styles.thumbImage} resizeMode="cover" transition={0} />
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * The full-screen photo gallery: swipe between photos, pinch or double-tap to zoom where the fingers
 * are, a thumbnail bar to jump to any photo, pull down to close. The photo grows out of the strip's
 * card on open and shrinks back into its own card on close. react-native-zoom-toolkit's Gallery; every gesture
 * and animation runs on the UI thread. The web file is `ZoomGallery.tsx`.
 */
export default function ZoomGallery(props: ZoomGalleryProps) {
  const { photos = [], openId } = props;
  if (!openId || photos.length === 0) return null;
  // A fresh viewer per open, so every open starts from the page.
  return <Viewer key={openId} {...props} photos={photos} openId={openId} />;
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  root: StyleSheet.absoluteFill,
  clip: { overflow: "hidden" },
  counter: {
    position: "absolute",
    left: 16,
    height: 32,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: CHROME_WASH,
  },
  close: {
    position: "absolute",
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CHROME_WASH,
  },
  pressed: { opacity: 0.7 },
  strip: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 12, backgroundColor: CHROME_WASH },
  stripRow: { gap: THUMB_GAP, paddingHorizontal: STRIP_PADDING },
  thumb: { borderRadius: THUMB_RADIUS, borderWidth: 2, overflow: "hidden" },
  thumbIdle: { opacity: 0.6 },
  thumbImage: { flex: 1 },
});
