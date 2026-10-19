import { Platform, Share } from "react-native";

/**
 * The phone's share sheet with an address (a product's page, a link the host added): iOS takes the link
 * as `url`, Android as text. Nothing without one.
 */
export async function shareAddress(url: string | null | undefined): Promise<void> {
  if (!url) return;
  try {
    await Share.share(Platform.OS === "ios" ? { url } : { message: url });
  } catch {
    // Dismissed, or no share sheet (the web preview without the browser's share).
  }
}
