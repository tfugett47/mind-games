# Game Package and Runtime Contract

**Status:** Planning draft 0.1 — proposed for the first implementation  
**Audience:** Game makers, marketplace maintainers, and shell developers  
**Scope:** Downloadable games running inside the brain-training web app

This document is a product and technical specification, not an announcement that the runtime already exists. Names and examples marked as proposed become binding only when this contract is accepted and implemented.

## 1. Purpose

The app is a marketplace and player for open-source brain-training games. The app itself is the **shell**. A **game** is a separately versioned, downloadable package that runs inside the shell. A game may be first-party or community-made, but both use the same package format and runtime API.

This contract tells a game maker how to:

- Structure and describe a game package.
- Build an installable, offline-capable game.
- Receive lifecycle commands from the shell.
- Report game-specific results and personal-best inputs.
- Request storage or network capabilities.
- Handle updates and errors.
- Submit a game for marketplace review.

The shell does not impose a universal scoring formula. Each game defines its own rules, score meaning, results breakdown, and personal-best comparison.

### 1.1 Terminology

- **Shell:** The trusted app responsible for the marketplace, library, installation, updates, sandboxing, profile data, and result history.
- **Game:** Untrusted package code responsible for gameplay, presentation, game-specific scoring, and its own optional saved state.
- **Package:** An immutable archive containing a manifest, one JavaScript entry point, and declared assets.
- **Registry:** The GitHub-backed catalog of reviewed marketplace releases.
- **Direct install:** A game fetched from a GitHub repository by a user or maker without being listed in the reviewed marketplace.
- **Session:** One loaded instance of a game, from load through exit.
- **Attempt:** One round or level within a session. Restarting creates a new attempt.
- **SDK:** The small JavaScript bridge exposed to a game as `window.brainGame`. It hides the shell's message transport.

### 1.2 Requirement language

- **MUST** and **MUST NOT** are required for compatibility or marketplace acceptance.
- **SHOULD** and **SHOULD NOT** are strong recommendations.
- **MAY** identifies an optional feature.

## 2. Runtime and security model

Each game executes in a sandboxed frame created and owned by the shell. The sandbox is isolated from the shell's origin and DOM. Game code cannot directly read the profile, other games' files or results, marketplace credentials, or the shell's storage.

The shell mediates all capabilities. In version 1:

- Games render only inside their own frame.
- Games receive no ambient network access. Network is off unless explicitly declared and approved.
- Games cannot open popups, navigate the top-level app, install other games, or initiate arbitrary downloads.
- Games cannot access cookies, browser local storage, geolocation, camera, microphone, contacts, clipboard, or device sensors.
- Games cannot load remote JavaScript or WASM. All executable code must be in the reviewed package.
- Games cannot use `eval`, `new Function`, or equivalent dynamic code execution.
- Audio is allowed within browser autoplay rules and must respect the shell's audio setting.
- The shell may pause or terminate a game when the app is hidden, the user exits, resources are exhausted, or a security policy is violated.

A game must treat every API call as fallible and every lifecycle command as meaningful. The shell must treat all game-provided text and data as untrusted. Result labels and error messages are rendered as plain text, never HTML.

## 3. Package format

A distributable package is a ZIP archive with this root layout:

```text
game.json                 Required manifest
game.js                   Required self-contained JavaScript entry point
assets/                   Optional declared images, fonts, audio, and data
  icon.svg
  ...
LICENSE                   Required open-source license text
NOTICE                    Optional third-party attributions
```

The archive must not contain a wrapping top-level directory. `game.json` and the entry point must be at archive root.

### 3.1 Entry point rules

The entry point MUST:

- Be a self-contained ECMAScript 2022 JavaScript module. The shell does not transpile game code.
- Use the `window.brainGame` bridge supplied by the sandbox bootstrap.
- Have no static or dynamic imports of remote code.
- Have no bare package imports. Makers should bundle dependencies into `game.js`.
- Register lifecycle handlers, initialize required resources, and then call `brainGame.ready()`.

The entry point MAY use browser APIs available inside the sandbox, including Canvas, SVG, Web Audio, and DOM APIs, subject to this contract's restrictions.

Version 1 permits one executable entry file. JavaScript chunks, additional HTML files, and WASM modules are not supported. Images, audio, fonts, stylesheets, and JSON data are assets and must be declared in the manifest.

### 3.2 Paths

All package paths MUST:

- Use forward slashes and be relative to archive root.
- Contain no empty, `.` or `..` segments.
- Be unique by exact case and by Unicode-normalized, case-insensitive comparison.
- Refer to regular files, not symbolic links, directories, devices, or URLs.
- Stay within declared package and extracted-size limits published by the registry.

