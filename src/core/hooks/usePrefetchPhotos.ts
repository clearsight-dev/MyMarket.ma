import { Image } from "@tiledev/react-native-performant-image";
import { useEffect } from "react";

/** Photos already sent to the image cache this launch. */
const prefetched = new Set<string>();

/**
 * Sends each photo to the image cache (Nuke/Coil, on disk) as soon as a list has it, scrolled to or
 * not, so a list stored on the device (Favorites, Waitlist) draws its photos offline too: Shopify's
 * CDN allows a year. Once per URL per launch; one that fails is tried again when the list changes.
 */
export function usePrefetchPhotos(urls: ReadonlyArray<string | null | undefined>) {
  useEffect(() => {
    for (const url of urls) {
      if (!url || prefetched.has(url)) continue;
      prefetched.add(url);
      Image.prefetch(url)
        .then((ok) => {
          if (!ok) prefetched.delete(url);
        })
        .catch(() => prefetched.delete(url));
    }
  }, [urls]);
}
