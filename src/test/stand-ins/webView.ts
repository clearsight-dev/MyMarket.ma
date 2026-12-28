/**
 * react-native-webview for tests (src/test/setup.ts): a plain view that carries its props, so a test
 * reads `props.source` and fires its events (`onNavigationStateChange`, `onShouldStartLoadWithRequest`).
 */
import { createElement, forwardRef } from "react";
import { View } from "react-native";

export const WebView = forwardRef<View, Record<string, unknown>>(function WebView(props, ref) {
  return createElement(View, { ...props, ref, testID: "webview" });
});
export default WebView;
