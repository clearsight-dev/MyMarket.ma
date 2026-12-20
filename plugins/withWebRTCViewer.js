/**
 * react-native-webrtc for watching Live-on-Cloudflare shows (apptile-live-selling docs/LIVE_CLOUDFLARE.md
 * §7): what a viewer needs, and nothing a host would.
 *
 * In place of `@config-plugins/react-native-webrtc`, which is written for a calling app: it sets generic
 * camera and microphone strings (and, run after `@tiledev/sdk-apptile-live-selling-native`, they would
 * replace the store's own, which that plugin keeps when one is already there), and adds Android's
 * CAMERA, RECORD_AUDIO, SYSTEM_ALERT_WINDOW, BLUETOOTH and WAKE_LOCK. A viewer only receives, so:
 *
 * - iOS: nothing. The pod links through autolinking; bitcode is gone since Xcode 14. The camera and
 *   microphone strings the WebRTC binary is checked for are the live-selling plugin's (co-hosting).
 * - Android: MODIFY_AUDIO_SETTINGS, an install-time permission with no prompt, for WebRTC's audio
 *   manager to play the host's sound. INTERNET and ACCESS_NETWORK_STATE are already declared.
 */
const { AndroidConfig } = require("expo/config-plugins");

module.exports = function withWebRTCViewer(config) {
  return AndroidConfig.Permissions.withPermissions(config, ["android.permission.MODIFY_AUDIO_SETTINGS"]);
};
