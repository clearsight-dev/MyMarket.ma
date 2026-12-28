import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import fs from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import { Image, View } from "react-native";
import { renderTile } from "@/test/renderTile";

/**
 * A tile's layouts (docs/ARCHITECTURE.md §6.2 rule 16, decided 2026-10-20, Head of Engineering): each a
 * design, the values the dashboard writes into the tile when the PM picks it. Two things only a render
 * can tell, for every tile with layouts, on each of its fixtures:
 * - the first layout is the tile's own defaults: a tile given the first layout's values draws exactly as
 *   one given none of them, so a drop with nothing set looks like the first layout's picture (check:tiles
 *   compares what it can read from the code; a default the code works out, such as a colour that follows
 *   the layout, only shows in the drawing);
 * - every layout draws: no crash, and no words reading "undefined", "NaN" or "[object Object]".
 */

// The stand-ins the tiles' own tests use for native modules.
jest.mock("react-native-gesture-handler/lib/commonjs/RNGestureHandlerModule", () =>
  jest.requireActual("react-native-gesture-handler/lib/commonjs/mocks/mocks"),
);
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: () => undefined };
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

interface Layout {
  id: string;
  values: Record<string, unknown>;
}

const layoutsOf = (tile: string): Layout[] =>
  (JSON.parse(fs.readFileSync(path.join(MODULES, tile, "meta.json"), "utf8")) as { layouts?: Layout[] }).layouts ?? [];

/**
 * What a tile drew in its frame, as plain data: what is on screen and its styles. Without the handlers
 * (new on every render) and a list's `extraData`, which only tells the list when to draw again (a
 * typography left unset is not in it, one set to {} is, and both draw the same).
 */
function drawingIn(frame: string): unknown {
  const find = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(find).find((found) => found !== undefined);
    if (!node || typeof node !== "object") return undefined;
    const { props, children } = node as { props?: Record<string, unknown>; children?: unknown };
    return props?.testID === frame ? children : find(children);
  };
  return JSON.parse(JSON.stringify(find(screen.toJSON()) ?? null, (key, value: unknown) => (key === "extraData" ? undefined : value))) as unknown;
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
  .filter((entry) => entry.isDirectory() && layoutsOf(entry.name).length > 0)
  .map((entry) => entry.name);

test("the tiles with layouts are found", () => {
  expect(tiles.length).toBeGreaterThan(0);
});

describe.each(tiles)("%s's layouts", (tile) => {
  const layouts = layoutsOf(tile);
  const [first] = layouts;
  const setByLayouts = new Set(["layout", ...Object.keys(first.values)]);
  const Tile = (require(`../components/modules/${tile}`) as { default: ComponentType<Record<string, unknown>> }).default;
  const { fixtures } = require(`../components/modules/${tile}/fixtures`) as { fixtures: Record<string, Record<string, unknown>> };
  // Fixtures that differ only in what the layouts set are the same tile without it: render each once.
  const cases = new Map<string, [name: string, props: Record<string, unknown>]>();
  for (const [name, props] of Object.entries(fixtures)) {
    const withoutLayouts = Object.fromEntries(Object.entries(props ?? {}).filter(([key]) => !setByLayouts.has(key)));
    const key = JSON.stringify(withoutLayouts);
    if (!cases.has(key)) cases.set(key, [name, withoutLayouts]);
  }

  // One render each: the tile with nothing set, then with each layout, side by side in frames of their own.
  test.each([...cases.values()])("as in its %s fixture: the first layout draws as nothing set, and every layout draws", async (_name, props) => {
    await renderTile(
      <>
        <View testID="nothing-set">
          <Tile {...props} />
        </View>
        {layouts.map((layout) => (
          <View key={layout.id} testID={`layout-${layout.id}`}>
            <Tile {...props} {...layout.values} layout={layout.id} />
          </View>
        ))}
      </>,
    );
    expect(drawingIn(`layout-${first.id}`)).toEqual(drawingIn("nothing-set"));
    expect(wordsIn(screen.toJSON()).filter((words) => BROKEN_WORDS.test(words))).toEqual([]);
  });
});
