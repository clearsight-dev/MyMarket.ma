import type { Dual, Mode } from "./themeConstants";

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
 * A token path (`"colors.primary"`) resolves to its value for the mode; anything else
 * (`"#3DBEA0"`, `"rgba(…)"`, `undefined`) passes through. The first segment decides:
 * a path into a group the theme has answers `undefined` for a missing slot, so a
 * `?? fallback` at the call site still works.
 */
export function lookupThemeValue(tokens: unknown, input: unknown, mode: Mode): unknown {
  if (typeof input !== "string" || !isObject(tokens) || input.includes("#")) return input;
  const [group, ...rest] = input.split(".");
  if (!hasOwn(tokens, group)) return input;
  let node: unknown = tokens[group];
  for (const key of rest) {
    if (!isObject(node) || !hasOwn(node, key)) return undefined;
    node = node[key];
  }
  return pickMode(node, mode);
}

/** The token tree with every colour collapsed to the active mode. */
export function resolveTokens<T>(tokens: T, mode: Mode): T {
  if (!isObject(tokens) || !isObject(tokens.colors)) return tokens;
  const colors: Record<string, unknown> = {};
  for (const [name, slot] of Object.entries(tokens.colors)) colors[name] = pickMode(slot, mode);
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
