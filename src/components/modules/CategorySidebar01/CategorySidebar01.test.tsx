import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CategorySidebar01 from "./index";

describe("CategorySidebar01", () => {
  test("a tap reports the collection; the one on screen reads as selected", async () => {
    const onSelect = jest.fn();
    await renderTile(<CategorySidebar01 {...fixtures.fresh} onSelect={onSelect} />);
    expect(screen.getByRole("tab", { name: "Fruit", selected: true })).toBeTruthy();
    await userEvent.press(screen.getByRole("tab", { name: "Herbs" }));
    expect(onSelect).toHaveBeenCalledWith("herbs");
  });

  test("the first letter stands in for a missing picture", async () => {
    await renderTile(<CategorySidebar01 {...fixtures.fresh} />);
    expect(screen.getByText("H")).toBeTruthy();
    expect(screen.queryByText("A")).toBeNull();
  });

  test("nothing without collections, or hidden", async () => {
    await renderTile(<CategorySidebar01 {...fixtures.empty} />);
    expect(screen.queryByRole("tab")).toBeNull();
    await renderTile(<CategorySidebar01 {...fixtures.fresh} hide />);
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
