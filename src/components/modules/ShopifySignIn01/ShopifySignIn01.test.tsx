import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, BackHandler } from "react-native";
import type { ReactElement } from "react";
import { showToast, THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners } from "@/test/renderTile";
import { callbackUrl, fixtures, nextAttemptUrl, shopifyPageUrl } from "./fixtures";
import ShopifySignIn01 from "./index";

const NETWORK_ERROR = "Couldn't reach the store. Close this and try again.";

/** Shopify's sign-in page: the web view (a stand-in in tests that carries its props). */
const signInPage = () => screen.getByTestId("webview");

/** What the web view draws while Shopify's page loads (the stand-in doesn't draw it itself). */
const pageLoadingSpinner = () => (signInPage().props.renderLoading as () => ReactElement)();

/** What the web view asks before it loads an address; true lets it load. */
async function askToLoad(url: string) {
  const ask = signInPage().props.onShouldStartLoadWithRequest as (request: { url: string }) => boolean;
  let allowed: boolean | undefined;
  await act(async () => {
    allowed = ask({ url });
  });
  return allowed;
}

/** What the Sign In page passes: it finishes signing in once the store answers. */
function finishSigningInLater() {
  let answer: { resolve: () => void; reject: (error: Error) => void } = { resolve: () => {}, reject: () => {} };
  const onCallback = jest.fn(
    (_url: string) =>
      new Promise<void>((resolve, reject) => {
        answer = { resolve, reject };
      }),
  );
  return { onCallback, storeAnswers: () => answer.resolve(), storeUnreachable: () => answer.reject(new Error("Network request failed")) };
}

/**
 * Android's back button. Jest runs as iOS, where React Native's BackHandler does nothing, so this keeps
 * the handlers the tile asks for and calls them as Android does: newest first, until one takes the press.
 */
function androidBackButton() {
  const handlers: (() => boolean | null | undefined)[] = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    handlers.push(handler);
    return {
      remove: () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
      },
    };
  });
  return {
    /** Presses back: true when the tile took the press, false when it's left to the app (the navigator goes back). */
    press: async () => {
      let taken = false;
      await act(async () => {
        for (const handler of [...handlers].reverse()) {
          if (handler()) {
            taken = true;
            break;
          }
        }
      });
      return taken;
    },
  };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ShopifySignIn01, on the Sign In page", () => {
  test("draws nothing while hidden (the page is showing email and password)", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("while hidden, Android's back button is left to the page", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    await renderTile(<ShopifySignIn01 {...fixtures.hidden} onClose={onClose} />);
    expect(await back.press()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("the close button and Android's back button close the page", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onClose={onClose} />);
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(await back.press()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test("takes Android's back button only while on screen, and only when the page says how to close", async () => {
    const back = androidBackButton();
    const onClose = jest.fn();
    await renderTile(<ShopifySignIn01 {...fixtures.open} />);
    expect(await back.press()).toBe(false);
    await screen.rerender(<ShopifySignIn01 {...fixtures.open} onClose={onClose} />);
    expect(await back.press()).toBe(true);
    await screen.unmount();
    expect(await back.press()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("leaves the store's answers to the page's toast: it has no toast surface of its own", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.open} />);
    await act(async () => showToast("Signed in as shopper@example.com", "success"));
    expect(screen.queryByText("Signed in as shopper@example.com")).not.toBeOnTheScreen();
  });
});

describe("ShopifySignIn01, Shopify's page", () => {
  test("shows Shopify's sign-in page under a Sign In header, privately, below the status bar", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.open} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(signInPage()).toHaveProp("source", { uri: fixtures.open.url });
    expect(signInPage()).toHaveProp("incognito", true);
    expect(signInPage()).toHaveProp("originWhitelist", ["https://*", "shop.68476944606.app://*"]);
    expect(screen.getByRole("header", { name: "Sign In" }).parent?.parent).toHaveStyle({ paddingTop: 47 });
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
  });

  test("without the app's scheme, the page may only open https addresses", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.withoutCallbackScheme} />);
    expect(signInPage()).toHaveProp("originWhitelist", ["https://*"]);
  });

  test("shows the header alone while the sign-in page's address isn't known", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.withoutPageAddress} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toBeOnTheScreen();
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("while Shopify's page loads, a spinner tells screen readers so", async () => {
    await renderTile(<ShopifySignIn01 {...fixtures.open} />);
    expect(signInPage()).toHaveProp("startInLoadingState", true);
    await renderTile(pageLoadingSpinner());
    expect(screen.getByRole("progressbar", { name: "Loading sign-in" })).toBeOnTheScreen();
  });

  test("lets Shopify's own pages load in the web view", async () => {
    const { onCallback } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    expect(await askToLoad(shopifyPageUrl)).toBe(true);
    expect(onCallback).not.toHaveBeenCalled();
    expect(signInPage()).toBeOnTheScreen();
  });

  test("on the redirect back: stops it loading, hands it to the page, and shows a spinner until the store answers", async () => {
    const { onCallback, storeAnswers } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    expect(await askToLoad(callbackUrl)).toBe(false);
    expect(onCallback).toHaveBeenCalledWith(callbackUrl);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Signing you in" })).toBeOnTheScreen();
    await act(async () => storeAnswers());
    expect(spinners()).toHaveLength(0);
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
  });

  test("when the store can't be reached after the redirect, says so in place of the page, and tells VoiceOver", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const { onCallback, storeUnreachable } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    await askToLoad(callbackUrl);
    await act(async () => storeUnreachable());
    expect(screen.getByRole("alert", { name: NETWORK_ERROR })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(NETWORK_ERROR);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("a new sign-in page clears the error and shows that page", async () => {
    const { onCallback, storeUnreachable } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    await askToLoad(callbackUrl);
    await act(async () => storeUnreachable());
    expect(screen.getByText(NETWORK_ERROR)).toBeOnTheScreen();
    await screen.rerender(<ShopifySignIn01 {...fixtures.open} url={nextAttemptUrl} onCallback={onCallback} />);
    expect(screen.queryByText(NETWORK_ERROR)).not.toBeOnTheScreen();
    expect(signInPage()).toHaveProp("source", { uri: nextAttemptUrl });
  });

  test("a new sign-in page while the last one is still finishing shows that page, not the spinner", async () => {
    const { onCallback } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    await askToLoad(callbackUrl);
    expect(spinners()).toHaveLength(1);
    await screen.rerender(<ShopifySignIn01 {...fixtures.open} url={nextAttemptUrl} onCallback={onCallback} />);
    expect(spinners()).toHaveLength(0);
    expect(signInPage()).toHaveProp("source", { uri: nextAttemptUrl });
  });

  test("shows the PM's title, close label, spinner labels and error", async () => {
    const { onCallback, storeUnreachable } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.relabelled} onCallback={onCallback} />);
    expect(screen.getByRole("header", { name: "Sign In to Example Store" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
    const spinnerWhileLoading = pageLoadingSpinner();
    await askToLoad(callbackUrl);
    expect(screen.getByRole("progressbar", { name: "Finishing your sign-in" })).toBeOnTheScreen();
    await act(async () => storeUnreachable());
    expect(screen.getByRole("alert", { name: "No connection. Close this and try again." })).toBeOnTheScreen();
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Opening Shopify" })).toBeOnTheScreen();
  });

  test("emptied screen-reader labels fall back to the defaults, so the close button and spinners keep a name", async () => {
    const { onCallback } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.emptiedScreenReaderLabels} onCallback={onCallback} />);
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    const spinnerWhileLoading = pageLoadingSpinner();
    await askToLoad(callbackUrl);
    expect(screen.getByRole("progressbar", { name: "Signing you in" })).toBeOnTheScreen();
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Loading sign-in" })).toBeOnTheScreen();
  });
});

