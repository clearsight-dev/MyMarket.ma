import type { TSpacing } from "@tiledev/types";
import type { AnnouncementBar01Props } from "./index";

const message = "Get exclusive deals — sign up for emails today!";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  announcement: { message },
  hidden: { message, hide: true },
  noMessage: { message: "" },
  blankMessage: { message: "   " },
  // The PM's "Max Lines" field is a list whose values are words: "2" is what a publish sends.
  twoLines: { message: "Free gift wrapping on every order over $50 — this week only, while the ribbon lasts!", numberOfLines: "2" },
  oneLine: { message, numberOfLines: "1" },
  leftAligned: { message, textAlign: "left" },

  // What a bad publish could send: words and out-of-range numbers in the list fields.
  badLiveLayerValues: {
    message,
    numberOfLines: 9 as unknown as AnnouncementBar01Props["numberOfLines"],
    textAlign: "justify" as "left",
    spacing: { paddingTop: "tall", paddingLeft: -14, marginBottom: "3" } as unknown as TSpacing,
  },
  badLineCountInWords: { message, numberOfLines: "two" as unknown as AnnouncementBar01Props["numberOfLines"] },
  // A stale publish from before the field was a list: a number, in range.
  lineCountAsNumber: { message, numberOfLines: 2 as unknown as AnnouncementBar01Props["numberOfLines"] },
} satisfies Record<string, AnnouncementBar01Props>;
