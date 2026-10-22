import { OLD_COLOUR_NAMES } from "./oldColourNames";
import { COLOUR_NAMES, type ColourName, type Dual, type Mode } from "./themeConstants";

/** A partial token tree published through the Live Layer (brand theme). */
export interface ThemeOverrides {
  colors?: Record<string, string | Partial<Dual>>;
  typography?: Record<string, Record<string, string | number | null>>;
  [group: string]: unknown;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasOwn = (target: object, key: string) => Object.prototype.hasOwnProperty.call(target, key);

// Overrides are PM-edited JSON from a CDN.
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function merge<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base;
  // A non-object leaf replaces what it lands on, e.g. a `{light, dark}` slot becoming one hex.
  if (!isObject(patch) || !isObject(base)) return patch as T;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (UNSAFE_KEYS.has(key)) continue;
    // `null` deletes the key it lands on; nothing in the token tree is legitimately null.
    if (value === null) delete out[key];
    else out[key] = merge(out[key], value);
  }
  return out as T;
}

/** Leaf-by-leaf merge. The root is guarded so a malformed payload can never replace the theme. */
export function applyThemeOverrides<T>(base: T, overrides: unknown): T {
  return isObject(overrides) ? merge(base, overrides) : base;
}

function pickMode(value: unknown, mode: Mode): unknown {
  if (!isObject(value) || !("light" in value || "dark" in value)) return value;
  const slot = value as Partial<Dual>;
  return slot[mode] ?? slot.light ?? slot.dark;
}

/**
 * A colour written out: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb(…)`, `rgba(…)` or `transparent`.
 * What a colour value may hold besides one of the six names (docs/ARCHITECTURE.md §7.3.1).
 */
export const WRITTEN_COLOUR = /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d\s.,%]+\)|transparent)$/i;

const isColourName = (name: string): name is ColourName => (COLOUR_NAMES as readonly string[]).includes(name);

/**
 * The colour a value draws, or undefined when it is none: one of the six names (`"colors.primary"`) is
 * the theme's colour; a colour written out is itself; anything else (unset, blank, words, a name the
 * theme doesn't have) is no colour. `colors` holds the six, for the active mode.
 */
function colourOf(colors: Record<ColourName, string>, value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (WRITTEN_COLOUR.test(trimmed)) return trimmed;
  if (!trimmed.startsWith("colors.")) return undefined;
  const name = trimmed.slice("colors.".length);
  if (isColourName(name)) return colors[name];
  // TEMPORARY, until the last tile is converted (oldColourNames.ts says how it goes).
  return hasOwn(OLD_COLOUR_NAMES, name) ? colourOf(colors, OLD_COLOUR_NAMES[name]) : undefined;
}

/**
 * What `getThemeValue(value, fallback)` draws: the value's colour, else the fallback's (a tile's own
 * default, given the same way: one of the six names or a colour written out), else undefined, which
 * draws nothing there. A published value that is no colour, an old name like `"colors.muted"` among
 * them, draws the tile's default.
 */
export function resolveColour(colors: Record<ColourName, string>, value: unknown, fallback?: string): string | undefined {
  return colourOf(colors, value) ?? colourOf(colors, fallback);
}

/** The token tree with its six colours collapsed to the active mode; a colour of any other name is left out. */
export function resolveTokens<T>(tokens: T, mode: Mode): T {
  if (!isObject(tokens) || !isObject(tokens.colors)) return tokens;
  const colors: Record<string, unknown> = {};
  for (const name of COLOUR_NAMES) colors[name] = pickMode(tokens.colors[name], mode);
  return { ...tokens, colors } as T;
}

/** `#rgb` / `#rrggbb` at an opacity; anything else is returned untouched. */
export function withAlpha(color: string | undefined, opacity: number): string | undefined {
  if (typeof color !== "string" || color[0] !== "#") return color;
  const hex =
    color.length === 4
      ? color
          .slice(1)
          .split("")
          .map((hexDigit) => hexDigit + hexDigit)
          .join("")
      : color.slice(1);
  if (hex.length !== 6) return color;
  const alpha = Math.round(Math.max(0, Math.min(1, opacity)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${hex}${alpha}`;
}
