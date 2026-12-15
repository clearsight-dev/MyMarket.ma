/**
 * The tiles' declared package versions (scripts/lib/sdk-symbols.mjs): every real tile passes, and each
 * refusal fires on a real tile's record with one thing broken. Also how a use is named, and how the
 * table's "since" is counted.
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import ts from "typescript";
import { ROOT } from "./ast.mjs";
import { SYMBOL_VERSIONS, compareVersions, dependencyProblems, lowestVersion, memberName, sinceVersion, tileUses } from "./sdk-symbols.mjs";
import { readTileMeta, tileNames } from "./tile-meta.mjs";

const appPackages = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).dependencies;
const symbolVersions = JSON.parse(fs.readFileSync(path.join(ROOT, SYMBOL_VERSIONS), "utf8"));
const usesByTile = tileUses();

const wiringPackagesOf = (tile) =>
  new Set(
    JSON.parse(fs.readFileSync(path.join(ROOT, "src/components/modules", tile, "wiring.json"), "utf8"))
      .imports.map(({ from }) => from)
      .filter((from) => !from.startsWith("@/") && !from.startsWith("@tiledev/") && from !== "react" && from !== "react-native")
      .map((from) => (from.startsWith("@") ? from.split("/").slice(0, 2).join("/") : from.split("/")[0])),
  );

/** A tile's dependency problems with `change` applied to a copy of its declared ranges and of the table. */
function problemsAfter(tile, change = () => {}) {
  const declared = { ...readTileMeta(tile).dependencies };
  const versions = structuredClone(symbolVersions);
  change(declared, versions);
  return dependencyProblems({ declared, uses: usesByTile.get(tile).uses, wiringPackages: wiringPackagesOf(tile), appPackages, symbolVersions: versions });
}

function assertRefused(problems, pattern) {
  assert.ok(problems.some((problem) => pattern.test(problem)), `expected a problem matching ${pattern}, got:\n  ${problems.join("\n  ") || "(none)"}`);
}

test("every tile declares what it and its wiring use", () => {
  for (const tile of tileNames()) {
    assert.deepEqual(usesByTile.get(tile).problems, [], tile);
    assert.deepEqual(problemsAfter(tile), [], tile);
  }
});

