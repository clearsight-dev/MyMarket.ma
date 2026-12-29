import { expect, test } from "@jest/globals";
import type { OrderLimitHit } from "@tiledev/sdk-shopify";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { showOrderLimit } from "./OrderLimitSheet";
import { ThemeProvider } from "./ThemeProvider";
import { ToastHost } from "./ToastProvider";

// The order limit's sheet (2026-12-29): the product and the limit, in the newest host.

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const InApp = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={METRICS}><ThemeProvider>{children}</ThemeProvider></SafeAreaProvider>
);
const money = (amount: string) => ({ amount, currencyCode: "MAD" });
const HIT: OrderLimitHit = {
  kind: "tag", max: 3, tag: "limite-3", inCart: 3, at: "add", requested: 1, variantId: "v1",
  product: { id: "p1", title: "Biscuits Digestive", handle: "biscuits" },
  image: { url: "https://cdn/p.jpg", altText: null, width: 1, height: 1 },
  price: money("13.95"), compareAtPrice: money("28.95"),
};
const open = (hit: OrderLimitHit, message = "Limited to 3 per order") => act(async () => showOrderLimit(hit, message));

test("the product, both prices and the limit; its button closes it", async () => {
  await render(<ToastHost />, { wrapper: InApp });
  expect(screen.queryByText("Limited to 3 per order")).not.toBeOnTheScreen();
  await open(HIT);
  expect(screen.getByText("Limited to 3 per order")).toBeOnTheScreen();
  expect(screen.getByText("Biscuits Digestive")).toBeOnTheScreen();
  expect(screen.getByText(/13[.,]95/)).toBeOnTheScreen();
  expect(screen.getByText(/28[.,]95/)).toBeOnTheScreen();
  expect(screen.getByText("\u200E-52%")).toBeOnTheScreen();
  expect(screen.queryByText(/Your cart has/)).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "OK" }));
  expect(screen.queryByText("Limited to 3 per order")).not.toBeOnTheScreen();
});

test("a price that isn't reduced shows no second price", async () => {
  await render(<ToastHost />, { wrapper: InApp });
  await open({ ...HIT, compareAtPrice: money("13.95") });
  expect(screen.getAllByText(/13[.,]95/)).toHaveLength(1);
  expect(screen.queryByText(/%/)).not.toBeOnTheScreen();
});

test("at checkout it says how many the cart has", async () => {
  await render(<ToastHost />, { wrapper: InApp });
  await open({ ...HIT, at: "checkout", inCart: 5, requested: 0 });
  expect(screen.getByText("Your cart has 5. Remove some to continue.")).toBeOnTheScreen();
});

test("with a page over the app, it opens once, in that page's host", async () => {
  await render(<><ToastHost /><ToastHost /></>, { wrapper: InApp });
  await open(HIT);
  expect(screen.getAllByText("Limited to 3 per order")).toHaveLength(1);
});
