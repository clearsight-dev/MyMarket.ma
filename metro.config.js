/**
 * Sentry's wrapper over the Expo default (as k-marie). It stamps a debug id into every bundle and
 * its map, which is how Sentry matches a minified release trace to its source. Without it,
 * `scripts/upload-ota-sourcemaps.mjs` uploads maps that never match a single event.
 */
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

module.exports = config;
