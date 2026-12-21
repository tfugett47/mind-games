# Marketplace, Library, Game Details, and Developer Fetcher — Screen Design

**Status:** Planning draft 0.1 — design specification only  
**Related contract:** `game-package-runtime-contract.md`, planning draft 0.1  
**Audience:** Product designers, UI engineers, shell developers, and marketplace maintainers

This document defines the shell's storefront and library experience. It does not describe a runtime that has already been built. Gameplay, scoring, and result content remain game-owned; these screens handle discovery, installation, updates, launching, and local history.

## 1. Experience goals

The shell should feel like a focused PC game storefront adapted for phones:

- **Steam-inspired discovery:** Strong game artwork, editorial featuring, useful metadata, detailed game pages, and a clear distinction between browsing and installing.
- **A real local library:** Installed games launch immediately, remain available offline, show update state, and retain local progress.
- **Open by default:** Every listing exposes its public source repository, license, exact version, and package identifier.
- **No hidden capabilities:** Permissions, network hosts, download size, and review status appear before installation.
- **No universal player rating:** Do not show a shared 0–100 performance score, cross-game headline number, or sum of incompatible game scores.
- **No marketplace lock-in:** The GitHub fetcher supports unlisted games and maker testing with the same validation and sandbox rules as listed games.

### 1.1 Primary user stories

1. A player discovers Train of Thought, understands what it does, reviews its permissions, installs it, and launches it from the library.
2. A player finds recently played and favorite games, checks personal bests, and sees whether updates are available.
3. A player compares the installed version of a game with an available update and approves any new permissions before activation.
4. A maker pastes a GitHub repository or release URL, validates a package, tests its lifecycle and results, and installs it locally.
5. A user installs an unlisted game while understanding that it has not passed marketplace review.

## 2. Information architecture

### 2.1 Primary destinations

| Destination | Purpose | Main routes, conceptually |
| --- | --- | --- |
| Marketplace | Browse, search, and discover available games. | Marketplace home, search results, category results, featured collections |
| Library | Launch and manage installed games. | All games, recent, favorites, updates, per-game local progress |
| Game details | Evaluate, install, update, or launch one game. | Marketplace-listed or direct-install game page |
| Fetch from GitHub | Inspect, test, and install a repository release. | URL entry, inspection, validation, test session, installation |
| Settings and data | Manage update preferences and local app data. | Separate later design unless needed by a flow here |

The game itself replaces the storefront content area with its sandboxed frame. The shell retains a minimal, accessible way to pause or exit. When a game completes, the results experience displays that game's own score label, ordered result lines, and game-specific statistics. The shell provides navigation and personal-best comparison, not a normalized rating.

### 2.2 Desktop navigation

At widths of 1024 CSS pixels and above:

- Use a full-width top bar containing the original app wordmark, **Marketplace**, **Library**, and a right-aligned search entry.
- Place **Fetch from GitHub** in a **Tools** menu beside the search field. Also expose it on an empty library and on maker-focused help panels.
- Keep the active primary destination visually obvious.
- Constrain page content to a centered container with a maximum width of 1440 pixels and 32-pixel outer gutters.
- Use wide featured panels, multi-column card grids, and horizontal category rows rather than a grid of oversized app icons.

### 2.3 Phone and tablet navigation

Below 1024 CSS pixels:

- Use a compact top bar with the wordmark and settings/data action.
- Use bottom navigation with **Marketplace**, **Library**, and **Fetch**. Fetch remains visible because direct GitHub installation is a core product feature, not a hidden developer console.
- Put search at the top of Marketplace and as a search action within Library.
- Respect safe-area insets around the top bar, bottom navigation, and primary actions.
- Use a single content column on narrow phones and two columns for game cards where space permits.

### 2.4 Suggested responsive ranges

| Range | Layout behavior |
| --- | --- |
| 320–599 px | Single-column content; full-width primary actions; compact cards; bottom navigation; screenshot carousel shows one image. |
| 600–1023 px | Two-column game grids where cards remain at least 260 px wide; two-pane validation results when practical; bottom navigation. |
| 1024 px and above | Wide hero and multi-column grids; game details use a main column plus install sidebar; persistent top navigation. |

These are layout ranges, not device detection. A game still declares its own `minimumViewport` and orientation in its manifest.

## 3. Visual language and reusable components

### 3.1 Art direction

Use an original dark-first visual identity inspired by the clarity of a PC storefront, not a reproduction of Steam's layout or assets:

- Deep neutral page backgrounds with slightly lighter content panels.
- Cool teal or blue accent for interactive elements; green reserved for successful installation and verified states.
- Game artwork provides most of the color. The shell chrome remains restrained.
- Strong page titles, compact metadata, generous spacing, and restrained badges.
- Light theme uses the same semantic hierarchy and component shapes.

Suggested semantic tokens for the designer to tune and contrast-check:

