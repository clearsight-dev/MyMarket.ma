import { useEffect, useState } from "react";
import { SHOPIFY } from "@/config";

/**
 * A product's reviews, from the feed Judge.me's own widget reads on the store's website: public, with no key in the
 * app, and only what the website shows (its answer is the widget's HTML, read here into plain words).
 */
export interface ProductReview {
  id: string;
  rating: number;
  /** ISO date. */
  date: string;
  author: string;
  verified: boolean;
  title: string;
  body: string;
  /** The store's answer; empty for none. */
  reply: string;
  photos: { thumb: string; full: string }[];
}
export interface ProductReviews {
  status: "loading" | "ready" | "failed";
  total: number;
  reviews: ProductReview[];
}

/** The most Judge.me is asked for at once: more than any product of the store has (23, 2026-12-28). */
const MOST_REVIEWS = 100;
const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

const wordsOf = (html: string) =>
  html
    .replace(/<\/p>\s*<p[^>]*>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
      if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? whole;
      const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .trim();

const linkOf = (value: string | undefined) => {
  const url = wordsOf(value ?? "");
  return url.startsWith("https://") ? url : "";
};

export function reviewsFrom(html: string): ProductReview[] {
  return html
    .split(/<div class='jdgm-rev(?= |')/)
    .slice(1)
    .flatMap((part) => {
      const find = (pattern: RegExp) => pattern.exec(part)?.[1] ?? "";
      const id = find(/data-review-id='([^']+)'/);
      const rating = Number(find(/data-score='(\d)'/));
      if (!id || !rating) return [];
      const photos = part
        .split("<a class='jdgm-rev__pic-link")
        .slice(1)
        .flatMap((link) => {
          const full = linkOf(/data-mfp-src='([^']+)'/.exec(link)?.[1]);
          const thumb = linkOf(/<img[^>]*data-src='([^']+)'/.exec(link)?.[1]) || full;
          return full ? [{ full, thumb: thumb.replace("width=160", "width=320") }] : [];
        });
      return [
        {
          id,
          rating,
          date: find(/datetime='([^']+)'/),
          author: wordsOf(find(/<span class='jdgm-rev__author'>([\s\S]*?)<\/span>/)),
          verified: /data-verified-buyer='true'/.test(part),
          title: wordsOf(find(/<strong class='jdgm-rev__title'>([\s\S]*?)<\/strong>/)),
          body: wordsOf(find(/<div class='jdgm-rev__body'>([\s\S]*?)<\/div>/)),
          reply: wordsOf(find(/<div class='jdgm-rev__reply-content'[^>]*>([\s\S]*?)<\/div>/)),
          photos,
        },
      ];
    });
}

const LOADING: ProductReviews = { status: "loading", total: 0, reviews: [] };

/** The product's reviews, newest first; `productId` is Shopify's (`gid://shopify/Product/…`), unset while unknown. */
export function useProductReviews(productId: string | undefined): ProductReviews {
  const [answer, setAnswer] = useState<{ of: string; found: ProductReviews } | null>(null);
  const id = productId?.split("/").pop() ?? "";
  useEffect(() => {
    if (!/^\d+$/.test(id)) return;
    const abort = new AbortController();
    const shop = encodeURIComponent(SHOPIFY.storeDomain);
    const settle = (found: ProductReviews) => {
      if (!abort.signal.aborted) setAnswer({ of: id, found });
    };
    fetch(`https://api.judge.me/reviews/reviews_for_widget?url=${shop}&shop_domain=${shop}&platform=shopify&page=1&per_page=${MOST_REVIEWS}&product_id=${id}`, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Reviews ${response.status}`);
        const json = (await response.json()) as { html?: string; total_count?: number };
        const reviews = reviewsFrom(json.html ?? "");
        settle({ status: "ready", total: Math.max(reviews.length, Number(json.total_count) || 0), reviews });
      })
      .catch(() => settle({ status: "failed", total: 0, reviews: [] }));
    return () => abort.abort();
  }, [id]);
  return answer?.of === id ? answer.found : LOADING;
}
