import { Image } from "@tiledev/react-native-performant-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, View } from "react-native";
import type { ZoomablePhotoProps } from "./shared";

const DOUBLE_TAP_MS = 300;
/** How far a double tap zooms here. */
const WEB_ZOOM = 2.5;

/**
 * Web (the Tile preview), where the zoom toolkit can't run: a double click zooms in and out, and a zoomed
 * photo is dragged around. Pinching is the phone's (`ZoomablePhoto.native.tsx`).
 */
export default function ZoomablePhoto({ photo, width, height, maxZoom, active, label, onZoomChange }: ZoomablePhotoProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const start = useRef(offset);
  const lastTap = useRef(0);
  const zoomed = scale > 1;

  const change = (next: number) => {
    setScale(next);
    setOffset({ x: 0, y: 0 });
    start.current = { x: 0, y: 0 };
    onZoomChange(next > 1);
  };

  useEffect(() => {
    if (!active && zoomed) change(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it leaves the screen
  }, [active]);

  const drag = useMemo(() => {
    const limit = (value: number, size: number) => Math.min((size * (scale - 1)) / 2, Math.max((-size * (scale - 1)) / 2, value));
    const moved = (dx: number, dy: number) => ({ x: limit(start.current.x + dx, width), y: limit(start.current.y + dy, height) });
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_event, gesture) => scale > 1 && Math.abs(gesture.dx) + Math.abs(gesture.dy) > 4,
      onPanResponderMove: (_event, gesture) => setOffset(moved(gesture.dx, gesture.dy)),
      onPanResponderRelease: (_event, gesture) => {
        start.current = moved(gesture.dx, gesture.dy);
      },
    });
  }, [scale, width, height]);

  const onPress = () => {
    const now = Date.now();
    const double = now - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = double ? 0 : now;
    if (double) change(zoomed ? 1 : Math.min(WEB_ZOOM, maxZoom));
  };

  return (
    <View {...drag.panHandlers} style={[styles.stage, { width, height }]}>
      <Pressable accessibilityRole="image" accessibilityLabel={label} onPress={onPress}>
        <View style={{ transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale }] }}>
          <Image source={{ uri: photo.url }} style={{ width, height }} resizeMode="contain" />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({ stage: { overflow: "hidden" } });