| Token | Dark-theme starting value | Use |
| --- | --- | --- |
| `canvas` | `#101820` | Page background |
| `surface` | `#192630` | Cards and panels |
| `surface-raised` | `#233541` | Dialogs and elevated details |
| `text-primary` | `#F4F7F9` | Titles and primary content |
| `text-secondary` | `#B3C0C9` | Metadata and descriptions |
| `accent` | `#55D6BE` | Links, selected tabs, focus accents |
| `action` | `#78BFFF` | Primary buttons |
| `success` | `#66D39A` | Installed and successful states |
| `warning` | `#F2C14E` | Permission and update warnings |
| `danger` | `#FF858D` | Errors and destructive actions |

Do not communicate review, update, or error state by color alone. Pair every state with text and an icon.

### 3.2 Core components

- **Game card:** Artwork or icon, name, maker, summary or categories, review state, and install/update state.
- **Game row:** Compact horizontal alternative for search, recent games, and updates.
- **State badge:** `Marketplace reviewed`, `Direct install`, `Installed`, `Update available`, `Permission approval`, or `Incompatible`.
- **Primary action button:** Changes among Install, Play, Update, Retry, and approval states; always includes a text label.
- **Permission list:** Storage and network rows with maker-provided reasons and exact approved hosts.
- **Source panel:** Repository, license, version, source commit, package ID, and release size.
- **Progress indicator:** Determinate bytes downloaded when available; otherwise an indeterminate indicator with a textual phase.
- **Empty state:** Explains what belongs in the area and offers one useful action.
- **Inline notice:** Offline, incompatible, unreviewed, revoked, or failed-update information without blocking unrelated browsing.
- **Result summary:** Game-specific primary result and selected lines from the latest stored result; no cross-game conversion.

### 3.3 Interaction foundations

- Minimum touch target: 44 × 44 CSS pixels.
- Every action has hover, focus-visible, pressed, disabled, busy, success, and error states where applicable.
- Carousels have explicit previous/next buttons, position text, keyboard support, and no automatic advancement.
- Motion is decorative only and respects the reduced-motion setting.
- Toast messages supplement persistent state; they never contain the only copy of an error or successful-install message.
- Dialogs trap focus, have descriptive titles, and return focus to the invoking control.
- Long names, descriptions, repository names, and error messages wrap rather than truncating essential information.

## 4. Marketplace home

### 4.1 Page hierarchy

From top to bottom:

1. **Page header**
   - Title: `Marketplace`.
   - Search field with placeholder `Search games, makers, or categories`.
   - Optional view control for grid/list on larger screens.

2. **Featured game**
   - Wide original hero artwork, game icon, name, maker, summary, categories, and review badge.
   - Primary action reflects installation state: `Install`, `Play`, or `Update available`.
   - Secondary action: `View details`.
   - Download size and network summary appear beside the action, for example `184 KB · No network requested`.
   - Multiple featured games may be presented as an accessible, manually controlled carousel.

3. **Browse by category**
   - Category tiles or chips for Attention, Speed, Memory, Math, Problem Solving, Language, and Relaxing.
   - Each maps to the contract identifiers `attention`, `speed`, `memory`, `math`, `problem-solving`, `language`, and `relaxing`.
   - Selecting one opens the filtered catalog route, not an unrelated curated list.

4. **New and updated**
   - Recently accepted releases and meaningful updates.
   - Each row shows version and release date when available.
   - An updated installed game shows `Update available`; an uninstalled game shows `Install` or `View game`.

5. **Browse all games**
   - Responsive game-card grid.
   - Filters and sorting remain available without leaving the page.
   - Pagination or incremental loading preserves scroll position when returning from details.

### 4.2 Featured Train of Thought example

```text
MARKETPLACE REVIEWED                                      ATTENTION

Train of Thought
Route approaching trains to their matching stations.

Set switches before each train arrives. Two-minute rounds become
busier as more trains enter the track network.

[Install]  [View details]
Version 1.0.0 · 184 KB · Storage requested · No network requested
```

The hero links to the same details page as every other entry point. Featuring does not bypass permission review or imply a different runtime trust level.

### 4.3 Game card content

A standard card contains, in order:

1. Game artwork or icon with an empty decorative alt attribute when the adjacent title supplies the name.
2. Game name.
3. Maker name.
4. Up to three category labels.
5. One-line summary on wider cards.
6. Footer with review state and install state.

Cards do not display a numeric performance rating. A local personal recommendation may appear after the player has rated the game, but it must be labeled `Your rating` and must not resemble a community average.

### 4.4 Marketplace offline behavior

When offline:

- Display `You're offline. Showing the saved marketplace catalog.`.
- Show the last successful catalog refresh time when known.
- Keep cached game details readable where their data and media are available.
- Disable Install for packages not already cached and explain `Connect to the internet to download this game.`.
- Keep Library and installed-game Play actions fully available.
- Do not repeatedly retry in a way that drains battery or replaces useful cached content with an error screen.

## 5. Search, categories, and filtering

### 5.1 Search behavior

Search matches:

