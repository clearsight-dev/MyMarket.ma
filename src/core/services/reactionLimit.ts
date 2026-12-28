/**
 * The reaction limit on a live show (decided 2026-10-22, as 33.2.0's Live, for every app): 15 reactions a
 * viewer, back to 15 each time the host features another product; a tap past it sends nothing and the app's
 * toast says so. Since sdk-apptile-live-selling 0.16.0 (Sahil's PR #20) the limit is an app option, off unless
 * set, and the SDK calls `onReactionLimitReached` instead of handing the reaction button a notice, so the app
 * sets both (App.tsx's live-selling provider). The toast's words are the reaction button's Live Layer field
 * (`live.tile4.limitMessage`), read here so the PM's words still apply.
 */

/** Taps a viewer may react with, refilled each time the host features another product. */
export const REACTION_LIMIT = 15;

/** Where the PM's words for the toast are published: the Live screen's reaction button. */
export const REACTION_LIMIT_WORDS_PATH = ["live", "tile4", "limitMessage"] as const;

/** The toast when the PM has published no words. */
export const DEFAULT_REACTION_LIMIT_WORDS = "Please wait before reacting again.";

/** The toast's words: the PM's when published (not blank), else the default. */
export function reactionLimitWords(published: unknown): string {
  return typeof published === "string" && published.trim() ? published : DEFAULT_REACTION_LIMIT_WORDS;
}
