import { describe, expect, test } from "@jest/globals";
import type { LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { picturesToSave } from "./showPicturesForLiveActivities";

const NOW = Date.UTC(2026, 9, 9, 12, 0, 0);
const HOUR = 60 * 60 * 1000;
const show = (overrides: Partial<LiveStream>) =>
  ({ streamingId: "s", title: "Show", status: "scheduled", thumbnailUrl: "https://cdn.apptile.io/show.png", scheduledAtMs: NOW + HOUR, ...overrides }) as LiveStream;

// Decided 2026-10-09, Head of Engineering: the Live Activity card shows the show's picture, which the app
// saves for it beforehand.
describe("the show pictures saved for the Live Activity card", () => {
  test("a show on air and an upcoming one; each picture once", () => {
    const shows = [
      show({ status: "live", thumbnailUrl: "https://cdn.apptile.io/live.png", scheduledAtMs: NOW - 3 * HOUR }),
      show({ thumbnailUrl: "https://cdn.apptile.io/friday.png" }),
      show({ thumbnailUrl: "https://cdn.apptile.io/friday.png", streamingId: "again" }),
    ];
    expect(picturesToSave(shows, NOW)).toEqual(["https://cdn.apptile.io/live.png", "https://cdn.apptile.io/friday.png"]);
  });

  test("leaves out ended shows, stale \"scheduled\" ones, and shows without a usable picture", () => {
    const shows = [
      show({ status: "ended" as LiveStream["status"] }),
      // Scheduled for 2025 and never started: Amore's list keeps a few.
      show({ scheduledAtMs: NOW - 300 * 24 * HOUR, thumbnailUrl: "https://cdn.apptile.io/old.png" }),
      show({ thumbnailUrl: null }),
      show({ thumbnailUrl: "file:///local.png" }),
      // Started half an hour late: still saved.
      show({ scheduledAtMs: NOW - HOUR / 2, thumbnailUrl: "https://cdn.apptile.io/late.png" }),
    ];
    expect(picturesToSave(shows, NOW)).toEqual(["https://cdn.apptile.io/late.png"]);
  });
});
