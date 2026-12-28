/**
 * R8 at full strength in release builds. `enableMinifyInReleaseBuilds` (expo-build-properties, app.json) turns R8 on,
 * but Expo's template gives it Android's `proguard-android.txt`, which carries `-dontoptimize`: the code is shrunk and
 * renamed, never optimised, and Google Play goes on flagging the app's DEX optimisation as low (SUP-1147). This takes
 * `proguard-android-optimize.txt` in its place, the same rules without that line.
 *
 * Native: only a new binary carries it, never an over-the-air update.
 */
const { withAppBuildGradle } = require("expo/config-plugins");

const TEMPLATE = 'getDefaultProguardFile("proguard-android.txt")';
const OPTIMIZED = 'getDefaultProguardFile("proguard-android-optimize.txt")';

module.exports = function withR8Optimization(config) {
  return withAppBuildGradle(config, (gradle) => {
    const { contents } = gradle.modResults;
    if (contents.includes(OPTIMIZED)) return gradle;
    if (!contents.includes(TEMPLATE)) throw new Error("withR8Optimization: android/app/build.gradle no longer names proguard-android.txt; check what the template gives R8 now.");
    gradle.modResults.contents = contents.replace(TEMPLATE, OPTIMIZED);
    return gradle;
  });
};
