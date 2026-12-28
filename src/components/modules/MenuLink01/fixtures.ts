import type { TSpacing } from "@tiledev/types";
import type { MenuLink01Props } from "./index";

const POLICY_PAGE = "https://www.example.com/policies/privacy-policy";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  policyPage: { label: "App Policy", url: POLICY_PAGE },
  linkWithSpacesAround: { label: "Shipping", url: "  https://www.example.com/policies/shipping-policy  " },
  emailLink: { label: "Email Us", url: "mailto:hello@example.com", icon: "mail-outline" },
  phoneLink: { label: "Call the Shop", url: "tel:+1 (555) 010-0199", icon: "call-outline" },
  noDecoration: { label: "App Policy", url: POLICY_PAGE, showIcon: false, showChevron: false, showDivider: false },
  // A box per link: outlined, filled and rounded.
  outlinedRow: { label: "App Policy", url: POLICY_PAGE, rowStyle: "outlined", rowColor: "#F1F1F1", rowCornerRadius: 8 },
  outlinedRowWithoutLines: { label: "App Policy", url: POLICY_PAGE, rowStyle: "outlined", showDivider: false },

  // Nothing to show: no label, or no link the app can safely open.
  noLabel: { label: "", url: POLICY_PAGE },
  noLink: { label: "Returns", url: "" },
  unsafeLink: { label: "Returns", url: "javascript:alert('hi')" },
  linkWithoutScheme: { label: "Contact Us", url: "www.example.com/pages/contact" },
  linkNotText: { label: "Returns", url: 42 as unknown as string },

  // What a bad publish could send: an icon that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    label: "Contact Us",
    url: "https://www.example.com/pages/contact",
    icon: "envelope",
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // An unknown row style, and a word and a number out of 0–16 for the corners.
  badRowLook: { label: "App Policy", url: POLICY_PAGE, rowStyle: "boxed" as unknown as "outlined", rowCornerRadius: "round" as unknown as number },
  badRowCornersTooLarge: { label: "App Policy", url: POLICY_PAGE, rowStyle: "outlined", rowCornerRadius: 40 },
  // The PM's colours: one of the six theme colours, and colours written out.
  ownColours: { label: "App Policy", url: POLICY_PAGE, textColor: "colors.primary", iconColor: "#6C5444", dividerColor: "rgba(0,0,0,0.3)", rowColor: "colors.background" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number.
  badColours: {
    label: "App Policy",
    url: POLICY_PAGE,
    textColor: "#12",
    iconColor: "grey-ish",
    dividerColor: "  ",
    rowColor: 7 as unknown as string,
  },
} satisfies Record<string, MenuLink01Props>;
