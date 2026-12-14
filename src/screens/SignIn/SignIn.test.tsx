import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import type { UseSignInPageOptions } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import SignIn from "./index";

// The Sign In page on sdk-shopify's `useSignInPage` (0.15, "Way 1"), moved from `useSignInPage`: one of
// the two tiles shows, by the method the route names; the SDK's `onDone` closes the page.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { goBack: jest.fn() };
let mockMethod = "password";
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { method: mockMethod } }),
}));
let mockOptions: UseSignInPageOptions | null = null;
const mockSignIn = jest.fn(async () => true);
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useSignInPage: (options: UseSignInPageOptions) => {
    mockOptions = options;
    return {
      password: { busy: false, rememberedDetails: { email: "jess@example.com", firstName: "", lastName: "" }, rememberDetails: jest.fn(), signIn: mockSignIn, signUp: jest.fn(), resetPassword: jest.fn() },
      shopify: { url: undefined, isCallback: undefined, callbackScheme: null, finish: jest.fn() },
    };
  },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (_path: unknown, defaults: object) => defaults,
}));

// Android's keyboard height, moved by a test as the real hook's state is (DEL-4085).
let mockKeyboardSettlesAt: (height: number) => void = () => undefined;
jest.mock("@/core/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    const [height, setHeight] = React.useState(0);
    mockKeyboardSettlesAt = setHeight;
    return height;
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockMethod = "password";
});

describe("the Sign In page, on sdk-shopify's useSignInPage", () => {
  test("email and password: the form, with the email last typed", async () => {
    await renderTile(<SignIn />);
    expect(mockOptions?.method).toBe("password");
    expect(screen.getByDisplayValue("jess@example.com")).toBeOnTheScreen();
  });

  test("the SDK's onDone closes the page, back where the shopper was", async () => {
    await renderTile(<SignIn />);
    await act(async () => mockOptions?.onDone());
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("Shopify's page: the password form isn't there", async () => {
    mockMethod = "shopify";
    await renderTile(<SignIn />);
    expect(mockOptions?.method).toBe("shopify");
    expect(screen.queryByDisplayValue("jess@example.com")).not.toBeOnTheScreen();
  });

  // DEL-4085: React Native's KeyboardAvoidingView left the sheet floating after the keyboard went.
  test("the page lifts by the keyboard's height and drops back to the bottom when it goes", async () => {
    // Compared as rendered trees, never a style value: up differs from never-up; hidden again equals never-up.
    await renderTile(<SignIn />);
    const neverUp = JSON.stringify(screen.toJSON());
    await act(async () => mockKeyboardSettlesAt(300));
    expect(JSON.stringify(screen.toJSON())).not.toBe(neverUp);
    await act(async () => mockKeyboardSettlesAt(0));
    expect(JSON.stringify(screen.toJSON())).toBe(neverUp);
  });
});
