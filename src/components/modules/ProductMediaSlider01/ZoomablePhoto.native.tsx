import { Image } from "@tiledev/react-native-performant-image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { ResumableZoom, type ResumableZoomRefType } from "react-native-zoom-toolkit";
import { scheduleOnRN } from "react-native-worklets";
import { containRect, photoAspect, type ZoomablePhotoProps } from "./shared";

/**
 * A photo to pinch or double-tap, up to `maxZoom`, on iOS and Android. It pans only while zoomed, so at its
 * full view a sideways swipe still turns the page. The zoom box is the photo's own fitted size, so the
 * empty bands around it are never enlarged.
 */
export default function ZoomablePhoto({ photo, width, height, maxZoom, active, label, onZoomChange }: ZoomablePhotoProps) {
  const [aspect, setAspect] = useState(() => photoAspect(photo));
  const box = containRect(aspect, width, height);
  const zoom = useRef<ResumableZoomRefType>(null);
  const zoomedRef = useRef(false);
  const [zoomed, setZoomed] = useState(false);
  const report = useCallback(
    (next: boolean) => {
      if (zoomedRef.current === next) return;
      zoomedRef.current = next;
      setZoomed(next);
      onZoomChange(next);
    },
    [onZoomChange],
  );

  // Swiped away: back to the full view.
  useEffect(() => {
    if (active) return;
    zoom.current?.reset(false);
    report(false);
  }, [active, report]);

  return (
    <View style={[styles.stage, { width, height }]}>
      <ResumableZoom
        ref={zoom}
        style={{ width, height }}
        maxScale={maxZoom}
        panEnabled={zoomed}
        onUpdate={(event) => {
          "worklet";
          scheduleOnRN(report, event.scale > 1.01);
        }}
      >
        <Image
          source={{ uri: photo.url }}
          placeholder={{ memoryCacheKey: photo.previewUrl }}
          accessibilityLabel={label}
          style={{ width: box.width, height: box.height }}
          resizeMode="cover"
          // Android decodes at the view's size unless told otherwise, which would blur a zoomed photo.
          resize={Platform.OS === "android" ? Math.round(box.width * maxZoom) : undefined}
          transition={120}
          onLoad={
            photo.width && photo.height
              ? undefined
              : (event) => {
                  const source = event.nativeEvent.source;
                  if (source.width && source.height) setAspect(source.width / source.height);
                }
          }
        />
      </ResumableZoom>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
