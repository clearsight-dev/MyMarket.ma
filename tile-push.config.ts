// Written by the Tile CLI (`tile init --ota`, `tile ota wire`, or `tile ota config`).
// OTA deploys target this app id (the same id as
// live-layer and the Tile backend). Resolved from TILE_PUSH_APP_ID in .env.
import 'dotenv/config';

import { defineConfig } from 'hot-updater';
import { expo } from '@hot-updater/expo';
import { tilePushDatabase, tilePushStorage } from '@tiledev/tile-push-cli';

const appId = process.env.TILE_PUSH_APP_ID;
if (!appId) throw new Error('TILE_PUSH_APP_ID is not set (see .env).');

export default defineConfig({
  // sourcemap defaults to false; scripts/upload-ota-sourcemaps.mjs needs the maps or OTA traces stay minified.
  build: expo({ sourcemap: true }),
  storage: tilePushStorage({ appId }),
  database: tilePushDatabase({ appId }),
  updateStrategy: 'fingerprint',
});
