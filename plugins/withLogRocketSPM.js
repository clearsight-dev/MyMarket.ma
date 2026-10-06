/**
 * Force LogRocket onto its SPM path — required for `pod install` to succeed on ANY machine.
 *
 * LogRocket's iOS pod is NOT in the public CocoaPods trunk; it lives in LogRocket's own spec repo.
 * The default CocoaPods path therefore fails with
 * `None of your spec sources contain a spec satisfying LogRocket (= 3.8.0)`, which is exactly what
 * a clean build on Tile's runner hits.
 *
 * The package's podspec has a second path guarded by `ENV['LOGROCKET_USE_SPM'] == '1'`, resolving
 * LogRocket via Swift Package Manager from github.com/LogRocket/logrocket-ios-swift-package with no
 * private spec repo. Setting it at the shell (`LOGROCKET_USE_SPM=1 pod install`) works but is
 * invisible to everyone else, so this writes it INTO the Podfile ahead of any pod declaration —
 * every `pod install` picks it up without a runner tweak.
 *
 * `||=` rather than `=` so a developer can still force the CocoaPods path by exporting the
 * variable. Requires React Native 0.75+; below that the podspec falls back to CocoaPods with a
 * warning and would then fail. A non-issue here (RN 0.81).
 *
 * This is the ONE piece of LogRocket's setup that app.json cannot express — a Podfile line is not
 * a config field. The Android half (minSdk 25) is plain `expo-build-properties` config in app.json,
 * and the Maven repo is added by LogRocket's own plugin.
 *
 * ## Second job: keep LogRocket out of the notification-service extension
 *
 * The SPM path above carries a packaging bug. LogRocket's podspec hooks
 * `SPM.apply_on_post_install` and attaches its `[LR] Embed LogRocket SPM Frameworks` phase to
 * **every** user target CocoaPods knows about, with no check on target type — see
 * `logrocket-react-native.podspec`. `OneSignalNotificationServiceExtension` neither links nor
 * needs LogRocket, but it gets the copy phase anyway, and the framework is embedded twice.
 *
 * App Store Connect rejects that outright — an app extension may not embed a framework its host
 * app already embeds. The upload fails with three errors that are all the same fact: 90685
 * (`com.logrocket.LogRocket` appears under the app twice), 90205 (disallowed nested bundles in the
 * `.appex`) and 90206 (disallowed `Frameworks` directory in the `.appex`).
 *
 * So the Podfile's `post_install` strips that phase back off any extension target. It has to live
 * in the Podfile rather than in a `withXcodeProject` mod, because the phase does not exist when
 * Expo's mods run — CocoaPods creates it later, during `pod install`. It runs *after*
 * `react_native_post_install`, which is what invokes LogRocket's hook in the first place.
 *
 * Only the embed phase is removed. `[LR] Remove LogRocket.xcframework-ios.signature` is left in
 * place on every target: it exists to stop a signature file colliding during archiving, which is a
 * different problem, and deleting a file that is not there costs nothing.
 */
const { withPodfile } = require("expo/config-plugins");

/** Marker for the post_install block below, so a re-run recognises its own work. */
const STRIP_MARKER = "tile: strip LogRocket embed phase from app extensions";

/**
 * Matches the whole `react_native_post_install(...)` call, capturing its indentation so the block
 * we append lines up with it. Non-greedy to the first closing paren at that same indent.
 */
const RN_POST_INSTALL = /^([ \t]*)react_native_post_install\(\n[\s\S]*?\n\1\)\n/m;

function stripBlock(indent) {
  const lines = [
    `# ${STRIP_MARKER} — see ./plugins/withLogRocketSPM.js`,
    "# LogRocket's podspec attaches its embed phase to EVERY user target, including the",
    "# OneSignal notification-service extension. An .appex may not embed a framework its host",
    "# app already embeds; App Store Connect rejects the upload with 90685/90205/90206.",
    "installer.aggregate_targets.each do |aggregate_target|",
    "  stripped = false",
    "  aggregate_target.user_targets.each do |user_target|",
    "    next unless user_target.symbol_type == :app_extension",
    "    user_target.shell_script_build_phases",
    "      .select { |phase| phase.name.to_s == '[LR] Embed LogRocket SPM Frameworks' }",
    "      .each { |phase| phase.remove_from_project; stripped = true }",
    "  end",
    "  aggregate_target.user_project.save if stripped",
    "end",
  ];
  return lines.map((line) => (line ? indent + line : "")).join("\n") + "\n";
}

module.exports = function withLogRocketSPM(config) {
  return withPodfile(config, (mod) => {
    let contents = mod.modResults.contents;

    /* Idempotent: prebuild runs plugins against whatever is already on disk. The two edits are
       checked separately — an existing Podfile may already carry the ENV line but not the strip. */
    if (!contents.includes("LOGROCKET_USE_SPM")) {
      contents =
        "# tile: LogRocket's iOS pod is not on CocoaPods trunk; force its SPM path.\n" +
        "# See ./plugins/withLogRocketSPM.js\n" +
        "ENV['LOGROCKET_USE_SPM'] ||= '1'\n\n" +
        contents;
    }

    if (!contents.includes(STRIP_MARKER)) {
      const match = contents.match(RN_POST_INSTALL);
      /* Loud rather than silent: a missed anchor means a rejected upload, and the Podfile template
         is Expo's, so it can move under us on an SDK bump. */
      if (!match) {
        throw new Error(
          "withLogRocketSPM: no react_native_post_install(...) call found in the Podfile — " +
            "cannot strip LogRocket's embed phase from the notification-service extension."
        );
      }
      contents = contents.replace(
        match[0],
        match[0] + "\n" + stripBlock(match[1])
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });
};
