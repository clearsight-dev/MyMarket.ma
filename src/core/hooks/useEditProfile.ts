import { useCustomer } from "@tiledev/sdk-shopify";
import { showToast } from "@/core/providers";

const COPY = {
  profileUpdated: "Profile updated",
};

/**
 * The Edit Profile sheet in Account's `AccountProfile01` (decided 2026-10-04, Head of Engineering: a
 * sheet in the tile, not a page). It edits first and last name and email-marketing consent; the email
 * is shown, never edited. sdk-shopify's `customer.updateProfile` saves only what changed, for either
 * sign-in (Shopify's or email and password). A save that worked says so in a toast (production said
 * nothing); one that didn't keeps the sheet open with its error.
 */
export function useEditProfile() {
  const customer = useCustomer();
  const current = customer.customer;
  const { updateProfile } = customer;

  return {
    profile: current
      ? {
          firstName: current.firstName ?? null,
          lastName: current.lastName ?? null,
          email: current.email ?? null,
          acceptsMarketing: current.acceptsMarketing ?? null,
        }
      : null,
    onSaveProfile: async (changes: { firstName?: string; lastName?: string; acceptsMarketing?: boolean }) => {
      const saved = await updateProfile(changes);
      if (saved) showToast(COPY.profileUpdated);
      return saved;
    },
  };
}
