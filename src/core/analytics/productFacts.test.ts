import { afterEach, expect, jest, test } from "@jest/globals";
import { productFacts } from "./productFacts";

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});
const answering = (answer: () => Promise<unknown>) => {
  const asked = jest.fn(async () => ({ json: answer }) as Response);
  global.fetch = asked as unknown as typeof fetch;
  return asked;
};

test("a product is asked for once", async () => {
  const asked = answering(async () => ({ data: { product: { vendor: "Bimbo", productType: "" } } }));
  expect(await productFacts("p1")).toEqual({ brand: "Bimbo", productType: null });
  expect(await productFacts("p1")).toEqual({ brand: "Bimbo", productType: null });
  expect(asked).toHaveBeenCalledTimes(1);
});

test("without an answer both are empty, and the next event asks again", async () => {
  answering(async () => ({ errors: [] }));
  expect(await productFacts("p2")).toEqual({ brand: null, productType: null });
  answering(async () => ({ data: { product: { vendor: "Ace", productType: "Javel" } } }));
  expect(await productFacts("p2")).toEqual({ brand: "Ace", productType: "Javel" });
  expect(await productFacts(null)).toEqual({ brand: null, productType: null });
});
