import ExpoModulesCore
import UIKit

/// Keeps the live and replay bubbles above a sheet presented over the app (2026-12-10: Shopify's Checkout Kit).
///
/// The bubbles sit in react-native-screens' FullWindowOverlay (src/core/providers/BubbleLayer.ios.tsx), whose
/// view is added to the window once, when the app starts. A sheet presented later is added to the window
/// above it, so it would cover the bubble. `raise` brings the overlay's view back in front. Its view takes
/// touches only on the bubble itself, so the rest of the sheet still works under it.
///
/// The sheet is presented asynchronously on the main queue, so `raise` looks again a few times over the
/// first second, moving the overlay only when something is in front of it.
public class BubbleLayerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BubbleLayer")

    Function("raise") {
      for delay in [0.05, 0.3, 0.7, 1.2] {
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
          BubbleLayerModule.bringOverlaysToFront()
        }
      }
    }
  }

  /// react-native-screens' container for a FullWindowOverlay's children (RNSFullWindowOverlay.mm).
  private static let overlayClassName = "RNSFullWindowOverlayContainer"

  private static func bringOverlaysToFront() {
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene else { continue }
      for window in windowScene.windows {
        for view in window.subviews where NSStringFromClass(type(of: view)) == overlayClassName {
          if window.subviews.last !== view {
            window.bringSubviewToFront(view)
          }
        }
      }
    }
  }
}
