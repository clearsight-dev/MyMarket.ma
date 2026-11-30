import type { Replay } from "@tiledev/sdk-apptile-live-selling";
import type { UpcomingLiveLastReplay01Props } from "./index";

/** A recording as `useReplays` gives it; only what the card reads has a value. */
function replay(overrides: Partial<Replay> = {}): Replay {
  return {
    id: "feed-301",
    streamingId: "show-301",
    title: "Holiday Jewelry Live, Part 2",
    videoUrl: "https://cdn.example.com/replays/feed-301/playlist.m3u8",
    thumbnailUrl: "https://cdn.example.com/replays/feed-301/frame.jpg",
    coverUrl: "https://cdn.example.com/replays/feed-301/cover.jpg",
    productIds: ["gid://shopify/Product/1", "gid://shopify/Product/2", "gid://shopify/Product/3"],
    viewCount: 412,
    publishedAt: "2026-11-24T20:58:00Z",
    ...overrides,
  };
}

export const replays = {
  latest: replay(),
  oneItem: replay({ id: "feed-302", productIds: ["gid://shopify/Product/9"] }),
  noProducts: replay({ id: "feed-303", productIds: [] }),
  // No cover: the frame grab.
  frameOnly: replay({ id: "feed-304", coverUrl: null }),
  noPicture: replay({ id: "feed-305", coverUrl: null, thumbnailUrl: null, publishedAt: null }),
};

export const fixtures = {
  latest: { replay: replays.latest },
  oneItem: { replay: replays.oneItem },
  noProducts: { replay: replays.noProducts },
  frameOnly: { replay: replays.frameOnly },
  noPicture: { replay: replays.noPicture },
  none: { replay: null },
  noHeading: { replay: replays.latest, showTitle: false },
  hidden: { replay: replays.latest, hide: true },
  restyled: {
    replay: replays.latest,
    title: "Missed the last one?",
    replayLabel: "Recorded",
    itemsLabel: "{count} pieces",
    cardColor: "#1B1B1B",
    cardTextColor: "#FFFFFF",
    cardDetailsColor: "#BDBDBD",
    imageSize: 90,
    cardRadius: 4,
  },
} satisfies Record<string, UpcomingLiveLastReplay01Props>;
