import type { NavigationProp, ParamListBase } from "@react-navigation/native";

/**
 * A page of a website in the app's own frame (the `WebPage` route, 2026-10-19): the app's header over the
 * page, the website's own header and footer hidden if the PM lists them (`WebPage01`).
 *
 * The base opens it for a link on the Live and Replay screens (2026-10-19: `useLivePage`'s and
 * `useReplayPage`'s `openLink`, through `screenForLink` in src/navigation/screenForLink.ts), with the show
 * in the bubble. Every other link in the base keeps the in-app browser (`openWebPage`, `openStorePage` in
 * src/core/services/storeLinks.ts). An app chooses, link by link, to open a page here instead, in its own
 * layer, by calling this where it would call `openWebPage`.
 */

/** The route's params: the address, trimmed, and the header's title when there is one. */
export function webPageParams(url: string, title?: string | null): { url: string; title?: string } {
  const address = url.trim();
  const words = typeof title === "string" ? title.trim() : "";
  return words ? { url: address, title: words } : { url: address };
}

/**
 * Opens a page in the app's frame: its address (https; any other never loads) and, if given, the
 * header's title, else the page's own once it has loaded. Nothing without an address.
 */
export function openWebPageInApp(nav: NavigationProp<ParamListBase>, url: string | null | undefined, title?: string | null): void {
  if (typeof url !== "string" || !url.trim()) return;
  nav.navigate("WebPage", webPageParams(url, title));
}
