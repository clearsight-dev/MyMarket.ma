import type { TSpacing } from "@tiledev/types";
import type { MenuHeader01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  heading: { title: "Account" },
  centred: { title: "Settings", align: "center" },
  noTitle: { title: "" },
  // What a bad publish could send: an alignment that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    title: "Links",
    align: "middle" as "left",
    spacing: { paddingTop: "lots", paddingLeft: -2, marginTop: "12" } as unknown as TSpacing,
  },
} satisfies Record<string, MenuHeader01Props>;