- Game name and summary.
- Maker name.
- Package ID for advanced users.
- Categories and registry-supported tags when tags are later added to listing metadata.

Show recent searches locally with a Clear action. Do not send search text to a separate analytics service. Registry search may happen against downloaded static catalog data.

### 5.2 Search results screen

The header contains the query, result count, and clear action. Filters appear in a responsive drawer on phones and a sidebar on desktop.

Initial filters:

- Category.
- Installation state: Installed, Not installed, Update available.
- Network: No network requested, Network requested.
- Orientation: Portrait, Landscape, Any.
- Review state: Marketplace reviewed. Direct installs appear only when searching the local library or opening their local details page.

Initial sorting:

- Relevance for text searches.
- Featured for the unfiltered catalog.
- Recently updated.
- Name A–Z.
- Recently played for installed games.

No results offers query correction, active-filter removal, and `Fetch from GitHub` as a separate action. It must not imply that entering an arbitrary repository in search installs it.

### 5.3 Category page

A category page contains:

- Category name and a one-sentence explanation of the skill or play style.
- Featured game within that category, if one exists.
- Filter/sort controls.
- Game grid with result count.

A game with multiple categories can appear in each relevant category without separate listings or package IDs.

## 6. Library

### 6.1 Library home hierarchy

1. **Header**
   - Title: `Library`.
   - Search installed games.
   - Sort control: Recently played, Name, Recently installed, Favorites first.
   - Optional grid/list view control.

2. **Continue playing / Recently played**
   - Up to ten installed games ordered by last completed launch or play session.
   - Each row shows icon, name, last played time, latest game-specific primary result, and a Play button.
   - Use `Play`, not `Resume`, unless the specific game explicitly reports resumable saved progress through a future capability.

3. **Updates summary**
   - Appears when any installed game has an update, failed update, pending permission approval, or incompatible latest release.
   - Shows count and opens the Updates view.
   - Example: `2 updates available · 1 needs permission approval`.

4. **Favorites**
   - Player-controlled horizontal row or grid.
   - Favorites are local shell metadata and do not change the package or marketplace ranking.

5. **All installed games**
   - Responsive list or grid.
   - Shows installed version and state.
   - A game remains visible if its marketplace listing is later removed; its review state changes to Delisted or Direct install as appropriate.

### 6.2 Installed-game card

```text
[icon] Train of Thought                         [Favorite]
       Example Maker
       Last played today · Route score 4,400
       Personal best 4,400 · Standard mode

       Installed v1.0.0                       [Play]
```

If an update exists, replace the quiet version line with `Update available: v1.0.0 → v1.1.0` and provide `View update`. Play remains available while a compatible update downloads.

Do not infer the meaning of arbitrary `stats`. The library may display the primary score and game-provided result lines, but it must not turn `longestStreak` or another game-specific field into a platform-wide metric.

### 6.3 Local progress view

Each installed game's details page includes a **Your progress** tab containing:

- Last played and total completed attempts.
- Current personal best for each mode and score revision.
- Recent attempts with date, game version, mode, active duration, and primary result.
- Expandable result lines from the selected attempt.
- Game-defined statistics rendered as labeled values when display labels are available; otherwise raw field names are formatted conservatively.
- A link to launch the game.

For Train of Thought, an expanded result might show:

```text
Route score: 4,400 points
Correct routes: 27 × 100 = 2,700
Planned ahead: 19 × 50 = 950
Streak milestones: 3 × 250 = 750
Longest streak: 15
Game version: 1.0.0 · Score revision: 1
```

Results from different score revisions remain visible but do not compete for the same personal best. There is no aggregate score at the top of the library.

### 6.4 Updates view

Group installed games by state:

- **Ready to update:** Verified compatible release available.
- **Downloading:** Bytes downloaded, total size when known, and cancel action.
- **Pending permission approval:** New permissions or hosts require review before activation.
- **Waiting for game to close:** Candidate is ready but an active session blocks activation.
- **Failed:** Stable error message and Retry; current version remains installed.
- **Incompatible:** Latest release does not support this shell; current compatible version remains playable.
- **Up to date:** Available through a filter rather than occupying the main list.

Each update row links to release notes on the source repository, shows current and candidate versions, and identifies whether the release is marketplace-reviewed or direct-install content.

**Update all** processes only compatible updates with no new permissions. Permission changes require individual review. Background updates are enabled by default in the product plan; Settings provides a way to pause automatic downloads.

### 6.5 Storage and uninstall actions

The installed-game management menu contains:

- View source and license.
- View technical package details.
- Restore previous version when the shell still retains one.
- Clear saved game data.
- Uninstall.

Clear saved game data requires a confirmation explaining that tutorial state, preferences, and game-owned progress may be lost. Uninstall presents explicit choices supported by the shell: retain saved data or delete it. Result history retention is a separate shell choice in the confirmation so players can understand what remains.

### 6.6 Empty and error states

