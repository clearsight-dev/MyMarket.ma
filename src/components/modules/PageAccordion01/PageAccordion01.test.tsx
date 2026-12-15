import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Image } from "react-native";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import PageAccordion01, { type PageBlock } from "./index";

// jest-expo's native ImageLoader stand-in doesn't match RN's getSize, which calls it in the promise form: a picture's size here.
beforeEach(() => {
  jest.spyOn(Image, "getSize").mockImplementation(((_uri: string, success?: (width: number, height: number) => void) => {
    success?.(1080, 1350);
  }) as never);
});

// Words the test passes itself, so no assertion depends on a fixture's copy.
const SENTINEL = "sentinel-paragraph";
const blocks: PageBlock[] = [
  { kind: "text", block: { spans: [{ text: SENTINEL, bold: false }], bullet: false } },
  { kind: "image", url: "https://cdn.example.com/sentinel.jpg", alt: "sentinel-alt" },
];

describe("PageAccordion01", () => {
  test("closed by default; a tap opens it, a second tap closes it", async () => {
    const user = userEvent.setup();
    await renderTile(<PageAccordion01 {...fixtures.closed} blocks={blocks} />);
    const row = screen.getByRole("button");
    expect(row).toHaveProp("accessibilityState", expect.objectContaining({ expanded: false }));
    expect(screen.queryByText(SENTINEL)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("page-accordion-image")).not.toBeOnTheScreen();
    await user.press(row);
    expect(row).toHaveProp("accessibilityState", expect.objectContaining({ expanded: true }));
    expect(screen.getByText(SENTINEL)).toBeOnTheScreen();
    expect(screen.getByTestId("page-accordion-image")).toBeOnTheScreen();
    await user.press(row);
    expect(row).toHaveProp("accessibilityState", expect.objectContaining({ expanded: false }));
    expect(screen.queryByText(SENTINEL)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("page-accordion-image")).not.toBeOnTheScreen();
  });

  test("startsOpen shows the page at once", async () => {
    await renderTile(<PageAccordion01 {...fixtures.startsOpen} blocks={blocks} />);
    expect(screen.getByRole("button")).toHaveProp("accessibilityState", expect.objectContaining({ expanded: true }));
    expect(screen.getByText(SENTINEL)).toBeOnTheScreen();
    expect(screen.getByTestId("page-accordion-image")).toBeOnTheScreen();
  });

  test("no title, nothing to show, or hidden: draws nothing", async () => {
    await renderTile(<PageAccordion01 {...fixtures.noTitle} />);
    expect(screen.queryByTestId("page-accordion")).not.toBeOnTheScreen();
    await renderTile(<PageAccordion01 {...fixtures.nothingToShow} />);
    expect(screen.queryByTestId("page-accordion")).not.toBeOnTheScreen();
    await renderTile(<PageAccordion01 {...fixtures.hidden} />);
    expect(screen.queryByTestId("page-accordion")).not.toBeOnTheScreen();
  });
});
