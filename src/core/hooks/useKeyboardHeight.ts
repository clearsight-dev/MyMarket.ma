/**
 * Web (the Tile preview): always 0. The preview player hands Reanimated's hooks through as undefined
 * (docs/00-platform-context.md, "Tile web preview"), and a browser has no on-screen keyboard to make
 * room for. The phone's file is `useKeyboardHeight.native.ts` (Android's keyboard height, ENG-575).
 */
export function useKeyboardHeight(): number {
  return 0;
}
