/**
 * react-native-webview for tests (src/test/setup.ts): a plain view that carries its props, so a test
 * reads `props.source` and fires its events (`onNavigationStateChange`, `onShouldStartLoadWithRequest`).
 */
import { createElement, forwardRef } from "react";
import { View, type HostInstance } from "react-native";

export const WebView = forwardRef<HostInstance, Record<string, unknown>>(function WebView(props, ref) {
  return createElement(View, { ...props, ref, testID: "webview" });
});
export default WebView;