- **Empty library:** `No games installed yet.` Actions: `Browse marketplace` and `Fetch from GitHub`.
- **No favorites:** Explain how to favorite from a card or details page.
- **No recent games:** Do not show an empty carousel; collapse the section.
- **Corrupt installed package:** Disable Play, show `INTEGRITY_MISMATCH`, retain local data, and offer Retry verification, Reinstall, or Restore previous version.
- **Delisted game:** Explain whether play is still allowed. A security-disabled package replaces Play with an explanation and source/report actions.

## 7. Game details

Every game card, search result, library row, and update row opens the same details structure. The action sidebar and review notices adapt to whether the game is listed, direct-installed, installed, delisted, or incompatible.

### 7.1 Desktop layout

Use a main content column approximately two-thirds of the available width and an install sidebar approximately one-third:

```text
Game title · maker · review state                         [Favorite]

[Screenshot / artwork viewer                            ] [Install panel]
[                                                      ] [Version / size  ]
[                                                      ] [Permissions     ]

About | Screenshots | Your progress | Ratings | Source & technical

Description, scoring explanation, instructions            Similar games
```

On phones, use this order:

1. Artwork and title.
2. Primary action and compact state.
3. Review and permission summary.
4. Tabbed or stacked sections for About, Screenshots, Progress, Ratings, and Source.
5. Similar games.

The primary action may become sticky above bottom navigation after the player scrolls past its original position. It must not cover screenshot controls, error text, or permission details.

### 7.2 Header

Display:

- Original game artwork or icon.
- Game name and maker.
- Categories linking back to category pages.
- `Marketplace reviewed` or `Direct install — not marketplace reviewed`.
- Favorite toggle for installed games. For an uninstalled game, this action becomes available after installation.
- Current installation status.

A direct-install page uses the same package data as a marketplace page, but retains the unreviewed badge beside the title and in the install panel. It must not inherit a reviewed badge merely because another package has a similar name.

### 7.3 Screenshots and media

The screenshot viewer provides:

- A 16:9 preferred display area that can contain portrait screenshots without cropping important content.
- Previous/next controls, thumbnail strip on larger screens, and `Image 2 of 5` text.
- Maker-supplied alternative text and an optional caption.
- Pinch zoom or a full-screen accessible viewer on phones, with an obvious Close action.
- No autoplaying audio or video.

Train of Thought screenshots might show a quiet starting track, a busy multi-train junction, and its own route-score results screen. These images must be original package assets and must accurately represent gameplay.

**Contract dependency:** The current manifest defines `icon` but does not identify screenshots. Before implementation, add screenshot references and alt text to registry listing metadata or a new manifest `media` field. Every referenced screenshot must also be a declared, hash-verified package asset. The UI must not guess which files in `assets/` are screenshots.

### 7.4 Install and update panel

The panel always shows:

- Current action and state.
- Package version relevant to the action.
- Archive download size.
- Installed size when it differs significantly and is known.
- Minimum viewport and orientation.
- Permission summary.
- Network summary.
- Source and license links.
- Last update date when registry metadata provides it.

#### Action states

| State | Primary action | Supporting information |
| --- | --- | --- |
| Not installed, online | `Install` | Version, size, permissions, reviewed/direct state |
| Not installed, offline, not cached | Disabled `Install` | `Connect to the internet to download this game.` |
| Cached and verified | `Install` | Explain that the package is available offline |
| Downloading | `Cancel download` | Downloaded bytes, total bytes, and percent when available |
| Verifying | Busy `Verifying package` | Hash and archive checks; no Play action yet |
| Installing | Busy `Installing` | Activation progress; existing version remains untouched |
| Installed | `Play` | Installed version and offline availability |
| Update available | `Update` | Current → candidate version; Play remains as secondary action |
| Update downloading | `Cancel update` | Progress; Play remains available |
| Update ready, session active | Disabled `Update` | `Update will be available after the current game closes.` |
| Permission approval needed | `Review new permissions` | Exact additions; old version remains active |
| Incompatible candidate | Disabled `Update` | Required shell range; installed compatible version remains playable |
| Failed installation/update | `Retry` | Stable error code and useful plain-language explanation |
| Security disabled | No Play/Update | Revocation explanation, source/report action, and data-management actions |

Installation opens a permission review dialog when any permission is requested. A game with no requested permissions uses a shorter confirmation containing version, size, source, and review state.

### 7.5 Permission review dialog

Train of Thought's example dialog:

```text
Install Train of Thought 1.0.0?

Source: github.com/example-maker/train-of-thought
Marketplace reviewed · 184 KB

This game requests:

Storage
Save your preferred track layout and tutorial completion.
[Allow] [Deny]

Network
Not requested. This game cannot access the network.

[Cancel] [Install game]
```

Behavior:

- Each permission can be reviewed independently.
- The maker's reason is visible, not hidden behind an info icon.
- Network requests list every exact hostname.
- Denying Storage still allows installation; the game must degrade or report a clear initialization error.
- Denying all network hosts leaves network disabled.
- If an update adds permissions or hosts, title the dialog `Review update permissions` and show old versus new requests.
- Approving an update's permissions applies only to that package ID and candidate version.

