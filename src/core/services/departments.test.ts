import { describe, expect, test } from "@jest/globals";
import { besideInMenu, categoriesBeside, departmentsOf, menuOf } from "./departments";

const to = (handle: string) => ({ type: "collection", handle });
const page = {
  tile1: { title: "Shop All" },
  tile10: { title: "Bio", link: to("bio") },
  tile2: { title: "Fresh", items: [{ title: "All fresh", link: to("fresh") }, { title: "Fruit", link: to("fruit") }, { title: "A page", link: { type: "url", url: "https://example.com" } }] },
  tile3: { hide: true, title: "Hidden", link: to("hidden") },
  tile4: null,
};

describe("the collections beside a product list", () => {
  test("the departments, in the dashboard's order, without the page's header and the hidden ones", () => {
    expect(departmentsOf(page).map(({ title, handle }) => [title, handle])).toEqual([["Fresh", "fresh"], ["Bio", "bio"]]);
    expect(departmentsOf(undefined)).toEqual([]);
  });

  test("a collection's own department, or every department when it is in none", () => {
    const departments = departmentsOf(page);
    expect(categoriesBeside(departments, "fruit").map((item) => item.handle)).toEqual(["fresh", "fruit"]);
    expect(categoriesBeside(departments, "a-brand").map((item) => item.handle)).toEqual(["fresh", "bio"]);
  });

  test("by the store's menu, as the old app: the neighbours, a heading's own collections, or the top level", () => {
    const at = (title: string, handle: string, items: object[] = []) => ({ title, url: `https://www.example.com/collections/${handle}`, items });
    const menu = menuOf([
      at("Promos", "promo"),
      at("News", "all?sort_by=created-descending"),
      at("Food", "food", [at("Dairy", "dairy", [at("Milk", "milk"), at("Cheese", "cheese")]), at("Drinks", "drinks")]),
    ]);
    const beside = (handle: string) => {
      const { categories, handle: shown } = besideInMenu(menu, handle);
      return [shown, ...categories.map((item) => item.handle)];
    };
    expect(beside("drinks")).toEqual(["drinks", "dairy", "drinks"]);
    expect(beside("cheese")).toEqual(["cheese", "milk", "cheese"]);
    expect(beside("food")).toEqual(["dairy", "dairy", "drinks"]);
    expect(beside("promo")).toEqual(["promo", "promo", "food"]);
    expect(beside("a-brand")).toEqual(["a-brand", "promo", "food"]);
  });
});
