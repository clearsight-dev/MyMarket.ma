/**
 * Raise every pod's iOS deployment target to the app's floor.
 *
 * Xcode 27 rejects targets below iOS 15.0, and some pods still declare older ones
 * (e.g. RNCAsyncStorage's resource bundle at 13.4), which fails the whole build.
 * A pod below the floor is raised to it; pods already above it are left alone.
 */
const { withPodfile } = require("expo/config-plugins");

const MARKER = "# withPodsDeploymentTarget";

module.exports = function withPodsDeploymentTarget(config, { minimum = "15.1" } = {}) {
  return withPodfile(config, (cfg) => {
    const podfile = cfg.modResults.contents;
    if (podfile.includes(MARKER)) return cfg;
    const hook = [
      "  post_install do |installer|",
      `    ${MARKER}`,
      "    installer.pods_project.targets.each do |target|",
      "      target.build_configurations.each do |build|",
      `        if build.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < ${minimum}`,
      `          build.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${minimum}'`,
      "        end",
      "      end",
      "    end",
    ].join("\n");
    cfg.modResults.contents = podfile.replace("  post_install do |installer|", hook);
    return cfg;
  });
};
