import type { TSpacing } from "@tiledev/types";
import type { AppVersion01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  versionAndReference: { version: "6.1.1", refNumber: "0.0.1" },
  noReference: { version: "6.1.1", refNumber: null },
  referenceHidden: { version: "6.1.1", refNumber: "0.0.1", showRefNumber: false },
  versionNotKnown: { version: null, refNumber: "0.0.1" },
  pmWords: { version: "6.1.1", refNumber: "0.0.1", versionLabel: "Version", refNumberLabel: "Build" },
  labelsCleared: { version: "6.1.1", refNumber: "0.0.1", versionLabel: "", refNumberLabel: "" },
  // What a bad publish could send: words and negatives in the spacing.
  badSpacing: {
    version: "6.1.1",
    refNumber: "0.0.1",
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "12" } as unknown as TSpacing,
  },
} satisfies Record<string, AppVersion01Props>;
