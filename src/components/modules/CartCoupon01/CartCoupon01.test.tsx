import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CartCoupon01, { type CartCoupon01Props } from "./index";

type Result = "applied" | "notUsable" | "failed";

async function renderCoupon(props: CartCoupon01Props = {}, result: Result = "applied") {
  const onApply = jest.fn(async (_code: string): Promise<Result> => result);
  const onRemove = jest.fn(async (_code: string) => true);
  const onEditingChange = jest.fn();
  await renderTile(<CartCoupon01 onApply={onApply} onRemove={onRemove} onEditingChange={onEditingChange} {...props} />);
  return { onApply, onRemove, onEditingChange };
}
const row = () => screen.getByRole("button", { name: "Coupon code" });
const field = () => screen.getByPlaceholderText("Coupon code");

describe("CartCoupon01", () => {
  test("one row until it is tapped; a second tap folds it and says the typing is over", async () => {
    const { onEditingChange } = await renderCoupon(fixtures.none);
    expect(screen.queryByPlaceholderText("Coupon code")).toBeNull();
    await userEvent.press(row());
    expect(field()).toBeOnTheScreen();
    await userEvent.press(row());
    expect(screen.queryByPlaceholderText("Coupon code")).toBeNull();
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });

  test("Apply is off until something is typed, then sends the code without its spaces and folds", async () => {
    const { onApply } = await renderCoupon(fixtures.none);
    await userEvent.press(row());
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    await fireEvent.changeText(field(), " SAVE10 ");
    await userEvent.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalledWith("SAVE10");
    expect(screen.queryByPlaceholderText("Coupon code")).toBeNull();
  });

  test.each<["notUsable" | "failed", string]>([
    ["notUsable", "This coupon can't be used with this cart."],
    ["failed", "We couldn't update your coupon. Try again."],
  ])("%s: the code stays typed with why under it, until it is changed", async (result, words) => {
    await renderCoupon(fixtures.none, result);
    await userEvent.press(row());
    await fireEvent.changeText(field(), "NOPE");
    await userEvent.press(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("alert")).toHaveTextContent(words);
    expect(field().props.value).toBe("NOPE");
    await fireEvent.changeText(field(), "NOP");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("the codes on the cart, each with its own ✕", async () => {
    const { onRemove } = await renderCoupon(fixtures.two);
    expect(screen.getByText("SAVE10")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Remove WELCOME" }));
    expect(onRemove).toHaveBeenCalledWith("WELCOME");
  });

  test("a code that couldn't be taken off says so", async () => {
    await renderCoupon({ ...fixtures.onCart, onRemove: async () => false });
    await userEvent.press(screen.getByRole("button", { name: "Remove SAVE10" }));
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't update your coupon. Try again.");
  });

  test("while one comes off, it spins and the others can't be pressed", async () => {
    await renderCoupon(fixtures.removing);
    expect(screen.getByLabelText("Updating your coupon")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove WELCOME" })).toBeDisabled();
  });

  test("the store's words, and the defaults for cleared ones", async () => {
    await renderCoupon(fixtures.pmWords);
    expect(screen.getByRole("button", { name: "Promo?" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Drop SAVE10" })).toBeOnTheScreen();
  });

  test("cleared or broken values fall back to the defaults", async () => {
    await renderCoupon(fixtures.cleared);
    expect(row()).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove SAVE10" })).toBeOnTheScreen();
  });

  test("hidden with an empty cart", async () => {
    await renderCoupon(fixtures.hidden);
    expect(screen.queryByText("SAVE10")).toBeNull();
  });
});