The shell MUST reject an archive that violates these rules before executing any code.

## 4. Package manifest

The manifest filename is `game.json`. It must be UTF-8 JSON with no comments or trailing commas.

### 4.1 Complete example

This example uses Train of Thought as a working title. A published game must use original branding, art, sounds, wording, and layout.

```json
{
  "manifestVersion": 1,
  "id": "org.example.train-of-thought",
  "version": "1.0.0",
  "name": "Train of Thought",
  "summary": "Route approaching trains to their matching stations.",
  "description": "Set track switches before each train arrives. Correct routes build a streak, while a missed route only resets that streak.",
  "categories": ["attention"],
  "authors": [
    {
      "name": "Example Maker",
      "url": "https://github.com/example-maker"
    }
  ],
  "license": "MIT",
  "source": {
    "type": "git",
    "url": "https://github.com/example-maker/train-of-thought",
    "revision": "0123456789abcdef0123456789abcdef01234567"
  },
  "entry": {
    "path": "game.js",
    "integrity": "sha256-<base64-sha256-of-game.js>"
  },
  "assets": [
    {
      "path": "assets/icon.svg",
      "type": "image/svg+xml",
      "integrity": "sha256-<base64-sha256-of-icon.svg>"
    },
    {
      "path": "assets/rail.svg",
      "type": "image/svg+xml",
      "integrity": "sha256-<base64-sha256-of-rail.svg>"
    },
    {
      "path": "assets/success.ogg",
      "type": "audio/ogg",
      "integrity": "sha256-<base64-sha256-of-success.ogg>"
    }
  ],
  "icon": "assets/icon.svg",
  "shell": {
    "contractVersion": 1,
    "supportedVersions": ">=0.1.0 <2.0.0"
  },
  "display": {
    "orientation": "any",
    "minimumViewport": {
      "width": 320,
      "height": 480
    }
  },
  "permissions": {
    "storage": {
      "reason": "Save your preferred track layout and tutorial completion."
    }
  },
  "score": {
    "revision": 1,
    "label": "Route score",
    "unit": "points",
    "higherIsBetter": true,
    "minimum": 0
  }
}
```

Integrity values in this example are placeholders. A real manifest contains the full base64-encoded SHA-256 digest for each file.

### 4.2 Field reference

| Field | Required | Rules |
| --- | --- | --- |
| `manifestVersion` | Yes | Integer `1` for this contract. Unknown versions are rejected. |
| `id` | Yes | Stable, unique reverse-DNS identifier; see below. It never changes across updates. |
| `version` | Yes | Semantic version `MAJOR.MINOR.PATCH`, with an optional prerelease suffix. Build metadata is not used for update ordering. |
| `name` | Yes | Original display name, 1–60 Unicode characters. |
| `summary` | Yes | Plain-text summary, 1–160 characters. |
| `description` | Yes | Plain-text description, 1–4,000 characters. |
| `categories` | Yes | Non-empty array of registry-supported category identifiers. |
| `authors` | Yes | At least one author with a display name; URL is optional. |
| `license` | Yes | SPDX identifier for an OSI-approved open-source license. `MIT`, `Apache-2.0`, and `BSD-3-Clause` are examples. |
| `source.type` | Yes | `git` in version 1. |
| `source.url` | Yes | Public HTTPS GitHub repository URL. |
| `source.revision` | Yes | Full 40-character Git commit hash corresponding to this release. A mutable branch or tag name is insufficient. |
| `entry.path` | Yes | Must be `game.js` in version 1. |
| `entry.integrity` | Yes | SHA-256 SRI hash of the exact entry bytes. |
| `assets` | Yes | Array, possibly empty. Every non-entry runtime asset must be listed exactly once. |
| `assets[].path` | Yes | Valid relative package path. |
| `assets[].type` | Yes | IANA media type used when serving the asset locally. |
| `assets[].integrity` | Yes | SHA-256 SRI hash of the exact asset bytes. |
| `icon` | Yes | Path of a declared square SVG or PNG asset. |
| `shell.contractVersion` | Yes | Runtime contract major version, integer `1`. |
| `shell.supportedVersions` | Yes | Semver range of compatible shell versions. Makers should test the entire supported major range they claim. |
| `display.orientation` | Yes | `portrait`, `landscape`, or `any`. The shell may show an orientation message instead of starting an incompatible game. |
| `display.minimumViewport` | Yes | Minimum usable CSS-pixel width and height. The game must remain playable at this size. |
| `permissions` | No | Requested capabilities. Omitted permissions are denied. An omitted `permissions` object means no requested permissions. |
| `score` | No | Primary-result metadata. Omit for a game that reports completion or statistics without a comparable primary score. |
| `score.revision` | With `score` | Positive integer. Increment when scoring changes make old and new values incomparable. |
| `score.label` | With `score` | Short plain-text result label. |
| `score.unit` | No | Display unit such as `points`, `seconds`, or `levels`. |
| `score.higherIsBetter` | With `score` | Boolean controlling personal-best comparisons. Lower-is-better is suitable for completion time. |
| `score.minimum` | No | Optional finite inclusive lower bound. |
| `score.maximum` | No | Optional finite inclusive upper bound. |

