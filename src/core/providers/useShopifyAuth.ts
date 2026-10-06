import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import { Platform } from "react-native";
import type { AuthMethod, AuthOptions, SecureStorageAdapter } from "@tiledev/sdk-shopify";
import { CUSTOMER_ACCOUNT } from "@/config";
import { useLL } from "./LiveLayerProvider";

/** App-level Live Layer settings (docs/ARCHITECTURE.md §7.7). */
export const AUTH_METHOD_PATH = ["settings", "auth", "method"] as const;
export const SIGN_IN_SURFACE_PATH = ["settings", "auth", "signInSurface"] as const;

/** Where Shopify's sign-in page opens: the system browser sheet, or a web view inside the app. */
export type SignInSurface = "sheet" | "webview";

/** The keychain (iOS) / Keystore (Android): production's store for `auth.*`, never AsyncStorage. */
const keychain: SecureStorageAdapter = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

/**
 * The system sheet: ASWebAuthenticationSession on iOS, a Custom Tab on Android. Ephemeral on iOS, as
 * in production: no "wants to use shopify.com to sign in" alert, and Shopify always asks who is
 * signing in rather than resuming the last shopper on the device.
 */
const openAuthSession: AuthOptions["openAuthSession"] = (url, redirectUri) =>
  WebBrowser.openAuthSessionAsync(url, redirectUri, { preferEphemeralSession: true });

/**
 * `ShopifyProvider auth` for this app. The method is the Live Layer's `settings.auth.method`:
 * `password` while a build is in App Store review (email and password), otherwise `shopify`
 * (Shopify's web sign-in, as in production). Flipping it needs no release, and a shopper already
 * signed in stays signed in. App-level only (App.tsx): it pulls in native modules, so it is not in
 * the barrel tiles import.
 *
 * Web (the Tile preview): no keychain, so tokens go to the provider's storage; Shopify's sign-in
 * can't return to the app's scheme there, so only the password sign-in completes in the preview.
 */
export function useShopifyAuth(): AuthOptions {
  const method: AuthMethod = useLL<unknown>(AUTH_METHOD_PATH) === "password" ? "password" : "shopify";
  return useMemo(
    () => ({
      method,
      customerAccount: { shopId: CUSTOMER_ACCOUNT.shopId, clientId: CUSTOMER_ACCOUNT.clientId },
      secureStorage: Platform.OS === "web" ? undefined : keychain,
      openAuthSession,
      random: Crypto.getRandomBytes,
    }),
    [method],
  );
}

/** `settings.auth.signInSurface`: the system sheet unless the Live Layer says `webview`. */
export function useSignInSurface(): SignInSurface {
  return useLL<unknown>(SIGN_IN_SURFACE_PATH) === "webview" ? "webview" : "sheet";
}
