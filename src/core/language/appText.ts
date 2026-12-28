import ar from "./appText/ar.json";
import fr from "./appText/fr.json";
import { currentLanguage } from "./languages";

/**
 * The words written in the app's code, in the app's language. The code writes English; each table maps an English
 * phrase to its own, and a phrase a table lacks stays English. Words a PM sets come from the Live Layer instead.
 * Read at render: a language switch remounts the screens.
 */
const TABLES: Record<string, Record<string, string>> = { FR: fr, AR: ar };

const table = () => TABLES[currentLanguage().code];

export const tr = (english: string): string => table()?.[english] ?? english;

/** Every string inside (a screen's default words) in the app's language; anything else as it is. */
export function trDeep<T>(value: T): T {
  const words = table();
  if (!words) return value;
  const walk = (node: unknown): unknown => {
    if (typeof node === "string") return words[node] ?? node;
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object" && Object.getPrototypeOf(node) === Object.prototype) {
      return Object.fromEntries(Object.entries(node).map(([key, entry]) => [key, walk(entry)]));
    }
    return node;
  };
  return walk(value) as T;
}
