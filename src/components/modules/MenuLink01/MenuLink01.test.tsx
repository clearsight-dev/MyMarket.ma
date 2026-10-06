import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import MenuLink01 from "./index";

describe("MenuLink01", () => {
  test("shows its label as a link, with an icon, an arrow and a divider, and a tap opens its page", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.policyPage} onPress={onPress} />);
    const link = screen.getByRole("link", { name: "App Policy" });
    expect(screen.getByText("App Policy")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-forward")).toBeOnTheScreen();
    expect(link).toHaveStyle({ borderBottomWidth: 1 });
    await user.press(link);
    expect(onPress).toHaveBeenCalledWith("https://ambermarieandcompany.com/policies/privacy-policy");
  });

  test("opens the link without the spaces a PM typed around it", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.linkWithSpacesAround} onPress={onPress} />);
    await user.press(screen.getByRole("link", { name: "Shipping" }));
    expect(onPress).toHaveBeenCalledWith("https://ambermarieandcompany.com/policies/shipping-policy");
  });

  test("opens email and phone links, each with the PM's icon", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuLink01 {...fixtures.emailLink} onPress={onPress} />);
    expect(screen.getByTestId("icon:mail-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Email Us" }));
    expect(onPress).toHaveBeenLastCalledWith("mailto:hello@ambermarieandcompany.com");

    await renderTile(<MenuLink01 {...fixtures.phoneLink} onPress={onPress} />);
    expect(screen.getByTestId("icon:call-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Call the Shop" }));
    expect(onPress).toHaveBeenLastCalledWith("tel:+1 (555) 010-0199");
  });

  test("the PM can hide the icon, the arrow and the divider", async () => {
    await renderTile(<MenuLink01 {...fixtures.noDecoration} />);
    expect(screen.getByRole("link", { name: "App Policy" })).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.queryByTestId("icon:document-text-outline")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });

  test("renders nothing without a label", async () => {
    await renderTile(<MenuLink01 {...fixtures.noLabel} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing without a link", async () => {
    await renderTile(<MenuLink01 {...fixtures.noLink} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing for a link it can't safely open: a script, a page without https://, or not text at all", async () => {
    await renderTile(<MenuLink01 {...fixtures.unsafeLink} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<MenuLink01 {...fixtures.linkWithoutScheme} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<MenuLink01 {...fixtures.linkNotText} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish still draws the link, with the default icon and its own spacing for sides it got wrong", async () => {
    await renderTile(<MenuLink01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveStyle({ paddingTop: 18, paddingLeft: 16, marginBottom: 6 });
  });
});
