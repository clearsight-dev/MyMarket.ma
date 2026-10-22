import { ErrorBoundary, type ErrorBoundaryProps } from "@tiledev/sdk-app-monitoring";
import { THEME } from "./ThemeProvider/themeConstants";

const colors = {
  background: THEME.colors.background.light,
  text: THEME.colors.onBackground.light,
  // Secondary words: grey, as every tile's.
  muted: "#707070",
  primary: THEME.colors.primary.light,
  onPrimary: THEME.colors.onPrimary.light,
};

/**
 * Outermost catch: the monitoring SDK's boundary (reports through `captureError`, shows "Try
 * again"). It sits above the theme, so it is styled from the base tokens.
 */
export function ErrorBoundaryProvider({ children, onError }: Pick<ErrorBoundaryProps, "children" | "onError">) {
  return (
    <ErrorBoundary colors={colors} onError={onError}>
      {children}
    </ErrorBoundary>
  );
}
