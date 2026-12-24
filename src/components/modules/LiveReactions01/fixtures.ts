import type { FloatingReaction } from "@tiledev/sdk-apptile-live-selling";
import type { LiveReactions01Props } from "./index";

const HEART = "https://cdn.example.com/heart.png";
const FIRE = "https://cdn.example.com/fire.png";
/** The reactions this app sends (the Live screen passes LiveReactionButton01's `reactionChoicesOf`). */
const choices = [
  { emoji: "❤️", reactionUrl: HEART },
  { emoji: "🔥", reactionUrl: FIRE },
];

/** `count` reactions, as the room sends them: newest last. */
export function reactionsFrom(count: number, reactionUrl = HEART): FloatingReaction[] {
  return Array.from({ length: count }, (_, index) => ({ id: `r${index + 1}`, reactionUrl, userName: "Jess", createdAt: 1_000 + index }));
}

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  oneHeartBurst: { reactions: reactionsFrom(1), reactionStyle: "multiple", choices },
  oneHeartSingle: { reactions: reactionsFrom(1), reactionStyle: "single", choices },
  // A busy room: 12 reactions in the air at once.
  busyRoom: { reactions: reactionsFrom(12, FIRE), reactionStyle: "multiple", choices },
  // A reaction from the host's dashboard or the web, with a picture this app has no emoji for.
  fromElsewhere: { reactions: reactionsFrom(1, "https://cdn.example.com/clap.png"), reactionStyle: "single", choices },
  // Another viewer's, on a Cloudflare or Bunny show: the room names the emoji, not a picture.
  fromAnotherViewer: { reactions: [...reactionsFrom(1, "🔥"), { ...reactionsFrom(2, "❤️")[1] }], reactionStyle: "single", choices },
  quiet: { reactions: [], choices },
  hidden: { visible: false, reactions: reactionsFrom(1), choices },
  bigEmoji: { reactions: reactionsFrom(1), reactionStyle: "single", choices, emojiSize: 44 },
  // What a bad publish could send: words where the size goes.
  badLiveLayerValues: { reactions: reactionsFrom(1), reactionStyle: "single", choices, emojiSize: "huge" as unknown as number },
  tooBig: { reactions: reactionsFrom(1), reactionStyle: "single", choices, emojiSize: 400 },
} satisfies Record<string, LiveReactions01Props>;
