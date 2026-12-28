#!/usr/bin/env node
/**
 * Upload the source maps for an OTA bundle to Sentry.
 *
 * WHY THIS EXISTS AT ALL
 * ----------------------
 * A NATIVE build uploads its maps by itself: the Sentry config plugin adds a build phase to Xcode
 * and applies `sentry.gradle`, and both run on every release build. An OTA bundle has no native
 * build — `tile ota deploy` runs `expo export:embed` on this machine and ships the result — so
 * nothing uploads anything, and every stack trace from an OTA'd bundle arrives minified.
 *
 * That is the failure worth understanding: the app is fully instrumented, Sentry is receiving
 * events, and the *native* traces are perfectly readable. Only the code that arrived over the air —
 * which is most of the code, most of the time — is unreadable. Nothing warns.
 *
 * THE HERMES DEBUG-ID PROBLEM
 * ---------------------------
 * Sentry matches a trace to a map by **Debug ID**, stamped into both by the Sentry metro serializer
 * (`getSentryExpoConfig` in metro.config.js — without it nothing below can work).
 *
 * With Hermes on, hot-updater compiles the bundle to bytecode and then merges the two maps with
 * React Native's `compose-source-maps.js`. **That script drops the `debugId` field.** The composed
 * map is otherwise correct, uploads cleanly, and never matches anything — which is why Sentry ships
 * `copy-debugid.js`, and why this script's first job is to run it.
 *
 * WHAT `dist/` LOOKS LIKE AFTER A DEPLOY (hermes enabled)
 *   index.<platform>.bundle          plain JS bundle      (intermediate)
 *   index.<platform>.bundle.map      packager map         — HAS the debug id
 *   index.<platform>.bundle.hbc      Hermes bytecode      — this is what SHIPS
 *   index.<platform>.bundle.hbc.map  composed map         — needs the debug id copied in
 *
 * Ported from k-marie, with one fix: the uploader is resolved at
 * `@sentry/react-native/scripts/expo-upload-sourcemaps.js`. k-marie resolves
 * `@sentry/expo-upload-sourcemaps/cli.js`, a package that is not installed, so its deploy always
 * stopped at the upload step.
 *
 * Requires `SENTRY_AUTH_TOKEN` in the environment. Org, project and URL are resolved by Sentry's
 * own uploader from the Expo config, so they stay in `app.json` and are not repeated here.
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const distDir = path.join(projectRoot, process.argv[2] || "dist");
const stageDir = path.join(distDir, ".sentry-upload");

function fail(message, hint) {
  console.error(`\n✗ ${message}`);
  if (hint) console.error(`  ${hint}`);
  process.exit(1);
}

if (!process.env.SENTRY_AUTH_TOKEN) {
  fail(
    "SENTRY_AUTH_TOKEN is not set.",
    "It is only needed on the machine that deploys. Get one from Sentry → Settings → Auth Tokens\n" +
      "  (scopes: project:releases, org:read) and export it, or put it in .env.local.",
  );
}

if (!fs.existsSync(distDir)) {
  fail(
    `No ${path.relative(projectRoot, distDir)}/ directory.`,
    "Run `tile ota deploy` first — this uploads the maps that deploy produced.",
  );
}

/**
 * The bundles in `dist/`, one per platform.
 *
 * Keyed off the packager map rather than the bundle: the map is the file that must exist for any
 * of this to be possible, so its absence is the thing worth reporting, and reporting it here gives
 * a better message than letting the uploader find nothing to do.
 */
const packagerMaps = fs
  .readdirSync(distDir)
  .filter((fileName) => fileName.endsWith(".bundle.map"))
  .map((fileName) => path.join(distDir, fileName));

if (!packagerMaps.length) {
  fail(
    `No *.bundle.map in ${path.relative(projectRoot, distDir)}/.`,
    "The deploy ran without source maps. Set `sourcemap: true` in the `expo({ … })` build config\n" +
      "  in tile-push.config.ts (it defaults to false; `tile create --ota` writes that file), then deploy again.",
  );
}

const copyDebugId = path.join(
  projectRoot,
  "node_modules/@sentry/react-native/scripts/copy-debugid.js",
);

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

