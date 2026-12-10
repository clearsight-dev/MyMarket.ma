/**
 * Turn BuildConfig back on for Android library modules.
 *
 * Android Gradle Plugin 9 (React Native 0.88, Expo SDK 58) turns `buildFeatures.buildConfig` off by
 * default, and zego-express-engine-reactnative (the live shows' video, through sdk-apptile-live-selling)
 * declares `buildConfigField`s, so Gradle stops while configuring it: "defaultConfig contains custom
 * BuildConfig fields, but the feature is disabled" (found 2026-12-10, the branch's first Android build).
 * Every library module gets BuildConfig back, as before AGP 9. This reaches into each library's `android`
 * block with the old DSL, which the app keeps (`android.newDsl=false` in gradle.properties).
 */
const { withProjectBuildGradle } = require("expo/config-plugins");

const MARKER = "// withLibraryBuildConfig";

module.exports = function withLibraryBuildConfig(config) {
  return withProjectBuildGradle(config, (cfg) => {
    const gradle = cfg.modResults.contents;
    if (gradle.includes(MARKER)) return cfg;
    const block = [
      `${MARKER}: AGP 9 turns BuildConfig off for libraries, and some declare BuildConfig fields.`,
      "subprojects { project ->",
      '  project.plugins.withId("com.android.library") {',
      "    project.android.buildFeatures.buildConfig = true",
      "  }",
      "}",
    ].join("\n");
    cfg.modResults.contents = `${gradle.trimEnd()}\n\n${block}\n`;
    return cfg;
  });
};