Unknown top-level manifest fields MUST be rejected rather than silently ignored. This catches misspellings and prevents packages from assuming capabilities the shell does not provide.

The initial category identifiers are `attention`, `speed`, `memory`, `math`, `problem-solving`, `language`, and `relaxing`. A game may have multiple categories. The registry may add identifiers through a contract-compatible registry update, but a package must not invent unlisted categories.

### 4.3 Package identifiers

An ID MUST match:

```text
^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$
```

It must contain at least two segments and use reverse-DNS-style naming, such as `org.example.train-of-thought`. The marketplace publisher must control the corresponding namespace or demonstrate control of the source repository associated with it.

The shell namespaces installed files, storage, and history by the exact package ID. A fork with a different ID is a different game and cannot access the original game's storage.

### 4.4 Version and compatibility rules

- A released `(id, version)` pair is immutable. Replacing its archive, manifest, source revision, or hashes is prohibited.
- Updates must have a higher semantic version.
- A game that drops support for an older shell must update `supportedVersions`; the shell must keep the newest compatible installed release instead of installing an incompatible update.
- Breaking game-state or result-format changes require an appropriate major version and in-game migration where saved state must survive.
- A scoring-balance change that preserves the meaning of a score may retain `score.revision`. A change that makes comparisons misleading must increment it.

## 5. Integrity and release records

Version 1 uses SHA-256 hashes in Subresource Integrity form:

```text
sha256-BASE64_ENCODED_32_BYTE_DIGEST
```

The shell verifies the entry point and every asset before the game becomes ready. An asset that fails verification is treated as a failed installation or update, not as a missing optional resource.

The manifest cannot contain the hash of the archive that contains itself without creating a circular hashing problem. Therefore, the registry release record separately stores the archive hash, download URL, and byte size:

```json
{
  "id": "org.example.train-of-thought",
  "version": "1.0.0",
  "artifact": {
    "url": "https://github.com/example-maker/train-of-thought/releases/download/v1.0.0/game.zip",
    "integrity": "sha256-<base64-sha256-of-game.zip>",
    "sizeBytes": 184320
  },
  "sourceRevision": "0123456789abcdef0123456789abcdef01234567"
}
```

The shell MUST:

1. Verify the archive hash before extraction.
2. Enforce archive file-count, compressed-size, and extracted-size limits.
3. Reject duplicate, unsafe, or colliding paths.
4. Verify the embedded manifest and every declared file hash.
5. Reject undeclared executable content and remote code references.
6. Keep the prior working version active until every check succeeds.

Every GitHub release MUST attach both `game.zip` and a copy of its release record named `release.json`. The artifact URL in `release.json` must point to the `game.zip` asset on that same GitHub release, and its ID, version, and source revision must match the manifest inside the archive.

For a direct install, the user provides a GitHub repository URL and optionally selects a release. The fetcher downloads that release's `release.json`, verifies its relationship to the repository and release, and then obtains the expected archive hash before downloading `game.zip`. The fetcher displays the source, version, size, and permissions to the user. The same `release.json` discovery process supports later direct-install update checks. A direct install is not represented as marketplace-reviewed.

## 6. Runtime API

The sandbox bootstrap exposes one asynchronous-capable API as `window.brainGame`. A game may wrap this API in its own code, but it must preserve the behavior below.

### 6.1 API summary

```ts
interface LifecyclePayloadMap {
  start: StartPayload;
  pause: Record<string, never>;
  resume: Record<string, never>;
  restart: StartPayload;
  exit: ExitPayload;
}

interface BrainGameAPI {
  readonly context: GameContext;

  on<Event extends keyof LifecyclePayloadMap>(
    event: Event,
    handler: (
      payload: LifecyclePayloadMap[Event]
    ) => void | Promise<void>
  ): () => void;

  ready(): void;
  complete(result: GameResult): void;
  requestExit(reason?: string): void;
  reportError(error: GameErrorInput): void;

  assetUrl(path: string): string;

  readonly storage: GameStorage;
  readonly network: GameNetwork;
}
```

Calling lifecycle methods outside their valid states produces a `LIFECYCLE_ERROR`. Registering more than one handler for the same lifecycle event is an error. `on` returns a function that removes the handler.

