import { useCustomer } from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { APPTILE_APP_ID } from "@/config";
import { currentLanguage } from "@/core/language/languages";

/** Apptile's service in front of ShipDay, the store's delivery company; it holds the ShipDay key, never the app. */
const SERVICE = "https://api.apptile.io/shipday-proxy";

/** The delivery's live map in the app's language: ShipDay takes it as `lang`. */
export function inLanguage(url: string, language: string): string {
  const lang = language.toLowerCase();
  if (/[?&]lang=/.test(url)) return url.replace(/([?&]lang=)[A-Za-z-]+/, `$1${lang}`);
  return `${url}${url.includes("?") ? "&" : "?"}lang=${lang}`;
}

/** The order's number as ShipDay knows it: `#21274` is `21274`. */
export const deliveryNumber = (orderName: string | undefined) => (orderName ?? "").replace(/^#/, "").trim();

/** The longest the delivery company is waited for. */
const WAIT_MS = 8000;

/** The order's live delivery map, for the signed-in shopper: null while `looking`, and when there is no delivery yet. */
export function useDeliveryTracking(orderName: string | undefined): { map: string | null; looking: boolean } {
  const { loggedIn, getAccessToken } = useCustomer();
  const [found, setFound] = useState<{ number: string; url: string | null } | null>(null);
  const number = deliveryNumber(orderName);
  useEffect(() => {
    if (!number || !loggedIn) return;
    const abort = new AbortController();
    let left = false;
    const timer = setTimeout(() => abort.abort(), WAIT_MS);
    let url: string | null = null;
    void (async () => {
      try {
        const token = await getAccessToken();
        if (!token || abort.signal.aborted) return;
        const response = await fetch(`${SERVICE}/orders/${encodeURIComponent(number)}`, {
          headers: { "x-shopify-app-id": APPTILE_APP_ID, "x-shopify-customer-access-token": token },
          signal: abort.signal,
        });
        if (!response.ok) return;
        const answer = (await response.json()) as { trackingLink?: unknown } | { trackingLink?: unknown }[] | null;
        const link = (Array.isArray(answer) ? answer[0] : answer)?.trackingLink;
        if (typeof link === "string" && /^https:\/\//i.test(link)) url = inLanguage(link, currentLanguage().code);
      } catch {
        // No map.
      } finally {
        clearTimeout(timer);
        if (!left) setFound({ number, url });
      }
    })();
    return () => {
      left = true;
      abort.abort();
    };
  }, [number, loggedIn, getAccessToken]);
  const mine = found?.number === number ? found : null;
  return { map: mine?.url ?? null, looking: loggedIn === true && number !== "" && !mine };
}
