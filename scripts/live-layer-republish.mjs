#!/usr/bin/env node
/**
 * Brings one environment's published Live Layer (the base layer, category "") to the store's own values,
 * changing and removing only what a decided change names (2026-10-22; scripts/lib/republish.mjs has the
 * steps): the six colours (every published old colour name written out, the theme cut to the six), then the
 * changes file's `remove` and `set`, then the store's file fills the keys nothing is published under. Every
 * other published value, a PM's edit included, stays.
 *
 * A dry run unless `--yes`: it prints every key it would add, change or remove (from → to, and why), the
 * launch check on the result, and with `--out` writes the config it would publish (`--markdown`: the plan
 * as Markdown tables, docs/amore-republish-plan.md). It reads what is published from the CDN as the app
 * does; `--from-snapshot` reads the bundled copy (src/config/liveLayerSnapshot.json) instead, offline.
 *
 * `--yes` publishes, outward-facing (shoppers on that environment see it within a poll), so it is asked for
 * first, dev before prod, and prod only by a command that says `--env prod --yes` itself: there is no
 * default environment. It publishes against the version it read, so a publish made meanwhile is refused.
 *
 *   node scripts/live-layer-republish.mjs --env dev \
 *     --file live-layer/store-content.json --changes live-layer/republish-2026-10-22.json   (a dry run)
 *   TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
 *     node scripts/live-layer-republish.mjs --env dev --file … --changes … --yes
 *
 * Without `--file` and `--changes` it does the six colours alone (a store whose values have no file).
 * The token is your own (the dashboard's `tile_session`), passed in by you; this script never reads a
 * credentials file. Prod also needs the `live_layer:publish:prod` scope. Then `npm run live-layer:snapshot`
 * and commit src/config/liveLayerSnapshot.json.
 */
import fs from "node:fs";
import { launchWarnings } from "./lib/launch-check.mjs";
import { argumentsOf, countsOf, liveLayerCategoryOf, planLines, planMarkdown, publishConfig, readBundled, readPublished, republishPlan } from "./lib/republish.mjs";

const options = argumentsOf(process.argv.slice(2));
if (options.problem) {
  console.error(options.problem);
  process.exit(1);
}
const { env, publish } = options;
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const app = readJson(new URL("../app.json", import.meta.url)).expo;
const { appId, liveLayerEndpoint } = app.extra.tile;
// The app's own Live Layer category when it has one (extra.tile.liveLayerCategory), else the base layer.
const category = liveLayerCategoryOf(app);
const file = options.file ? readJson(options.file) : {};
const changes = options.changes ? readJson(options.changes) : {};

const now = options.fromSnapshot
  ? readBundled(new URL("../src/config/liveLayerSnapshot.json", import.meta.url), env, category)
  : await readPublished({ endpoint: liveLayerEndpoint, appId, env, category });
const { config, entries } = republishPlan(now.config, file, changes);
const counts = countsOf(entries);
const where = `${appId} ${env}${category ? ` category "${category}"` : ""}${options.fromSnapshot ? " (the bundled copy)" : ""}`;
const published = now.version != null ? `version ${now.version} is published (${now.file})` : "nothing is published";

if (options.markdown) {
  console.log(`### ${env}: ${published}\n`);
  console.log(`${entries.length} value(s): ${counts.changed} changed, ${counts.removed} removed, ${counts.added} added.\n`);
  console.log(planMarkdown(entries).join("\n"));
} else {
  console.log(`${where}: ${published}. The plan: ${counts.changed} changed, ${counts.removed} removed, ${counts.added} added.`);
  for (const line of planLines(entries)) console.log(line);
}
// The launch check on what would be published (scripts/lib/launch-check.mjs): old colour names, the logo, the catalogue.
const { warnings } = launchWarnings(readJson(new URL("../live-layer.schema.json", import.meta.url)), config);
const launch = warnings.length ? [`Launch check on the result: ${warnings.length} warning(s):`, ...warnings.map((warning) => `- ${warning}`)] : ["Launch check on the result: no warnings."];
console.log(options.markdown ? `${launch.join("\n")}\n` : launch.join("\n  "));
if (options.out) fs.writeFileSync(options.out, `${JSON.stringify(config, null, 2)}\n`);

if (!publish) {
  if (!options.markdown) console.log(`Dry run: nothing was published. Add --yes to publish ${env}.`);
  process.exit(0);
}
if (!entries.length) {
  console.log("Nothing to publish: what is published is already the plan.");
  process.exit(0);
}
const apiUrl = process.env.TILE_API_URL;
const token = process.env.TILE_USER_TOKEN;
if (!apiUrl || !token) {
  console.error("TILE_API_URL and TILE_USER_TOKEN are needed to publish (your own login token, passed in by you).");
  process.exit(1);
}
const note = changes.about ? `Republish: ${String(changes.about).slice(0, 180)}` : "Republish: the six theme colours";
try {
  const answer = await publishConfig({ apiUrl, token, appId, env, config, version: now.version, note, category });
  console.log(`Published ${env}: ${answer.slice(0, 300)}`);
  console.log("Next: npm run live-layer:snapshot, and commit src/config/liveLayerSnapshot.json.");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
