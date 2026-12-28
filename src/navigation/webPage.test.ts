import { describe, expect, jest, test } from "@jest/globals";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import { openWebPageInApp } from "./webPage";

/** A navigator that only records where it was sent. */
function recordingNav() {
  const navigate = jest.fn();
  return { navigate, nav: { navigate } as unknown as NavigationProp<ParamListBase> };
}

// A store page in the app's own frame (2026-10-19): an app's own choice, link by link.
describe("a store page in the app's own frame", () => {
  test("opens the page, with the header's title when given", () => {
    const { nav, navigate } = recordingNav();
    openWebPageInApp(nav, " https://shop.example.com/pages/faq ", " FAQ ");
    expect(navigate).toHaveBeenCalledWith("WebPage", { url: "https://shop.example.com/pages/faq", title: "FAQ" });
  });

  test("without a title, the page's own shows once loaded: no title is passed", () => {
    const { nav, navigate } = recordingNav();
    openWebPageInApp(nav, "https://shop.example.com/policies/refund-policy");
    openWebPageInApp(nav, "https://shop.example.com/pages/about", "  ");
    expect(navigate.mock.calls).toEqual([
      ["WebPage", { url: "https://shop.example.com/policies/refund-policy" }],
      ["WebPage", { url: "https://shop.example.com/pages/about" }],
    ]);
  });

  test("no address: nothing opens", () => {
    const { nav, navigate } = recordingNav();
    openWebPageInApp(nav, undefined);
    openWebPageInApp(nav, null, "FAQ");
    openWebPageInApp(nav, "   ");
    expect(navigate).not.toHaveBeenCalled();
  });
});
