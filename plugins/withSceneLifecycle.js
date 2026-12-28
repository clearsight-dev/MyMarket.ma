/**
 * Adopts UIKit's scene life cycle, which iOS 27 requires of apps built with the iOS 27 SDK (Xcode 27):
 * without it the app is killed at launch with "UIScene life cycle is required for apps built with this
 * SDK". Expo SDK 54's AppDelegate creates its window in `didFinishLaunching`, the pre-scene way.
 *
 * What it does:
 *   - Info.plist: a single-scene `UIApplicationSceneManifest` pointing at `SceneDelegate`.
 *   - AppDelegate.swift: no window in `didFinishLaunching` (the factory is still made there), and a
 *     `SceneDelegate` (in the same file, so the Xcode project needs no new file) that creates the
 *     window, starts React Native in it with the launch URL, and forwards later deep links and
 *     universal links to React Native's Linking.
 *
 * Opt-in for now: applied only when `SCENE_LIFECYCLE=1` is set at prebuild. Found 2026-10-01 building
 * amber-v2 for the iOS 27 simulator; see docs/00-platform-context.md.
 */
const { withAppDelegate, withInfoPlist } = require("expo/config-plugins");

const WINDOW_BLOCK = `#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif`;

const SCENE_DELEGATE = `

// Scene life cycle (plugins/withSceneLifecycle.js): iOS 27 refuses to launch an app built with its SDK
// without one. The window and React Native start here instead of in didFinishLaunching.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard
      let windowScene = scene as? UIWindowScene,
      let app = UIApplication.shared.delegate as? AppDelegate,
      let factory = app.reactNativeFactory
    else { return }
    let window = UIWindow(windowScene: windowScene)
    self.window = window
    app.window = window
    // A cold start from a link: React Native's Linking.getInitialURL reads it from here.
    var launchOptions: [UIApplication.LaunchOptionsKey: Any] = [:]
    if let url = connectionOptions.urlContexts.first?.url {
      launchOptions[.url] = url
    }
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: launchOptions)
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let url = URLContexts.first?.url else { return }
    _ = RCTLinkingManager.application(UIApplication.shared, open: url, options: [:])
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = RCTLinkingManager.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
`;

module.exports = function withSceneLifecycle(config) {
  if (process.env.SCENE_LIFECYCLE !== "1") return config;

  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: "Default Configuration",
            UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
          },
        ],
      },
    };
    return cfg;
  });

  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== "swift") {
      throw new Error("withSceneLifecycle: expected a Swift AppDelegate");
    }
    let src = cfg.modResults.contents;
    if (src.includes("class SceneDelegate")) return cfg;
    if (!src.includes(WINDOW_BLOCK)) {
      throw new Error("withSceneLifecycle: AppDelegate.swift no longer has the expected window block; update the plugin");
    }
    src = src.replace(WINDOW_BLOCK, "    // The window is created by SceneDelegate (scene life cycle).");
    cfg.modResults.contents = src + SCENE_DELEGATE;
    return cfg;
  });
};
