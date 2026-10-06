/**
 * The error-reporting seam (k-marie's `core/utils/log`): the console for the developer, Sentry in
 * release builds, via `@tiledev/sdk-app-monitoring`. Import this path, never Sentry directly; tiles
 * rely on it.
 */
export { captureError, captureWarning } from "@tiledev/sdk-app-monitoring";
