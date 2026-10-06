import type { LiveReactionChoice } from "@/components/modules";

/**
 * Where the reaction pictures live (Freckled Poppy's and old Amore's `reactionsCdn`): Apptile's CDN,
 * under Amore's own Apptile app id (`c6a46a39-…`, the live-selling company's `app_id`, read 2026-10-05;
 * Freckled Poppy's copy took it for another app's). The host's dashboard and the web viewer draw the
 * picture a reaction names, so these addresses are what the app must send.
 */
const REACTIONS_CDN = "https://cdn.apptile.io/c6a46a39-83b1-4306-871a-fd2050d9c641";

/**
 * The reactions a shopper can send from the Live screen's tray (`LiveReactionButton01`), top to
 * bottom: Freckled Poppy's and old Amore's four. The app draws the emoji; the room is sent the
 * picture's address.
 */
export const LIVE_REACTIONS: LiveReactionChoice[] = [
  { id: "heart", emoji: "❤️", label: "Love it", reactionUrl: `${REACTIONS_CDN}/64d4af30-bbd0-4f5a-b7e7-ef1f4505eca6/original-480x480.png` },
  { id: "fire", emoji: "🔥", label: "Fire", reactionUrl: `${REACTIONS_CDN}/c85b09fe-6923-4a6e-8b9a-54a64a8ec564/original-480x480.png` },
  { id: "heartEyes", emoji: "😍", label: "Heart eyes", reactionUrl: `${REACTIONS_CDN}/73392450-b147-481e-a67d-66c92904b233/original-480x480.png` },
  { id: "mindBlown", emoji: "🤯", label: "Mind blown", reactionUrl: `${REACTIONS_CDN}/c3dd1799-84cf-44e6-80b4-3792579b6f1d/original.png` },
];

/**
 * The emoji for each picture above, for the floating reactions (`LiveReactions01`): drawn as text, with
 * nothing to download. A reaction sent from elsewhere (the host's dashboard, the web) isn't here and
 * draws its picture.
 */
export const EMOJI_BY_REACTION_URL: Readonly<Record<string, string>> = Object.fromEntries(
  LIVE_REACTIONS.map((reaction) => [reaction.reactionUrl, reaction.emoji]),
);
