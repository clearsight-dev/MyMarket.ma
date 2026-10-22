import type { TSpacing } from "@tiledev/types";
import type { LiveReactionButton01Props } from "./index";

/** The shared four in slots 1–4, with test pictures. */
const reactions: LiveReactionButton01Props = {
  reaction1Emoji: "❤️",
  reaction1Label: "Love it",
  reaction1PictureUrl: "https://cdn.example.com/heart.png",
  reaction2Emoji: "🔥",
  reaction2Label: "Fire",
  reaction2PictureUrl: "https://cdn.example.com/fire.png",
  reaction3Emoji: "😍",
  reaction3Label: "Heart eyes",
  reaction3PictureUrl: "https://cdn.example.com/heart-eyes.png",
  reaction4Emoji: "🤯",
  reaction4Label: "Mind blown",
  reaction4PictureUrl: "https://cdn.example.com/mind-blown.png",
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  ready: { ...reactions },
  // Nothing published: the four built-in reactions and their pictures on Apptile's CDN.
  defaults: {},
  // Every reaction's emoji cleared: nothing to send, no button.
  noReactions: { reaction1Emoji: "", reaction2Emoji: "", reaction3Emoji: "", reaction4Emoji: "" },
  // The show isn't on air: nothing.
  hidden: { visible: false, ...reactions },
  // A PM's edits: Fire removed (its emoji cleared), a fifth added, a sixth left out for its http picture.
  editedSlots: {
    ...reactions,
    reaction2Emoji: "",
    reaction5Emoji: "👏",
    reaction5Label: "Clap",
    reaction5PictureUrl: "https://cdn.example.com/clap.png",
    reaction6Emoji: "😂",
    reaction6PictureUrl: "http://cdn.example.com/laugh.png",
  },
  relabelled: { ...reactions, buttonLabel: "React", closeLabel: "Done reacting", icon: "heart-outline" },
  // Every word field cleared, and the reactions' own names: each falls back (the emoji speaks for itself).
  wordsCleared: {
    ...reactions,
    reaction1Label: "",
    reaction2Label: "",
    reaction3Label: "",
    reaction4Label: "",
    buttonLabel: "",
    closeLabel: "",
    icon: "",
  },
  restyled: {
    ...reactions,
    buttonColor: "rgba(17,17,17,0.45)",
    openButtonColor: "colors.primary",
    iconColor: "colors.accent",
    openIcon: "heart",
    trayColor: "#00000099",
    spacing: { marginLeft: 6 } as TSpacing,
  },
  // One picture button that sends reaction 1 at once, with no tray.
  singlePicture: { ...reactions, buttonStyle: "single", buttonPictureUrl: "https://cdn.example.com/sparkle.png", pictureSize: 26 },
  // A single button whose reaction 1 is cleared: it sends the next one.
  singleWithoutReaction1: { ...reactions, buttonStyle: "single", reaction1Emoji: "" },
  // The tray's button with a picture at its default size.
  trayPicture: { ...reactions, buttonPictureUrl: "https://cdn.example.com/sparkle.png" },
  // What a bad publish could send for these: an unknown style, an http picture, a size out of range.
  badPictureValues: { ...reactions, buttonStyle: "burst" as "tray", buttonPictureUrl: "http://cdn.example.com/sparkle.png", pictureSize: 90 },
  pictureTooBig: { ...reactions, buttonPictureUrl: "https://cdn.example.com/sparkle.png", pictureSize: 90 },
  // What a bad publish could send: an icon Ionicons doesn't have, numbers where colours and an emoji
  // go, a broken spacing.
  badLiveLayerValues: {
    ...reactions,
    reaction3Emoji: 7 as unknown as string,
    icon: "not-an-icon",
    openIcon: "constructor",
    iconColor: 5 as unknown as string,
    openButtonColor: 7 as unknown as string,
    trayColor: "",
    spacing: { marginLeft: "x" } as unknown as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a name cut short.
  badColours: { ...reactions, buttonColor: "#12", openButtonColor: "white-ish", iconColor: "  ", trayColor: "colors." },
} satisfies Record<string, LiveReactionButton01Props>;
