import type { TSpacing } from "@tiledev/types";
import type { MenuLink01Props } from "./index";

const POLICY_PAGE = "https://ambermarieandcompany.com/policies/privacy-policy";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  policyPage: { label: "App Policy", url: POLICY_PAGE },
  linkWithSpacesAround: { label: "Shipping", url: "  https://ambermarieandcompany.com/policies/shipping-policy  " },
  emailLink: { label: "Email Us", url: "mailto:hello@ambermarieandcompany.com", icon: "mail-outline" },
  phoneLink: { label: "Call the Shop", url: "tel:+1 (555) 010-0199", icon: "call-outline" },
  noDecoration: { label: "App Policy", url: POLICY_PAGE, showIcon: false, showChevron: false, showDivider: false },

  // Nothing to show: no label, or no link the app can safely open.
  noLabel: { label: "", url: POLICY_PAGE },
  noLink: { label: "Returns", url: "" },
  unsafeLink: { label: "Returns", url: "javascript:alert('hi')" },
  linkWithoutScheme: { label: "Contact Us", url: "ambermarieandcompany.com/pages/contact" },
  linkNotText: { label: "Returns", url: 42 as unknown as string },

  // What a bad publish could send: an icon that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    label: "Contact Us",
    url: "https://ambermarieandcompany.com/pages/contact",
    icon: "envelope",
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, MenuLink01Props>;
