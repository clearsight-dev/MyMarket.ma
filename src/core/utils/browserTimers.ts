/**
 * `setImmediate` for browsers, which have none: the app uses it since Expo SDK 58, and in a browser (`npx expo start`, then
 * localhost) it stopped at launch without it. Does nothing on a phone, where React Native brings its own.
 */
const timers = globalThis as { setImmediate?: unknown; clearImmediate?: unknown };
if (typeof timers.setImmediate !== "function") {
  timers.setImmediate = (run: (...given: unknown[]) => void, ...given: unknown[]) => setTimeout(run, 0, ...given);
  timers.clearImmediate = (id: ReturnType<typeof setTimeout>) => clearTimeout(id);
}
export {};
