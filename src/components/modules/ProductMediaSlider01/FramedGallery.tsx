import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, FlatList, I18nManager, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useTheme } from "@/core/providers";
import { DEFAULTS, THUMB_GAP, THUMB_RADIUS, clamp, photoNumberText, thumbOffset, type ZoomGalleryProps, type ZoomPhoto } from "./shared";
import ZoomablePhoto from "./ZoomablePhoto";

const HEADER_HEIGHT = 64;
const STRIP_PADDING = 12;
const INK = "#323232";
const OPEN_MS = 220;
const CLOSE_MS = 180;

type ViewerProps = ZoomGalleryProps & { photos: ZoomPhoto[]; openId: string };

function Viewer({
  photos,
  openId,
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
  previousLabel = DEFAULTS.previousLabel,
  nextLabel = DEFAULTS.nextLabel,
}: ViewerProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width, height } = useWindowDimensions();
  const startIndex = Math.max(0, photos.findIndex((photo) => photo.id === openId));
  const [index, setIndex] = useState(startIndex);
  // While a photo is zoomed in, a drag moves it instead of turning the page.
  const [zoomed, setZoomed] = useState(false);
  const pager = useRef<FlatList<ZoomPhoto>>(null);
  const strip = useRef<ScrollViewInstance>(null);
  const reveal = useRef(new Animated.Value(0)).current;
  const stage = useRef(new Animated.Value(1)).current;
  const jumping = useRef(false);
  const closing = useRef(false);

  const size = clamp(thumbnailSize, 40, 80, 56);
  const zoom = clamp(maxZoom, 2, 6, 4);
  const many = photos.length > 1;
  const stripShown = !!showThumbnails && many;
  const stageHeight = Math.max(1, height - topInset - bottomInset - HEADER_HEIGHT - (stripShown ? size + 24 : 0));
  const label = (photoIndex: number) => photoNumberText(photoNumberLabel, photoLabel, photoIndex + 1, photos.length);

  useEffect(() => {
    Animated.timing(reveal, { toValue: 1, duration: OPEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [reveal]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(reveal, { toValue: 0, duration: CLOSE_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      onClose?.(photos[index].id);
      onClosed?.();
    });
  }, [reveal, onClose, onClosed, photos, index]);

  useEffect(() => {
    strip.current?.scrollTo({ x: thumbOffset(index, size, STRIP_PADDING, width), animated: true });
  }, [index, size, width]);

  // An arrow or a thumbnail: a quick cross-fade to that photo, not a roll through the ones between.
  const goTo = (target: number) => {
    if (target === index || target < 0 || target >= photos.length || jumping.current) return;
    jumping.current = true;
    Animated.timing(stage, { toValue: 0, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
      pager.current?.scrollToOffset({ offset: target * width, animated: false });
      setIndex(target);
      Animated.timing(stage, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
        jumping.current = false;
      });
    });
  };

  const arrow = (step: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={step < 0 ? previousLabel : nextLabel}
      onPress={() => goTo(index + step)}
      style={({ pressed }) => [styles.arrow, { top: stageHeight / 2 - 22 }, step < 0 ? styles.arrowLeft : styles.arrowRight, pressed && styles.pressed]}
    >
      <Ionicons name={step > 0 !== I18nManager.isRTL ? "chevron-forward" : "chevron-back"} size={26} color={INK} />
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {/* On Android a Modal is a window of its own, which gestures reach only through a root inside it. */}
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.flex,
            { backgroundColor: getThemeValue(backgroundColor, "#FFFFFF"), paddingTop: topInset, paddingBottom: bottomInset, opacity: reveal },
            { transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] },
          ]}
        >
          <View style={styles.header}>
            <Text allowFontScaling={fontScaling} style={[styles.counter, { color: INK }, text("body", { size: 16 })]}>
              {showCounter && many ? `${index + 1} / ${photos.length}` : ""}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={16} onPress={close} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Ionicons name="close" size={24} color={INK} />
            </Pressable>
          </View>

          <Animated.View style={{ height: stageHeight, opacity: stage }}>
            <FlatList
              ref={pager}
              data={photos}
              horizontal
              pagingEnabled
              scrollEnabled={!zoomed}
              showsHorizontalScrollIndicator={false}
              keyExtractor={(photo) => photo.id}
              initialScrollIndex={startIndex}
              getItemLayout={(_data, photoIndex) => ({ length: width, offset: width * photoIndex, index: photoIndex })}
              onScroll={(event) => {
                if (jumping.current) return;
                const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
                if (next !== index && next >= 0 && next < photos.length) setIndex(next);
              }}
              scrollEventThrottle={32}
              windowSize={3}
              initialNumToRender={1}
              renderItem={({ item, index: photoIndex }) => (
                <ZoomablePhoto
                  photo={item}
                  width={width}
                  height={stageHeight}
                  maxZoom={zoom}
                  active={photoIndex === index}
                  label={item.alt || label(photoIndex)}
                  onZoomChange={setZoomed}
                />
              )}
            />
            {index > 0 && !zoomed && arrow(-1)}
            {index < photos.length - 1 && !zoomed && arrow(1)}
          </Animated.View>

          {stripShown && (
            <ScrollView
              ref={strip}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: thumbOffset(startIndex, size, STRIP_PADDING, width), y: 0 }}
              contentContainerStyle={styles.stripRow}
            >
              {photos.map((photo, photoIndex) => (
                <Pressable
                  key={photo.id}
                  accessibilityRole="button"
                  accessibilityLabel={label(photoIndex)}
                  accessibilityState={{ selected: photoIndex === index }}
                  onPress={() => goTo(photoIndex)}
                  style={[
                    styles.thumb,
                    { width: size, height: size, borderColor: photoIndex === index ? getThemeValue(activeThumbnailColor, "colors.primary") : "transparent" },
                  ]}
                >
                  <Image source={{ uri: photo.thumbUrl }} style={styles.flex} resizeMode="cover" transition={0} />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * The full-screen photos on a plain page (`zoomLayout: "framed"`): a counter and Close above the photo, arrows
 * beside it, thumbnails under it. Swipe, an arrow or a thumbnail changes the photo; pinch or double-tap zooms.
 */
export default function FramedGallery(props: ZoomGalleryProps) {
  const { photos = [], openId } = props;
  if (!openId || photos.length === 0) return null;
  return <Viewer key={openId} {...props} photos={photos} openId={openId} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  header: { height: HEADER_HEIGHT, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  counter: { marginBottom: 10 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#F2F2F2" },
  arrow: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },
  arrowLeft: { left: 8 },
  arrowRight: { right: 8 },
  stripRow: { gap: THUMB_GAP, paddingHorizontal: STRIP_PADDING, paddingVertical: 12 },
  thumb: { borderRadius: THUMB_RADIUS, borderWidth: 2, overflow: "hidden" },
});
