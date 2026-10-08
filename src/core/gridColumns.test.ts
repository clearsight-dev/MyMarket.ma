import { beforeEach, describe, expect, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { forgetGridColumns, GRID_COLUMNS_KEY, useGridColumns } from "./gridColumns";

beforeEach(async () => {
  forgetGridColumns();
  await AsyncStorage.clear();
});

// Decided 2026-10-08 for the listing redesign: the shopper's products per row, one choice for every grid with
// the switch, kept on the phone across launches.
describe("products per row", () => {
  test("until the shopper chooses, the grid tile's own field; one the switch doesn't have is two", async () => {
    const { result: three } = await renderHook(() => useGridColumns("3"));
    expect(three.current.columns).toBe("3");
    const { result: bad } = await renderHook(() => useGridColumns("7"));
    expect(bad.current.columns).toBe("2");
    const { result: none } = await renderHook(() => useGridColumns(undefined));
    expect(none.current.columns).toBe("2");
  });

  test("a choice changes every grid at once, over each one's own field, and is kept on the phone", async () => {
    const { result: collection } = await renderHook(() => useGridColumns("2"));
    const { result: search } = await renderHook(() => useGridColumns("3"));
    await act(async () => collection.current.setColumns("1"));
    expect(collection.current.columns).toBe("1");
    expect(search.current.columns).toBe("1");
    expect(await AsyncStorage.getItem(GRID_COLUMNS_KEY)).toBe("1");
  });

  test("the choice saved on an earlier launch is the one the grids open with", async () => {
    await AsyncStorage.setItem(GRID_COLUMNS_KEY, "3");
    const { result } = await renderHook(() => useGridColumns("2"));
    await act(async () => undefined);
    expect(result.current.columns).toBe("3");
  });

  test("a saved value that isn't a layout is ignored", async () => {
    await AsyncStorage.setItem(GRID_COLUMNS_KEY, "many");
    const { result } = await renderHook(() => useGridColumns("2"));
    await act(async () => undefined);
    expect(result.current.columns).toBe("2");
  });
});
