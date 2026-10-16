import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import fs from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import { Image } from "react-native";
import { renderTile } from "@/test/renderTile";

/**
 * Every tile draws with every Live Layer field unset (decided 2026-10-16, Head of Engineering: "DEFAULTS
 * should be settled inside tile"). A tile dropped in the dashboard is wired with `useLLGroup(path)` and no
 * screen defaults, so until a PM publishes a field the tile has only its own default for it. Each tile's
 * fixtures are rendered with the fields of its `meta.json` taken out (the screen's data and callbacks
 * stay): it must not crash, and no words a shopper sees or hears may read "undefined", "NaN" or
 * "[object Object]".
 */

// The stand-ins the tiles' own tests use for native modules.
jest.mock("react-native-gesture-handler/lib/commonjs/RNGestureHandlerModule", () =>
  jest.requireActual("react-native-gesture-handler/lib/commonjs/mocks/mocks"),
);
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: () => undefined };
});
jest.mock("react-native-webview", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { __esModule: true, default: View, WebView: View };
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => "USD",
}));

// Jest's own Image measures nothing: every photo measured as 800×200, as StoreHeader01's test does.
beforeEach(() => {
  jest.spyOn(Image, "getSize").mockImplementation((_uri, onSize) => {
    onSize?.(800, 200);
    return Promise.resolve({ width: 800, height: 200 });
  });
});

const MODULES = path.join(__dirname, "../components/modules");

/** The props a tile's `meta.json` makes Live Layer fields. */
function fieldPropsOf(tile: string): Set<string> {
  const meta = JSON.parse(fs.readFileSync(path.join(MODULES, tile, "meta.json"), "utf8")) as {
    liveLayer?: Record<string, Partial<Record<"basic" | "settings" | "style", { prop: string }[]>>>;
  };
  const props = new Set<string>();
  for (const section of Object.values(meta.liveLayer ?? {})) {
    for (const group of ["basic", "settings", "style"] as const) for (const field of section[group] ?? []) props.add(field.prop);
  }
  return props;
}

/** Every string a shopper sees (text) or hears (a screen-reader name) in the rendered tree. */
function wordsIn(node: unknown, words: string[] = []): string[] {
  if (node == null) return words;
  if (typeof node === "string") {
    words.push(node);
    return words;
  }
  if (Array.isArray(node)) {
    for (const child of node) wordsIn(child, words);
    return words;
  }
  if (typeof node === "object") {
    const { props, children } = node as { props?: Record<string, unknown>; children?: unknown };
    if (typeof props?.accessibilityLabel === "string") words.push(props.accessibilityLabel);
    wordsIn(children, words);
  }
  return words;
}

const BROKEN_WORDS = /undefined|NaN|\[object Object\]/;

const tiles = fs
  .readdirSync(MODULES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(MODULES, entry.name, "fixtures.ts")))
  .map((entry) => entry.name);

describe.each(tiles)("%s, every Live Layer field unset", (tile) => {
  const fields = fieldPropsOf(tile);
  const Tile = (require(`../components/modules/${tile}`) as { default: ComponentType<Record<string, unknown>> }).default;
  const { fixtures } = require(`../components/modules/${tile}/fixtures`) as { fixtures: Record<string, Record<string, unknown>> };
  // Fixtures that differ only in fields are the same tile once the fields are out: render each once.
  const cases = new Map<string, [name: string, props: Record<string, unknown>]>();
  for (const [name, props] of Object.entries(fixtures)) {
    const withoutFields = Object.fromEntries(Object.entries(props ?? {}).filter(([key]) => !fields.has(key)));
    const key = JSON.stringify(withoutFields);
    if (!cases.has(key)) cases.set(key, [name, withoutFields]);
  }

  test.each([...cases.values()])(
    "as in its %s fixture: draws without broken words",
    async (_name: string, props: Record<string, unknown>) => {
      await renderTile(<Tile {...props} />);
      expect(wordsIn(screen.toJSON()).filter((words) => BROKEN_WORDS.test(words))).toEqual([]);
    },
  );
});
