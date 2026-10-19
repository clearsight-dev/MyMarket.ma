import { formatMoney, getCurrencyCode } from "@tiledev/sdk-shopify";
import { opensInApp } from "@/navigation/screenForLink";

/**
 * Link lots (2026-10-19): a lot the host added as a web address (`product_type: "url"`) rather than a
 * product of the store, mostly an affiliate link. sdk-apptile-live-selling (since 0.11) hands them over
 * with the session's products, in the host's order, with a title, a price, a photo and the address
 * (`externalUrl`), no sizes and no catalogue product (`raw`); the show's record has the same
 * (`LiveStreamProduct.externalUrl`). One store's last 80 shows had 305 of 1,803 lots as links (17%), every
 * one https and priced. They are opened, never bought: no Add to Cart, no favourite.
 */

/** A link lot ready to draw: what the Live and Replay screens' link cards take (the tiles' own link types). */
export interface ShowLink {
  /** Says this item is a link, not a product. */
  kind: "link";
  /** The lot's key on the show: its address when the host gave it no id. */
  id: string;
  title: string;
  /** Formatted ("$45.00"); empty when the host gave no price. */
  price: string;
  imageUrl: string | null;
  /**
   * The page, when a tap can open it inside the app (an https address: `opensInApp`); null otherwise, and
   * the card is words, not a button. The app's web page loads https only.
   */
  url: string | null;
}

/** What a link lot carries, from the session (`LiveProduct`) or the show's record (`LiveStreamProduct`). */
export interface LinkLotFields {
  id: string;
  title: string;
  /** The host's price, as the gateway sends it ("45.0"); none when unset. */
  price: string | number | null | undefined;
  /** The SDK leaves it null on a link lot: the shop's own currency then (`getCurrencyCode`). */
  currencyCode?: string | null;
  imageUrl?: string | null;
  externalUrl?: string | null;
}

/** The host's price in the shop's currency ("$45.00"), or empty when there is none to show. */
export function linkLotPrice(price: LinkLotFields["price"], currencyCode?: string | null): string {
  if (price === null || price === undefined || price === "") return "";
  const amount = Number(price);
  if (!Number.isFinite(amount)) return "";
  return formatMoney({ amount: String(amount), currencyCode: currencyCode || getCurrencyCode() || "USD" });
}

/** A link lot as its card draws it (`ShowLink`). */
export function showLinkOf(lot: LinkLotFields): ShowLink {
  const address = typeof lot.externalUrl === "string" ? lot.externalUrl.trim() : "";
  return {
    kind: "link",
    id: lot.id,
    title: lot.title,
    price: linkLotPrice(lot.price, lot.currencyCode),
    imageUrl: lot.imageUrl ?? null,
    // Not https (none seen so far): shown, but nothing to open.
    url: opensInApp(address) ? address : null,
  };
}
