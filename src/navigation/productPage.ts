import type { NavigationProp, ParamListBase } from "@react-navigation/native";

/**
 * Opens a product's page from a card: a tap on a video's play badge opens it with the video playing
 * (`playVideo`, B12). The one route every product card shares (2026-10-13, "Way 1").
 */
export function openProductPage(nav: NavigationProp<ParamListBase>, handle: string, { playVideo = false }: { playVideo?: boolean } = {}): void {
  nav.navigate("Product", { handle, ...(playVideo ? { playVideo: "1" } : {}) });
}
