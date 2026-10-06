// @ts-nocheck — Maestro runScript: BRIDGE, ROUTE, PARAMS and http are injected by Maestro.
// Maestro runScript helper: asks tools/devbridge.mjs to call the app's dev-only __navigate.
// env: ROUTE (screen name), PARAMS (optional JSON), BRIDGE (default http://127.0.0.1:8099)
var base = (typeof BRIDGE !== 'undefined' && BRIDGE) ? BRIDGE : 'http://127.0.0.1:8099';
var q = 'route=' + encodeURIComponent(ROUTE);
if (typeof PARAMS !== 'undefined' && PARAMS) q += '&params=' + encodeURIComponent(PARAMS);
var res = http.get(base + '/navigate?' + q);
output.nav = res.body;
if (res.status !== 200) throw new Error('navigate ' + ROUTE + ' failed: ' + res.status + ' ' + res.body);
