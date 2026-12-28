import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, useWindowDimensions, View, type ModalProps, type ViewProps } from "react-native";

/** How long a sheet slides. The tests close at once (src/test/setup.ts). */
export const SHEET_MOTION = { openMs: 280, closeMs: 200 };

/** 0: the panel is below the screen; 1: it is in place. */
const SlideContext = createContext<Animated.Value | null>(null);

/** A sheet's slide: up as it mounts, and `away`, down and then on to what closes it. */
export function useSheetSlide() {
  const progress = useRef(new Animated.Value(0)).current;
  const up = useCallback(
    () => Animated.timing(progress, { toValue: 1, duration: SHEET_MOTION.openMs, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(),
    [progress],
  );
  const away = useCallback(
    (then: () => void) => {
      if (SHEET_MOTION.closeMs === 0) return then();
      Animated.timing(progress, { toValue: 0, duration: SHEET_MOTION.closeMs, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) then();
      });
    },
    [progress],
  );
  return useMemo(() => ({ progress, up, away }), [progress, up, away]);
}

/** Around a sheet that is a page of its own, whose route has no animation: its `SheetPanel` slides, nothing else. */
export function SheetSlide({ slide, children }: { slide: ReturnType<typeof useSheetSlide>; children: ReactNode }) {
  useEffect(() => slide.up(), [slide]);
  return <SlideContext.Provider value={slide.progress}>{children}</SlideContext.Provider>;
}

/**
 * React Native's Modal for a sheet over a dimmed screen. Modal's own slide moves everything in it, so the dim
 * travelled up with the sheet; here the dim is there at once and gone at once, and only the `SheetPanel` moves.
 * While it closes it shows what it last held.
 */
export function SheetModal({ visible, children, ...modal }: Omit<ModalProps, "animationType" | "transparent"> & { visible: boolean }) {
  const { progress, up, away } = useSheetSlide();
  const [mounted, setMounted] = useState(visible);
  const held = useRef(children);
  if (visible) held.current = children;
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible) up();
    else away(() => setMounted(false));
  }, [visible, up, away]);
  return (
    <Modal {...modal} visible={visible || mounted} transparent animationType="none">
      <SlideContext.Provider value={progress}>
        <View pointerEvents={visible ? "auto" : "none"} style={{ flex: 1 }}>
          {held.current}
        </View>
      </SlideContext.Provider>
    </Modal>
  );
}

/** The part of a sheet that slides. Outside `SheetModal` and `SheetSlide` it is a plain View. */
export function SheetPanel({ style, ...props }: ViewProps) {
  const progress = useContext(SlideContext);
  const { height } = useWindowDimensions();
  if (!progress) return <View {...props} style={style} />;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  return <Animated.View {...props} style={[style, { transform: [{ translateY }] }]} />;
}