The bootstrap creates a frame-local root element with ID `game-root`. A game may render into it using DOM APIs or replace its contents with a canvas. The game must not navigate or modify the parent document.

### 6.2 Context

```ts
interface GameContext {
  gameId: string;
  gameVersion: string;
  installationId: string;
  sessionId: string;
  locale: string;
  colorScheme: "light" | "dark";
  reducedMotion: boolean;
  audioEnabled: boolean;
  storageQuotaBytes: number;
  networkHosts: string[];
}
```

- `installationId` and `sessionId` are random local identifiers, not account identifiers.
- `networkHosts` contains only approved and currently available hosts. It is empty when network access is denied.
- The shell does not provide the player's name, contacts, precise location, or other games' activity.
- Context values are fixed when the frame is created except `audioEnabled`, which reflects the current session setting. The shell may pause and recreate a session to apply display or permission changes.

### 6.3 Lifecycle registration example

```js
const game = window.brainGame;
let activeAttempt = null;
let remainingMs = 120000;

game.on("start", async ({ attemptId, seed, settings }) => {
  activeAttempt = createTrainRound({ attemptId, seed, settings });
  remainingMs = 120000;
  startSimulation();
});

game.on("pause", async () => {
  stopSimulationAndAudio();
});

game.on("resume", async () => {
  startSimulation();
});

game.on("restart", async ({ attemptId, seed, settings }) => {
  stopSimulationAndAudio();
  activeAttempt = createTrainRound({ attemptId, seed, settings });
  remainingMs = 120000;
  startSimulation();
});

game.on("exit", async () => {
  stopSimulationAndAudio();
  releaseRoundResources(activeAttempt);
  activeAttempt = null;
});

function finishRound(summary) {
  game.complete({
    mode: "standard",
    durationMs: 120000 - remainingMs,
    score: { value: summary.score },
    lines: summary.scoreLines,
    stats: summary.stats
  });
}

game.ready();
```

The functions `createTrainRound`, `startSimulation`, and `stopSimulationAndAudio` are game-owned examples, not shell APIs.

### 6.4 Assets

`assetUrl(path)` returns a local, sandbox-safe URL for a declared asset. It throws `ASSET_NOT_DECLARED` for any path absent from the manifest.

```js
const railImage = new Image();
railImage.src = game.assetUrl("assets/rail.svg");
```

Asset URLs remain valid only for the current session. Games must not persist them or pass them to another origin. Asset loading failures must be surfaced during initialization when they prevent play.

### 6.5 Requesting exit and reporting completion

- `complete(result)` finishes the current attempt successfully and sends one result to the shell.
- `requestExit(reason)` asks the shell to close the game. It does not submit a result and does not force immediate termination.
- A game must not call `complete` for an unfinished attempt merely because the user exited.
- After `complete`, gameplay input and timers must stop. The shell owns the results screen and may offer restart or exit.

## 7. Lifecycle

### 7.1 States

```text
installed
   ↓
loading → load-error
   ↓
ready
   ↓ start
running ⇄ paused
   ↓ complete
completed
   ↓ restart
running

loading, ready, running, paused, or completed
   ↓ exit
exiting → terminated
```

A restart may also be requested from `paused` or `completed`. It ends the previous attempt without recording a completed result and starts a new attempt after the restart handler resolves.

### 7.2 Load

During load, the shell:

1. Confirms package and shell compatibility.
2. Verifies installation integrity and approved permissions.
3. Creates an isolated frame and a new session ID.
4. Installs the bootstrap API and `game-root` element.
5. Evaluates the entry point exactly once.
6. Waits for `ready()`.

The game MUST register all lifecycle handlers before calling `ready()`. It SHOULD complete essential asset loading first so `ready` means the game can start without a blank or partially initialized screen.

The proposed version 1 load timeout is 30 seconds. A game may display its own loading progress inside `game-root`, but the shell owns timeout and failure UI.

### 7.3 Start

The shell sends `start` only after `ready`:

```ts
interface StartPayload {
  attemptId: string;
  seed: string;
  settings: Record<string, string | number | boolean | null>;
}
```

- `attemptId` uniquely identifies this attempt within the installation.
- `seed` is a reproducible random seed. A randomized game SHOULD use it for gameplay randomness so a failing round can be reproduced.
- `settings` contains shell-approved game settings. It is empty when no shared settings are defined. A game may also provide its own settings UI.
- The active round timer begins when the start handler has completed and gameplay is shown.
- The game must not begin timed play while it is still on an instructions or loading screen.

For Train of Thought, the initial state might be two minutes remaining, no trains missed, no score, and the first train scheduled according to the seed and starting difficulty.

### 7.4 Pause

Pause may be initiated by the user, app visibility, a system interruption, or the shell.