### 7.6 About section

Display the manifest's full `description`, maker information, categories, orientation, minimum viewport, and a concise `How results work` block derived from score metadata:

- Score label and unit.
- Whether higher or lower is better.
- Current score revision.
- `This game calculates its own results. Scores are not compared with other games.`

For a game with no `score` manifest, say `This game reports completion and game-specific statistics without a comparable primary score.` Do not invent a score for it.

The actual round-results content remains specific to the game. Train of Thought reports Route score and its route/planning/streak lines; another game may report time, moves, levels, or no primary score.

### 7.7 Ratings

Under the current local-only contract, this section contains **Your rating**, not a community average:

- Prompt after the first completed attempt: `Would you recommend Train of Thought?`.
- Controls: `Recommended` and `Not recommended`, using Steam-like thumbs-up/thumbs-down semantics.
- Allow changing or removing the rating.
- Save the rating on-device with package ID and the game version first rated.
- Explain: `Only you can see this rating. It is stored on this device.`
- Optionally allow a private short note in a later iteration; notes are not required for version 1.

Also show a separate **Marketplace review** row:

- `Reviewed release` with the accepted version and registry link, or
- `Direct install — no marketplace review` with the exact source repository.

Do not display stars, percentages, review counts, or a global positive/negative summary until a separate community-rating system is designed. GitHub stars may be linked as repository information but must not be presented as game-quality ratings. A personal rating never affects game scores, personal bests, featuring, or marketplace order.

### 7.8 Your progress

For uninstalled games, this tab explains that progress will be stored locally after play. For installed games, use the library's per-game progress view. Empty state: `No completed attempts yet.` with a Play action.

Show game version and score revision alongside historical results. Never recalculate a game's score in the shell.

### 7.9 Source and technical details

Use progressive disclosure so ordinary players see useful trust information without being overwhelmed.

Always visible:

- Public GitHub repository.
- Open-source license.
- Marketplace registry submission for reviewed games.
- Installed and latest compatible versions.
- Package ID in a copyable field.

Expandable **Technical details**:

- Exact source commit.
- Archive SHA-256 integrity value.
- Archive size.
- Runtime contract version.
- Supported shell range.
- Entry point `game.js`.
- Requested and currently granted permissions.
- Exact network hosts.
- Direct-install release URL where relevant.

Copy actions provide confirmation but do not expose internal filesystem paths or unrelated local identifiers.

### 7.10 Similar games

Show up to six reviewed games sharing at least one category. Do not use player ratings or personal performance as a recommendation signal in version 1. Direct-installed games do not appear in public marketplace recommendations.

## 8. Developer and direct-install fetcher

The fetcher serves two audiences with one flow:

- Makers validating and testing their own packages.
- Users deliberately installing a public GitHub release that is not marketplace-listed.

Advanced diagnostics are available without hiding the basic path behind developer terminology.

### 8.1 Entry screen

Title: `Fetch from GitHub`

Introductory text: `Test or install a game release from a public GitHub repository. The same package validation and sandbox rules apply to listed and unlisted games.`

Input:

- Label: `GitHub repository or release URL`.
- Accepted examples:
  - `https://github.com/example-maker/train-of-thought`
  - `https://github.com/example-maker/train-of-thought/releases/tag/v1.0.0`
- Helper text: `The release must contain game.zip and release.json.`
- Primary action: `Inspect release`.

Also provide:

- Recent fetched repositories, stored locally and removable.
- Link to the package contract and submission requirements.
- Link to open the marketplace registry contribution page.
- No password, access-token, or private-repository fields in version 1.

Invalid input produces an inline message beside the field. Unsupported URL examples include non-GitHub hosts, non-HTTPS URLs, branch URLs, and links to individual source files.

### 8.2 Fetch and inspection sequence

Show four visible phases:

1. **Reading release metadata** — locate the selected release, or the latest non-prerelease release for a repository URL.
2. **Checking release record** — load `release.json`; verify its repository relationship, ID, version, source revision, artifact URL, size, and archive hash.
3. **Downloading package** — fetch `game.zip` without installing it.
4. **Validating package** — verify archive integrity, safe paths, embedded manifest, entry point, asset hashes, shell compatibility, permissions, and executable-content rules.

The user can cancel each phase. A cancellation returns to the URL form with the entered URL preserved.

A repository with multiple releases uses the selected release when the URL identifies one. Otherwise, latest non-prerelease is the default; a release selector allows a maker to choose an available prerelease explicitly.

### 8.3 Inspection result

On success, show a game-details preview with a prominent `Unlisted package` label and two distinct actions:

- `Test game`
- `Review and install`

Also show a validation summary:

```text
Package valid for this shell

Train of Thought · org.example.train-of-thought
Version 1.0.0 · Contract 1 · 184 KB
Source commit 0123456… · MIT
Entry and 3 assets verified
Permissions: Storage
Network: Not requested
Marketplace status: Not listed
```

If the same package ID is installed:

