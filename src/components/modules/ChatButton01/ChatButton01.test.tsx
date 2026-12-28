import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ChatButton01 from "./index";

describe("ChatButton01", () => {
  test("a tap opens the store's chat", async () => {
    const onPress = jest.fn();
    await renderTile(<ChatButton01 {...fixtures.whatsapp} onPress={onPress} />);
    await userEvent.press(screen.getByRole("link", { name: "Chat with us" }));
    expect(onPress).toHaveBeenCalledWith("https://wa.me/212000000000");
  });

  test("nothing without a safe address, or hidden", async () => {
    await renderTile(<ChatButton01 {...fixtures.noAddress} />);
    expect(screen.queryByRole("link")).toBeNull();
    await renderTile(<ChatButton01 {...fixtures.badAddress} />);
    expect(screen.queryByRole("link")).toBeNull();
    await renderTile(<ChatButton01 {...fixtures.whatsapp} hide />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
