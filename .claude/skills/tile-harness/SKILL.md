---
name: tile-harness
description: Build, verify, and ship a Tile (Expo/React Native) app. Verify that edits still render without a build or emulator; checkpoint and roll back through Tile's own save history; run native builds and device tests; ship JS-only changes over-the-air to already-installed apps, and force users off a broken build. Use for ANY code change in this app, and whenever the user wants to save, undo, roll back, compare versions, build, ship, release, hotfix, or push an update.
---

# Working on a Tile app

This project is a Tile app. Two things are true here that are not true in a
normal repo, and both change how you should work:

1. **You can see whether your edit worked.** The app compiles on demand and runs
   live in a preview that streams what it did to disk. So you can check your own
   work here — never hand back a change you have not looked at.
2. **There is a content-addressed save history** — checkpoints, diffs, rollback,
   time-travel — that is *not* git and that git commands cannot see.

## Part 1 — see the app run, and judge for yourself

The app renders live and streams its runtime output to disk. There is no verdict to
trust: you look at what the app did and decide.

### Does it compile?

```bash
tile check
```

Instant, and needs nothing — no preview, no `node_modules`, no `tsc`. It catches the
break that costs the most time: a name that does not exist. Run it after editing.

It tells you the code compiles. It does **not** tell you the app runs, so it is the
start of checking your work, not the end.

### Make sure something is rendering

```bash
tile preview --web --headless    # renders in headless Chrome, logs only
tile preview --web               # same, but opens a browser window
```

Start it once at the beginning of your work. It watches disk, so every `Write` /
`Edit` you make re-renders with no further action. If the user already has a
preview open (VS Code panel or a browser tab), it attaches to that instead of
starting a second one.

Everything below needs a running preview. Without one they say so in a line.

### Look at what happened

