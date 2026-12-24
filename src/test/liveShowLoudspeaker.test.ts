/**
 * A Cloudflare show's sound comes out of the loudspeaker (ENG-1259): `plugins/withWebRTCViewer.js` changes
 * the iOS and Android start-up files Expo generates. Run on Expo's own template, so an Expo upgrade that
 * moves the lines the plugin looks for fails here, not in a build.
 */
import { expect, test } from "@jest/globals";
import { execFileSync } from "child_process";

const plugin = require("../../plugins/withWebRTCViewer");
const template = require.resolve("expo/template.tgz");
const read = (path: string): string => execFileSync("tar", ["xzOf", template, path], { encoding: "utf8" });

const appDelegate = read("package/ios/HelloWorld/AppDelegate.swift");
const mainApplication = read("package/android/app/src/main/java/com/helloworld/MainApplication.kt");

test("iOS: WebRTC's sound defaults to the speaker before React Native can start it", () => {
  const changed: string = plugin.addLoudspeakerToAppDelegate(appDelegate);
  expect(changed).toContain("import WebRTC\n");
  const speaker = changed.indexOf("categoryOptions.insert(.defaultToSpeaker)");
  expect(speaker).toBeGreaterThan(0);
  expect(speaker).toBeLessThan(changed.indexOf("return super.application("));
});

test("Android: WebRTC plays as media, set before React Native loads", () => {
  const changed: string = plugin.addLoudspeakerToMainApplication(mainApplication);
  const media = changed.indexOf("setUsage(AudioAttributes.USAGE_MEDIA)");
  expect(media).toBeGreaterThan(0);
  expect(media).toBeLessThan(changed.indexOf("loadReactNative(this)"));
  expect(changed).toContain("import org.webrtc.audio.JavaAudioDeviceModule\n");
});

test("a second prebuild changes nothing, and a start-up file it doesn't know stops the build", () => {
  const ios = plugin.addLoudspeakerToAppDelegate(appDelegate);
  const android = plugin.addLoudspeakerToMainApplication(mainApplication);
  expect(plugin.addLoudspeakerToAppDelegate(ios)).toBe(ios);
  expect(plugin.addLoudspeakerToMainApplication(android)).toBe(android);
  expect(() => plugin.addLoudspeakerToAppDelegate("class Other {}")).toThrow("update the plugin");
  expect(() => plugin.addLoudspeakerToMainApplication("class Other")).toThrow("update the plugin");
});
