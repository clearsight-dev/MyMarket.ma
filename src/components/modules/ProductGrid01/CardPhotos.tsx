import { Image } from "@tiledev/react-native-performant-image";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

export interface CardPhotosProps {
  /** The photos' addresses, in order; the first is the card's own. */
  photoUrls: string[];
  /** Width over height. */
  aspect: number;
  fit: "cover" | "contain";
  /** Behind each photo while it loads, and for a product with none. */
  placeholderColor: string;
  /** For screen readers: the first photo, which is the only one they're given. */
  accessibilityLabel: string;
  showDots: boolean;
  /** The dot of the photo shown. */
  dotColor: string;
  /** The other dots. */
  otherDotColor: string;
  /** Lifts the dots above whatever sits at the photo's foot (the Add to Cart bar). */
  dotsBottom: number;
  onPress: () => void;
  /** A product that can't be opened (one the screen marks unavailable): a tap does nothing. Default: false. */
  disabled?: boolean;
  /** Drawn over the photos: the badges, the star and the bar. */
  children?: ReactNode;
}

/**
 * A card's photos, swiped sideways one at a time, with a dot per photo. Only the photo shown and the
 * next one load, so a grid of cards fetches one photo each until a shopper swipes. A tap on any
 * photo opens the product. Screen readers get the first photo only: the others are the product
 * page's to show.
 *
 * The pages take the card's measured width (its first frame shows the first photo alone, at full
 * width, until then). A share of the strip's width (`width: "20%"` of a 500% strip) was tried on
 * 2026-10-08 and collapsed every photo to nothing in the web preview (react-native-web).
 */
export function CardPhotos({
  photoUrls,
  aspect,
  fit,
  placeholderColor,
  accessibilityLabel,
  showDots,
  dotColor,
  otherDotColor,
  dotsBottom,
  onPress,
  disabled = false,
  children,
}: CardPhotosProps) {
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));
  const onSwiped = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    setShown(Math.min(photoUrls.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width))));
  };

  const photo = (url: string | undefined, index: number) => (
    <Pressable
      key={index}
      accessibilityRole="imagebutton"
      accessibilityLabel={index === 0 ? accessibilityLabel : undefined}
      // Only the first photo is offered to screen readers.
      accessibilityElementsHidden={index > 0}
      importantForAccessibility={index > 0 ? "no-hide-descendants" : "auto"}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [index > 0 || width ? { width } : styles.fill, pressed && styles.pressed]}
    >
      {url && index <= shown + 1 ? (
        <Image
          source={{ uri: url }}
          style={[styles.photo, { aspectRatio: aspect, backgroundColor: placeholderColor }]}
          resizeMode={fit}
          // The first stays in memory under this URL: the product page draws it as its first frame.
          transition={0}
        />
      ) : (
        <View style={[styles.photo, { aspectRatio: aspect, backgroundColor: placeholderColor }]} />
      )}
    </Pressable>
  );

  const swipeable = photoUrls.length > 1 && width > 0;
  return (
    <View testID="card-photos" onLayout={onLayout}>
      {swipeable ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          // With the search box's keyboard up, a photo opens the product on the first tap, as a card with one photo
          // (no scroller) does.
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={onSwiped}
          // The web's scroll events have no momentum end.
          onScrollEndDrag={onSwiped}
          scrollEventThrottle={16}
        >
          {photoUrls.map((url, index) => photo(url, index))}
        </ScrollView>
      ) : (
        photo(photoUrls[0], 0)
      )}
      {showDots && photoUrls.length > 1 ? (
        <View pointerEvents="none" style={[styles.dots, { bottom: dotsBottom }]}>
          {photoUrls.map((url, index) => (
            <View key={`${index}-${url}`} testID="card-photo-dot" style={[styles.dot, { backgroundColor: index === shown ? dotColor : otherDotColor }]} />
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%" },
  photo: { width: "100%" },
  pressed: { opacity: 0.85 },
  dots: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