describe("refused", () => {
  test("a version older than a field the wiring reads: Store Credit's Retry came in sdk-shopify 0.19.0", () => {
    assertRefused(
      problemsAfter("StoreCreditLedger01", (declared) => (declared["@tiledev/sdk-shopify"] = "^0.18.0")),
      /"@tiledev\/sdk-shopify": "\^0\.18\.0" is older than the tile needs: StoreCreditPage\.retry \(wiring\.json\) came in 0\.19\.0/,
    );
  });

  test("a hook only the wiring imports, not declared: the morning's four tiles (2026-10-19)", () => {
    assertRefused(
      problemsAfter("RecentlyViewed01", (declared) => delete declared["@tiledev/sdk-shopify"]),
      // Since 2026-10-21 its wiring takes the card size from the SDK too, which came later than the hook.
      /doesn't declare "@tiledev\/sdk-shopify".*declare "\^0\.21\.0", the release that added CARD_IMAGE/,
    );
  });

  test("the newest need wins: LivePlayer01's autoPip (live-selling 0.3.0) is under its wiring's useLivePage (0.14.0)", () => {
    // Since 2026-10-21 the Live screen's page model is the SDK's, so the wiring needs more than the tile's own
    // prop on LiveVideoTarget; the problem names the newest need.
    assertRefused(
      problemsAfter("LivePlayer01", (declared) => (declared["@tiledev/sdk-apptile-live-selling"] = "^0.2.0")),
      /"\^0\.2\.0" is older than the tile needs: useLivePage \(wiring\.json\) came in 0\.14\.0/,
    );
  });

  test("a version newer than this app's: a drop would raise an app further than needed", () => {
    assertRefused(problemsAfter("StoreCreditLedger01", (declared) => (declared["@tiledev/sdk-shopify"] = "^0.99.0")), /is newer than this app's \d+\.\d+\.\d+/);
  });

  test("a range with no lowest version", () => {
    assertRefused(problemsAfter("StoreCreditLedger01", (declared) => (declared["@tiledev/sdk-shopify"] = "latest")), /"latest" names no lowest version: write "\^0\.19\.0"/);
  });

  test("a name the table doesn't list: a newer SDK's feature can't slip in unlisted", () => {
    assertRefused(
      problemsAfter("StoreCreditLedger01", (declared, versions) => delete versions["@tiledev/sdk-shopify"]["StoreCreditPage.retry"]),
      /wiring\.json {2}uses StoreCreditPage\.retry from @tiledev\/sdk-shopify, which scripts\/lib\/sdk-symbol-versions\.json doesn't list/,
    );
  });

  test("a package only the wiring imports, not declared", () => {
    assertRefused(problemsAfter("ProductGrid01", (declared) => delete declared["@react-navigation/native"]), /wiring\.json {2}imports "@react-navigation\/native", which meta\.json doesn't declare: declare "\^7\.4\.1"/);
  });

  test("another package at a range other than this app's", () => {
    // The app's own range, read from package.json, so an SDK upgrade doesn't break the test.
    const appRange = appPackages["expo-video"].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assertRefused(
      problemsAfter("VideoBanner01", (declared) => (declared["expo-video"] = "~3.0.0")),
      new RegExp(`"expo-video": "~3\\.0\\.0" isn't this app's "${appRange}"`),
    );
  });
});

describe("better on newer", () => {
  test("a member the tile's own type declares too sets no minimum: VariantSelector01's pre-order (sdk-shopify 0.19.0)", () => {
    const preorder = usesByTile.get("VariantSelector01").uses.get("@tiledev/sdk-shopify").get("OptionValueState.preorder");
    assert.equal(preorder.required, false);
    assert.equal(symbolVersions["@tiledev/sdk-shopify"]["OptionValueState.preorder"], "0.19.0");
    // Its floor is its wiring's card size (CARD_IMAGE, 0.21.0, since 2026-10-21), not the pre-order member.
    assert.equal(readTileMeta("VariantSelector01").dependencies["@tiledev/sdk-shopify"], "^0.21.0");
  });
});

describe("a use's name", () => {
  const declarations = (source) => {
    const sourceFile = ts.createSourceFile("index.d.ts", source, ts.ScriptTarget.Latest, true);
    const names = [];
    const visit = (node) => {
      const name = memberName(node);
      if (name) names.push(name);
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    return names;
  };

  test("what holds it, then its own: fields, nested fields, an argument by its place, an option of it", () => {
    assert.deepEqual(
      declarations(`
        export interface StoreCreditPage { retry: () => void; history: { loadMore(): void } }
        export declare function useSignIn(options?: { alertOnFailure?: boolean }): void;
        export declare const DefaultEvents: { readonly PRODUCT_VIEW: "productView" };
        export declare function formatMoney(money: Money): string;
      `),
      ["StoreCreditPage.retry", "StoreCreditPage.history", "StoreCreditPage.history.loadMore", "useSignIn(1)", "useSignIn(1).alertOnFailure", "DefaultEvents.PRODUCT_VIEW", "formatMoney(1)"],
    );
  });

  test("an export is not a member: it's named by its export", () => {
    assert.deepEqual(declarations("export declare function useStoreCreditPage(): StoreCreditPage; export type Money = string;"), []);
  });
});

describe("versions", () => {
  test("the lowest a range allows", () => {
    assert.equal(lowestVersion("^0.17.0"), "0.17.0");
    assert.equal(lowestVersion("~5.6.0"), "5.6.0");
    assert.equal(lowestVersion("0.5.1"), "0.5.1");
    assert.equal(lowestVersion("latest"), null);
  });

  test("0.9.1 comes before 0.10.0", () => {
    assert.ok(compareVersions("0.9.1", "0.10.0") < 0);
    assert.equal(compareVersions("0.19.0", "0.19.0"), 0);
  });

  test("since: the oldest release from which every later one has it, a name dropped and back counting from its return", () => {
    const releases = [
      { version: "0.1.0", names: new Set(["a", "b"]) },
      { version: "0.2.0", names: new Set(["a"]) },
      { version: "0.3.0", names: new Set(["a", "b", "c"]) },
    ];
    assert.equal(sinceVersion(releases, "a"), "0.1.0");
    assert.equal(sinceVersion(releases, "b"), "0.3.0");
    assert.equal(sinceVersion(releases, "c"), "0.3.0");
    assert.equal(sinceVersion(releases, "d"), null);
  });
});
