import type { TSpacing } from "@tiledev/types";
import type { MenuHeader01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  heading: { title: "Account" },
  centred: { title: "Settings", align: "center" },
  noTitle: { title: "" },
  // The PM's colours: one of the six theme colours, or a colour written out.
  themeColour: { title: "Account", textColor: "colors.primary" },
  ownColour: { title: "Settings", textColor: "#6C5444" },
  // What a bad publish could send to the colour: a hex cut short.
  badColours: { title: "Account", textColor: "#12" },
  // What a bad publish could send: an alignment that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    title: "Links",
    align: "middle" as "left",
    spacing: { paddingTop: "lots", paddingLeft: -2, marginTop: "12" } as unknown as TSpacing,
  },
} satisfies Record<string, MenuHeader01Props>;
