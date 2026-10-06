import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import AppVersion01 from "./index";

describe("AppVersion01", () => {
  test("shows the version and, under it, the build reference, both centred", async () => {
    await renderTile(<AppVersion01 {...fixtures.versionAndReference} />);
    expect(screen.getByText("App Ver: 6.1.1")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("Ref Number: 0.0.1")).toHaveStyle({ textAlign: "center" });
  });

  test("leaves the reference out when the build has none", async () => {
    await renderTile(<AppVersion01 {...fixtures.noReference} />);
    expect(screen.getByText("App Ver: 6.1.1")).toBeOnTheScreen();
    expect(screen.queryByText(/Ref Number/)).not.toBeOnTheScreen();
  });

  test("the PM can hide the reference", async () => {
    await renderTile(<AppVersion01 {...fixtures.referenceHidden} />);
    expect(screen.getByText("App Ver: 6.1.1")).toBeOnTheScreen();
    expect(screen.queryByText("Ref Number: 0.0.1")).not.toBeOnTheScreen();
  });

  test("renders nothing without a version", async () => {
    await renderTile(<AppVersion01 {...fixtures.versionNotKnown} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("shows the PM's own labels", async () => {
    await renderTile(<AppVersion01 {...fixtures.pmWords} />);
    expect(screen.getByText("Version 6.1.1")).toBeOnTheScreen();
    expect(screen.getByText("Build 0.0.1")).toBeOnTheScreen();
  });

  test("with the labels cleared, shows the bare numbers", async () => {
    await renderTile(<AppVersion01 {...fixtures.labelsCleared} />);
    expect(screen.getByText("6.1.1")).toBeOnTheScreen();
    expect(screen.getByText("0.0.1")).toBeOnTheScreen();
  });

  test("keeps its own spacing for sides a bad publish got wrong, and takes the good ones", async () => {
    await renderTile(<AppVersion01 {...fixtures.badSpacing} />);
    const block = screen.getByText("App Ver: 6.1.1").parent;
    expect(block).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 12 });
  });
});
