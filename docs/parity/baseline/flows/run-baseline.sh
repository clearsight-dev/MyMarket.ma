#!/usr/bin/env bash
# Re-runs the parity capture: sets up a dedicated simulator, installs the app, runs every Maestro
# flow in this folder in order, and writes NN-<name>.png (numbered by order.txt) to OUT_DIR.
#
#   ./run-baseline.sh                      # capture into ../ (the baseline folder itself)
#   OUT_DIR=../../candidate ./run-baseline.sh   # capture the rebuild somewhere else to diff
#   ./run-baseline.sh 03-search 04-pdp     # only some flows (still copies whatever they produced)
#
# Env (defaults are the ones the baseline was captured with):
#   APP_PATH     built .app to install (Debug-iphonesimulator). Default: DerivedData of a fresh build.
#   APP_ID       bundle id                         (com.csambermarieandco.csambermarieandcoIOS)
#   APP_DIR      project Metro should serve        (/Users/manasluthra/Work/JOB2/amber)
#   METRO_CMD    how to start Metro in APP_DIR     (CI=1 npx expo start --port 8081)
#   SKIP_METRO=1 release build with an embedded bundle: no Metro, no dev bridge (13-dev-routes will fail)
#   DEVICE_NAME  simulator to (create and) use     (Amber Parity iPhone 17 Pro)
#   OUT_DIR      where NN-*.png go                 (the baseline folder, parent of this one)
#
# Building the CURRENT app without touching its source (Xcode 27 rejects the Pods' old deployment
# targets, so the override goes on the command line instead of into the project):
#   cd /Users/manasluthra/Work/JOB2/amber/ios && xcodebuild -workspace AmberMarieCompany.xcworkspace \
#     -scheme AmberMarieCompany -configuration Debug -sdk iphonesimulator \
#     -destination 'platform=iOS Simulator,name=Amber Parity iPhone 17 Pro' \
#     -derivedDataPath ~/Library/Developer/Xcode/DerivedData/AmberParity IPHONEOS_DEPLOYMENT_TARGET=15.1 build
#   APP_PATH=~/Library/Developer/Xcode/DerivedData/AmberParity/Build/Products/Debug-iphonesimulator/AmberMarieCompany.app ./run-baseline.sh
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
BASELINE_DIR="$(dirname "$HERE")"
APP_ID="${APP_ID:-com.csambermarieandco.csambermarieandcoIOS}"
APP_DIR="${APP_DIR:-/Users/manasluthra/Work/JOB2/amber}"
APP_PATH="${APP_PATH:-$HOME/Library/Developer/Xcode/DerivedData/AmberParity/Build/Products/Debug-iphonesimulator/AmberMarieCompany.app}"
METRO_CMD="${METRO_CMD:-CI=1 EXPO_NO_TELEMETRY=1 npx expo start --port 8081}"
DEVICE_NAME="${DEVICE_NAME:-Amber Parity iPhone 17 Pro}"
DEVICE_TYPE="com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro"
RUNTIME="com.apple.CoreSimulator.SimRuntime.iOS-26-5"
OUT_DIR="${OUT_DIR:-$BASELINE_DIR}"
RAW_DIR="$(mktemp -d -t amber-parity-raw)"
export PATH="$PATH:$HOME/.maestro/bin"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

log() { printf '\n[run-baseline] %s\n' "$*"; }
START=$(date +%s)

command -v maestro >/dev/null || { echo "maestro not found: curl -fsSL https://get.maestro.mobile.dev | bash"; exit 1; }
[ -d "$APP_PATH" ] || { echo "APP_PATH not found: $APP_PATH (build it first, see header)"; exit 1; }

