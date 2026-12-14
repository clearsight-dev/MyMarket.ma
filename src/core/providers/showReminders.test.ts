import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { liveSelling } from "@tiledev/sdk-apptile-live-selling";
import { act, renderHook } from "@testing-library/react-native";
import { remindShow, resetShowReminders, unremindShow, useShowReminders } from "./showReminders";

/** The phone's record, as the SDK keeps it: written once a count lands, cleared once it's taken back. */
let counted = false;
let count = 0;
const streams = liveSelling.streams as unknown as Record<"countReminder" | "uncountReminder" | "isReminded", jest.Mock<(id: string) => Promise<unknown>>>;

beforeEach(() => {
  resetShowReminders();
  jest.clearAllMocks();
  counted = false;
  count = 0;
  streams.isReminded.mockImplementation(async () => counted);
  streams.uncountReminder.mockImplementation(async () => {
    if (!counted) return null;
    counted = false;
    count -= 1;
    return count;
  });
});

describe("showReminders", () => {
  test("Remove reminder tapped while Remind me is still counting waits for it, then takes it back (ENG-1065)", async () => {
    let land: () => void = () => undefined;
    streams.countReminder.mockImplementation(
      () =>
        new Promise((resolve) => {
          land = () => {
            counted = true;
            count += 1;
            resolve(count);
          };
        }),
    );
    const reminding = remindShow("s1");
    const removing = unremindShow("s1");
    // The count is on its way; the undo isn't sent before it lands: the SDK would find nothing to take back.
    while (streams.countReminder.mock.calls.length === 0) await Promise.resolve();
    for (let tick = 0; tick < 10; tick += 1) await Promise.resolve();
    expect(streams.uncountReminder).not.toHaveBeenCalled();
    land();
    expect(await reminding).toBe(1);
    expect(await removing).toBe(0);
    // Counted once and taken back once: the show's count is where it started, and this phone isn't on it.
    expect(count).toBe(0);
    expect(counted).toBe(false);
  });

  test("the count a tap answered stands on that screen; a screen opened later starts from its own read", async () => {
    streams.countReminder.mockImplementation(async () => {
      counted = true;
      count = 5;
      return count;
    });
    const before = await renderHook(() => useShowReminders(["s1"]));
    await act(async () => {
      await remindShow("s1");
    });
    expect(before.result.current.countOf("s1")).toBe(5);
    jest.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
    const later = await renderHook(() => useShowReminders(["s1"]));
    expect(later.result.current.countOf("s1")).toBeUndefined();
    expect(later.result.current.isReminded("s1")).toBe(true);
    jest.mocked(Date.now).mockRestore();
  });
});
