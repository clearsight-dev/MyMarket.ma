import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CategoryAccordion01 from "./index";

describe("CategoryAccordion01", () => {
  test("a tap opens the department's collections, and one opens its page", async () => {
    const onPress = jest.fn();
    await renderTile(<CategoryAccordion01 {...fixtures.closed} onPress={onPress} />);
    expect(screen.queryByText("Water")).toBeNull();
    await userEvent.press(screen.getByRole("button", { name: "Drinks" }));
    await userEvent.press(screen.getByText("Water"));
    expect(onPress).toHaveBeenCalledWith("water");
    await userEvent.press(screen.getByRole("button", { name: "Drinks" }));
    expect(screen.queryByText("Water")).toBeNull();
  });

  test("starts open when asked", async () => {
    await renderTile(<CategoryAccordion01 {...fixtures.open} onPress={jest.fn()} />);
    expect(screen.getByText("Water")).toBeTruthy();
  });

  test("with no collections under it, a tap goes to its own link", async () => {
    const onPress = jest.fn();
    await renderTile(<CategoryAccordion01 {...fixtures.linkOnly} onPress={onPress} />);
    await userEvent.press(screen.getByRole("button", { name: "Organic" }));
    expect(onPress).toHaveBeenCalledWith("bio");
  });

  test("hidden draws nothing", async () => {
    await renderTile(<CategoryAccordion01 {...fixtures.linkOnly} hide />);
    expect(screen.queryByText("Organic")).toBeNull();
  });
});
