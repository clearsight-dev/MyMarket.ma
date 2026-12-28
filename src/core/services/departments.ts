import { useEffect, useMemo, useState } from "react";
import { SHOPIFY } from "@/config";
import { currentLanguage } from "@/core/language/languages";
import { useLL } from "@/core/providers";

/** One collection beside the product list. */
export interface Category {
  handle: string;
  title: string;
}

interface Department {
  title: string;
  /** What the department itself opens: its own link, else the first collection under it. */
  handle: string;
  items: Category[];
}

const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function collectionOf(link: unknown): string {
  const target = link as { type?: unknown; handle?: unknown } | null | undefined;
  return target?.type === "collection" ? wordsOf(target.handle) : "";
}

/** The Shop page's departments, as the dashboard has them (`collectionsList`), in its order. */
export function departmentsOf(page: unknown): Department[] {
  if (!page || typeof page !== "object") return [];
  return Object.entries(page as Record<string, Record<string, unknown> | null>)
    .map(([tile, values]) => ({ order: Number(/^tile(\d+)$/.exec(tile)?.[1]), values }))
    .filter(({ order, values }) => order >= 2 && values && values.hide !== true)
    .sort((a, b) => a.order - b.order)
    .flatMap(({ values }) => {
      const title = wordsOf(values?.title);
      const items = (Array.isArray(values?.items) ? (values.items as Record<string, unknown>[]) : [])
        .map((item) => ({ handle: collectionOf(item?.link), title: wordsOf(item?.title) }))
        .filter((item) => item.handle && item.title);
      const handle = collectionOf(values?.link) || (items[0]?.handle ?? "");
      return title && handle ? [{ title, handle, items }] : [];
    });
}

/**
 * What stands beside a collection's products, as in the old app: the collections of its own department; for a
 * collection in none (a banner's, a brand's), every department.
 */
export function categoriesBeside(departments: Department[], handle: string | undefined): Category[] {
  const own = departments.find((department) => department.items.length > 1 && department.items.some((item) => item.handle === handle));
  return own ? own.items : departments.map(({ title, handle: opens }) => ({ title, handle: opens }));
}

/** A link of the store's main menu that opens a collection, with those under it. */
export interface MenuEntry extends Category {
  items: MenuEntry[];
}

type MenuAnswer = { title?: string; url?: string | null; items?: MenuAnswer[] };

/** The menu's collections, three levels deep. A link to "all products" or elsewhere has no handle. */
export function menuOf(items: MenuAnswer[] | undefined): MenuEntry[] {
  return (items ?? []).map((item) => {
    const handle = /\/collections\/([^?/#]+)/.exec(item.url ?? "")?.[1] ?? "";
    return { title: wordsOf(item.title), handle: handle === "all" ? "" : handle, items: menuOf(item.items) };
  });
}

/**
 * The old app's rule (its CategoryPLP plugin), on the store's main menu: a collection under a heading stands with the
 * others under that heading; a heading's own collection shows those under it, the first one open; any other
 * (a banner's, a brand's) stands beside the menu's top level.
 */
export function besideInMenu(menu: MenuEntry[], opened: string | undefined): { categories: Category[]; handle: string | undefined } {
  const listed = (items: MenuEntry[]) => items.filter((item) => item.handle && item.title).map(({ handle, title }) => ({ handle, title }));
  const second = menu.flatMap((entry) => entry.items);
  const heading = [...menu, ...second].find((entry) => entry.items.some((item) => item.handle === opened));
  if (opened && heading) return { categories: listed(heading.items), handle: opened };
  const under = listed([...menu, ...second].find((entry) => opened && entry.handle === opened)?.items ?? []);
  return under.length > 0 ? { categories: under, handle: under[0].handle } : { categories: listed(menu), handle: opened };
}

async function storefront<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const response = await fetch(`https://${SHOPIFY.storeDomain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": SHOPIFY.storefrontAccessToken },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Storefront ${response.status}`);
  const { data } = (await response.json()) as { data?: T };
  if (!data) throw new Error("Storefront: no data");
  return data;
}

const MENU = `query Menu($language: LanguageCode) @inContext(language: $language) {
  menu(handle: "main-menu") { items { title url items { title url items { title url } } } }
}`;

/** Kept for the app's life, per language. */
const menus: Record<string, MenuEntry[]> = {};

/**
 * The collections beside `opened`'s products, and the one to show. `loading` until the store's menu is here; without
 * one (no answer, or empty) they are the dashboard's Shop page departments.
 */
export function useCategoriesBeside(opened: string | undefined): { categories: Category[]; handle: string | undefined; loading: boolean } {
  const language = currentLanguage().code;
  const page = useLL<unknown>(["collectionsList"]);
  const [failed, setFailed] = useState(false);
  const [, setLoaded] = useState(0);
  const menu = menus[language];
  useEffect(() => {
    if (menus[language]) return;
    let left = false;
    storefront<{ menu?: { items?: MenuAnswer[] } | null }>(MENU, { language })
      .then((data) => {
        menus[language] = menuOf(data.menu?.items);
        if (!left) setLoaded((times) => times + 1);
      })
      .catch(() => {
        if (!left) setFailed(true);
      });
    return () => {
      left = true;
    };
  }, [language]);
  return useMemo(() => {
    if (menu?.length) return { ...besideInMenu(menu, opened), loading: false };
    if (!menu && !failed) return { categories: [], handle: opened, loading: true };
    return { categories: categoriesBeside(departmentsOf(page), opened), handle: opened, loading: false };
  }, [menu, failed, opened, page]);
}

/** What the store says of a collection. */
export interface CollectionFacts {
  imageUrl: string;
  description: string;
}

const NONE: Record<string, CollectionFacts> = {};
/** Kept for the app's life, per language: going back to a department asks nothing. */
const known: Record<string, Record<string, CollectionFacts>> = {};

async function askShopify(handles: string[], language: string): Promise<Record<string, CollectionFacts>> {
  const names = handles.map((_, index) => `$h${index}: String!`).join(", ");
  const fields = handles.map((_, index) => `c${index}: collection(handle: $h${index}) { ...Facts }`).join("\n");
  const query = `query Facts($language: LanguageCode, ${names}) @inContext(language: $language) {
${fields}
}
fragment Facts on Collection { description(truncateAt: 160) image { url(transform: { maxWidth: 200, maxHeight: 200 }) } }`;
  const data = await storefront<Record<string, { description?: string; image?: { url: string } | null } | null>>(query, {
    language,
    ...Object.fromEntries(handles.map((handle, index) => [`h${index}`, handle])),
  });
  return Object.fromEntries(
    handles.map((handle, index) => [handle, { imageUrl: data[`c${index}`]?.image?.url ?? "", description: data[`c${index}`]?.description?.trim() ?? "" }]),
  );
}

/** Each collection's picture and description. A failure leaves them out: the names and products still show. */
export function useCollectionFacts(handles: string[]): Record<string, CollectionFacts> {
  const language = currentLanguage().code;
  const [, setLoaded] = useState(0);
  const key = handles.join(",");
  useEffect(() => {
    const missing = [...new Set(key.split(","))].filter((handle) => handle && !known[language]?.[handle]);
    if (missing.length === 0) return;
    let left = false;
    askShopify(missing, language)
      .then((facts) => {
        known[language] = { ...known[language], ...facts };
        if (!left) setLoaded((times) => times + 1);
      })
      .catch(() => undefined);
    return () => {
      left = true;
    };
  }, [key, language]);
  return known[language] ?? NONE;
}
