import type { ChatButton01Props } from "./index";

/** Props for each state the tile can be in. */
export const fixtures = {
  whatsapp: { url: "https://wa.me/212000000000" },
  noAddress: {},
  badAddress: { url: "javascript:alert(1)" },
} satisfies Record<string, ChatButton01Props>;