The pause handler MUST:

- Stop gameplay simulation, spawn timers, countdowns, and input.
- Stop or suspend audio and nonessential animation.
- Preserve enough state to resume the exact attempt.
- Resolve only after the game is actually paused.

Paused time does not count toward round duration. On resume, the game MUST NOT simulate elapsed wall-clock time, spawn a backlog of missed trains, or reduce the remaining time to compensate for the pause.

If a pause handler rejects or exceeds the shell's five-second command timeout, the shell may terminate the session without recording a result.

### 7.5 Resume

The resume handler restores input, simulation, animation, and permitted audio from the saved state. It resolves when play can continue. The round resumes with the same attempt ID, objects, score, streak, and remaining time.

The shell may show its own resume countdown before sending `resume`; the game must not independently shorten the round during that countdown.

### 7.6 Restart

Restart supplies a new `StartPayload`. The restart handler MUST:

- Stop the old attempt and discard its transient state.
- Clear old timers, animation frames, objects, pending result calls, and input state.
- Create a new attempt using the new attempt ID, seed, and settings.
- Preserve only explicitly persistent per-game storage and user preferences.
- Start the new attempt when the handler resolves.

The abandoned attempt receives no personal best and is not merged into the new result. The shell may record a local aborted-attempt counter for diagnostics, but it is not a game score.

### 7.7 Exit

Exit may follow completion, a user request, an error, or shell shutdown. The exit payload is:

```ts
interface ExitPayload {
  reason: "user" | "shell" | "error" | "update";
}
```

The game must stop activity and release resources, then resolve the handler. The shell may terminate the frame after five seconds even if cleanup is incomplete. The shell may also destroy the frame without warning when the browser or operating system terminates the app; games must not depend on exit for their only save opportunity.

## 8. Results and personal bests

Each game owns its scoring rules. A game MUST be able to explain its primary score using the lines on its results screen. The shell does not add hidden bonuses, normalize scores across games, or combine different games' scores into a universal total.

### 8.1 Result format

```ts
interface GameResult {
  mode?: string;
  durationMs: number;
  score?: {
    value: number;
  };
  lines: ResultLine[];
  stats?: Record<string, string | number | boolean | null>;
}

interface ResultLine {
  id: string;
  label: string;
  value: string | number;
  calculation?: string;
}
```

Rules:

- `durationMs` is active gameplay time, excluding loading, instructions, pause, and results time. It must be a non-negative integer.
- `mode` is optional and defaults to `standard`. Personal bests are separate for each mode.
- `score.value` is required when the manifest declares `score`; otherwise it must be omitted.
- A score must be finite and within any declared minimum and maximum.
- `lines` contains the human-readable breakdown. IDs are stable within a score revision so future versions can adjust presentation without losing meaning.
- `calculation` is optional plain text such as `27 × 100`. `value` is the line's resulting points, count, time, or other game-defined value.
- `stats` contains JSON-safe game-specific details. It must not contain executable content, asset URLs, or personally identifying information.
- A game may report no primary score for an unscored puzzle while still reporting completion, level, moves, or time in lines and stats.
- A game may call `complete` only once per attempt. Later calls and stale attempt results are rejected.

### 8.2 Train of Thought result example

```json
{
  "mode": "standard",
  "durationMs": 120000,
  "score": {
    "value": 4400
  },
  "lines": [
    {
      "id": "correct-routes",
      "label": "Correct routes",
      "calculation": "27 × 100",
      "value": 2700
    },
    {
      "id": "planned-ahead",
      "label": "Planned ahead",
      "calculation": "19 × 50",
      "value": 950
    },
    {
      "id": "streak-milestones",
      "label": "Streak milestones",
      "calculation": "3 × 250",
      "value": 750
    }
  ],
  "stats": {
    "correctRoutes": 27,
    "trainsEncountered": 29,
    "plannedAhead": 19,
    "longestStreak": 15
  }
}
```

This is Train's own scoring example, not a platform formula. Another game may score by completion time, moves, levels, accuracy, or an entirely different measure.

### 8.3 Shell-owned result metadata

The shell attaches and verifies the following metadata rather than trusting the game to supply it:

```ts
interface StoredResult {
  recordId: string;
  gameId: string;
  gameVersion: string;
  scoreRevision?: number;
  attemptId: string;
  sessionId: string;
  startedAt: string;
  endedAt: string;
  activeDurationMs: number;
  result: GameResult;
}
```

The shell compares personal bests using `score.higherIsBetter`, scoped by package ID, mode, and score revision. It stores the game version with every result. A game must not report its own `personalBest` field or overwrite prior history.

The shell may reject a result whose duration differs implausibly from its own active-time measurement. The exact tolerance is a shell implementation detail and must not change the game-defined score.

