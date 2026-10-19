import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, waitFor } from "@testing-library/react-native";
import { LiveLayerProvider } from "../LiveLayerProvider";
import { THEME } from "./themeConstants";
import { ThemeProvider, useTheme } from ".";

// The theme a store's app draws with: the base's neutral THEME (monochrome ink), its Live Layer's Theme
// Colours (`app.theme.colors`) over it, and the Theme panel's primary and accent (`brand.colors`) on top
// (2026-10-19, ENG-928). The Live Layer is answered here by a stand-in for `fetch`.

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

function ReadsTheColours() {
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
  test("with nothing published, the base's own: monochrome ink", async () => {
    await renderApp();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(colors.primary).toBe("#111111");
    expect(colors.accent).toBe(colors.primary);
    expect(colors.onPrimary).toBe("#FFFFFF");
    expect(colors.background).toBe("#FFFFFF");
    expect(colors.text).toBe(THEME.colors.text.light);
  });

  test("a store's Theme Colours lay over it, and the Theme panel's primary and accent win", async () => {
    published = {
      app: { theme: { colors: { surface: "#F4EFEA", text: "#1C1714", primary: "#000000" } } },
      brand: { colors: { primary: "#6C5444", accent: "#A94D62" } },
    };
    await renderApp();
    await waitFor(() => expect(colors.primary).toBe("#6C5444"));
    expect(colors.accent).toBe("#A94D62");
    expect(colors.surface).toBe("#F4EFEA");
    expect(colors.text).toBe("#1C1714");
    // A slot nothing published keeps the base's.
    expect(colors.border).toBe(THEME.colors.border.light);
  });

  test("a published slot that isn't a colour keeps the base's: a token, a number, words", async () => {
    published = {
      app: { theme: { colors: { surface: "colors.primary", border: 12, muted: "grey-ish", text: { light: "#222222", dark: "nope" } } } },
      brand: { colors: { primary: "colors.accent", accent: "rgba(169,77,98,0.9)" } },
    };
    await renderApp();
    await waitFor(() => expect(colors.accent).toBe("rgba(169,77,98,0.9)"));
    expect(colors.surface).toBe(THEME.colors.surface.light);
    expect(colors.border).toBe(THEME.colors.border.light);
    expect(colors.muted).toBe(THEME.colors.muted.light);
    expect(colors.text).toBe("#222222");
    expect(colors.primary).toBe(THEME.colors.primary.light);
  });
});
