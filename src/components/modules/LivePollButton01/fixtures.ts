import type { LivePollView } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { LivePollButton01Props } from "./index";

/**
 * The poll the host opened on 2026-10-05 (show `h2rorgm7po`, `poll_uuid` "lvp-4ycp34bfts"), as the SDK
 * hands it over (`session.poll`): option ids as strings, each choice with its count and share.
 */
const open: LivePollView = {
  pollUuid: "lvp-4ycp34bfts",
  question: "How is Poll?",
  choices: [
    { optionId: "1", text: "Good", votes: 0, percent: 0 },
    { optionId: "2", text: "Fine", votes: 0, percent: 0 },
    { optionId: "3", text: "Bad", votes: 0, percent: 0 },
  ],
  totalVotes: 0,
  votedOptionId: null,
};

/** The same poll after a busy minute, before this phone votes: the tally is there but hidden. */
const busy: LivePollView = {
  ...open,
  choices: [
    { optionId: "1", text: "Good", votes: 12, percent: 60 },
    { optionId: "2", text: "Fine", votes: 6, percent: 30 },
    { optionId: "3", text: "Bad", votes: 2, percent: 10 },
  ],
  totalVotes: 20,
};

/** This phone voted "Good". */
const voted: LivePollView = { ...busy, votedOptionId: "1" };

const poster = "https://cdn.apptile.io/live/h2rorgm7po/poster.jpg";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  open: { poll: open, logoUrl: poster },
  busy: { poll: busy, logoUrl: poster },
  oneVote: { poll: { ...open, totalVotes: 1, choices: [{ ...open.choices[0], votes: 1, percent: 100 }, open.choices[1], open.choices[2]] } },
  sheetOpen: { poll: busy, logoUrl: poster, sheetVisible: true },
  // No poster on the show: a chart icon in the ring.
  sheetOpenNoPoster: { poll: busy, sheetVisible: true },
  voted: { poll: voted, logoUrl: poster, sheetVisible: true },
  // No poll open, or the screen hides it (the show isn't on air): nothing.
  noPoll: { poll: null },
  hidden: { visible: false, poll: open },
  relabelled: {
    poll: busy,
    sheetVisible: true,
    label: "Quick poll",
    sheetTitle: "Your say",
    promptLabel: "Vote first",
    voteCountLabel: "{count} answers",
    footerVoteCountLabel: "{count} answers so far",
    chipAccessibilityLabel: "{label} with {count} answers",
    voteForLabel: "Choose {option}",
    closeLabel: "Done",
  },
  // Every word cleared in the dashboard: the defaults stand in.
  wordsCleared: {
    poll: voted,
    sheetVisible: true,
    label: "",
    sheetTitle: "",
    promptLabel: "",
    voteCountLabel: "",
    oneVoteLabel: "",
    footerVoteCountLabel: "",
    chipAccessibilityLabel: "",
    voteForLabel: "",
    resultLabel: "",
    closeLabel: "",
  },
  restyled: {
    poll: voted,
    sheetVisible: true,
    chipColor: "colors.primary",
    chipTextColor: "#FFF8E1",
    sheetColor: "#F1F1F1",
    textColor: "colors.primary",
    optionColor: "#F1F1F1",
    barColor: "colors.accent",
    pickedBarColor: "#111111",
    pickedTextColor: "colors.primary",
    sheetHeightPercent: 50,
    spacing: { marginTop: 4, marginRight: 20 } as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    poll: voted,
    sheetVisible: true,
    chipColor: "#12",
    chipTextColor: "cream-ish",
    sheetColor: "",
    textColor: "  ",
    optionColor: 7 as unknown as string,
    barColor: "colors.",
    pickedBarColor: "blue-ish",
    pickedTextColor: "#12",
  },
  // What a bad publish could send: numbers where words and colours go, a height out of range, a broken spacing.
  badLiveLayerValues: {
    poll: voted,
    sheetVisible: true,
    label: 7 as unknown as string,
    voteCountLabel: false as unknown as string,
    chipColor: 4 as unknown as string,
    textColor: "",
    pickedBarColor: 9 as unknown as string,
    pickedTextColor: "",
    sheetHeightPercent: "tall" as unknown as number,
    spacing: { marginTop: "far", marginRight: -1 } as unknown as TSpacing,
  },
  tooTall: { poll: busy, sheetVisible: true, sheetHeightPercent: 140 },
} satisfies Record<string, LivePollButton01Props>;
