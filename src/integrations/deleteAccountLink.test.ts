import { describe, expect, test } from "@jest/globals";
import { deleteAccountLink } from "./deleteAccountLink";

const FORM = "https://docs.google.com/forms/d/e/form/viewform";

describe("deleteAccountLink", () => {
  test("a blanked label and address are filled in, the styling kept", () => {
    expect(deleteAccountLink({ label: "", url: "", dividerColor: "#E4E3E3" }, FORM)).toEqual({
      label: "Delete my account",
      url: FORM,
      dividerColor: "#E4E3E3",
    });
  });
  test("published words and address win", () => {
    expect(deleteAccountLink({ label: "Delete Account", url: "https://x.example/delete" }, FORM)).toEqual({
      label: "Delete Account",
      url: "https://x.example/delete",
    });
  });
});