| | |
|---|---|
| `tile logs` | the runtime feed — errors, warnings, app output. A line marked `(operator)` (`seat:"operator"` in `--json`) came from the person's window, not yours: it is never in an op's `logs` or in `tile verify`, so this is the only place an error on their screen shows up |
| `tile logs --errors` | only errors and warnings |
| `tile logs -f` | follow as new output arrives |
| `tile screens` | what routes exist, and which is showing |
| `tile screen <name>` | go to a route, and confirm it arrived |
| `tile screen <name> --logs` | …and print what that produced |
| `tile screen <name> --params '{"id":1}'` | with route params |
| `tile find` | the app's rendered TEXT, plus everything tappable |
| `tile find "<text>"` | is that on screen? exit 0 yes · 4 no — usable as an assertion |
| `tile tap "<label>"` | press something, and see what changed |
| `tile type "<label>" "<text>"` | type into a field (by accessibilityLabel or placeholder); `--clear` first. Fires `onChangeText` per character |
| `tile wait "<label>" [--absent]` | block until it is on screen (or gone); exit 4 on timeout — the assertion between two actions |
| `tile back` | pop the navigator and confirm where it landed |
| `tile scroll --to "<label>" | --by <px>` | move the main list; reports where it actually landed |
| `tile state` | the route WITH its params, the path from the root, each level's history |
| `tile inspect [target]` | the tree with source anchors: which `file:line` drew each node, and which styles are SHARED |
| `tile hit "<label>"` | what is painted OVER it, and whether a tap on its centre lands — before blaming the label |
| `tile styles "<label>"` | the computed font, colour, padding, radius, layout — type fidelity without a screenshot |
| `tile props "<label>"` | the React components behind it, with props and hook state — is the WIRING right, not just the pixels |
| `tile net --since <opId>` | the requests the app made since that op (fixture mode is provable: "0 requests") |
| `tile eval "<js>"` | run JavaScript in the app's window, JSON out (agent seat only) |
| `tile run maestro/<flow>.yaml` | run a Maestro flow on the preview — seconds, no export; a red step says what WAS on screen. `tile run -` takes steps from stdin |
| `tile override --fixtures off --ota ready --now <iso>` | set the app's boot-time knobs on the agent seat and reload it — `window.__tileOverrides` + query params, so override-driven states render on the preview. `--set k=v`, `--clear`; no flags shows them |
| `tile test --target preview-app` | the same flows on the Tile Preview App on an emulator paired to `tile preview --mobile` — the working tree on the real runtime, no build; the device's console joins `tile logs` as `[device]` lines. Milestones and TestFlight gate on this |
| `tile shot [file]` | a PNG of the agent seat — then `Read` it to actually look. `--full` for the whole screen, `--clip "<label>"` for one element |
| `tile selection` | what the person pointed at: a click in Inspect mode (or a ⌘-click) on their window → `file:line:col`, element type, component, style refs. `stale` with the age means the file or the render moved since the click — re-read the line before trusting it; it lasts only until the render lands, when their window re-finds the element and the line follows it. `refound` means it was matched by what it is (type, component, styles, text, parents) after its line moved — the same element as far as the page can tell. Read-only: you cannot make or clear one |
| `tile edits [--since <opId\|time>]` | the edit feed: one line per edit that reached the preview — `opId` (the ` · op-N` on your `tile:` line), render, actor (`operator` = a claimed extension write, with `styles.x.prop from→to`, or `prop from→to (inline style, <file>)` when the write made a new inline `style` — `inline` is the one `styleKey` that is not a style ref; a compound control's batch prints its first change + `+N more`, and `--json` carries every change in `detail.changes`; the operator's Delete prints `deleted <Tag>`, `detail {op: "delete", tag}`; a session id = that agent's hook-claimed edit; `disk` = an unclaimed write — a `sed -i`, an editor save), file, git branch. `--since op-41` = only what came after that edit. The preview daemon is its only writer: it writes one line per watcher boundary; your edit hook claims the window, never appends; read-only |
| `--on operator` | on any of these: address the window a person has open instead of the agent seat (see below) |

Every command prints an **op id** (`op-12`; `opId` under `--json`). It is how you ask the next
question about THAT action: `tile logs --since op-12` (what did it log), `tile net --since op-12`
(what did it fetch). `tap`, `type`, `back`, `scroll` and `screen` return `after` — the screen's
text once the action settled — so under `--json` the reply is the assertion.

**Flows.** A Maestro flow (`maestro/*.yaml`) runs on the preview with `tile run` and on a device with
`tile test` — one file, two executors. Only the verbs both have are accepted (`launchApp`, `tapOn`,
`inputText`, `assertVisible`, `assertNotVisible`, `scrollUntilVisible`, `back`, `extendedWaitUntil`);
anything else is refused before the run starts. Text matches the way Maestro matches: a FULL-STRING regex
(`"Shop scr.*"`), label before text, on screen only. A red by mutation is an edit, one `tile run`, and a
`git checkout` — no export. Before wiring a step into a file, try it: `printf -- '- tapOn: "Shop"\n- assertVisible: "Shop screen"\n' | tile run -`.

These report; they do not judge. `tile screen Profile` tells you it arrived —
whether the screen is right is yours to decide from the output.

### Before you change how something LOOKS, run `tile inspect`

Styles in React Native are usually shared. A `StyleSheet` entry that dresses the one
element you were asked about frequently dresses four others, sometimes on screens you are
not looking at — so the obvious edit quietly restyles half the app, and nobody finds out
until a person notices.

`tile inspect "<the thing>"` answers that before you edit, from the running app:

```
tile inspect "POPULAR"
▸ "POPULAR" on Home
Text "POPULAR"   src/screens/Home/index.tsx:141   styles.badgeText SHARED by 2 places
```

**2 places means two different spots in your code** use `styles.badgeText` — so editing it
changes both. It counts places, not rendered elements: five rows from one `.map()` are ONE
place and are not flagged, because forking a style nothing else uses is its own mistake.

When you want to change only the one you were asked about, add a style beside the shared
one rather than editing it:

```tsx
<Text style={[styles.badgeText, styles.badgeTextPopular]}>
```

It also gives you the exact `file:line` for anything you can see, which beats grepping
for the text — and works when the text is computed and there is nothing to grep for.
Counts cover MOUNTED screens only, so a screen you have not navigated to is not included.

### Adding a library — be bold, the check is definitive

**There is no `npm install` here, and you do not need one.** Add the package to
`package.json`, import it, and the bundler resolves it for the preview. There is no
`node_modules`, so you will have no type information for it — that is expected, not a
problem to fix. Do not install a tree to get types.

React Native Web supports a large part of the RN ecosystem, so **pick the right library
for the job and try it.** Do not fall back to a weaker hand-rolled or pure-JS version out
of caution — reach for the proper one (charts, SVG, icons, gestures, date maths, audio)
and let the check tell you.

You can be bold because the answer is definitive: **a module that has no web
implementation, or that never bundled, is reported as an ERROR and the render fails.** It
does not quietly stub out. So a clean render after adding a library means the library
genuinely loaded.

Proven working on this runtime: `react-native-svg`, `react-native-chart-kit`,
`date-fns`.

**One rule for `expo-*` packages:** the version must match the Expo SDK the preview runs,
which is not the same as npm's `latest`. The SDK's own chart is the authority —
`https://raw.githubusercontent.com/expo/expo/sdk-<N>/packages/expo/bundledNativeModules.json`
— and `.tile/…`/`tile preview` output tells you which SDK you are on. A wrong major
installs happily, renders happily on web, and then breaks the native build.

### Prove the behaviour, do not describe it

A render being clean means the app MOUNTED. It says nothing about whether the feature
works. Use the app to find that out:

```bash
tile find "Cappuccino"        # is it on the menu?
tile tap "Cappuccino"         # press it
tile wait "Add to bag"        # the detail screen has rendered (exit 4 if not)
tile find "$4.25"            # did it show the right price?
tile tap "Large"              # change the size
tile find "$5.40"            # did the price recalculate?
tile props "$5.40"           # …and is it the PROP that changed, or a hard-coded string?
tile type "Promo code" "STREET30"
tile wait "30% off"           # did the code apply?
tile back                     # and does back land where a person expects?
```

That is a real behavioural check, and each step exits non-zero if it fails, so you find
out rather than assume. **Never claim a feature works because the code looks right.**

`tile find` before `tile shot`: text is exact and costs nothing, so use it for "is this
on screen". Use `tile shot` for the questions text cannot answer — layout, overlap,
contrast, whether something is invisible. `--full` for the whole scrolled screen (that is
the side-by-side picture), `--clip` when the question is one element, `--diff <earlier.png>`
to get changed regions without judging by eye. **Do not describe how the app LOOKS unless
you took a shot and read it.** Judging colour or spacing from source is guessing.

### Seats: the person's window and yours

The daemon seats every connected page. A person's window — a browser tab, the VS Code
panel — is the **operator** seat. A headless Chrome the daemon launched for you is the
**agent** seat: it is created on your first `tile find` / `tile shot` if none exists,
and it is the one every command drives by default. Both seats run the same code and
hot-reload on every save; they do not share state (scroll, inputs, what was tapped).

So a person watching costs you nothing to work around: your taps land on your seat,
theirs stays where they left it, and both show your edit within a second. `tile shot`
always photographs the agent seat, so it always has something to photograph.

When you need to know what the PERSON sees — the screen they are on, what they have
typed — address their seat: `tile find --on operator`, `tile screens --on operator`.
Read from it freely; `tile tap --on operator` moves their screen, so say so first.
`tile shot --on operator` is refused (their window has no debugging port); ask them, or
shoot your own seat and say which it is. `tile preview --web --status` lists the seats.

Never go outside these commands to get a picture — no browser extensions, no attaching a
debugger to their Chrome, no scripts of your own.

Need more than one agent seat at once — parallel flows, not a person's window — the daemon
can create extra ones on demand (`seat {new}`/`{close}`/`{list}` over the op channel),
addressed by their own id the same way.

`tile find` also lists what is tappable, which is where `tile tap` labels come from.
Those are the app's `accessibilityLabel`s — the same selectors Maestro uses on a real
device, so a label that works here works there.

### The loop

```bash
# Once, at the start:
tile preview --web --headless

# Before a risky or multi-file change, pin an escape hatch:
tile checkpoint pre-<change-name>

# Edit files normally. The preview re-renders on disk writes.

# Then LOOK:
tile check                    # does it compile?
tile logs --errors            # did it break at runtime?
tile screen Profile           # go to what I changed
tile find "Yaswanth"          # is the content actually there?
tile tap "Edit profile"       # does the button do something?
tile shot                     # and read it, to see the layout
tile shot --full              # the whole scrolled screen, stitched
```

The first two rule out the cheap failures. The rest is the part that answers the question
you were actually asked — nothing above line 3 can tell you the feature works.

An error carries its file and line — go straight there. If it is still broken after
about three attempts you are guessing: stop, and either ask the user or roll back to
the checkpoint you pinned.

### What "it renders" does and does not prove

Only the screen that is MOUNTED gets exercised. Runtime errors are lazy, so a crash
on a screen nothing visited has not fired yet. **If you changed a screen, navigate
to it** — that is the whole reason `tile screen` exists.

And this is the web player: it STUBS native modules, so native behaviour, permissions
and platform APIs are not exercised at all. For those, say so and escalate to
`tile build create --platform android --follow` then `tile test run <buildId>`.

### Navigation you can drive

`tile screens` reads the live React Navigation ref. If the app uses a hand-rolled
navigator (its own `useState` screen switch), there is no ref, `tile screens`
reports none, and **you cannot drive between screens** — you would be able to verify
only whichever screen happens to be showing. Prefer React Navigation when the app
needs more than one screen, so the screens you build remain checkable.

### Preview-only noise

Some warnings are artifacts of the web runtime and not real on a device
(`useNativeDriver`, `tintColor is deprecated`, require cycles). They are filtered
out before you see them, so anything shown to you is real.

### How to report this to the user

Report the outcome, not the machinery. The user cares whether their app works; they
did not ask about the harness.

- Good: "Added the Profile screen — it renders, and navigating to it from Home works."
- Good: "Home renders, but Profile crashes: `Profile.js:42` reads `.map` on undefined. Fixing."
- Good: "Both screens render. I couldn't check native behaviour — this is the web preview."
- Bad: "Clean render at epoch 5, the earlier error was a Fast Refresh hook-signature
  artifact and the remount is green (the useNativeDriver warning is documented
  preview-only noise)."

That last one is three internal details and a classifier decision, none of which the
user asked about. Do not mention render counters, epochs, settle windows or warning
classes. If you could not check something, say the plain version: "I couldn't verify
this — nothing is rendering the app."

### After every edit, the hook already answered

A PostToolUse hook runs `tile verify --hook` on each `Edit`/`Write`/`Bash`: it waits for
the preview to re-render your change (about a second) and puts one line into that tool's
result — `tile: render #41 clean in 0.7 s, types clean · op-17` — or, when the edit broke the app, the
findings with their `file:line`. The `op-17` is the daemon's stamp on YOUR change: the verdict is for
the render that change opened, never for someone else's. If another writer (the person's save, a
second agent) changed a file inside the same render, the line says
`tile: ambiguous — `<file>` changed concurrently` instead of judging — run `tile verify --wait`
once they are quiet. So **do not call `tile verify` after an edit to find out
whether it rendered; read the line you were already given.** Silence means the edit did not
change what renders (a README, a test, a file outside the app). Call `tile verify --wait`
only when that line said the render had not settled.

