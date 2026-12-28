/**
 * One copy of Brotli's decoder in the Android app.
 *
 * Expo SDK 58 depends on `org.brotli:dec:0.1.2` (expo's fetch, for "br" responses), and
 * @hot-updater/react-native ships `libs/org.brotli.dec-1.2.0.jar` (OTA bundles) with the same classes, so
 * the build stops at `checkDebugDuplicateClasses` (found 2026-12-10, the branch's first Android build).
 * The app keeps hot-updater's jar, the one its OTA updates were built against, and leaves out Expo's:
 * both call only `BrotliInputStream(InputStream)`, which 1.2.0 has.
 * R8 must keep these classes (`extraProguardRules`, app.json): the decoder loads `DictionaryData` by name, and
 * without it an Android release build reads every "br" answer as empty, so no OTA update arrives (found 2026-12-28).
 */
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// withSingleBrotli";

module.exports = function withSingleBrotli(config) {
  return withAppBuildGradle(config, (cfg) => {
    const gradle = cfg.modResults.contents;
    if (gradle.includes(MARKER)) return cfg;
    const block = [
      `${MARKER}: expo brings org.brotli:dec 0.1.2; @hot-updater/react-native ships the same classes (1.2.0).`,
      "configurations.configureEach {",
      '  exclude group: "org.brotli", module: "dec"',
      "}",
    ].join("\n");
    cfg.modResults.contents = `${gradle.trimEnd()}\n\n${block}\n`;
    return cfg;
  });
};