## 9. Permissions

Permissions are declared in `game.json`, explained during installation, and enforced by the shell. Omitting a permission denies it. Version 1 defines only `storage` and `network`; unknown permissions are rejected.

### 9.1 Storage permission

```json
{
  "permissions": {
    "storage": {
      "reason": "Save tutorial completion and puzzle progress."
    }
  }
}
```

Storage is isolated per game and described in section 10. A game without this permission still has the API object, but every storage operation rejects with `PERMISSION_DENIED`.

### 9.2 Network permission

```json
{
  "permissions": {
    "network": {
      "reason": "Download the optional daily word list.",
      "hosts": ["api.example.com"]
    }
  }
}
```

Network access is **off by default**. If `network` is omitted, the shell blocks all game-originated network requests and `networkHosts` is empty.

When requested:

- `hosts` must be a non-empty array of lowercase DNS hostnames without schemes, paths, ports, user information, or wildcards.
- Only HTTPS on port 443 is allowed.
- Exact host matching is used. Approving `example.com` does not approve `api.example.com`.
- Requests use `game.network.fetch`, not the browser's unrestricted network APIs.
- Redirects are followed only when every destination host is approved.
- No ambient cookies, HTTP authentication, client certificates, or stored credentials are sent.
- Remote services must permit browser cross-origin requests from the shell. The network bridge does not bypass Cross-Origin Resource Sharing (CORS).
- The shell may impose request-size, response-size, rate, concurrency, and timeout limits.
- Direct `fetch`, XMLHttpRequest, WebSocket, EventSource, sendBeacon, remote media, remote stylesheets, and remote fonts are blocked by the sandbox even when mediated network permission exists.

```ts
interface GameNetwork {
  fetch(
    url: string,
    options?: {
      method?: "GET" | "POST";
      headers?: Record<string, string>;
      body?: string;
      signal?: AbortSignal;
    }
  ): Promise<NetworkResponse>;
}

interface NetworkResponse {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  text(): Promise<string>;
  json(): Promise<unknown>;
}
```

Version 1 does not support response streaming, arbitrary protocols, or credentialed requests. Network failure MUST NOT make an otherwise offline-capable game unusable. If a game fundamentally requires a service, it must say so in its marketplace description and present a clear offline or service-unavailable state.

### 9.3 Permission changes

- Users see each requested permission, its reason, and any network hosts before installation.
- Users may deny a permission. The game must either work with reduced functionality or report a clear initialization error.
- An update that adds permissions or network hosts does not activate automatically. It remains pending until the user approves the changes.
- Removing permissions does not require additional consent.
- Revoking permission may cause future API calls to reject; games must handle this without corrupting saved state.

## 10. Isolated per-game storage

Storage is asynchronous key-value persistence provided by the shell. Games MUST NOT use `localStorage`, `sessionStorage`, IndexedDB, Cache Storage, OPFS, or cookies directly.

```ts
interface GameStorage {
  get(key: string): Promise<JsonValue | undefined>;
  set(key: string, value: JsonValue): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
  clear(): Promise<void>;
}

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };
```

### 10.1 Storage rules

- Keys are 1–128 UTF-16 characters and must not be empty or contain control characters.
- Values must be JSON-serializable. `undefined`, functions, symbols, bigint, cyclic objects, `Map`, `Set`, and class instances are rejected.
- `get` returns `undefined` for a missing key.
- `set` resolves only after the shell has accepted durable persistence of the value.
- Operations reject if storage permission is missing, a value is invalid, the quota is exceeded, or the session has ended.
- The shell isolates data by package ID. No game can enumerate, read, modify, or delete another game's data.
- Storage survives ordinary updates and restarts under the same package ID. The game owns its schema and migrations.
- Storage is local to the device and browser profile. It is not an account, cloud backup, or cross-device sync mechanism.
- Users can clear a game's saved data. Uninstall UI must say whether data will be retained or deleted; the game must tolerate either choice.
- The shell supplies `storageQuotaBytes` in context. Makers should store compact progress and settings, not downloaded media or large histories.

Example:

```js
await game.storage.set("preferences", {
  schemaVersion: 2,
  soundVolume: 0.7,
  tutorialCompleted: true
});

const preferences = await game.storage.get("preferences");
```

A game should save important persistent progress at the moment it changes rather than waiting for `exit`.

## 11. Error handling

### 11.1 Error shape

```ts
interface GameErrorInput {
  code: string;
  message: string;
  retryable?: boolean;
  details?: Record<string, string | number | boolean | null>;
}
```

`reportError` reports an unrecoverable gameplay or initialization error. `message` is concise, user-safe plain text. `details` is diagnostic data and must not contain secrets or personal information. After reporting a fatal error, the game must stop play and wait for the shell to restart or exit it.