describe("ShopifySignIn01, the words on its page have fields of their own (§6.2 rule 17)", () => {
  test("the heading, the store-unreachable message and both spinners take the PM's colours", async () => {
    const { onCallback, storeUnreachable } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} {...fixtures.ownTextColors} onCallback={onCallback} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toHaveStyle({ color: "#101010" });
    const spinnerWhileLoading = pageLoadingSpinner();
    await askToLoad(callbackUrl);
    expect(screen.getByRole("progressbar", { name: "Signing you in" })).toHaveProp("color", "#303030");
    await act(async () => storeUnreachable());
    expect(screen.getByRole("alert", { name: NETWORK_ERROR })).toHaveStyle({ color: "#202020" });
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Loading sign-in" })).toHaveProp("color", "#303030");
  });

  test("by default they keep today's: ink, the destructive red, the brand colour", async () => {
    const { colors } = THEME;
    const { onCallback, storeUnreachable } = finishSigningInLater();
    await renderTile(<ShopifySignIn01 {...fixtures.open} onCallback={onCallback} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toHaveStyle({ color: colors.text.light });
    const spinnerWhileLoading = pageLoadingSpinner();
    await askToLoad(callbackUrl);
    expect(screen.getByRole("progressbar", { name: "Signing you in" })).toHaveProp("color", colors.primary.light);
    await act(async () => storeUnreachable());
    expect(screen.getByRole("alert", { name: NETWORK_ERROR })).toHaveStyle({ color: colors.destructive.light });
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Loading sign-in" })).toHaveProp("color", colors.primary.light);
  });

  test("in the web preview: the heading and the preview message take the PM's colours; by default ink and muted", async () => {
    // The preview's page (`SignInPage.tsx`): jest picks the phone's for "./SignInPage", so it is asked for by its file.
    const { default: PreviewPage } = jest.requireActual<{ default: typeof ShopifySignIn01 }>("./SignInPage.tsx");
    const preview = "Signing in with your Shopify account opens on a phone. The preview can't receive its return to the app.";
    await renderTile(<PreviewPage {...fixtures.open} {...fixtures.ownTextColors} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByText(preview)).toHaveStyle({ color: "#404040" });
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    await renderTile(<PreviewPage {...fixtures.open} />);
    expect(screen.getByRole("header", { name: "Sign In" })).toHaveStyle({ color: THEME.colors.text.light });
    expect(screen.getByText(preview)).toHaveStyle({ color: THEME.colors.muted.light });
  });
});
