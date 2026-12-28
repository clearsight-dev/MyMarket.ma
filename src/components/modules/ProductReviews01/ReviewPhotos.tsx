import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { useState } from "react";
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SheetModal, SheetPanel, useSheetInsets, useTheme } from "@/core/providers";
import { ReviewDetails, type Review, type ReviewLook } from "./ReviewRow";

export interface PhotoWords {
  /** `{number}` is the photo's place. */
  openPhotoLabel: string;
  previousLabel: string;
  nextLabel: string;
  closeLabel: string;
}

/**
 * Shoppers' photos in a sideways row. A tap opens them large over the page: "2 / 7", arrows through them all, the
 * same review's other photos, and the review under them.
 */
export function ReviewPhotos({ reviews, size, look, words }: { reviews: Review[]; size: number; look: ReviewLook; words: PhotoWords }) {
  const { text, fontScaling } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSheetInsets();
  const [open, setOpen] = useState<number | null>(null);
  const photos = reviews.flatMap((review) => (review.photos ?? []).map((photo) => ({ ...photo, review })));
  if (photos.length === 0) return null;
  const shown = open === null ? undefined : photos[open];
  const close = () => setOpen(null);
  const sheetHeight = Math.round(height * 0.85);
  const siblings = photos.map((photo, index) => ({ ...photo, index })).filter((photo) => photo.review.id === shown?.review.id);
  const arrow = (to: number, label: string, forward: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(to)} style={[styles.arrow, forward ? { end: 10 } : { start: 10 }]}>
      <Ionicons name={forward !== I18nManager.isRTL ? "chevron-forward" : "chevron-back"} size={22} color="#222222" />
    </Pressable>
  );
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {photos.map((photo, index) => (
          <Pressable
            key={`${photo.review.id}:${photo.full}`}
            accessibilityRole="imagebutton"
            accessibilityLabel={words.openPhotoLabel.split("{number}").join(String(index + 1))}
            onPress={() => setOpen(index)}
          >
            <Image source={{ uri: photo.thumb }} resizeMode="cover" style={[styles.photo, { width: size, height: size }]} />
          </Pressable>
        ))}
      </ScrollView>
      <SheetModal visible={!!shown} statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
          {shown && open !== null ? (
            <SheetPanel accessibilityViewIsModal style={[styles.sheet, { height: sheetHeight, backgroundColor: look.background, paddingBottom: insets.bottom }]}>
              <View style={styles.header}>
                <Text allowFontScaling={fontScaling} style={[{ color: look.text }, text("body", { size: 14, lineHeight: 20 })]}>{`${open + 1} / ${photos.length}`}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={words.closeLabel} hitSlop={12} onPress={close}>
                  <Ionicons name="close" size={26} color={look.text} />
                </Pressable>
              </View>
              <View style={[styles.stage, { height: Math.min(width, sheetHeight * 0.58) }]}>
                <Image source={{ uri: shown.full }} resizeMode="contain" style={styles.full} />
                {open > 0 ? arrow(open - 1, words.previousLabel, false) : null}
                {open < photos.length - 1 ? arrow(open + 1, words.nextLabel, true) : null}
              </View>
              {siblings.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow}>
                  {siblings.map((photo) => (
                    <Pressable
                      key={photo.full}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={words.openPhotoLabel.split("{number}").join(String(photo.index + 1))}
                      onPress={() => setOpen(photo.index)}
                    >
                      <Image source={{ uri: photo.thumb }} resizeMode="cover" style={[styles.stripPhoto, { borderColor: photo.index === open ? look.accent : "transparent" }]} />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
              <ScrollView contentContainerStyle={styles.review}>
                <ReviewDetails review={shown.review} look={look} />
              </ScrollView>
            </SheetPanel>
          ) : null}
        </View>
      </SheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 8, paddingVertical: 10 },
  photo: { borderRadius: 12, backgroundColor: "#E9E9E9" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  stage: { backgroundColor: "#000000", justifyContent: "center" },
  full: { width: "100%", height: "100%" },
  arrow: { position: "absolute", width: 40, height: 40, borderRadius: 20, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  strip: { flexGrow: 0, marginTop: 10 },
  stripRow: { gap: 8, paddingHorizontal: 16 },
  stripPhoto: { width: 56, height: 56, borderRadius: 4, borderWidth: 2 },
  review: { padding: 16 },
});