- Show installed version and fetched version side by side.
- Label the action `Test update` when the fetched version is newer.
- Do not replace or modify the installed package during testing.
- If the fetched version is older, identify it as an older release and prevent treating it as an automatic update.
- If the ID matches but the source repository differs, require explicit replacement review and warn that source continuity and future updates will change. Preserve existing storage until the user confirms installation.

### 8.4 Validation failure screen

Keep the source URL, selected release, and any successfully read metadata visible. Group findings into:

- **Blocking:** The package cannot be tested or installed.
- **Warnings:** The package may run but needs maker attention.
- **Checks passed:** Useful confirmation for makers correcting a package.

Each blocking finding contains:

1. Stable contract error code.
2. Plain-language summary.
3. Exact manifest field, asset path, or release-record field involved.
4. A link to the relevant contract section.

Example:

```text
INTEGRITY_MISMATCH — assets/rail.svg
The downloaded file does not match entry.assets["assets/rail.svg"].integrity.
Rebuild the release or update the hash in a new package version.
View: Contract §5, Integrity and release records
```

Network or GitHub availability errors offer Retry. Package validation errors tell the maker to publish corrected files as a new immutable release. Do not offer Ignore, Run anyway, or Disable sandbox actions.

### 8.5 Test workspace

Testing opens the actual sandboxed runtime with a shell-owned test toolbar. The toolbar is outside the game frame and contains:

- Package name, version, and `Test session` badge.
- Start, Pause, Resume, Restart, and Exit test controls where lifecycle state permits them.
- Viewport presets: minimum declared viewport, common phone portrait, phone landscape, tablet, and desktop.
- Toggles for light/dark, reduced motion, and audio enabled/disabled.
- Permission simulation: grant/deny storage, revoke network, and simulate offline.
- A results panel.
- An events/errors panel.
- `Install this version` and `Close test` actions.

Normal game launch begins through the shell's usual start flow. Manual lifecycle controls let a maker reproduce timing and cleanup bugs. Controls that are invalid in the current state are disabled with an explanation.

#### Test-session data rules

- Test storage is isolated from installed-game storage and cleared when the test closes by default.
- A maker may choose `Persist test storage for this package ID` explicitly; the UI identifies it as test data and offers Clear test data.
- Test results never update personal bests, recently played, favorites, workout state, or library history.
- Test network access is limited to the candidate manifest's hosts and current simulated permission state.
- The test session cannot silently grant a permission that installation review would require.

### 8.6 Test results panel

After `complete`, render the candidate game's result exactly from its submitted `GameResult`:

- Primary result using the manifest's score label, unit, and direction.
- Ordered result lines and optional calculations.
- Mode and active duration.
- Game-specific stats.
- Schema validation status.
- `Personal best not updated in test mode`.

For Train of Thought, verify that Route score 4,400 and its three score lines appear without adding a 0–100 rating or a cross-game total.

Invalid results display `INVALID_RESULT`, identify the failing field, and leave all personal-best values unchanged.

### 8.7 Events and errors panel

Show a chronological, copyable diagnostic log containing:

- Lifecycle commands and handler completion/failure.
- `ready` and `complete` calls.
- Storage operations with keys and outcomes, but not stored values by default.
- Network host, method, status, and outcome, but not request bodies by default.
- Error code, package version, session ID, and timestamp.

Provide `Clear log` and `Copy diagnostic summary`. Avoid collecting unrelated browsing or profile information. The user chooses where to share copied diagnostics.

### 8.8 Installation from the fetcher

`Review and install` opens the same permission dialog as a marketplace installation, with additional direct-install text:

```text
This release has passed package validation on this device.
It has not been reviewed or endorsed by the marketplace maintainers.
Source: github.com/example-maker/train-of-thought
Future updates will come from this repository.
```

After successful installation:

- Add the package to Library with `Direct install` status.
- Enable offline Play.
- Record the selected release URL as its update source.
- Keep all test results out of player history. Keep test storage in a separate test namespace even when the maker chose persistent test storage; never merge it automatically into installed-game storage.
- Offer `Play` and `View in library`.

### 8.9 Marketplace submission handoff

For makers, a **Submit to marketplace** panel checks readiness against contract §13:

- Public source repository and exact commit.
- OSI-approved license and included license text.
- Original or properly licensed assets and required NOTICE attribution.
- Build instructions.
- Valid `game.zip` and `release.json` on the same GitHub release.
- Successful lifecycle, offline, result, and mobile-viewport tests.
- Accurate permissions and no undisclosed network behavior.
- Original branding and no ads, tracking, accounts, purchases, or public leaderboard.

The final action opens the registry repository's contribution instructions in a new browser tab. Version 1 does not claim to submit a pull request automatically. Validation on the device is preparatory; registry CI and maintainer review still decide marketplace acceptance.

## 9. Contract-to-screen data map

The UI should derive package facts from verified metadata rather than maintaining editable duplicates.

