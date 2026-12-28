import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import UspList01 from "./index";

describe("UspList01", () => {
  test("each point: its heading and words", async () => {
    await renderTile(<UspList01 {...fixtures.leziter} />);
    expect(screen.getByText("VIRTUÁLIS LAKBERENDEZÉS")).toBeOnTheScreen();
    expect(screen.getByText("Egyre több helyen veheted át rendelésed kényelmesen")).toBeOnTheScreen();
  });

  test("a point with a collection opens it", async () => {
    const onPress = jest.fn();
    await renderTile(<UspList01 {...fixtures.leziter} onPress={onPress} />);
    fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledWith("szallitas");
  });

  test("points without words are left out; with none left, nothing but the placeholder", async () => {
    await renderTile(<UspList01 {...fixtures.badItems} />);
    expect(screen.queryByText("VIRTUÁLIS LAKBERENDEZÉS")).not.toBeOnTheScreen();
  });
});
