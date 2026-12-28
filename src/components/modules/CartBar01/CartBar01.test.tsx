import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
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

  test("it keeps the screen's room free at its end", async () => {
    await renderTile(<CartBar01 {...fixtures.many} endRoom={70} />);
    const pill = () => screen.getByRole("button", { name: "View Cart, 7 items" });
    const wide = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 51 } } });
    await fireEvent(pill().parent!, "layout", wide(360));
    // 200 wide it ends at 280, clear of the room's 290: still centred.
    await fireEvent(pill(), "layout", wide(200));
    expect(pill()).toHaveStyle({ marginEnd: 0, maxWidth: 278 });
    // 240 wide it would end at 300: moved over by 10.
    await fireEvent(pill(), "layout", wide(240));
    expect(pill()).toHaveStyle({ marginEnd: 20 });
  });

  test("nothing with an empty cart, or hidden", async () => {
    await renderTile(<CartBar01 {...fixtures.empty} />);
    expect(screen.queryByRole("button")).toBeNull();
    await renderTile(<CartBar01 {...fixtures.many} hide />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