let staged = 0;
for (const packagerMap of packagerMaps) {
  const bundle = packagerMap.replace(/\.map$/, "");
  const hermesBundle = `${bundle}.hbc`;
  const hermesMap = `${bundle}.hbc.map`;
  const isHermes = fs.existsSync(hermesBundle);

  /**
   * Which pair actually shipped. With Hermes it is the bytecode and the composed map; without it,
   * the plain bundle and the packager map. Uploading the wrong one of these is the other silent
   * failure mode — the upload succeeds and the ids never line up.
   */
  const [shippedBundle, shippedMap] = isHermes ? [hermesBundle, hermesMap] : [bundle, packagerMap];

  if (isHermes) {
    if (!fs.existsSync(hermesMap)) {
      fail(
        `Hermes bytecode ${path.basename(hermesBundle)} has no composed map beside it.`,
        "Deploy again with `sourcemap: true` — Hermes needs it to emit one.",
      );
    }
    // Restores the debug id that compose-source-maps dropped. Idempotent: the script exits early
    // when the destination already has one, so re-running this is safe.
    execFileSync("node", [copyDebugId, packagerMap, hermesMap], { stdio: "inherit" });
  }

  /**
   * Stage into a clean directory, renamed so Sentry's uploader pairs them.
   *
   * It groups a `.map` with the file of the same name minus the extension, and only ever considers
   * `.js`, `.hbc` and `.map`. A file called `index.ios.bundle` is none of those, so left alone it
   * would be ignored and its map uploaded unpaired. `.js` is the rename that makes the pair legible
   * to the grouper; the name itself is cosmetic, since matching is by debug id.
   */
  const base = path.basename(bundle).replace(/\.bundle$/, "");
  const fileExtension = isHermes ? ".hbc" : ".js";
  fs.copyFileSync(shippedBundle, path.join(stageDir, `${base}${fileExtension}`));
  fs.copyFileSync(shippedMap, path.join(stageDir, `${base}${fileExtension}.map`));
  console.log(`  staged ${base}${fileExtension} (+ map)${isHermes ? " [hermes]" : ""}`);
  staged++;
}

console.log(`\nUploading ${staged} bundle${staged === 1 ? "" : "s"} to Sentry…`);

/**
 * Sentry's own uploader (the `sentry-expo-upload-sourcemaps` bin of @sentry/react-native) rather
 * than a raw `sentry-cli sourcemaps upload`.
 *
 * It reads org, project and URL out of the resolved Expo config — the same values the plugin wrote
 * into sentry.properties — so they are configured in exactly one place, `app.json`, and
 * cannot drift between the native build's uploads and this one.
 *
 * Resolved from `node_modules` and run directly, NOT as `npx sentry-expo-upload-sourcemaps`.
 * That bare name is an UNSCOPED package on the public registry owned by somebody else — when the
 * local bin is missing for any reason, npx silently downloads and runs that instead, and hands it
 * an auth token. Resolving the scoped module ourselves means the only two outcomes are the right
 * uploader or a clear error.
 */
let uploaderCli;
try {
  uploaderCli = createRequire(path.join(projectRoot, "package.json")).resolve(
    "@sentry/react-native/scripts/expo-upload-sourcemaps.js",
  );
} catch {
  fail(
    "Sentry's source-map uploader is not installed in this project.",
    "It ships as a dependency of @sentry/react-native — run `npm install`, or add\n" +
      "  @sentry/react-native if this app is not wired for Sentry yet.",
  );
}
try {
  execFileSync(process.execPath, [uploaderCli, path.relative(projectRoot, stageDir)], {
    stdio: "inherit",
    cwd: projectRoot,
  });
} catch {
  // sentry-cli has already printed the real reason. Re-throwing adds a Node stack that buries it,
  // so translate the two failures that are actually ours to fix and stop.
  fail(
    "sentry-cli could not upload (its error is above).",
    "Most often one of:\n" +
      "  • `organization not found`  — the Sentry org/project in app.json's\n" +
      "    @sentry/react-native/expo plugin options do not match\n" +
      "    the slugs in your Sentry URL (https://<org>.sentry.io/projects/<project>/).\n" +
      "  • `401 Unauthorized`        — SENTRY_AUTH_TOKEN is wrong or lacks project:releases.",
  );
} finally {
  fs.rmSync(stageDir, { recursive: true, force: true });
}

console.log("✓ OTA source maps uploaded.");
