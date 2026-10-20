import { useState } from "react";
import { Platform } from "react-native";
import { KeyboardState, useAnimatedKeyboard, useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/**
 * How much of the screen the keyboard covers, in points up from the screen's bottom edge, once it has
 * stopped moving; 0 while it is closed. **Android only** (ENG-575, 2026-10-19), for the Live screen's
 * bottom group and the Cart's order note: on iOS it is always 0, as the Live screen lifts with React
 * Native's `KeyboardAvoidingView` there, which hears every height change iOS announces, and the Cart's
 * list lifts the note with its own insets. The web twin (the Tile preview) is `useKeyboardHeight.ts`.
 *
 * - **Why not React Native's keyboard events:** on Android 11 and later React Native sends
 *   `keyboardDidShow` and `keyboardDidHide` only when the keyboard appears or goes, never when it
 *   changes height while up. Gboard's emoji, GIF and clipboard panels are the same keyboard grown
 *   taller (about 136 more on a Samsung S23, measured by old Amore), so the Live screen's comment box
 *   and the Cart's order note stayed lifted by the letters' height, under the panel.
 * - **Reanimated's `useAnimatedKeyboard`** (already in the binary, so this ships over the air) reads
 *   the window's own keyboard insets: every keyboard animation, and a height change while it stays
 *   open. Edge to edge (Expo 54), Reanimated measures from the screen's bottom edge, the navigation
 *   bar included, and leaves the app's layout alone (it sets both of its "translucent" flags itself).
 * - **Only where the keyboard ends is reported:** open at its height, or closed at 0. A frame-by-frame
 *   height would redraw the whole Live screen a dozen times a move, and Reanimated names the direction
 *   from the height it is leaving, so letters growing into the emoji panel move as "closing".
 * - **Closed means the keyboard has gone,** however it went: Android's back gesture puts it away and
 *   leaves the field focused, so "closed" can't wait for the field to let go.
 * - **A keyboard over a Modal isn't seen** ("Commenting As:", the custom bid sheet): a Modal is a window
 *   of its own, and Reanimated watches the app's window. Each of those sheets lifts itself.
 * - **While mounted, Reanimated owns the app window's insets listener**, and clears it when the last
 *   caller unmounts (read in Reanimated 4.1.7's `WindowsInsetsManager`; the Live screen stays mounted
 *   under the Cart, so both can watch at once). Nothing else in this app sets one edge to edge
 *   (react-native-screens only for form sheets and translucent status bars, neither used here; React
 *   Native's own keyboard events and the safe area read the window's insets directly), so the tab bar
 *   and the other screens' keyboards are unaffected, during and after.
 */
function useAndroidKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  const keyboard = useAnimatedKeyboard();
  useAnimatedReaction(
    () => {
      const state = keyboard.state.value;
      if (state === KeyboardState.OPEN) return keyboard.height.value;
      if (state === KeyboardState.CLOSED) return 0;
      // Still moving: wait for where it ends.
      return null;
    },
    (settledHeight, previousHeight) => {
      if (settledHeight !== null && settledHeight !== previousHeight) scheduleOnRN(setHeight, settledHeight);
    },
  );
  return height;
}

/** iOS: Reanimated's keyboard watcher isn't started (see above). */
function noKeyboardHeight(): number {
  return 0;
}

// Fixed for the life of the app (the platform never changes), so the hooks called stay the same.
export const useKeyboardHeight: () => number = Platform.OS === "android" ? useAndroidKeyboardHeight : noKeyboardHeight;
