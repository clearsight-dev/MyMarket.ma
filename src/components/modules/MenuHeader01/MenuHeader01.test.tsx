import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import MenuHeader01 from "./index";

describe("MenuHeader01", () => {
  test("shows the title as a heading, on the left", async () => {
    await renderTile(<MenuHeader01 {...fixtures.heading} />);
    expect(screen.getByRole("header", { name: "Account" })).toHaveStyle({ textAlign: "left" });
  });

  test("the PM can centre it", async () => {
    await renderTile(<MenuHeader01 {...fixtures.centred} />);
    expect(screen.getByRole("header", { name: "Settings" })).toHaveStyle({ textAlign: "center" });
  });

  test("renders nothing without a title", async () => {
    await renderTile(<MenuHeader01 {...fixtures.noTitle} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish still draws a heading on the left, with its own spacing for sides it got wrong", async () => {
    await renderTile(<MenuHeader01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("header", { name: "Links" })).toHaveStyle({
      textAlign: "left",
      paddingTop: 24,
      paddingLeft: 16,
      marginTop: 12,
    });
  });
});
