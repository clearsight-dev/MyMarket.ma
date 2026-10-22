import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, waitFor } from "@testing-library/react-native";
import { LiveLayerProvider } from "../LiveLayerProvider";
import { COLOUR_NAMES, THEME } from "./themeConstants";
import { ThemeProvider, useTheme } from ".";

// The theme a store's app draws with: the base's six colours (monochrome ink), its Live Layer's theme
// colours (`app.theme.colors`, which the dashboard's Theme UI writes) over them, and the Theme panel's primary and accent (`brand.colors`) on top
// (2026-10-19, ENG-928; six colours since 2026-10-22). The Live Layer is answered here by a stand-in for
// `fetch`.

let published: Record<string, unknown> = {};

const fetchMock = jest.fn(async (url: string) => {
  const body = url.includes("/manifest.json")
    ? { generatedAt: "2026-10-19T00:00:00Z", layers: { "": { version: 1, blobKey: "files/base.json", updatedAt: "2026-10-19T00:00:00Z" } } }
    : { config: published };
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
});

beforeEach(async () => {
  published = {};
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  await AsyncStorage.clear();
});

let colors: Record<string, string> = {};
let getThemeValue: ReturnType<typeof useTheme>["getThemeValue"] = () => "";

function ReadsTheColours() {
  ({ getThemeValue } = useTheme());
  colors = useTheme().theme.colors;
  return null;
}

async function renderApp() {
  await render(
    <LiveLayerProvider endpoint="https://live-layer.example.com" appId="app-1" env="prod" pollIntervalMs={0}>
      <ThemeProvider>
        <ReadsTheColours />
      </ThemeProvider>
    </LiveLayerProvider>,
  );
}

describe("the theme", () => {
  test("has six colours: primary, accent, background, and the colour drawn on each", () => {
    expect(Object.keys(THEME.colors)).toEqual([...COLOUR_NAMES]);
    expect(COLOUR_NAMES).toEqual(["primary", "accent", "background", "onPrimary", "onAccent", "onBackground"]);
  });

  test("with nothing published, the base's own: monochrome ink", async () => {
    await renderApp();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(colors).toEqual({
      primary: "#111111",
      accent: "#111111",
      background: "#FFFFFF",
      onPrimary: "#FFFFFF",
      onAccent: "#FFFFFF",
      onBackground: "#111111",
    });
  });

  test("a store's theme colours (app.theme.colors) lay over it, and the Theme panel's primary and accent win", async () => {
    published = {
      app: { theme: { colors: { background: "#FAF7F2", onBackground: "#1C1714", onAccent: "#FFF8E1", primary: "#000000" } } },
      brand: { colors: { primary: "#6C5444", accent: "#A94D62" } },
    };
    await renderApp();
    await waitFor(() => expect(colors.primary).toBe("#6C5444"));
    expect(colors.accent).toBe("#A94D62");
    expect(colors.background).toBe("#FAF7F2");
    expect(colors.onBackground).toBe("#1C1714");
    expect(colors.onAccent).toBe("#FFF8E1");
    // A colour nothing published keeps the base's.
    expect(colors.onPrimary).toBe(THEME.colors.onPrimary.light);
  });

  test("a published colour of any other name is left out: the theme stays six (the 21 names dropped on 2026-10-22, and text, renamed)", async () => {
    published = {
      app: { theme: { colors: { text: "#1C1714", muted: "#777472", border: "#E4E3E3", onPrimary: "#FFFFFE" } } },
      brand: { colors: { surface: "#F4EFEA", accent: "#A94D62" } },
    };
    await renderApp();
    await waitFor(() => expect(colors.accent).toBe("#A94D62"));
    expect(Object.keys(colors).sort()).toEqual([...COLOUR_NAMES].sort());
    expect(colors.onPrimary).toBe("#FFFFFE");
    // `text` is now `onBackground`, but a publish under the old name isn't read as it.
    expect(colors.onBackground).toBe(THEME.colors.onBackground.light);
  });

  test("a published colour that isn't a colour keeps the base's: a name, a number, words", async () => {
    published = {
      app: { theme: { colors: { background: "colors.primary", onPrimary: 12, onAccent: "white-ish", onBackground: { light: "#222222", dark: "nope" } } } },
      brand: { colors: { primary: "colors.accent", accent: "rgba(169,77,98,0.9)" } },
    };
    await renderApp();
    await waitFor(() => expect(colors.accent).toBe("rgba(169,77,98,0.9)"));
    expect(colors.background).toBe(THEME.colors.background.light);
    expect(colors.onPrimary).toBe(THEME.colors.onPrimary.light);
    expect(colors.onAccent).toBe(THEME.colors.onAccent.light);
    expect(colors.onBackground).toBe("#222222");
    expect(colors.primary).toBe(THEME.colors.primary.light);
  });
});