Expected API failures, such as a denied network request or a full storage quota, reject their Promise and SHOULD be caught locally. A game should call `reportError` only when it cannot continue meaningfully.

### 11.2 Standard error codes

| Code | Meaning | Shell behavior |
| --- | --- | --- |
| `PACKAGE_INVALID` | Manifest, archive, paths, or package contents are invalid. | Reject installation or update; preserve any prior version. |
| `INTEGRITY_MISMATCH` | Archive, entry, or asset hash does not match. | Do not execute the package; preserve any prior version. |
| `UNSUPPORTED_SHELL` | The shell or contract version is incompatible. | Do not load; offer a compatible update when available. |
| `PERMISSION_DENIED` | A required capability was not approved or was revoked. | Reject the capability call; game may degrade or report a fatal error. |
| `ASSET_NOT_DECLARED` | A game requested an unlisted asset. | Reject the asset URL request. |
| `LOAD_TIMEOUT` | `ready()` was not called within the load deadline. | Terminate the session and offer retry or exit. |
| `LIFECYCLE_ERROR` | A command or result arrived in an invalid state. | Reject it; repeated or fatal misuse terminates the session. |
| `COMMAND_TIMEOUT` | A lifecycle handler did not resolve in time. | Terminate or restart the session without a completed result. |
| `GAME_ERROR` | Game code threw or reported an unrecoverable error. | Stop play, preserve prior data, and offer retry or exit. |
| `INVALID_RESULT` | A result violates the schema or score constraints. | Discard it; do not update a personal best. |
| `STORAGE_QUOTA_EXCEEDED` | A write would exceed the game's quota. | Reject the write and preserve existing values. |
| `STORAGE_INVALID_VALUE` | A key or value violates the storage contract. | Reject the operation. |
| `NETWORK_DISABLED` | Network permission is absent or currently revoked. | Reject the request before any network activity. |
| `NETWORK_HOST_DENIED` | URL or redirect host is not approved. | Reject the request before any network activity. |
| `NETWORK_UNAVAILABLE` | Device is offline, the service failed, or a shell limit was reached. | Reject the request; the game may retry or continue offline. |
| `SESSION_ENDED` | An operation arrived after completion or termination. | Ignore or reject it without changing history. |

Games may define more specific uppercase error codes for diagnostics, but the shell treats unknown codes as `GAME_ERROR` for display purposes.

### 11.3 Shell failure principles

- Installation and update failures never leave a half-installed active version.
- Runtime failures never award a personal best from an invalid or partial result.
- One game's failure must not crash the marketplace or corrupt another game's data.
- Error screens offer a useful next action: retry, return to library, view the source, or report the package version to the maker.
- Diagnostics identify package ID, game version, contract version, session ID, and error code without exposing unrelated profile data.

## 12. Installation, offline play, and updates

### 12.1 Installation

Installation is an explicit shell operation initiated from a marketplace page or the GitHub fetcher. The shell displays the package name, ID, version, source repository, download size, and permissions before installation.

Once installation succeeds, the package and all declared assets must be available offline. A game must not depend on downloading its executable code or undeclared assets at launch.

### 12.2 Background updates

For marketplace installations, the shell updates only to releases accepted into the registry. For direct GitHub installations, it follows the same repository and release source used for installation and identifies the game as unreviewed by the marketplace.

The updater MUST:

1. Check for a newer release while the app is not in an active attempt.
2. Confirm the package ID is unchanged and the shell is supported.
3. Download and verify the complete candidate in the background.
4. Detect added permissions or hosts and request approval when needed.
5. Keep the old version active until the candidate is complete and valid.
6. Activate the update atomically between sessions.
7. Preserve the game's isolated storage.
8. Retain the prior package temporarily so a broken activation can be rolled back.

No update may replace code during an active round. A failed background update is retryable and does not require the user to reinstall the game.

### 12.3 Removal and revocation

The registry may delist a release for security, licensing, or severe compatibility problems. Delisting prevents new installs and further distribution of that release; it does not silently delete local progress. The shell may disable a known malicious package and explain why.

## 13. Marketplace submission rules

Marketplace submission is open to any maker who can satisfy this contract. Acceptance requires automated validation and maintainer review. A GitHub pull request is a submission request, not an automatic listing.

### 13.1 Submission procedure

