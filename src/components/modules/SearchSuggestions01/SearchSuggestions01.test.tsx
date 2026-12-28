import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SearchSuggestions01 from "./index";

jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image };
});

describe("SearchSuggestions01", () => {
  test("lists searches, categories and products with their brand and price, then the words typed", async () => {
    await renderTile(<SearchSuggestions01 {...fixtures.full} />);
    for (const words of ["Suggestions", "oat milk", "Milk & dairy drinks", "Products", "Dairy Co", "Whole Milk 1l", "Search for “milk”"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
    expect(screen.getAllByText("incl. VAT")).toHaveLength(2);
    expect(screen.getByText(/40\.00/)).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("each row reports what it opens", async () => {
    const onPickTerm = jest.fn();
    const onOpenCollection = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchSuggestions01 {...fixtures.full} onPickTerm={onPickTerm} onOpenCollection={onOpenCollection} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "oat milk" }));
    await user.press(screen.getByRole("link", { name: "Milk & dairy drinks" }));
    await user.press(screen.getByRole("link", { name: /^Whole Milk 1l/ }));
    await user.press(screen.getByRole("button", { name: "Search for “milk”" }));
    expect(onPickTerm.mock.calls).toEqual([["oat milk"], ["milk"]]);
    expect(onOpenCollection).toHaveBeenCalledWith("dairy");
    expect(onOpenProduct).toHaveBeenCalledWith("whole-milk");
  });

  test("the store's pages, under their own heading, open; hidden by the PM, or with no way to open them, they aren't drawn", async () => {
    const onOpenPage = jest.fn();
    await renderTile(<SearchSuggestions01 {...fixtures.full} onOpenPage={onOpenPage} />);
    expect(screen.getByRole("header", { name: "Pages" })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("link", { name: "Delivery conditions" }));
    expect(onOpenPage).toHaveBeenCalledWith("https://shop.example.com/pages/delivery");
    await renderTile(<SearchSuggestions01 {...fixtures.full} onOpenPage={onOpenPage} showPages={false} />);
    expect(screen.queryByText("Delivery conditions")).not.toBeOnTheScreen();
    await renderTile(<SearchSuggestions01 {...fixtures.full} />);
    expect(screen.queryByText("Delivery conditions")).not.toBeOnTheScreen();
  });

  test("a category searches for its name when the PM chose that", async () => {
    const onPickTerm = jest.fn();
    const onOpenCollection = jest.fn();
    await renderTile(<SearchSuggestions01 {...fixtures.full} categoryTap="search" onPickTerm={onPickTerm} onOpenCollection={onOpenCollection} />);
    await userEvent.press(screen.getByRole("link", { name: "Milk & dairy drinks" }));
    expect(onPickTerm).toHaveBeenCalledWith("Milk & dairy drinks");
    expect(onOpenCollection).not.toHaveBeenCalled();
  });

  test("nothing suggested: only the row for the words typed; nothing typed, or hidden: nothing", async () => {
    await renderTile(<SearchSuggestions01 {...fixtures.onlyTyped} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Search for “zzz”" })).toBeOnTheScreen();
    await renderTile(<SearchSuggestions01 {...fixtures.full} term=" " />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<SearchSuggestions01 {...fixtures.full} hide />);
    expect(drawnByTile()).toHaveLength(0);
  });
});
