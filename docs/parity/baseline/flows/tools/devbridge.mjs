#!/usr/bin/env node
/**
 * Dev bridge for parity captures against a DEBUG build served by Metro. Two jobs, no app-source
 * changes (it only talks to Metro's inspector proxy over CDP):
 *
 *  1. Mutes React Native's LogBox (dev-only yellow/red toasts) in every JS runtime Metro knows,
 *     re-muting after each relaunch, so toasts never land in a screenshot.
 *  2. Serves http://127.0.0.1:${BRIDGE_PORT}/navigate?route=<Name>&params=<json>, which calls the app's
 *     dev-only `globalThis.__navigate(route, params)` (src/navigation/AppNavigator.tsx). Maestro
 *     reaches it from `runScript` (tools/nav.js) to open routes that have no UI entry point.
 *
 * Usage:  node --experimental-websocket devbridge.mjs          # (Node 22+: flag not needed)
 * Env:    METRO_URL (default http://localhost:8081), BRIDGE_PORT (default 8099)
 */
import http from "node:http";

const METRO = process.env.METRO_URL ?? "http://localhost:8081";
const PORT = Number(process.env.BRIDGE_PORT ?? 8099);

const MUTE = `(function(){
  try {
    if (globalThis.__parityQuiet) return "quiet";
    var L = null;
    __r.getModules().forEach(function (mod) {
      var name = mod.verboseName || "";
      if (!L && name.slice(-39) === "react-native/Libraries/LogBox/LogBox.js") {
        var e = mod.isInitialized ? mod.publicModule.exports : null;
        L = e && (e.default || e);
      }
    });
    if (!L) return "LogBox not initialised yet";
    L.ignoreAllLogs(true);
    if (L.clearAllLogs) L.clearAllLogs();
    globalThis.__parityQuiet = true;
    return "muted";
  } catch (e) { return "error: " + e.message; }
})()`;

async function jsPages() {
  const res = await fetch(`${METRO}/json/list`);
  const pages = await res.json();
  // The JS runtime target ("React Native Bridgeless"), not the "UI" native target.
  return pages.filter((p) => /Bridgeless|Hermes/i.test(p.description ?? ""));
}

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error("timeout")); }, 8000);
    ws.onopen = () =>
      ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
      if (msg.id !== 1) return;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      const r = msg.result;
      resolve(r?.exceptionDetails ? `exception: ${r.exceptionDetails.text}` : r?.result?.value);
    };
    ws.onerror = (e) => { clearTimeout(timer); reject(new Error(e.message ?? "ws error")); };
  });
}

let lastLog = "";
function log(line) {
  if (line !== lastLog) console.log(`[devbridge] ${new Date().toISOString()} ${line}`);
  lastLog = line;
}

async function muteLoop() {
  for (;;) {
    try {
      for (const p of await jsPages()) {
        const out = await evaluate(p.webSocketDebuggerUrl, MUTE);
        if (out !== "quiet") log(`${p.deviceName ?? p.id}: ${out}`);
      }
    } catch (e) {
      log(`metro: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (url.pathname !== "/navigate") {
      res.writeHead(404).end("unknown");
      return;
    }
    const route = url.searchParams.get("route") ?? "";
    const params = url.searchParams.get("params") ?? "undefined";
    if (!/^[A-Za-z]+$/.test(route)) {
      res.writeHead(400).end("bad route");
      return;
    }
    try {
      JSON.parse(params === "undefined" ? "null" : params);
    } catch {
      res.writeHead(400).end("bad params");
      return;
    }
    const expr = `(function(){ if (typeof globalThis.__navigate !== "function") return "no __navigate (release build?)";
      globalThis.__navigate(${JSON.stringify(route)}, ${params}); return "ok"; })()`;
    try {
      const [page] = await jsPages();
      if (!page) throw new Error("no JS page on Metro");
      const out = await evaluate(page.webSocketDebuggerUrl, expr);
      log(`navigate ${route} ${params}: ${out}`);
      res.writeHead(out === "ok" ? 200 : 500).end(String(out));
    } catch (e) {
      res.writeHead(500).end(e.message);
    }
  })
  .listen(PORT, "127.0.0.1", () => log(`listening on 127.0.0.1:${PORT}, metro ${METRO}`));

muteLoop();
