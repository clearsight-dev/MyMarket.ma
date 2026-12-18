import { describe, expect, test } from "@jest/globals";
import { avatarUrlForPic, shopperPicOf } from "./pic";

describe("shopper photo keys", () => {
  test("a valid pic becomes its CDN address, 96 wide unless asked", () => {
    expect(avatarUrlForPic("72983904343/8423956545617/k3x9p2m1qz")).toBe("https://bcdn.apptile.io/shopper-avatars/72983904343/8423956545617/k3x9p2m1qz/96.webp");
    expect(avatarUrlForPic("1/2/abcd1234", 256)).toBe("https://bcdn.apptile.io/shopper-avatars/1/2/abcd1234/256.webp");
  });

  test("anything else is no photo", () => {
    for (const bad of [undefined, null, "", 42, "1/2", "1/2/ABCD1234", "1/2/abc", "../1/2/abcd1234", "1/2/abcd1234/x", "1/2/abcd1234\n", "https://x.com/a.png"]) {
      expect(shopperPicOf(bad)).toBeNull();
      expect(avatarUrlForPic(bad)).toBeNull();
    }
  });
});