### With each prompt, only news

A UserPromptSubmit hook runs `tile verify --prompt-hook` when the person sends a prompt. It says
nothing unless something moved on their side since YOUR last prompt; then it adds one line —
`tile: operator selected Text "10% off Sitewide use co…" in TextStrip src/…/index.tsx:112 styles.left · operator set styles.logo.height 31→36 (Home/index.tsx) +1 more — details: tile selection · tile edits --since op-17`.
"This", "that one", "make it bigger" mean the selection it names (the quoted text is the start of
the element's own text). An operator edit is given in full — the last one, "+N more" counting the
rest; anyone else's edits are counted. The details are in `tile selection` and
`tile edits --since <opId>` (there is no verb that writes either). The same line can arrive
mid-turn, prefixed `meanwhile:`, in the reply to a tool call when the operator acted while you
worked; one cursor, so the next prompt does not repeat it. It never repeats itself, never reports
your own edits, and `the operator's selection was
cleared` means the thing you were told about is no longer pointed at. `the operator's selection was
removed by an edit to a file you just edited (<file> <styleKey>)` means the element they had selected was
deleted by a change to a file you edited since your last news — most likely yours, but the hook matches by file only. `the operator's selection was
lost` means nobody cleared it: after a render their window could not find that element again
(deleted, or no longer the only one like it) — often your own edit did that, so check it.
During a sitting (`tile sitting start` … `end`: one gate run kept as a run table; `start` refuses
without the prompt and PostToolUse hooks, `end` archives the record to `.tile/sittings/`) the line ends
`sitting item N: after this edit ask Q1/Q2/Q3, record …` — after the item's edit, ask the
person the three questions; their reply `#N y n y` is recorded as the item's answer line in
`tile edits` (`tile sitting table` prints the run, `tile sitting accept N` commits the item).

### A polish turn edits only what was asked

A polish turn — the person points at something and asks for a change to how it looks — edits
only what was asked: the named property on the named element, nothing else. No new comments,
no reformat of the lines around it, no neighbouring edits (the sibling that "also looks off",
the duplicate style one screen over) — mention those in the reply and let the person ask. If
the app has a gate that wants a marker on such a line (wellspring's `BRAND-EXEMPT`), you may
write it, but a marker never cites a record that does not exist: no invented decision, ticket
or ruling behind it. When there is no record to cite, the reply says so.

### If you want one aggregate number

`tile verify` runs the compile check and reads the last render, and reduces both to
one exit code (0 fine · 1 broken · 7 nothing conclusive). It exists for automation —
a CI step, or a hook that needs a pass/fail.

It is **not** the way to find out whether what you built works, and reaching for it
instead of looking at your app is the mistake to avoid. It reduces everything to one
number, and the number cannot tell you that the screen you just added renders — it
only ever saw whichever screen was mounted. Use `tile check` for "does it compile"
and `tile logs` / `tile screen` for "does it work".

### Three surfaces, and which one to reach for

One verb, and the flag says where it renders. They are for different jobs:

| | |
|---|---|
| `tile preview --web --headless` | **for YOU to check your work.** No device, no window, instant. This is the one you drive with `tile logs` / `tile screen`. |
| `tile preview --mobile` | **for the USER to watch your live edits on their phone.** Prints a QR they scan. Needs this machine running and both on the same WiFi. |
| `tile qr [save]` | **for the USER to see a saved version on their phone.** Needs no server and no shared WiFi — the app pulls that save directly. |

The decision is simple: **verify on `--web`, show a person on `--mobile` or `tile qr`.**
Only `--web` works unattended, so it is the only one you can check your own work with.
The other two need a human holding a phone, so reach for them when the user wants to
SEE it — and say which you started.

When they ask "can I see it on my phone?", offer `tile preview --mobile` for live
edits, or `tile qr` if you have just saved — `tile qr` is the easier one for them
because nothing has to stay running. A native build (`tile build create`) is NOT the
answer to that question: it costs real minutes and produces an installable app, which
is for distribution, not for looking.

If a phone is already paired, `tile preview --status` says so and prints the pair URL.
The user is then watching the truthful surface — native modules are real there, stubbed
on web — so believe a failure they report even when web looks clean.

### There is one preview per app, and you reuse it

You rarely need to start anything: the first `tile find` / `tile shot` creates your
agent seat on the running daemon. `tile preview --web --headless` does the same thing
up front, and it is safe to run again any time you are unsure:

- your agent seat already exists → it changes nothing
- a daemon is up without one → it adds your seat, leaving any person's window alone
- nothing is running → it starts the daemon and your seat

`tile preview --web --status` tells you what is there — the daemon and its seats —
without touching it.

**Never stop, restart, or kill a preview.** Not `--stop`, not `--restart`, not
`kill`/`pkill`, and never delete anything under `.tile/`. There is no situation in
this loop that requires it: if one is running you reuse it, and a headless one exits
by itself once nothing has been connected for a while. Stopping one that is rendering
is refused anyway.

The reason is that a daemon serves every seat at once: the user may have the preview
open in the VS Code panel while you drive your own seat beside it, and both hot-reload
from the same daemon. Tearing it down mid-turn blanks their screen. Your own seat is
reaped by itself after 30 minutes without an op, and comes back on the next one.

## Part 2 — the save history (not git)

Tile keeps its own content-addressed history. `git log` will not show it and
`git checkout` will not move it. Use these instead:

| Need | Command |
|---|---|
| Save current state | `tile save -m "what changed"` — refused on `polish-loop-testbed` / `polish-loop-g*` (git commits there; `--checkpoint` only) |
| Save without advancing `main` | `tile save --checkpoint -m "…"` |
| Pin a named checkpoint at the current head | `tile checkpoint <name> -m "…"` |
| Pin one at a specific save | `tile checkpoint <name> --save <idOrRef>` |
| Delete a checkpoint | `tile checkpoint <name> --delete` |
| List recent saves | `tile saves` |
| List refs (`main` tip + checkpoints) | `tile checkpoints` |
| Inspect one save | `tile show <idOrRef>` |
| Compare | `tile diff` (tree vs base) · `tile diff <a>` (save vs tree) · `tile diff <a> <b>` |
| Bring an old save into the working tree | `tile travel <idOrRef>` |
| Make an old save the live `main` | `tile restore <idOrRef>` (add `--pull` to sync files too) |
| Undo by pushing a new save | `tile revert --to <saveId>` |
| Fetch files | `tile pull --save <id>` / `tile pull --ref <name>` |
| **Build** a specific save | `tile build create --save <saveId> --platform android` |

Building a save needs no working tree at all: `--save <id>` implies `--source save`,
and omitting it (`--source save`) builds the latest. That is how you rebuild an old
version, or build exactly what a teammate saved, without disturbing your own files.
Unlike `pull`/`show`/`travel`, this one wants a real save id — a ref name is not
resolved, so read the id out of `tile checkpoints` or `tile saves --json` first.

**`travel` vs `restore` — they are not variants of each other:**

- `tile travel <id>` writes those files **into your working tree** and leaves
  `main` alone. This is "let me look at / work from an older state".
- `tile restore <id>` moves the server-side `main` pointer to that save and does
  **not** touch your files unless you pass `--pull`. This is "make that the live
  version". History is preserved either way — it is a pointer move, not a rewrite.
- `tile revert --to <id>` re-saves an old save's files as a **new** save. Use it
  when the undo itself should be a forward step in history.

### When the user says "undo that"

Reach for `tile diff` and `tile saves` — **not** git. Show them what changed and
confirm the target, then pick by intent: `travel` to get the files back locally,
`restore` to move the live pointer, `revert` to undo as a new save.

## Part 3 — what runs without asking, and what does not

The line is **local escape hatch vs. state other people and systems see.**

**Do these on your own initiative:**
- `tile check` — after editing. It is instant and needs nothing.
- `tile checkpoint <name>` — before a risky or multi-file edit. It is local and
  cheap, and it is what makes rollback possible later.
- `tile saves` / `checkpoints` / `show` / `diff` — read-only inspection.
- `tile screens` / `tile screen <name>` / `tile logs` — looking at the app. Moving
  the preview to another screen is not a change to the user's code.
- `tile preview --web --headless` — start your agent seat before the first op, when
  you want the launch out of the way. Say that you did.

**Ask first — these publish or overwrite:**
- `tile save` — pushes the app's source; other people and the dashboard see it.
- `tile restore` / `tile revert` — moves what everyone else considers live.
- `tile travel` — overwrites the user's working tree.
- `tile build create`, `tile build rerun`, `tile test run` — spend real build/device minutes.
- `tile ota deploy` — ships to real devices, and forces by default. Cannot be un-seen.
- `tile ota policy set` / `enable` — walls users out of the app until they update.
- `tile assets upload` — mutates the shared asset library.

Do not `tile save` a red render unless the user asked for a checkpoint of
work-in-progress — and say that is what you are doing.

## Part 4 — what a green render does and does not prove

It proves the app **mounts and runs** in the preview runtime — the failure class
that matters most and the one you cannot otherwise see.

It does **not** prove native behaviour. The preview is react-native-web, so
native modules, permissions, and platform APIs are not exercised. When the change
touches any of those, say so and escalate:

```bash
tile build create --platform android --follow
tile test run <buildId>
```

Never imply a green web render means shippable on device.

### Running a native build, end to end

A build is minutes and real money, so ask first. Once you are building, this is the
whole loop — you do not need any other command:

```bash
tile build create --platform android --source save --follow   # blocks, bounded
#   exit 0 = finished · 1 = failed · 7 = still running (a resume cursor is printed)

tile build logs <id> -f --after <cursor>   # resume following where you left off
tile build list                            # find a build id you lost
tile build download <id>                   # the .apk/.aab/.ipa (id optional = latest)
tile build rerun <id> --follow             # same settings, your CURRENT code
```

`--follow` prints only step markers (`▸ step: …`) and error lines for you, not the
full gradle log — a native build is several thousand lines and reading all of it
leaves you no room to fix anything. Add `--verbose` if you genuinely need the rest.

When a build FAILS: read the error lines `--follow` already showed you, fix the code,
`tile save`, then `tile build rerun <id> --follow`. Rerun keeps the platform,
profile and build type, and picks up your latest save — that is the fix-and-retry
loop. Do not re-derive the flags by hand.

Two things the build tells you that change what your edits can do:

- **`android/ is included — the runner skips `expo prebuild``** means app.json's
  android config has NO effect on the artifact; edit `android/app/build.gradle`.
- **`version … build number from app.json — unchanged since the last build`** means
  every build ships the same versionCode and a store will reject the second upload.

### Which build do I actually want

Keyed on what you are trying to do, because `--profile` alone does not cover it —
`--simulator` is a flag, not a profile, and it is the most useful iOS type.

| I want to… | command | you get | installable? | needs |
|---|---|---|---|---|
| see it running, fastest | `--platform ios --simulator` | `.app` | Mac Simulator only | nothing |
| install on a phone/emulator | `--platform android --profile preview` | signed APK | yes, any device | nothing |
| the quickest Android build | `--platform android --profile development` | debug APK | yes, any device | nothing |
| know it compiles for iOS | `--platform ios --profile development` | unsigned IPA | **no** | nothing |
| ship to TestFlight / App Store | `--platform ios --profile production` | signed IPA | via TestFlight | ASC key + Team ID |
| upload to Play | `--platform android --profile production` | AAB | **no** | nothing |

Defaults: Android `preview`, **iOS `production`**. iOS `preview` (ad-hoc) is not
available yet.

Two that catch people out. An **AAB cannot be installed** — it is a Play upload bundle,
so never hand one to someone asking to try the app. An **unsigned iOS IPA cannot be
installed either**: iOS refuses to run unsigned code, so it answers "does this compile
for a device" and nothing more.

The profile also decides which env vars the build gets (§ below) — they are scoped by
profile name.

If the app has no App Store Connect key, an iOS build fails immediately and names the two
types above that need none. Use those rather than asking the user for secrets.

### Shipping to TestFlight

Building is not shipping. A finished iOS `production` build still has to be uploaded:

```bash
tile build create --platform ios --profile production --follow   # → a signed .ipa
tile build submit <buildId> --dest testflight                    # → Apple
tile build submissions list        # or: submissions logs <submissionId>
```

`submit` waits for the upload by default. Apple then PROCESSES the build before testers
see it, which takes minutes or longer and happens outside Tile — a successful submit means
uploaded, not available.

**Google Play is not available yet.** For Android, download the `.aab` and tell the user
to upload it in the Play Console.

Ask before submitting. It publishes to the user's real Apple account.

### Environment variables

`.env` is NOT uploaded — it never reaches the build. Values come from the app's env
store, and each one is scoped to the profiles it applies to:

```bash
tile build env list                                  # what is configured, and for which profiles
tile build env import .env --environments preview    # move a .env into the store
```

`tile build create` warns when `.env` defines something the build will not get. Two
things worth knowing when you debug "my value is undefined":

- `EXPO_PUBLIC_*` is inlined into the JS bundle at build time; everything else exists
  only during the build and never reaches the app.
- the **preview does not get these at all** — an app reading `EXPO_PUBLIC_*` shows the
  fallback in `tile preview` and the real value in a build. That is expected, not a bug.

### Version

From `app.json` unless you override it for one build:

```bash
tile build create --platform android --version-name 1.4.0 --version-code 42
```

`app.json` is not modified. Ask the user before changing a version — it is theirs.

## Part 5 — shipping to apps people already have

A native build puts a new binary in a store, which takes hours to days to reach
anyone. **OTA ships a JS-only change to installed apps in seconds.** Most fixes are
JS-only, so this is usually the right lever — and knowing which one you are holding
is the whole decision.

### The one question: does the change touch native?

| change | ships over OTA? |
|---|---|
| JS, TS, JSX, styles, images already bundled | **yes** |
| adding a JS-only dependency | **yes** |
| adding a native module, changing app.json permissions, bumping the Expo SDK | **no — needs a build** |

This is not a judgement call, and you do not have to reason it out. **Run the check —
it reads this project and answers for it:**

```bash
tile ota preflight     # exit 0 = a deploy will reach devices · 7 = it will not
```

It reports whether OTA is wired, whether the client and the deploy config agree on
`updateStrategy` (a mismatch strands every device — bundles get tagged one way and
asked for the other), and whether the native fingerprint still matches the built app.
Each ✘ carries its own fix. `--json` if you want to branch on it.

Run it BEFORE promising a fix reaches anyone. **Deploying JS that depends on a native
change you did not build is the failure mode here** — the deploy succeeds, and nothing
reaches anyone.

### Deploying

```bash
tile ota deploy --platform ios          # forced: applies on next launch
tile ota deploy --platform ios --silent # background: applies whenever, no UI
tile ota deploy --platform android --rollout 10   # to 10% of devices first
```

**Forced is the default.** A silent bundle downloads in a background session that
outlives the app, so there is usually no moment where the app is on screen while it
downloads — nothing can be shown, and it just appears applied on some later launch.
Fine for a cosmetic tweak, wrong for a fix you actually want to land.

Ask before deploying. It reaches real devices, and unlike a save it cannot be
un-seen — you can only roll forward.

```bash
tile ota bundle list        # what is live
tile ota rollback production  # disable the newest bundle; devices fall back
```

### When JS cannot save you: the update gate

Some fixes are only in a new **binary** — a native crash, a leaked key, a broken
Expo SDK bump. OTA cannot help; the users are on a build that must stop running.

```bash
tile ota policy show                              # what devices see now
tile ota policy set --min-version 1.2.0 --ios \
    --store-url https://apps.apple.com/app/id123 \
    --note "why" --yes                            # iOS: floor by VERSION
tile ota policy set --min-build 24 --android \
    --store-url https://play.google.com/store/apps/details?id=com.acme \
    --note "why" --yes                            # Android: floor by versionCode
tile ota policy disable                           # kill switch; keeps the floor
```

The platform asymmetry is not optional detail. Android floors need
`--min-build`: Tile bumps versionCode and leaves versionName at
`expo.version`, so a version-only Android floor gates nobody. iOS floors need
`--min-version`: CFBundleVersion restarts each release, so a build-only iOS
floor can wall someone on a NEWER build. Build numbers are per-platform — never
reuse one number for both. The floor is the lowest SUPPORTED value, so to wall
build 23 you set 24. `policy set` warns when a floor would gate nobody.

This shows a full-screen wall pointing at the store. It is heavy — it stops people
using the app — so it needs `--yes` and a `--note`, and it is the user's call, never
yours. `disable` is instant and keeps the floor, so re-arming is one command.

### If OTA is not wired in this project

There is no `tile-push.config.ts`, or the entry has no `TileUpdater.wrap`. The CLI
will NOT wire it for you — OTA is the app's own composition, recorded in the app's
source so a save captures it and a build reproduces it. Three things are needed:

1. `@tiledev/tile-updater` in dependencies, plus `expo-application` and
   `expo-constants`
2. the entry wrapped in `TileUpdater.wrap({ appId, updateStrategy: 'fingerprint' })`
3. `tile-push.config.ts` — `tile ota config` writes this one for you

Do 1 and 2 by editing the project; do not guess at the wrap, because a half-applied
one produces an app that silently never updates. After wiring, the native fingerprint
changes, so **the next build must ship before any deploy will reach devices.**

## Do not

- Do not treat "it compiles" as "it works", and do not treat a check that could not
  run (exit 7) as a pass.
- Do not read `.tile/runtime.jsonl` directly — `tile logs` reads the same feed and
  filters the preview-only noise out of it.
- Do not edit anything in `.tile/` (generated).
- Do not use git to undo app changes when the user means the save history.
