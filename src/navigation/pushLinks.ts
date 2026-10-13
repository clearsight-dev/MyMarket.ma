import type { NavigationProp, ParamListBase } from "@react-navigation/native";

/** A screen a push's link opens, with its route's params. */
export type PushLinkDestination =
  | { route: "Product" | "Collection"; params: { handle: string } }
  | { route: "Live"; params: { streamId: string } };

/**
 * Where a push's link leads in the app, from its `app_url` (either scheme). Products and collections
 * open their pages. A live show's (`live-selling/<streamId>`, every push sent so far) opens the Live
 * screen, which goes on to the show's recording when it has ended, or to the Live tab when there is
 * neither (as production). The query and fragment are dropped, which production didn't do
 * (`products/foo?variant=1` became the handle `foo?variant=1`). Moved from `useNotificationHistoryPage`
 * (2026-10-13, "Way 1"): it is the app's routes.
 */
export function pushLinkDestination(link: string | null): PushLinkDestination | null {
  if (!link) return null;
  const at = link.indexOf("://");
  if (at < 0) return null;
  const [kind, value] = link.slice(at + 3).split(/[?#]/)[0].split("/");
  if (!value) return null;
  const id = decodeURIComponent(value);
  if (kind === "products") return { route: "Product", params: { handle: id } };
  if (kind === "collections") return { route: "Collection", params: { handle: id } };
  if (kind === "live-selling") return { route: "Live", params: { streamId: id } };
  return null;
}

/** Opens what a push's link leads to; a link that leads nowhere opens nothing. */
export function openPushLink(nav: NavigationProp<ParamListBase>, link: string | null): void {
  const destination = pushLinkDestination(link);
  if (destination) nav.navigate(destination.route, destination.params);
}
