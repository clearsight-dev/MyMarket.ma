import { describe, expect, test } from "@jest/globals";
import app from "../../../app.json";
import { APP_INFO } from "./appInfo";

describe("APP_INFO", () => {
  test("its icon is the bundled picture app.json names as the app's icon (ENG-949)", () => {
    // Jest stands a bundled picture in as its path (jest-expo's asset transform); Metro bundles the file.
    const icon = APP_INFO.icon as unknown as { testUri: string };
    expect(app.expo.icon).toBe("./assets/icon.png");
    expect(icon.testUri).toMatch(/(^|\/)assets\/icon\.png$/);
  });
});
