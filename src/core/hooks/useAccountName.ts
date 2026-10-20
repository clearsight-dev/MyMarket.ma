import { isBlockedViewerName } from "@tiledev/sdk-apptile-live-selling";
import { useCustomer } from "@tiledev/sdk-shopify";
import { useCallback, useMemo } from "react";
import { useBlockedNames } from "@/core/hooks/useBlockedNames";

/** The name on a signed-in shopper's account, as a name ask starts from it: each part trimmed. */
export interface NameOnTheAccount {
  firstName: string;
  lastName: string;
}

/**
 * The signed-in shopper's name on their Shopify account, for the Live screen's name asks: the comment
 * box's "Commenting As:" (`useLiveChat`) and the giveaway's "Entering As:" (`useLiveGiveawaysAndPolls`).
 *
 * ENG-686, decided 2026-10-19 by the Head of Engineering (option B, old Amore's and old K-Marie's way;
 * for giveaways too, the same day): a Shopify sign-in by emailed code leaves the account's name blank.
 * Such a shopper is asked once, by whichever comes first, a comment or a giveaway entry, for a first and
 * a last name (the last optional), which go on the account (sdk-shopify's `updateProfile`). The account
 * then names them in the room, on Account and on their orders, and neither ask comes again.
 *
 * - **`accountLoading`:** signed in, the account not read yet (a stored sign-in on app open, or a
 *   moment after signing in). What to ask isn't known: Send and Enter wait.
 * - **`nameToComplete`:** the account has been read and has no first name (blank, or only spaces), or
 *   a name the show's team goes by (Host, Moderator: `useBlockedNames`): what it has, for the ask to
 *   start from (a last name already there needn't be typed again). Null when it has a first name, while
 *   it loads, and when signed out (a guest's name stays on the phone).
 * - **`saveNameToAccount(firstName, lastName)`:** the name as it went on the account ("Jane Doe", or
 *   "Jane" with no last name), or null when it didn't: no first name, a team name, or Shopify refused it
 *   or couldn't be reached (the ask then says so). sdk-shopify says "Profile updated" on a save, as for
 *   Edit Profile.
 */
export function useAccountName() {
  const { loggedIn, restoring, customer, updateProfile } = useCustomer();
  const blockedNames = useBlockedNames();
  const accountLoading = !!restoring || (!!loggedIn && !customer);
  const firstName = customer?.firstName?.trim() ?? "";
  const lastName = customer?.lastName?.trim() ?? "";
  const needsAName = !!loggedIn && !accountLoading && (!firstName || isBlockedViewerName(`${firstName} ${lastName}`, blockedNames));
  const nameToComplete = useMemo<NameOnTheAccount | null>(() => (needsAName ? { firstName, lastName } : null), [needsAName, firstName, lastName]);

  const saveNameToAccount = useCallback(
    async (typedFirstName: string, typedLastName: string): Promise<string | null> => {
      const first = typedFirstName.replace(/\s+/g, " ").trim();
      const last = typedLastName.replace(/\s+/g, " ").trim();
      const fullName = last ? `${first} ${last}` : first;
      if (!first || isBlockedViewerName(fullName, blockedNames)) return null;
      if (!(await updateProfile({ firstName: first, lastName: last }))) return null;
      return fullName;
    },
    [blockedNames, updateProfile],
  );

  return { accountLoading, nameToComplete, saveNameToAccount };
}
