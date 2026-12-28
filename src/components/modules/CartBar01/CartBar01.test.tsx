import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CartBar01 from "./index";

describe("CartBar01", () => {
  test("how many items, one or more, and a tap opens the cart", async () => {
    const onPress = jest.fn();
    await renderTile(<CartBar01 {...fixtures.many} onPress={onPress} />);
    await userEvent.press(screen.getByRole("button", { name: "View Cart, 7 items" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    await renderTile(<CartBar01 {...fixtures.one} />);
    expect(screen.getByRole("button", { name: "View Cart, 1 item" })).toBeTruthy();
  });

  test("nothing with an empty cart, or hidden", async () => {
    await renderTile(<CartBar01 {...fixtures.empty} />);
    expect(screen.queryByRole("button")).toBeNull();
    await renderTile(<CartBar01 {...fixtures.many} hide />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
