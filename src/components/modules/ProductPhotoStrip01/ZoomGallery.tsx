// COPIED 2026-10-05 from ProductMediaSlider01/ZoomGallery.tsx, for the photo strip's own full-screen
// photo gallery (a tile never imports another: docs/ARCHITECTURE.md §6.2 rule 5). A fix to one must be
// made to both. What differs on purpose: a thumbnail also calls `onPhotoChange` (shared.ts).
import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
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
  photoAspect,
  photoNumberText,
  thumbOffset,
  type ZoomGalleryProps,
  type ZoomPhoto,
} from "./shared";

const STRIP_PADDING = 16;

/**
 * Web (the Tile preview): the gallery's layout (photo, counter, close, thumbnail bar) without
 * gestures or the fly-in. The preview player hands Reanimated's named exports through as
 * undefined, so the native gallery can't run there. The native file is `ZoomGallery.native.tsx`.
 */
function Viewer({
  photos,
  openId,
  onPhotoChange,
  onClose,
  onClosed,
  topInset = 0,
  bottomInset = 0,
  showThumbnails = true,
  showCounter = true,
  thumbnailSize,
  backgroundColor,
  activeThumbnailColor,
  closeLabel = DEFAULTS.closeLabel,
  photoLabel = DEFAULTS.photoLabel,
  photoNumberLabel = DEFAULTS.photoNumberLabel,
}: ZoomGalleryProps & { photos: ZoomPhoto[]; openId: string }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width, height } = useWindowDimensions();
  const startIndex = Math.max(0, photos.findIndex((photo) => photo.id === openId));
  const [index, setIndex] = useState(startIndex);
  const size = clamp(thumbnailSize, 40, 80, 56);
  const colors = {
    primary: getThemeValue(activeThumbnailColor ?? "colors.primary"),
  };
  const many = photos.length > 1;
  const label = (photoIndex: number) => photoNumberText(photoNumberLabel, photoLabel, photoIndex + 1, photos.length);
  const current = photos[index];
  const box = containRect(photoAspect(current), width, height);

  const close = () => {
    onClose?.(current.id);
    onClosed?.();
  };

  const show = (photoIndex: number) => {
    setIndex(photoIndex);
    onPhotoChange?.(photos[photoIndex].id);
  };

  // A Modal, because the strip sits in the page's ScrollView, which a full-screen view inside it can't
  // cover. No animation of its own, as on a device; Escape closes it.
  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      <View style={[styles.root, { backgroundColor: backgroundColor ? getThemeValue(backgroundColor) : BACKDROP }]}>
        <View style={styles.stage}>
          <Image
            source={{ uri: current.url }}
            accessibilityLabel={current.alt ?? label(index)}
            style={{ width: box.width, height: box.height }}
            resizeMode="cover"
          />
        </View>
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
          onPress={close}
          style={({ pressed }) => [styles.close, { top: topInset + 8 }, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={24} color={CHROME_INK} />
        </Pressable>
        {showThumbnails && many && (
          <View style={[styles.strip, { paddingBottom: bottomInset + 12 }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: thumbOffset(startIndex, size, STRIP_PADDING, width), y: 0 }}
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
                    onPress={() => show(photoIndex)}
                    style={[styles.thumb, { width: size, height: size, borderColor: active ? colors.primary : "transparent" }, !active && styles.thumbIdle]}
                  >
                    <Image source={{ uri: photo.thumbUrl }} style={styles.thumbImage} resizeMode="cover" />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>
    </Modal>
  );
}

/** Web (the Tile preview): the full-screen photo gallery's layout, without gestures or the fly-in. */
export default function ZoomGallery(props: ZoomGalleryProps) {
  const { photos = [], openId } = props;
  if (!openId || photos.length === 0) return null;
  return <Viewer key={openId} {...props} photos={photos} openId={openId} />;
}

const styles = StyleSheet.create({
  root: StyleSheet.absoluteFillObject,
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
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
