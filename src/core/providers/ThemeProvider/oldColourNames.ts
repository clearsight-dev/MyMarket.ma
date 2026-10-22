/**
 * TEMPORARY, while the tiles move to the six colours (docs/six-colours-recipe.md, 2026-10-22).
 *
 * The names the theme dropped on 2026-10-22, each with what it draws until every tile is converted: the
 * base's own colour, or, for `text`, the theme's onBackground (its new name). It keeps a tile not yet
 * converted looking as before; a converted tile never names these. `check:tiles` lists the tiles that still
 * do (scripts/lib/old-colour-names-allowed.json) and fails any other use.
 *
 * The batch that converts the last tile deletes this file and its one use in themeTokens.ts. From then an
 * old name is no colour anywhere: a tile draws its own default (docs/ARCHITECTURE.md §7.3.1).
 */
export const OLD_COLOUR_NAMES: Readonly<Record<string, string>> = {
  text: "colors.onBackground",
  secondary: "#111111",
  surface: "#F1F1F1",
  elevated: "#FFFFFF",
  border: "#E2E2E2",
  muted: "#707070",
  success: "#111111",
  warning: "#111111",
  destructive: "#B3261E",
  info: "#111111",
  brandSoft: "#E2E2E2",
  icon: "colors.onBackground",
  control: "#D4D4D4",
  hairline: "#ECECEC",
  emptyIcon: "colors.onBackground",
  dotInactive: "#B8B8B8",
  logout: "#585858",
  scrim: "rgba(17,17,17,0.45)",
  backdrop: "rgba(0,0,0,0.2)",
  backdropStrong: "rgba(17,17,17,0.4)",
  overlay: "#111111",
  videoIcon: "colors.onBackground",
};
