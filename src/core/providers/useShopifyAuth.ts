import * as Application from "expo-application";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { useLanguage } from "@/core/language/LanguageProvider";
import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import { Platform } from "react-native";
import type { AuthMethod, AuthOptions, SecureStorageAdapter } from "@tiledev/sdk-shopify";
import { CUSTOMER_ACCOUNT } from "@/config";
import { useLL } from "./LiveLayerProvider";

/** App-level Live Layer settings (docs/ARCHITECTURE.md §7.7). */
export const AUTH_METHOD_PATH = ["settings", "auth", "method"] as const;
export const SIGN_IN_SURFACE_PATH = ["settings", "auth", "signInSurface"] as const;
export const PASSWORD_SIGN_IN_BUILDS_PATH = ["settings", "auth", "passwordSignInBuilds"] as const;

/**
 * Whether `buildNumber` is one of `builds`: build numbers split by commas or spaces ("210, 211"), or one
 * number. No build number (the web) or anything else published: no.
 */
export function isListedBuild(builds: unknown, buildNumber: string | null): boolean {
  if (!buildNumber) return false;
  if (typeof builds === "number") return String(builds) === buildNumber;
  if (typeof builds !== "string") return false;
  return builds.split(/[\s,]+/).includes(buildNumber);
}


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
 * `ShopifyProvider auth` for this app. The method is `password` (email and password) when the Live
 * Layer's `settings.auth.method` says so, for every build, or when this build's number (the binary's:
 * the iOS build number, Android's versionCode) is in `settings.auth.passwordSignInBuilds`: the build in
 * App Store or Play review, whose reviewer can't receive Shopify's email code, while the live builds
 * keep Shopify's web sign-in (decided 2026-11-11, Head of Engineering). Otherwise `shopify`, as in
 * production. Changing either needs no release, and a shopper already signed in stays signed in.
 * Where Shopify's page opens is `settings.auth.signInSurface`: inside
 * the app unless it says `sheet` (sdk-shopify 0.15's `useSignIn` reads it from here). App-level only
 * (App.tsx): it pulls in native modules, so it is not in the barrel tiles import.
 *
 * Web (the Tile preview): no keychain, so tokens go to the provider's storage; Shopify's sign-in
 * can't return to the app's scheme there, so only the password sign-in completes in the preview.
 */
export function useShopifyAuth(): AuthOptions {
  const passwordForEveryBuild = useLL<unknown>(AUTH_METHOD_PATH) === "password";
  const passwordForThisBuild = isListedBuild(useLL<unknown>(PASSWORD_SIGN_IN_BUILDS_PATH), Application.nativeBuildVersion);
  const method: AuthMethod = passwordForEveryBuild || passwordForThisBuild ? "password" : "shopify";
  // Inside the app by default, over the page the shopper is on, as Leziter: on Android the browser's sheet is closed
  // when the shopper leaves to read Shopify's code in their email, so signing in had nowhere to come back to.
  const signInSurface = useLL<unknown>(SIGN_IN_SURFACE_PATH) === "sheet" ? "sheet" : "webview";
  // Shopify's sign-in page in the app's language, not the phone's.
  const locale = useLanguage().language.code.toLowerCase();
  return useMemo(
    () => ({
      method,
      customerAccount: { shopId: CUSTOMER_ACCOUNT.shopId, clientId: CUSTOMER_ACCOUNT.clientId, locale },
      secureStorage: Platform.OS === "web" ? undefined : keychain,
      openAuthSession,
      random: Crypto.getRandomBytes,
      signInSurface,
    }),
    [method, signInSurface, locale],
  );
}
