/**
 * @shopify/checkout-sheet-kit for tests (src/test/setup.ts): Shopify's Checkout Kit is a native sheet, so
 * here it's one stand-in sheet for the whole app. It records what was presented and closed, and a test
 * fires Checkout Kit's events at whoever listens (`checkoutSheet.emit("completed")`), as the native sheet
 * would. Plain functions rather than `jest.fn`, so a test's `jest.restoreAllMocks()` leaves them working;
 * `checkoutSheet.reset()` starts a test clean.
 */
import { createElement, Fragment, type ReactNode } from "react";

type Listener = (payload?: unknown) => void;
const listeners = new Map<string, Set<Listener>>();

export const checkoutSheet = {
  /** Every checkout `present` was given, oldest first. */
  presented: [] as string[],
  /** How many times the sheet was closed by the app (`dismiss`). */
  dismissed: 0,
  /** Every checkout `preload` was given. */
  preloaded: [] as string[],
  present(checkoutUrl: string) {
    checkoutSheet.presented.push(checkoutUrl);
  },
  dismiss() {
    checkoutSheet.dismissed += 1;
  },
  preload(checkoutUrl: string) {
    checkoutSheet.preloaded.push(checkoutUrl);
  },
  invalidate() {},
  setConfig() {},
  async getConfig() {
    return {};
  },
  addEventListener(event: string, callback: Listener) {
    const forEvent = listeners.get(event) ?? new Set<Listener>();
    forEvent.add(callback);
    listeners.set(event, forEvent);
    return { remove: () => void forEvent.delete(callback) };
  },
  removeEventListeners(event: string) {
    listeners.delete(event);
  },
  /** Fires one of Checkout Kit's events (`completed`, `close`, `error`, `pixel`) at whoever listens. */
  emit(event: string, payload?: unknown) {
    for (const listener of [...(listeners.get(event) ?? [])]) listener(payload);
  },
  /** How many listen for an event: none once the tile that opened the sheet is gone. */
  listenerCount(event: string) {
    return listeners.get(event)?.size ?? 0;
  },
  reset() {
    listeners.clear();
    checkoutSheet.presented = [];
    checkoutSheet.dismissed = 0;
    checkoutSheet.preloaded = [];
  },
};

export const useShopifyCheckoutSheet = () => checkoutSheet;

export function ShopifyCheckoutSheetProvider({ children }: { children?: ReactNode }) {
  return createElement(Fragment, null, children);
}

export enum ColorScheme {
  automatic = "automatic",
  light = "light",
  dark = "dark",
  web = "web",
}
