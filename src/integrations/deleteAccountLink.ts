/**
 * The Account screen always draws its account-deletion row (Apple 5.1.1(v), Google Play account deletion). A dashboard
 * sync can blank the row's label or address, and MenuLink01 draws nothing without both, so a blank is filled in here
 * (ENG-1054, first seen in a fleet app after its store review).
 */
export const DELETE_ACCOUNT_LABEL = "Delete my account";

/** The deletion row: the Live Layer's styling, with words and address filled in when the dashboard left them blank. */
export function deleteAccountLink<T extends { label?: unknown; url?: unknown }>(published: T, deleteAccountUrl: string | undefined): T {
  const label = typeof published.label === "string" && published.label.trim() ? published.label : DELETE_ACCOUNT_LABEL;
  const url = typeof published.url === "string" && published.url.trim() ? published.url : deleteAccountUrl;
  return { ...published, label, url };
}