describe("getThemeValue(value, fallback): the colour a tile draws", () => {
  test("one of the six names draws the theme's colour, the store's where it published one", async () => {
    published = { brand: { colors: { primary: "#6C5444", accent: "#A94D62" } }, app: { theme: { colors: { onAccent: "#FFF8E1" } } } };
    await renderApp();
    await waitFor(() => expect(colors.primary).toBe("#6C5444"));
    expect(getThemeValue("colors.primary")).toBe("#6C5444");
    expect(getThemeValue("colors.accent", "#000000")).toBe("#A94D62");
    expect(getThemeValue("colors.onAccent")).toBe("#FFF8E1");
    expect(getThemeValue("colors.background")).toBe("#FFFFFF");
    expect(getThemeValue("colors.onPrimary")).toBe("#FFFFFF");
    expect(getThemeValue("colors.onBackground")).toBe("#111111");
  });

  test("a colour written out draws as it is: a hex of 3, 4, 6 or 8 digits, rgb(), rgba(), transparent", async () => {
    await renderApp();
    for (const colour of ["#E2E2E2", "#e2e2e2", "#FFF", "#FFF8", "#11111180", "rgb(17, 17, 17)", "rgba(0,0,0,0.2)", "transparent"]) {
      expect(getThemeValue(colour, "#000000")).toBe(colour);
    }
    expect(getThemeValue("  #E2E2E2 ", "#000000")).toBe("#E2E2E2");
  });

  test("unset, the tile's own default draws: a hex, or one of the six names", async () => {
    published = { app: { theme: { colors: { onBackground: "#1C1714" } } } };
    await renderApp();
    await waitFor(() => expect(colors.onBackground).toBe("#1C1714"));
    expect(getThemeValue(undefined, "#E2E2E2")).toBe("#E2E2E2");
    expect(getThemeValue(null, "colors.onBackground")).toBe("#1C1714");
    expect(getThemeValue("", "#707070")).toBe("#707070");
    expect(getThemeValue("   ", "#707070")).toBe("#707070");
  });

  test("a bad publish draws the tile's own default: a name the theme doesn't have, words, a number, an object", async () => {
    await renderApp();
    for (const bad of ["colors.notAColour", "colors.", "colors.primary.light", "primary", "grey-ish", "#12", "#GGGGGG", "rgba(0,0,0", 42, { light: "#FF0000" }, ["#FF0000"]]) {
      expect(getThemeValue(bad, "#E2E2E2")).toBe("#E2E2E2");
    }
  });

  test("with no default, or a default that is no colour, nothing draws (undefined): a fill a PM didn't set", async () => {
    await renderApp();
    expect(getThemeValue(undefined)).toBeUndefined();
    expect(getThemeValue("grey-ish")).toBeUndefined();
    expect(getThemeValue(undefined, "colors.notAColour")).toBeUndefined();
    expect(getThemeValue("grey-ish", "words")).toBeUndefined();
  });

  // TEMPORARY, while the tiles move to the six colours (oldColourNames.ts, docs/six-colours-recipe.md):
  // a tile not yet converted still draws as before. The batch that deletes oldColourNames.ts changes this
  // test to its final rule: an old name is no colour, so `getThemeValue("colors.muted", "#123456")` is
  // "#123456" and `getThemeValue("colors.text")` is undefined.
  test("while the tiles move over, an old name draws the base's colour, and `text` the theme's onBackground", async () => {
    published = { app: { theme: { colors: { onBackground: "#1C1714" } } } };
    await renderApp();
    await waitFor(() => expect(colors.onBackground).toBe("#1C1714"));
    expect(getThemeValue("colors.muted", "#123456")).toBe("#707070");
    expect(getThemeValue("colors.border")).toBe("#E2E2E2");
    expect(getThemeValue("colors.scrim")).toBe("rgba(17,17,17,0.45)");
    expect(getThemeValue("colors.text")).toBe("#1C1714");
    // Nothing else of the object it is kept in counts as a name.
    expect(getThemeValue("colors.constructor", "#123456")).toBe("#123456");
    expect(getThemeValue("colors.toString", "#123456")).toBe("#123456");
  });

  test("a colour of another name given to the ThemeProvider is left out too: the theme stays six", async () => {
    let previewColours: Record<string, string> = {};
    function ReadsPreviewColours() {
      previewColours = useTheme().theme.colors;
      return null;
    }
    await render(
      <LiveLayerProvider endpoint="https://live-layer.example.com" appId="app-1" env="prod" pollIntervalMs={0}>
        <ThemeProvider overrides={{ colors: { muted: "#777472", accent: "#A94D62" } }}>
          <ReadsPreviewColours />
        </ThemeProvider>
      </LiveLayerProvider>,
    );
    expect(previewColours.accent).toBe("#A94D62");
    expect(Object.keys(previewColours).sort()).toEqual([...COLOUR_NAMES].sort());
  });
});