1. Create a public GitHub repository containing the full game source, assets or asset-generation sources, license, and build instructions.
2. Choose a unique package ID and keep it stable.
3. Build a ZIP package matching section 3.
4. Create a GitHub release tagged with the package semantic version and attach both the package archive as `game.zip` and its completed release record as `release.json`.
5. Ensure `source.revision` identifies the exact public commit used to build the release and that `release.json` matches the archive and embedded manifest.
6. Fork the marketplace registry repository and add a release record containing the package ID, version, immutable artifact URL, archive hash, size, and source revision.
7. Open a pull request. In its description, identify the game, test instructions, requested permissions, third-party assets, and any behavior that needs reviewer attention.
8. Respond to validation and review findings. A new archive or source change requires a new immutable version if the submitted release was already published.

The registry repository will publish its exact path layout, validator commands, supported categories, size limits, and review checklist alongside this contract when implemented.

### 13.2 Required submission criteria

A submitted game MUST:

- Use this package and runtime contract without requiring privileged access to the shell.
- Be fully open source under an OSI-approved license, with the license text included.
- Provide reproducible build instructions and all source needed to inspect and build the shipped entry point.
- Use original or appropriately licensed names, art, sounds, fonts, wording, and layouts. Include required attribution in `NOTICE`.
- Contain no copied proprietary game assets or confusingly similar branding.
- Work at its declared minimum viewport and orientation on touch and pointer devices.
- Support the full lifecycle, especially pause without time loss and restart without stale timers.
- Report valid, explainable results and use the declared score direction and revision.
- Function after installation without network access unless its description clearly identifies a genuine network requirement.
- Request only necessary permissions and provide accurate reasons for them.
- Contain no advertisements, tracking, paywalls, in-app purchases, required accounts, or public competitive leaderboards.
- Contain no malware, credential collection, hidden cryptocurrency mining, obfuscated behavior, remote code loading, dynamic code evaluation, or attempts to escape the sandbox.
- Avoid degrading scores through undisclosed penalties or displaying numbers that cannot be reconstructed from the results breakdown.
- Include enough instructions for a first-time player to understand the objective and controls.

A game SHOULD also support reduced motion, respect audio settings, provide clear visual feedback, and avoid color-only communication.

### 13.3 Review

Automated review checks the manifest, archive safety, hashes, licenses, package contents, static policy violations, result validation, and update metadata. Maintainers also review source and play the game to assess functionality, originality, instructions, mobile behavior, lifecycle handling, and permission justification.

Maintainers may request changes or reject a submission that fails these criteria. Approval of one release does not automatically approve later releases; every marketplace update passes validation, and updates with meaningful behavior or permission changes receive further review.

### 13.4 Direct GitHub installs

The developer fetcher and user-facing GitHub fetcher use the same package validator and sandbox. Direct installs:

- Do not require a marketplace pull request.
- Must still have a valid manifest, hashes, compatible entry point, and declared permissions.
- Display their source URL and unreviewed status before installation.
- Receive no featured placement, category listing, or marketplace endorsement.
- Cannot bypass permission prompts, package-size limits, integrity checks, or lifecycle rules.

This path allows makers to test games and users to install personal forks while keeping the curated marketplace review process intact.

## 14. Maker checklist

Before submitting or sharing a package, a maker should be able to answer yes to all applicable items:

### Package

- Is `game.json` valid and does every field match this contract?
- Is the package ID unique and stable?
- Are the entry and every asset declared with correct SHA-256 hashes?
- Does the package contain all executable code and assets needed offline?
- Are the license, source commit, and build instructions public?

### Gameplay and lifecycle

- Does play begin only after `start`?
- Do pause and resume preserve the exact round without counting paused time?
- Does restart remove every old timer, callback, object, and pending result?
- Does exit stop simulation and audio?
- Can the game survive storage or network denial without an unexplained blank screen?

### Results

- Is the score calculated entirely by the game?
- Can every score line and the total be checked by the player?
- Does the primary result match the manifest's unit, bounds, and higher/lower-is-better rule?
- Is `score.revision` incremented whenever old and new scores should no longer share a personal best?
- Is `complete` called exactly once for a finished attempt?

### Storage and network

- Is all persistent state stored through `game.storage`?
- Is saved data versioned and migrated by the game?
- Is network omitted unless genuinely needed?
- Are all requested hosts necessary and clearly explained?
- Does offline behavior fail gracefully?

### Player experience

- Are the objective and controls clear to a new player?
- Is the game playable at its minimum phone viewport with touch input?
- Does it respect pause, audio, and reduced-motion settings?
- Are names, art, sounds, wording, and layout original or properly licensed?

## 15. Version 1 boundaries

Version 1 intentionally excludes remote executable modules, WASM, game-to-game communication, cloud saves, accounts, public leaderboards, arbitrary device permissions, and cross-game score normalization. These exclusions keep the initial downloadable-game runtime inspectable, offline-friendly, and consistent with the app's local-first model.

A future contract may add capabilities through a new manifest or contract version. It must not silently grant new powers to existing packages.
