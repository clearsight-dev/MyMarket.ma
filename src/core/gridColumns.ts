import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useSyncExternalStore } from "react";

/** Products per row on a grid with the layout switch. */
export type GridColumns = "1" | "2" | "3";

/**
 * The shopper's products per row, kept on the phone across launches (decided 2026-10-08 for the
 * listing redesign: one choice for every grid that has the switch, the collections and search). The
 * same `prefs.*` form as Dynamic Font Size's key.
 */
export const GRID_COLUMNS_KEY = "prefs.productGridColumns";

const isGridColumns = (value: unknown): value is GridColumns => value === "1" || value === "2" || value === "3";

let chosen: GridColumns | null = null;
const listeners = new Set<() => void>();
const tellListeners = () => listeners.forEach((listener) => listener());

let reading: Promise<void> | null = null;
/** Reads the saved choice once per launch; a choice made before it arrives wins. */
function readSavedChoice() {
  if (!reading) {
    reading = AsyncStorage.getItem(GRID_COLUMNS_KEY)
      .then((saved) => {
        if (chosen === null && isGridColumns(saved)) {
          chosen = saved;
          tellListeners();
        }
      })
      .catch(() => undefined);
  }
  return reading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void readSavedChoice();
  return () => {
    listeners.delete(listener);
  };
}

const currentChoice = () => chosen;

/** For tests: forget the choice, as a fresh install would. */
export function forgetGridColumns() {
  chosen = null;
  reading = null;
}

/**
 * Products per row and the switch's handler: the shopper's choice once they've made one, else the
 * grid tile's own `columns` field (`fallback`). Every grid using it changes together.
 */
export function useGridColumns(fallback: unknown): { columns: GridColumns; setColumns: (columns: GridColumns) => void } {
  const choice = useSyncExternalStore(subscribe, currentChoice, currentChoice);
  const setColumns = useCallback((next: GridColumns) => {
    if (!isGridColumns(next) || next === chosen) return;
    chosen = next;
    tellListeners();
    AsyncStorage.setItem(GRID_COLUMNS_KEY, next).catch(() => undefined);
  }, []);
  return { columns: choice ?? (isGridColumns(fallback) ? fallback : "2"), setColumns };
}
