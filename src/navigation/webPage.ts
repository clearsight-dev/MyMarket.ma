import type { NavigationProp, ParamListBase } from "@react-navigation/native";

/**
 * A page of the store's website in the app's own frame (the `WebPage` route, 2026-10-19): the app's
 * header over the page, the website's own header and footer hidden if the PM lists them (`WebPage01`).
 *
 * Nothing in the base opens it: the base's links keep the in-app browser (`openWebPage`,
 * `openStorePage` in src/core/services/storeLinks.ts). An app chooses, link by link, to open a page here
 * instead, in its own layer, by calling this where it would call `openWebPage`.
 */

/**
 * Opens a page in the app's frame: its address (https; any other never loads) and, if given, the
 * header's title, else the page's own once it has loaded. Nothing without an address.
 */
export function openWebPageInApp(nav: NavigationProp<ParamListBase>, url: string | null | undefined, title?: string | null): void {
  const address = typeof url === "string" ? url.trim() : "";
  if (!address) return;
  const words = typeof title === "string" ? title.trim() : "";
  nav.navigate("WebPage", words ? { url: address, title: words } : { url: address });
}
