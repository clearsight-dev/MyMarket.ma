// The patches in patches/ reach the build (ENG-1255). Expo's modules ship their Android code already
// compiled, and Gradle uses that unless package.json's expo.autolinking.android.buildFromSource names the
// module: without it a patch to its Kotlin changes nothing, silently.
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, test } from "node:test";

const root = new URL("../../", import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), "utf8");
const packageJson = JSON.parse(read("package.json"));
const lockedPackages = JSON.parse(read("package-lock.json")).packages;

/** Each patch file: the package and version it is for (`@scope+name+1.2.3.patch`), and its text. */
const patches = fs
  .readdirSync(new URL("patches/", root))
  .filter((file) => file.endsWith(".patch") && !file.startsWith("._"))
  .map((file) => {
    const parts = file.slice(0, -".patch".length).split("+");
    const version = parts.pop();
    return { file, name: parts.join("/"), version, text: read(`patches/${file}`) };
  });

describe("patches reach the build", () => {
  test("each is for the version package-lock.json installs", () => {
    for (const { file, name, version } of patches) {
      assert.equal(lockedPackages[`node_modules/${name}`]?.version, version, file);
    }
  });

  test("a patch to a precompiled module's Android code has the module built from source", () => {
    const builtFromSource = packageJson.expo.autolinking.android.buildFromSource ?? [];
    for (const { file, name, text } of patches) {
      const config = new URL(`node_modules/${name}/expo-module.config.json`, root);
      const precompiled = fs.existsSync(config) && !!JSON.parse(fs.readFileSync(config, "utf8")).android?.publication;
      if (!precompiled || !text.includes(`+++ b/node_modules/${name}/android/`)) continue;
      assert.ok(builtFromSource.includes(name), `${file}: add "${name}" to expo.autolinking.android.buildFromSource`);
    }
  });

  test("the picture-in-picture patches are there: Android's window shape, and iOS's WebRTC window events (ENG-1255, ENG-1257)", () => {
    const patchFor = (name) => patches.find((patch) => patch.name === name)?.text ?? "";
    assert.match(patchFor("expo-video"), /\+.*calculateCurrentPipAspectRatio\(\)/);
    // Without this one, any video view coming or going takes a live show's window away on Android.
    assert.match(patchFor("expo-video"), /\+\s+if \(turnedOff\) \{/);
    // The co-hosts in iOS's window.
    assert.match(patchFor("react-native-webrtc"), /\+- \(void\)setHostPlace:/);
    for (const event of ["onIOSPIPStart", "onIOSPIPStop"]) {
      assert.match(patchFor("react-native-webrtc"), new RegExp(`\\+RCT_EXPORT_VIEW_PROPERTY\\(${event}, RCTDirectEventBlock\\)`));
    }
  });
});
