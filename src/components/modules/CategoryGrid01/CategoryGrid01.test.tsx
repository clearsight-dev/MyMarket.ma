import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CategoryGrid01 from "./index";

describe("CategoryGrid01", () => {
  test("a tap on a category reports its collection", async () => {
    const onPress = jest.fn();
    await renderTile(<CategoryGrid01 {...fixtures.grid} onPress={onPress} />);
    expect(screen.getByRole("header", { name: "Categories" })).toBeTruthy();
    await userEvent.press(screen.getByRole("link", { name: "Organic" }));
    expect(onPress).toHaveBeenCalledWith("bio");
  });

  test("draws the first 20 and no more", async () => {
    const items = Array.from({ length: 22 }, (_, i) => ({ ...fixtures.grid.items[0], handle: `c${i}`, title: `C${i}` }));
    await renderTile(<CategoryGrid01 items={items} />);
    expect(screen.getAllByRole("link")).toHaveLength(20);
    expect(screen.queryByRole("header")).toBeNull();
  });

  test("circles unless the store picks rounded or square pictures; names can go", async () => {
    const picture = () => screen.getByRole("link", { name: "Drinks" }).children[0];
    await renderTile(<CategoryGrid01 {...fixtures.grid} />);
    expect(picture()).toHaveStyle({ borderRadius: 999 });
    await renderTile(<CategoryGrid01 {...fixtures.grid} pictureShape="rounded" cornerRadius={12} />);
    expect(picture()).toHaveStyle({ borderRadius: 12 });
    await renderTile(<CategoryGrid01 {...fixtures.grid} pictureShape="square" showNames={false} />);
    expect(picture()).toHaveStyle({ borderRadius: 0 });
    expect(screen.queryByText("Drinks")).toBeNull();
  });

  test("hidden draws nothing", async () => {
    await renderTile(<CategoryGrid01 {...fixtures.grid} hide />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
