import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent, within } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ProductReviews01 from "./index";

jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image };
});

describe("ProductReviews01", () => {
  test("the average, the breakdown, then each review with its day, name, badge and the store's reply", async () => {
    await renderTile(<ProductReviews01 {...fixtures.withPhotos} />);
    expect(screen.getByText("4.3")).toBeOnTheScreen();
    expect(screen.getByText("3 reviews")).toBeOnTheScreen();
    expect(screen.getByLabelText("5/5: 2")).toBeOnTheScreen();
    expect(screen.getAllByText("26/11/2026")).toHaveLength(3);
    expect(screen.getAllByText("Verified")).toHaveLength(2);
    expect(screen.getByText("Anonymous")).toBeOnTheScreen();
    expect(screen.getByText("Thank you")).toBeOnTheScreen();
  });

  test("a customer photo opens large with its review, and the arrows go through them all", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductReviews01 {...fixtures.withPhotos} />);
    await user.press(screen.getAllByRole("imagebutton", { name: "Open photo 2" })[0]);
    expect(screen.getByText("2 / 3")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Next photo" }));
    expect(screen.getByText("3 / 3")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Next photo" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("3 / 3")).not.toBeOnTheScreen();
  });

  test("the first five, then the rest on Show More", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductReviews01 {...fixtures.many} />);
    expect(screen.getByText("23 reviews")).toBeOnTheScreen();
    expect(screen.queryByText("Title 5")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Show more reviews" }));
    expect(screen.getByText("Title 7")).toBeOnTheScreen();
  });

  test("none yet, loading, hidden", async () => {
    await renderTile(<ProductReviews01 {...fixtures.none} />);
    expect(screen.getByText("No reviews yet")).toBeOnTheScreen();
    // In a card of its own, under five empty stars.
    expect(within(screen.getByTestId("reviews-empty")).getAllByTestId("icon:star")).toHaveLength(5);
    await renderTile(<ProductReviews01 {...fixtures.loading} />);
    expect(screen.getByRole("progressbar", { name: "Loading reviews" })).toBeOnTheScreen();
    await renderTile(<ProductReviews01 {...fixtures.many} hide />);
    expect(drawnByTile()).toHaveLength(0);
  });
});
