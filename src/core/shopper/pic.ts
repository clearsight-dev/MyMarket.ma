/**
 * A shopper's profile photo key (`pic`), as comments carry it (SHOPPER_PROFILE_DESIGN.md):
 * "{shopId}/{customerId}/{version}". The photo files are on Apptile's CDN at
 * `{cdn}/{shopId}/profileImages/{customerId}/{version}/{size}.webp`, and are never changed once written.
 */
import { isRemovedPhoto } from "@tiledev/sdk-apptile-live-selling";
import { LIVE_SELLING } from "@/config";

export const SHOPPER_PIC_PATTERN = /^[0-9]{1,20}\/[0-9]{1,20}\/[a-z0-9]{8,16}$/;
const DEFAULT_CDN = "https://bcdn.apptile.io";

/** The CDN the photos are on: the app's `extra.liveSelling.avatarCdnUrl` if set (https only), else Apptile's. */
function cdnBase(): string {
  const configured = (LIVE_SELLING as { avatarCdnUrl?: unknown }).avatarCdnUrl;
  return typeof configured === "string" && /^https:\/\/[^\s]+$/i.test(configured) ? configured.replace(/\/+$/, "") : DEFAULT_CDN;
}

/** A `pic` that passes the pattern, else null. */
export function shopperPicOf(value: unknown): string | null {
  return typeof value === "string" && SHOPPER_PIC_PATTERN.test(value) ? value : null;
}

/** The photo's address at one of its sizes, or null for no photo, a `pic` that isn't one, or a photo staff removed. */
export function avatarUrlForPic(pic: unknown, size: 96 | 256 | 512 = 96): string | null {
  const valid = shopperPicOf(pic);
  return valid && !isRemovedPhoto(valid) ? `${cdnBase()}/${valid.replace("/", "/profileImages/")}/${size}.webp` : null;
}
