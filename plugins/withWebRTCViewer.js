/**
 * react-native-webrtc for watching Live-on-Cloudflare shows (apptile-live-selling docs/LIVE_CLOUDFLARE.md
 * §7): what a viewer needs, and nothing a host would.
 *
 * In place of `@config-plugins/react-native-webrtc`, which is written for a calling app: it sets generic
 * camera and microphone strings (and, run after `@tiledev/sdk-apptile-live-selling-native`, they would
 * replace the store's own, which that plugin keeps when one is already there), and adds Android's
 * CAMERA, RECORD_AUDIO, SYSTEM_ALERT_WINDOW, BLUETOOTH and WAKE_LOCK. A viewer only receives, so:
 *
 * - iOS: no permission strings. The camera and microphone strings the WebRTC binary is checked for are
 *   the live-selling plugin's (co-hosting).
 * - Android: MODIFY_AUDIO_SETTINGS, an install-time permission with no prompt, for WebRTC's audio
 *   manager to play the host's sound. INTERNET and ACCESS_NETWORK_STATE are already declared.
 * - Both: the host's sound comes out of the loudspeaker (ENG-1259). WebRTC takes every connection for a
 *   phone call, so on both platforms it plays through the earpiece, too quiet to hear at arm's length:
 *   iOS's default is the call category with no speaker option, Android's is
 *   `USAGE_VOICE_COMMUNICATION`. Both defaults are read once, natively, so they are changed as the app
 *   starts. Headphones and Bluetooth still take the sound. iOS keeps the call category because a co-host
 *   needs the microphone.
 *
 * Native: only a new binary carries it, never an over-the-air update.
 */
const { AndroidConfig, withAppDelegate, withMainApplication } = require("expo/config-plugins");

const IOS_IMPORT_ANCHOR = "import React\n";
const IOS_LAUNCH_ANCHOR = "    reactNativeFactory = factory\n";
const IOS_LOUDSPEAKER = `
    // Live shows are heard from the loudspeaker, not the earpiece (plugins/withWebRTCViewer.js).
    let liveSound = RTCAudioSessionConfiguration.webRTC()
    liveSound.categoryOptions.insert(.defaultToSpeaker)
    RTCAudioSessionConfiguration.setWebRTC(liveSound)
`;

const ANDROID_IMPORT_ANCHOR = "import android.content.res.Configuration\n";
const ANDROID_IMPORTS = `import android.media.AudioAttributes
import com.oney.WebRTCModule.WebRTCModuleOptions
import org.webrtc.audio.JavaAudioDeviceModule
`;
const ANDROID_LAUNCH_ANCHOR = "    loadReactNative(this)\n";
const ANDROID_LOUDSPEAKER = `    // Live shows are heard from the loudspeaker, not the earpiece (plugins/withWebRTCViewer.js).
    WebRTCModuleOptions.getInstance().audioDeviceModule = JavaAudioDeviceModule.builder(this)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
          .build()
      )
      .createAudioDeviceModule()
`;

/** Loud rather than silent: without the anchor the app would build and its live shows be unheard. */
function mustInclude(source, anchor, file) {
  if (!source.includes(anchor)) {
    throw new Error(`withWebRTCViewer: ${file} no longer has "${anchor.trim()}"; update the plugin`);
  }
}

function addLoudspeakerToAppDelegate(source) {
  if (source.includes("RTCAudioSessionConfiguration")) return source;
  mustInclude(source, IOS_IMPORT_ANCHOR, "AppDelegate.swift");
  mustInclude(source, IOS_LAUNCH_ANCHOR, "AppDelegate.swift");
  return source
    .replace(IOS_IMPORT_ANCHOR, `${IOS_IMPORT_ANCHOR}import WebRTC\n`)
    .replace(IOS_LAUNCH_ANCHOR, IOS_LAUNCH_ANCHOR + IOS_LOUDSPEAKER);
}

function addLoudspeakerToMainApplication(source) {
  if (source.includes("WebRTCModuleOptions")) return source;
  mustInclude(source, ANDROID_IMPORT_ANCHOR, "MainApplication.kt");
  mustInclude(source, ANDROID_LAUNCH_ANCHOR, "MainApplication.kt");
  return source
    .replace(ANDROID_IMPORT_ANCHOR, ANDROID_IMPORT_ANCHOR + ANDROID_IMPORTS)
    .replace(ANDROID_LAUNCH_ANCHOR, ANDROID_LOUDSPEAKER + ANDROID_LAUNCH_ANCHOR);
}

module.exports = function withWebRTCViewer(config) {
  config = AndroidConfig.Permissions.withPermissions(config, ["android.permission.MODIFY_AUDIO_SETTINGS"]);
  config = withAppDelegate(config, (cfg) => {
    cfg.modResults.contents = addLoudspeakerToAppDelegate(cfg.modResults.contents);
    return cfg;
  });
  return withMainApplication(config, (cfg) => {
    cfg.modResults.contents = addLoudspeakerToMainApplication(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.addLoudspeakerToAppDelegate = addLoudspeakerToAppDelegate;
module.exports.addLoudspeakerToMainApplication = addLoudspeakerToMainApplication;
