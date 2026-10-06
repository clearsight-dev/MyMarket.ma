import type { TSpacing } from "@tiledev/types";
import type { LiveReactionButton01Props, LiveReactionChoice } from "./index";

/** The app's reaction set (src/core/liveReactions.ts): Freckled Poppy's and old Amore's four. */
const reactions: LiveReactionChoice[] = [
  { id: "heart", emoji: "❤️", label: "Love it", reactionUrl: "https://cdn.example.com/heart.png" },
  { id: "fire", emoji: "🔥", label: "Fire", reactionUrl: "https://cdn.example.com/fire.png" },
  { id: "heartEyes", emoji: "😍", label: "Heart eyes", reactionUrl: "https://cdn.example.com/heart-eyes.png" },
  { id: "mindBlown", emoji: "🤯", label: "Mind blown", reactionUrl: "https://cdn.example.com/mind-blown.png" },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  ready: { choices: reactions },
  // Nothing to send: no button.
  noReactions: { choices: [] },
  // The show isn't on air: nothing.
  hidden: { visible: false, choices: reactions },
  relabelled: { choices: reactions, buttonLabel: "React", closeLabel: "Done reacting", icon: "heart-outline" },
  // Every word field cleared, and the reactions' own names: each falls back (the emoji speaks for itself).
  wordsCleared: { choices: reactions.map((choice) => ({ ...choice, label: "" })), buttonLabel: "", closeLabel: "", icon: "" },
  restyled: {
    choices: reactions,
    buttonColor: "colors.scrim",
    openButtonColor: "colors.primary",
    iconColor: "colors.accent",
    openIcon: "heart",
    trayColor: "#00000099",
    spacing: { marginLeft: 6 } as TSpacing,
  },
  // What a bad publish could send: an icon Ionicons doesn't have, numbers where colours go, a broken spacing.
  badLiveLayerValues: {
    choices: reactions,
    icon: "not-an-icon",
    openIcon: "constructor",
    iconColor: 5 as unknown as string,
    openButtonColor: 7 as unknown as string,
    trayColor: "",
    spacing: { marginLeft: "x" } as unknown as TSpacing,
  },
} satisfies Record<string, LiveReactionButton01Props>;