# ── Simulator ────────────────────────────────────────────────────────────────────────────────
UDID=$(xcrun simctl list devices -j | python3 -c "
import json,sys
for rt,devs in json.load(sys.stdin)['devices'].items():
  for d in devs:
    if d['name']=='''$DEVICE_NAME''' and d.get('isAvailable'): print(d['udid']); sys.exit()")
if [ -z "$UDID" ]; then
  log "creating simulator '$DEVICE_NAME'"
  UDID=$(xcrun simctl create "$DEVICE_NAME" "$DEVICE_TYPE" "$RUNTIME")
fi
xcrun simctl boot "$UDID" 2>/dev/null; xcrun simctl bootstatus "$UDID" -b >/dev/null
if [ "$(xcrun simctl spawn "$UDID" defaults read -g AppleLocale 2>/dev/null)" != "en_US" ]; then
  log "pinning simulator to en_US + English keyboard (reboot)"
  xcrun simctl spawn "$UDID" defaults write -g AppleLanguages -array en-US
  xcrun simctl spawn "$UDID" defaults write -g AppleLocale -string en_US
  xcrun simctl spawn "$UDID" defaults write -g AppleKeyboards -array "en_US@sw=QWERTY;hw=Automatic" "emoji@sw=Emoji"
  xcrun simctl spawn "$UDID" defaults write -g ApplePasscodeKeyboards -array "en_US@sw=QWERTY;hw=Automatic" "emoji@sw=Emoji"
  xcrun simctl shutdown "$UDID"; xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b >/dev/null
fi
xcrun simctl ui "$UDID" appearance light
xcrun simctl status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 \
  --cellularMode active --cellularBars 4 --operatorName "" --batteryState charged --batteryLevel 100
log "installing $APP_PATH on $DEVICE_NAME ($UDID)"
xcrun simctl install "$UDID" "$APP_PATH" || exit 1

# ── Metro + dev bridge (debug builds) ────────────────────────────────────────────────────────
METRO_PID=""; BRIDGE_PID=""
cleanup() {
  [ -n "$BRIDGE_PID" ] && kill "$BRIDGE_PID" 2>/dev/null
  [ -n "$METRO_PID" ] && pkill -P "$METRO_PID" 2>/dev/null && kill "$METRO_PID" 2>/dev/null
  xcrun simctl ui "$UDID" appearance light 2>/dev/null
}
trap cleanup EXIT
if [ "${SKIP_METRO:-0}" != "1" ]; then
  if ! curl -s localhost:8081/status | grep -q running; then
    log "starting Metro in $APP_DIR"
    (cd "$APP_DIR" && eval "$METRO_CMD") > "$RAW_DIR/metro.log" 2>&1 &
    METRO_PID=$!
    for _ in $(seq 1 60); do curl -s localhost:8081/status | grep -q running && break; sleep 2; done
  fi
  log "warming the bundle"
  curl -s -o /dev/null "http://localhost:8081/node_modules/expo/AppEntry.bundle?platform=ios&dev=true&hot=false&lazy=true&transform.engine=hermes&transform.bytecode=1&unstable_transformProfile=hermes-stable"
  NODE_FLAGS=""; node -e 'process.exit(typeof WebSocket==="undefined"?1:0)' 2>/dev/null || NODE_FLAGS="--experimental-websocket"
  node $NODE_FLAGS "$HERE/tools/devbridge.mjs" > "$RAW_DIR/devbridge.log" 2>&1 &
  BRIDGE_PID=$!
  disown "$BRIDGE_PID" 2>/dev/null
fi

# ── Flows ────────────────────────────────────────────────────────────────────────────────────
if [ $# -gt 0 ]; then FLOWS=("$@"); else
  FLOWS=(01-launch-home 02-shop-collections 03-search 04-pdp 05-cart 06-favorites 07-waitlist
         08-clips 09-account 10-replay 11-deeplinks 12-extra-states 13-dev-routes 14-system-dark
         15-notifications)
fi
FAILED=()
cd "$HERE"
for flow in "${FLOWS[@]}"; do
  flow="${flow%.yaml}"
  [ "$flow" = "14-system-dark" ] && xcrun simctl ui "$UDID" appearance dark
  log "flow $flow"
  maestro --device "$UDID" test --test-output-dir "$RAW_DIR" -e APP_ID="$APP_ID" "$flow.yaml" \
    > "$RAW_DIR/$flow.log" 2>&1
  status=$?
  grep -E "^\[(Passed|Failed)\]|FAILED|not found" "$RAW_DIR/$flow.log" || true
  [ $status -ne 0 ] && FAILED+=("$flow")
  [ "$flow" = "14-system-dark" ] && xcrun simctl ui "$UDID" appearance light
done

# ── Collect ──────────────────────────────────────────────────────────────────────────────────
mkdir -p "$OUT_DIR"
[ $# -eq 0 ] && rm -f "$OUT_DIR"/[0-9][0-9]-*.png
n=0; missing=()
while IFS= read -r name; do
  case "$name" in ''|'#'*) continue;; esac
  n=$((n + 1))
  src=$(ls -t "$RAW_DIR"/*/*/takeScreenshot/"$name".png 2>/dev/null | head -1)
  if [ -n "$src" ]; then cp "$src" "$OUT_DIR/$(printf '%02d' $n)-$name.png"; else missing+=("$(printf '%02d' $n)-$name"); fi
done < "$HERE/order.txt"

log "done in $(( ($(date +%s) - START) / 60 )) min; $((n - ${#missing[@]}))/$n screenshots in $OUT_DIR"
[ ${#missing[@]} -gt 0 ] && printf '  missing: %s\n' "${missing[@]}"
[ ${#FAILED[@]} -gt 0 ] && printf '  failed flows (see RAW_DIR/<flow>.log): %s\n' "${FAILED[@]}"
log "raw Maestro output (logs, per-step screenshots, hierarchy on failure): $RAW_DIR"
