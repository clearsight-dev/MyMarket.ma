import { describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useBlockedNames } from "./useBlockedNames";

// Jest lets a mock factory read only names that start with "mock".
let mockPublished: unknown;
jest.mock("@/core/providers", () => ({
  useLL: (path: readonly string[]) => (path.join(".") === "settings.live.blockedNames" ? mockPublished : undefined),
}));

const namesFor = async (published: unknown) => {
  mockPublished = published;
  return (await renderHook(() => useBlockedNames())).result.current;
};

describe("the names nobody watching may use (Settings › Live Room)", () => {
  test("unset, empty or unreadable: the SDK's own, Host and Moderator", async () => {
    for (const published of [undefined, [], [{ name: "" }, { name: "   " }], "Host", 3, [{}], [null]]) {
      expect(await namesFor(published)).toEqual(["Host", "Moderator"]);
    }
  });

  test("the PM's list replaces it, each name trimmed; a row that isn't a name is left out", async () => {
    expect(await namesFor([{ name: " Host " }, { name: "Moderator" }, { name: "Amore Fashion" }, { name: 4 }, null])).toEqual([
      "Host",
      "Moderator",
      "Amore Fashion",
    ]);
    // Plain words as rows read too.
    expect(await namesFor(["Host", "Admin"])).toEqual(["Host", "Admin"]);
  });

  test("at most 15, the field's limit", async () => {
    const many = Array.from({ length: 20 }, (_, index) => ({ name: `Team ${index}` }));
    expect(await namesFor(many)).toHaveLength(15);
  });
});
