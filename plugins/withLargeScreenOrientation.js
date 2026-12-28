/**
 * Portrait on phones, any way up on tablets and foldables (Google Play's advice, SUP-1147). app.json's
 * `orientation: "portrait"` writes a lock for every screen into the manifest, which Play flags and Android 16 ignores on
 * large screens. The lock comes out of the manifest, and the activity asks for portrait itself, on screens under 600dp
 * across only. iOS is as it was.
 *
 * Native: only a new binary carries it, never an over-the-air update.
 */
const { AndroidConfig, withAndroidManifest, withMainActivity } = require("expo/config-plugins");

const ANCHOR = "    super.onCreate(null)\n";
const MARK = "plugins/withLargeScreenOrientation.js";
const LOCK = `    // Portrait on phones only: see ${MARK}.
    if (resources.configuration.smallestScreenWidthDp < 600) {
      requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
`;

module.exports = function withLargeScreenOrientation(config) {
  config = withAndroidManifest(config, (manifest) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(manifest.modResults);
    delete activity.$["android:screenOrientation"];
    return manifest;
  });
  return withMainActivity(config, (activity) => {
    const { contents } = activity.modResults;
    if (contents.includes(MARK)) return activity;
    if (!contents.includes(ANCHOR)) throw new Error("withLargeScreenOrientation: MainActivity.kt no longer calls super.onCreate(null).");
    activity.modResults.contents = contents.replace(ANCHOR, ANCHOR + LOCK);
    return activity;
  });
};
