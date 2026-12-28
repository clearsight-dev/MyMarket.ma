import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CollectionBanner01 from "./index";

describe("CollectionBanner01", () => {
  test("the collection's name, with the store's words and the badge", async () => {
    await renderTile(<CollectionBanner01 {...fixtures.described} />);
    expect(screen.getByRole("header", { name: "Fresh fruit" })).toBeTruthy();
    expect(screen.getByText(/picked this morning/)).toBeTruthy();
    expect(screen.getByText("%")).toBeTruthy();
  });

  test("no badge without words, or with the words off", async () => {
    await renderTile(<CollectionBanner01 {...fixtures.plain} />);
    expect(screen.queryByText("%")).toBeNull();
    await renderTile(<CollectionBanner01 {...fixtures.described} showDescription={false} />);
    expect(screen.queryByText(/picked/)).toBeNull();
  });

  test("nothing before the name is known, or hidden", async () => {
    await renderTile(<CollectionBanner01 {...fixtures.empty} />);
    expect(screen.queryByRole("header")).toBeNull();
    await renderTile(<CollectionBanner01 {...fixtures.described} hide />);
    expect(screen.queryByRole("header")).toBeNull();
  });
});
