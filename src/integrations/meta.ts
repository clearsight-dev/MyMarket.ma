import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";
import { Platform } from "react-native";
import app from "../../app.json";
import { captureWarning } from "@/core/utils/log";

/**
 * Meta (Facebook) App Events, an opt-in: off in the base, and in every app that doesn't turn it on
 * (fleet-lift-2 story 29, provisional ruling 6; ENG-1127). Lifted from UGC `898e2da`.
 *
 * The base declares neither `@tiledev/sdk-analytics-meta` nor `react-native-fbsdk-next` (the wrapper names the
 * Facebook SDK as a peer, which npm would install with it, and a linked Facebook SDK with no App Id aborts an
 * Android launch: DEL-3864). An app turns Meta on with, together:
 * - both packages in its package.json, and `@tiledev/sdk-analytics-meta` in app.json's `plugins`;
 * - its App Id and Client Token in app.json's `extra.integrations.metaAds` (`fb_appId`, `fb_clientToken`), the
 *   place the wrapper's Expo plugin reads them too. They ship in the binary and are not secrets.
 * The plugin writes the id into the native projects, so turning Meta on or off needs a store build, not an OTA.
 * With no App Id there is no adapter, and nothing here loads either package.
 */
type MetaAds = { fb_appId?: unknown; fb_clientToken?: unknown };

const metaAds = ((app.expo.extra as { integrations?: { metaAds?: MetaAds } }).integrations?.metaAds ?? {}) as MetaAds;

/**
 * A value as text: a number is read as its digits (an App Id written without quotes), anything else is unset.
 * This runs as the file loads, at launch, so it never throws on what app.json holds.
 */
const asText = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "");

/** An unset value, or the placeholder a template left behind, is "not configured". */
const configured = (value: unknown) => {
  const text = asText(value);
  return text !== "" && !text.startsWith("__");
};

export const META = {
  fbAppId: configured(metaAds.fb_appId) ? asText(metaAds.fb_appId) : "",
  fbClientToken: configured(metaAds.fb_clientToken) ? asText(metaAds.fb_clientToken) : "",
} as const;

/**
 * Whether the shopper has allowed tracking, for Facebook's advertiser-tracking flag. Read only: the
 * question itself is asked by `trackingPermission`. `expo-tracking-transparency` is loaded here, when first
 * needed, never at the top of the file (the same rule `trackingPermission` follows); anything unreadable is "no".
 *
 * iOS only. Android doesn't link the module (package.json's `expo.autolinking.android.exclude`), and the
 * try/catch can't save a release build there: Metro reports a module that throws as it loads as a fatal error
 * before the catch runs (UGC 33.0.0 APK crashed right after the notification prompt). The advertiser-tracking
 * flag is iOS-only in react-native-fbsdk-next anyway.
 */
export async function isTrackingAuthorized(): Promise<boolean> {
  if (Platform.OS !== "ios") return false;
  try {
    const tracking = require("expo-tracking-transparency") as typeof import("expo-tracking-transparency");
    return (await tracking.getTrackingPermissionsAsync()).status === "granted";
  } catch {
    return false;
  }
}

/** The part of `@tiledev/sdk-analytics-meta` 0.1.0 used here, typed locally: the base doesn't install it. */
type MetaAnalyticsSdk = {
  createMetaAnalyticsAdapter(options: {
    appId: string;
    clientToken?: string;
    getTrackingAuthorized: () => Promise<boolean>;
  }): AnalyticsAdapter;
};

/**
 * The Meta adapter, or nothing when `fb_appId` is not set. Spread into `AnalyticsProvider`'s adapter list.
 *
 * `@tiledev/sdk-analytics-meta` is required here, only once an App Id is set, never imported at the top of
 * the file: it loads `react-native-fbsdk-next`, whose `FBAccessToken` reads its native module as it loads. On
 * Android with no App Id the Facebook SDK never initialises, so that read throws and the app aborts at launch
 * (UGC 1.0.0 (1000000) preview APK, DEL-3864).
 *
 * The require sits in a try block so Metro bundles the base without the package (Expo's Metro config sets
 * `allowOptionalDependencies`; a require outside a try would fail the bundle). An App Id set without the
 * package, or a wrapper that throws making the adapter, gives no adapter and a warning. That covers the package
 * missing, not a native module that throws as it loads.
 */
export function createMetaAdapters(): AnalyticsAdapter[] {
  if (!META.fbAppId) return [];
  try {
    const sdk = require("@tiledev/sdk-analytics-meta") as MetaAnalyticsSdk;
    return [
      sdk.createMetaAnalyticsAdapter({
        appId: META.fbAppId,
        clientToken: META.fbClientToken || undefined,
        getTrackingAuthorized: isTrackingAuthorized,
      }),
    ];
  } catch (error) {
    captureWarning(error, { at: "meta.createMetaAdapters" });
    return [];
  }
}