| UI content | Source |
| --- | --- |
| Game name, summary, description | Verified `game.json` |
| Maker | `authors` in `game.json` |
| Categories | `categories` in `game.json` |
| Icon | Manifest `icon`, referencing a verified declared asset |
| Screenshots and alt text | Requires the listing/manifest addition described in §7.3 |
| Package ID and game version | `id` and `version` in `game.json` |
| Runtime and shell compatibility | `shell.contractVersion` and `shell.supportedVersions` |
| Orientation and minimum viewport | `display` in `game.json` |
| Source repository and exact commit | `source.url` and `source.revision` |
| License | `license` in `game.json` and packaged `LICENSE` |
| Download URL, archive hash, and byte size | `release.json` artifact record |
| Reviewed versus direct-install state | Marketplace registry membership plus the user's installation source |
| Storage/network requests and reasons | `permissions` in `game.json` |
| Approved permissions | Shell's per-installation consent record |
| Score label, unit, direction, and revision | Optional `score` in `game.json` |
| Recent results and active duration | Shell-owned `StoredResult` records |
| Personal best | Shell comparison by package ID, mode, and score revision |
| Favorites and personal ratings | Shell-local UI preferences; never package-supplied |
| Last played and recent order | Shell-local session history, excluding test sessions |
| Installed version and update phase | Shell installation/update manager |
| Candidate versions and release notes | Registry for listed games; selected GitHub repository releases for direct installs |
| Validation errors | Stable contract error codes plus field/path diagnostics |

### 9.1 Local-only interface metadata

The shell needs local records for favorite state, personal recommendation, recent search text, recent fetch URLs, installation source, granted permissions, test preferences, and update preferences. These records are not part of a game's isolated storage and are never writable by game code.

Test sessions are excluded from recently played, completed-attempt counts, personal ratings prompts, and personal bests.

### 9.2 Missing or optional data

- If a game declares no primary score, omit score and personal-best rows rather than displaying zero.
- If a release has no notes, link to the GitHub release and show `No release notes provided`.
- If screenshot metadata is absent, omit the screenshot section and retain the icon/artwork header.
- If the catalog is stale, label its age instead of implying that the displayed latest version was just verified.
- If a stat has no display label, format its key conservatively and preserve its original JSON type; do not invent units.

## 10. End-to-end interaction flows

### 10.1 Discover and install Train of Thought

1. Player opens Marketplace and sees Train of Thought in Featured.
2. Player opens details, views screenshots, reads About, and confirms that no network access is requested.
3. Player selects Install.
4. The shell displays version 1.0.0, 184 KB, source, review status, and the Storage request with its reason.
5. Player allows Storage and selects Install game.
6. The action changes through Downloading, Verifying, and Installing with determinate progress where possible.
7. Success produces a persistent Installed state and a Play action.
8. Train appears in Library, marked Marketplace reviewed and installed at version 1.0.0.
9. After a completed round, its game-specific Route score and result lines appear in Your progress; no headline number appears elsewhere.

### 10.2 Install without granting storage

1. Player denies Storage in the review dialog and proceeds.
2. The install proceeds with Storage denied and Network denied.
3. The game may disable saved tutorial state while remaining playable.
4. If the game cannot continue, its sandbox reports `PERMISSION_DENIED` and the shell offers Retry, permission review, or Exit.
5. The shell does not silently grant storage to avoid the error.

### 10.3 Apply a background update

1. Library shows `Update available: v1.0.0 → v1.1.0` while Play remains available.
2. The candidate downloads and verifies without interrupting an active round.
3. If permissions are unchanged, the shell activates the update between sessions and preserves isolated storage.
4. If permissions changed, Updates shows `Review new permissions` and keeps version 1.0.0 active.
5. A failed verification produces `INTEGRITY_MISMATCH`, leaves version 1.0.0 playable, and offers Retry.

### 10.4 Maker fetches and tests a release

1. Maker pastes a GitHub release URL into Fetch.
2. The shell reads `release.json`, downloads `game.zip`, and validates both.
3. The inspection page shows the manifest, hashes, permissions, compatibility, and `Unlisted package`.
4. Maker selects Test game and chooses the minimum phone viewport.
5. Maker exercises Start, Pause, Resume, Restart, and Exit and checks the diagnostic log.
6. The game calls `complete`; the test panel validates and displays its result without updating a personal best.
7. Maker selects Review and install, approves capabilities, and installs the game as Direct install.
8. The game appears in Library with its GitHub release source and offline Play enabled.

### 10.5 Submit a reviewed marketplace release

1. Maker completes the local validation and testing checklist.
2. Maker opens the registry contribution instructions from the fetcher.
3. Maker opens a GitHub pull request containing the release record and any required listing media metadata.
4. Registry CI repeats validation; maintainers review source and gameplay.
5. Acceptance changes the listing to Marketplace reviewed for the accepted release.
6. An existing direct installation retains its recorded source and local data. It may adopt reviewed update channels only after the shell confirms matching package ID, source continuity, and registry identity.

## 11. Accessibility, localization, and content requirements

