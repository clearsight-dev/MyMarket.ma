/**
 * expo-video for tests (src/test/setup.ts): a player that keeps the API's state (playing, muted, the
 * time) without decoding anything. `VideoView` is a plain view that carries its props, so a test reads
 * `props.player` to see whether a clip plays, and fires `firstFrameRender` or a player event
 * (`player.emit("sourceLoad")`).
 */
import { createElement, forwardRef, useRef } from "react";
import { View, type HostInstance } from "react-native";

type Listener = (payload: unknown) => void;

export class TestVideoPlayer {
  source: unknown;
  playing = false;
  muted = false;
  loop = false;
  currentTime = 0;
  bufferedPosition = 0;
  duration = 0;
  timeUpdateEventInterval = 0;
  status = "readyToPlay";
  private listeners = new Map<string, Set<Listener>>();

  constructor(source: unknown) {
    this.source = source;
  }
  play() {
    this.playing = true;
  }
  pause() {
    this.playing = false;
  }
  replace(source: unknown) {
    this.source = source;
  }
  async replaceAsync(source: unknown) {
    this.replace(source);
  }
  release() {}
  addListener(event: string, listener: Listener) {
    const listeners = this.listeners.get(event) ?? new Set<Listener>();
    listeners.add(listener);
    this.listeners.set(event, listeners);
    return { remove: () => listeners.delete(listener) };
  }
  /** What the native player would send: `"sourceLoad"`, `"timeUpdate"` with `{ currentTime }`, … */
  emit(event: string, payload?: unknown) {
    this.listeners.get(event)?.forEach((listener) => listener(payload));
  }
}

/** One player per source, made again when the source changes, as expo-video's hook does. */
export function useVideoPlayer(source: unknown, setup?: (player: TestVideoPlayer) => void) {
  const key = JSON.stringify(source ?? null);
  const current = useRef<{ key: string; player: TestVideoPlayer } | null>(null);
  if (!current.current || current.current.key !== key) {
    const player = new TestVideoPlayer(source);
    setup?.(player);
    current.current = { key, player };
  }
  return current.current.player;
}

export const VideoView = forwardRef<HostInstance, Record<string, unknown>>(function VideoView(props, ref) {
  return createElement(View, { ...props, ref, testID: "video" });
});

export const createVideoPlayer = (source: unknown) => new TestVideoPlayer(source);
export const isPictureInPictureSupported = () => false;