### 11.1 Accessibility

- All storefront, library, details, and fetcher actions are keyboard operable.
- Screen readers receive game name, state, action, and progress as one coherent control or group.
- Download and validation progress uses appropriate live-region announcements without announcing every byte.
- Error summaries receive focus when validation completes; individual findings link back to relevant inputs where possible.
- Favorite, rating, permission, and update toggles expose their current state programmatically.
- Screenshots require useful alt text; decorative artwork uses empty alt text.
- Text supports browser zoom and reflow at 200% without hiding install or exit actions.
- Focus indicators remain visible over game artwork.
- Reduced motion disables decorative parallax, animated card transitions, and nonessential count-ups in shell UI.

### 11.2 Localization readiness

- Use the shell locale for navigation, dates, byte sizes, and number formatting.
- Game-provided names, summaries, result labels, calculations, and permission reasons are content strings, not shell translation keys.
- Leave room for labels to expand to at least twice their English length.
- Never concatenate sentence fragments to create permission or error messages.
- Package IDs, hashes, URLs, and error codes remain copyable and are not translated.

### 11.3 Marketplace content quality

- Artwork must be original or appropriately licensed under the submission rules.
- Screenshots must depict the actual package rather than unrelated promotional material.
- Descriptions must disclose genuine network requirements and meaningful permission needs.
- Names and review badges must not imply endorsement of direct installs.
- No marketplace UI may advertise ads, purchases, accounts, public leaderboards, or paid removal of restrictions.

## 12. Designer deliverables

A designer can turn this specification into the following artifacts:

1. Responsive wireframes at 360 px phone, 768 px tablet, and 1440 px desktop widths.
2. Marketplace home with featured, category, search, filter, loading, offline, and empty states.
3. Library home with recent, favorites, all installed, no games, and corrupt-package states.
4. Updates view covering download, permission approval, active-session blocking, failure, incompatibility, and success.
5. Game details for uninstalled, installed, update-available, direct-install, delisted, and security-disabled games.
6. Screenshot viewer and accessible phone full-screen variant.
7. Storage/network permission dialogs for first install and changed update permissions.
8. Local progress and game-specific result-history views using the Train example.
9. Your rating controls and Marketplace review status, clearly distinguished from one another.
10. Fetcher entry, inspection progress, successful validation, validation failure, test workspace, and install confirmation.
11. Component states for buttons, cards, badges, dialogs, toasts, progress indicators, and inline notices in dark and light themes.
12. Keyboard-focus and screen-reader annotations for primary flows.

Use Train of Thought as the recurring content example, but test every layout with longer names, a no-score puzzle, a network-requesting game, missing screenshots, and multi-permission updates.

## 13. Design acceptance checklist

The designs are ready for implementation planning when all of these are true:

### Marketplace and discovery

- Featured, category, search, and all-game routes lead to the same details structure.
- Every listing exposes review state, source, license, size, version, and permissions.
- Offline browsing is distinguished from offline installation availability.
- Direct installs are not presented as reviewed marketplace games.

### Library and progress

- Installed games can be launched offline.
- Favorites, recent games, updates, and local progress are easy to reach.
- Personal bests respect game ID, mode, score direction, and score revision.
- No shared 0–100 player rating, cross-game headline number, or incompatible score total appears.
- Test sessions do not affect player history.

### Details and updates

- Install and update actions reflect every download, verification, permission, compatibility, and failure state.
- New permissions and network hosts require explicit review before update activation.
- Current versions remain playable during background downloads and failed updates.
- Source and integrity information is available without dominating the page.
- Ratings are visibly local and private under the current contract.

### Developer fetcher

- Repository and release URLs are both supported.
- The required `game.zip` and `release.json` files are explained.
- Validation errors identify stable codes and exact fields or paths.
- Testing uses the real sandbox and supports lifecycle, viewport, permission, offline, and result checks.
- No Run anyway path bypasses integrity, permission, or compatibility failures.
- Direct installation clearly communicates source, unreviewed status, and future update origin.

### Game-owned scoring and results

- The shell never recalculates or normalizes a game's score.
- Train of Thought displays Route score and its own ordered result lines.
- No-score games do not receive placeholder scores.
- Historical results retain game version and score revision.
- Result presentation uses game-specific labels and content rather than a universal rating.

## 14. Planning dependencies before implementation

These items require a small contract or registry addendum; they do not require redesigning the screens:

1. **Screenshot metadata:** Add ordered screenshot asset references, alt text, and optional captions to the registry listing or manifest.
2. **Listing dates and release notes:** Define which fields the registry retains or whether the shell reads them directly from GitHub releases.
3. **Data-retention choices:** Specify separate default behavior for game-owned storage and shell-owned result history during uninstall.
4. **Community ratings:** A future global rating system needs its own identity, moderation, storage, and abuse-prevention design. Version 1 screens use only the private Your rating control.

The rest of the screen content maps to the existing package manifest, release record, runtime result format, permission model, local installation state, and submission workflow.
