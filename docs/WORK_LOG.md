# Work Log — Machberet

> **Purpose:** Chronological engineering log enabling seamless pause/resume across sessions and across different AI agents/models.  
> **Rule:** Every agent must append an entry before finishing a work session or pausing mid-task.

---

## Entry Template (Copy for New Sessions)
```markdown
## YYYY-MM-DD HH:MM — [WBS-X.Y] Short Title
* **Agent / Tool:** <Model or tool name>
* **Status:** Completed | Paused | Blocked
* **Summary of Changes:**
  * ...
* **Files Touched:**
  * `path/to/file`
* **Verification Run:**
  * `<command>` → Pass/Fail + scope
* **Decisions / Notes / Open Issues:**
  * ...
* **Resume From:** `WBS-X.Z` (exact next step)
```

---

## 2026-12-02 22:30 (+02:00) — Architecture Alignment, Governance, Licensing & WBS Initialization
* **Agent / Tool:** Antigravity (Gemini)
* **Status:** Completed (Planning & Documentation Baseline)
* **Summary of Changes:**
  * Reviewed and challenged `Final_Production_Master_Build_Plan.md`; pivoted architecture to a one-way, modular bilingual (**Hebrew + English** equally) paper-to-note digitizer named **`machberet`**.
  * Authored date-stamped [Master_Build_Plan_2026-12-02.md](../Master_Build_Plan_2026-12-02.md) with wrapper-first interfaces, manual-first 4-corner warp & `[DRAWING_N]` box masking, Ollama/`llama.cpp`/OpenRouter adapters, CodeMirror 6 review, Obsidian/HTML/Clean PDF + scan appendix exports, and explicit deferral of `Tesseract.js`/DBSCAN/Excel/Docx/Sandwich PDF.
  * Authored [AGENTS.md](../AGENTS.md) and `.agents/skills/*/SKILL.md` covering reuse-first rules, latest-stable stack enforcement, PC-first/Android-ready guidelines, mandatory per-module automated tests + real-library integration tests, `Apache-2.0` anti-proprietary license rules, and `docs/` continuity rules.
  * Added [LICENSE](../LICENSE) (Apache-2.0) and [.gitignore](../.gitignore).
  * Created `docs/` folder with [WBS.md](./WBS.md), [ONTOLOGY.md](./ONTOLOGY.md), [PROGRESS_LOG.md](./PROGRESS_LOG.md), and [WORK_LOG.md](./WORK_LOG.md).
* **Files Touched:**
  * `Master_Build_Plan_2026-12-02.md`
  * `AGENTS.md`
  * `.agents/skills/dependency-and-reuse-check/SKILL.md`
  * `.agents/skills/tauri-rust-bridge/SKILL.md`
  * `.agents/skills/vision-provider-adapter/SKILL.md`
  * `.agents/skills/bilingual-bidi-and-export/SKILL.md`
  * `.agents/skills/mobile-ready-ui-canvas/SKILL.md`
  * `LICENSE`
  * `.gitignore`
  * `docs/WBS.md`, `docs/ONTOLOGY.md`, `docs/PROGRESS_LOG.md`, `docs/WORK_LOG.md`
* **Verification Run:**
  * Documentation & planning phase only (no application source scaffolded yet).
* **Decisions / Notes:**
  * Repository/app name finalized as **`machberet`** under **Apache-2.0**.
  * Next step should verify currently installed toolchain (`node`, `pnpm`/`npm`, `rustc`, `cargo`, Tauri CLI) and latest stable npm/Cargo versions before running `WBS-0.1`.
* **Resume From:** `WBS-0.1` — Initialize Tauri 2.0 + React 19 + TypeScript + Tailwind v4 Workspace.

## 2026-12-03 15:25 (+02:00) — [WBS-0.1] Restore missing scaffold entry points

* **Agent / Tool:** Codex
* **Status:** In progress
* **Summary of Changes:** The working tree already contained npm and Cargo manifests, Vite/Vitest and Tauri configuration, and an HTML entry point. Added the missing React and Rust library entry points and a React smoke test.
* **Files Touched:** `src/App.tsx`, `src/main.tsx`, `tests/unit/App.test.tsx`, `src-tauri/src/lib.rs`, `src-tauri/crates/machberet-backend/src/lib.rs`, `docs/WORKSPACE.md`, `docs/PROGRESS_LOG.md`, `docs/WORK_LOG.md`.
* **Verification Run:** Node `v26.13.0` and npm `11.19.1` are available. Cargo and rustup did not resolve on `PATH`. `npm view react version license` via the approved registry call returned `19.3.1`, `MIT`. Both dependency manifests arrived without lockfiles.
* **Resume From:** `WBS-0.1` — finish checking dependency versions and licenses, generate lockfiles, and run the scaffold build and tests before marking it verified.

## 2026-12-03 15:31 (+02:00) — [WBS-0.1 to WBS-0.3] Buildable scaffold, verification gates, and domain contracts

* **Agent / Tool:** Codex
* **Status:** In progress. The current dependency graphs fail the project license policy.
* **Summary of Changes:** Verified inherited direct package versions and declared licenses using npm and crates.io. Aligned TypeScript to 5.9.3 and the Rust app manifest minimum to 1.94 for Tauri plugins. Added lockfiles, Windows/Linux fallback icons generated with the Tauri CLI, React entry integration coverage, a fixture directory, desktop CI, and license gates. Defined the pure domain interfaces and page validation rules.
* **Files Touched:** `package.json`, `package-lock.json`, `.gitignore`, `.github/workflows/ci.yml`, `scripts/check-licenses.mjs`, `vitest.config.ts`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/crates/machberet-backend/Cargo.toml`, `src-tauri/deny.toml`, `src-tauri/icons/`, `tests/integration/appStartup.test.tsx`, `tests/fixtures/README.md`, `src/core/`, `tests/unit/pageValidation.test.ts`, `docs/ONTOLOGY.md`, `docs/WORKSPACE.md`.
* **Verification Run:** `npm install --cache tmp/npm-cache --no-audit --no-fund` generated the npm lockfile. `npm run build`, `npm run lint`, and `npm test` passed for the two frontend smoke tests. Vitest's Windows fork pool failed with `spawn EPERM`; the thread pool passed. `cargo generate-lockfile --manifest-path src-tauri/Cargo.toml`, Windows `cargo fetch --locked`, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, and the initial `cargo check --manifest-path src-tauri/Cargo.toml --workspace --locked` ran successfully with Rust 1.100.1. Rechecking after removing unused native app and service dependencies.
* **Blockers:** `npm run check:licenses` rejects inherited transitive `BlueOak-1.0.0`, `PSF-2.0`, and `0BSD`. `cargo deny --locked check licenses` rejects `Unicode-3.0` and `Apache-2.0 WITH LLVM-exception`. Both gates retain the exact project allowlist. The current npm driver checks exact SPDX strings because the license-checker tools evaluated introduced additional out-of-list license declarations. The inherited keyring feature names were invalid for 4.2.0. Secret storage and HTTP dependencies should be selected when implementing `WBS-0.5`.
* **Resume From:** `WBS-0.4` — build the in-memory Zustand session store after running the domain contract tests. `WBS-0.1` and `WBS-0.2` still require compliant dependency resolution or an explicit license policy decision.

## 2026-12-03 15:38 (+02:00) — [WBS-0.3 and WBS-0.4] Verified contracts and batch state

* **Agent / Tool:** Codex
* **Status:** `WBS-0.3` and `WBS-0.4` complete. `WBS-0.1` and `WBS-0.2` remain blocked on licensing.
* **Summary of Changes:** Added the in-memory Zustand session store with ordered pages, export and review preferences, editable crops and drawing boxes, guarded status transitions and once-per-page resource cleanup. Added a native startup test for real dialog and filesystem plugin registration under Tauri's test runtime.
* **Files Touched:** `src/core/session/batchStore.ts`, `tests/unit/batchStore.test.ts`, `docs/ONTOLOGY.md`, `docs/WORKSPACE.md`, `eslint.config.js`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `docs/PROGRESS_LOG.md`, `docs/WORK_LOG.md`.
* **Verification Run:** `npm ci --offline --cache tmp/npm-cache --no-audit --no-fund`, `npm run lint`, `npm test` (11 tests in 4 files), `npm run test:unit` (10 tests), `npm run test:integration` (1 test), and `npm run build` passed. Windows `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo check --manifest-path src-tauri/Cargo.toml --locked --workspace`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed, including one native plugin registration test. The final `npm run tauri -- build --debug --no-bundle -- --locked` built `src-tauri/target/debug/machberet.exe`. `git diff --check` passed. Linux, mobile, graphical runtime, and installer verification remain pending. The Tauri CLI warned about the inherited `.app` suffix on the macOS bundle identifier.
* **License Gate Reproduction:** `npm run check:licenses` exits 1 for seven entries in `package-lock.json`: `@isaacs/nonrecursive-glob-match`, `graceful-fs`, `lru-cache`, `minimatch` (`BlueOak-1.0.0`), `argparse` (`PSF-2.0`), and two `tslib` versions (`0BSD`). From `src-tauri`, `cargo deny --locked check licenses` exits 4 with 20 rejections. These come from ICU/Unicode support (`Unicode-3.0`, including `unicode-ident` with a combined expression) and `target-lexicon` (`Apache-2.0 WITH LLVM-exception`). Optional machine-local JSON output is in `tmp/cargo-deny-final.jsonl`.
* **Environment:** Rust 1.100.1, rustfmt and Clippy are installed under ignored `tmp/rust-toolchain/`, with no global PATH change. From the repository root, set `$env:CARGO_HOME = Join-Path (Get-Location) 'tmp/rust-toolchain/cargo'`, `$env:RUSTUP_HOME = Join-Path (Get-Location) 'tmp/rust-toolchain/rustup'`, and `$env:Path = "$env:CARGO_HOME/bin;$env:Path"` before rerunning the commands locally.
* **Resume From:** `WBS-0.2` — resolve or obtain approval for the package-level license policy decision and rerun both audits. Then continue `WBS-0.5` using the Tauri Rust bridge skill. Implement a secure store and typed IPC tests before adding live provider behavior. `WBS-1.1` is the next image-ingestion task.

## 2026-12-05 21:33 (+02:00) — [WBS-1.1 to WBS-1.3] Image and PDF ingestion workspace

* **Agent / Tool:** Codex.
* **Status:** Completed the ingestion checkpoint. Phase 0 licenses and the dependent native credential and proxy work remain blocked.
* **Summary of Changes**
  * Added capture dates for JPEG, PNG, and WebP using unmodified ExifReader. Browser decoding normalizes orientation. The 512-pixel preview owns a revocable URL and the batch keeps the encoded source for later crop processing.
  * Reused PDF.js's parser and rasterizer workers. PDF pages stream in order as PNGs with a 2400-pixel long-edge cap. The Vite build copies the upstream worker scripts and allowed JavaScript scan decoders with their notices. Serving the same scripts in development keeps the browser test runner from instrumenting worker dynamic imports.
  * Connected import, thumbnails, removal, touch and mouse drag reordering, and earlier/later buttons to `BatchSession`. The Tauri dialog selects individual files. Directory selection and drag-and-drop use browser APIs. Each import sorts its new pages by available capture time and natural filename. Previously ordered pages retain their positions. A later import failure leaves earlier successfully imported pages available.
* **Files Touched:** `src/core/ingest/{IImageLoader,ingestSource,memoryManager}.ts`, `src/adapters/ingest/{ImageLoader,PdfJsIngestor,TauriFilePicker}.ts`, `src/components/ingest/{IngestDropzone,PageThumbnailStrip}.tsx`, `src/App.tsx`, `src/main.tsx`, `src-tauri/tauri.conf.json`, `vite.config.ts`, `vitest.browser.config.ts`, `tsconfig.json`, `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `.gitignore`, and the associated files under `tests/` and `docs/`.
* **Verification Run**
  * `npm ci --offline --cache tmp/npm-cache --no-audit --no-fund` installed 271 packages outside the sandbox. The sandboxed attempt hit Windows `spawn EPERM` on ExifReader's postinstall. npm emitted an advisory about that package's script approval setting.
  * `npm run lint`, `npm test` (18 tests), and `npm run build` passed. The build includes strict TypeScript checking and both PDF.js workers.
  * With `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'`, `npm run test:browser` passed 9 tests. These exercised real EXIF orientation and timestamps, PNG and WebP previews, an 11-page PDF, PDF cancellation and malformed input, CCITT Group 4 decoding, responsive widths of 390/768/1280 pixels, and an actual pointer drag.
  * `node tmp/verify-ingestion-production.mjs` passed in headless Edge against the built bundle. The test imported a rotated JPEG and a CCITT Group 4 PDF and observed successful requests for both workers and the decoder. The test script is machine-local under ignored `tmp/`. `Get-FileHash` matched the emitted worker scripts to the installed PDF.js files.
  * Windows `npm run tauri -- build --debug --no-bundle -- --locked` built `src-tauri/target/debug/machberet.exe`, using the local Rust toolchain settings from the prior entry. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (one native test), and `git diff --check` passed. Native GUI, Linux, mobile, and installer verification remain pending. The inherited macOS bundle-identifier warning remains.
* **License Gate Reproduction:** `npm run check:licenses` still exits 1 for the same seven locked entries. The sources include ESLint, jsdom, Tailwind's optional WASI package, markdown-it, and pdf-lib. From `src-tauri`, `cargo-deny --format json --locked check licenses` still exits 4 for 20 Rust entries, including licenses in Tauri's URL/ICU and Linux dependencies. The current output is in machine-local `tmp/cargo-deny-20261205.jsonl`. Registry version/license checks preceded the ExifReader and browser test installs. The allowlists remain as specified in `AGENTS.md`.
* **Resume From:** `WBS-1.4` — review maintained homography packages and the inherited dependency, then implement and test `IPageProcessor` with a skewed page and a two-page spread. `WBS-0.5` still follows resolution of `WBS-0.2`.

## 2026-12-05 22:36 (+02:00) — [WBS-0.1] Move the development server to port 1421

* **Agent / Tool:** Codex.
* **Status:** Development port change verified.
* **Summary of Changes:** Moved Vite's strict development port and Tauri's development URL to 1421 after confirming that 1420 had an active listener and 1421 was available.
* **Files Touched:** `vite.config.ts`, `src-tauri/tauri.conf.json`, `docs/WORKSPACE.md`, `docs/PROGRESS_LOG.md`, and `docs/WORK_LOG.md`.
* **Verification Run:** Started Vite using `createServer()` through `node --input-type=module`. Its bound port matched Tauri's configured URL, and a request to that URL returned HTTP 200 with the Machberet page. `npm run lint`, `npm test` (18 tests), and `cargo check --manifest-path src-tauri/Cargo.toml --locked --workspace` passed.
* **Resume From:** `WBS-1.4` — implement and test worker-based perspective correction.

## 2026-12-05 22:50 (+02:00) — [WBS-1.4 and WBS-1.5] Perspective correction and interactive crop

* **Agent / Tool:** Codex.
* **Status:** Perspective correction and the interactive crop checkpoint passed the browser suite and Windows debug build.
* **Summary of Changes**
  * Added an abortable `IPageProcessor` adapter that transfers one encoded image into a Web Worker. The worker decodes with EXIF orientation, uses an inverse projective transform and bilinear sampling, and returns a PNG. The original, clean color, and black-and-white modes share the same geometry. Default long-edge limits are 2400 pixels for a single page and 3200 for a spread. The spread remains one image.
  * Added a crop action to each thumbnail. The editor displays the original scan, uses 44-pixel corner targets with pointer capture and a touch/stylus loupe, and supports keyboard nudges. Preview uses a 512-pixel limit. Apply stores the corrected page in the batch and updates its thumbnail. Reopening restores the committed corners and enhancement mode. Cancel releases pending work and preview resources.
  * Replaced the inherited `perspective-transform` dependency with `ml-matrix@6.15.1` for the solve. The ImageJS trial graph pulled in `js-priority-queue` with a `Public Domain` license declaration. The scanner package requires Svelte and plugin peers. The versioned matrix package and its four transitive packages all declare MIT. Their notices are included in the production build.
* **Files Touched:** `src/core/image/{IPageProcessor,pageGeometry}.ts`, `src/adapters/image/{HomographyProcessor,warpPagePixels}.ts`, `src/workers/image.worker.ts`, `src/components/workspace/{CornerWarpCanvas,CropWorkspace}.tsx`, `src/components/ingest/PageThumbnailStrip.tsx`, `src/App.tsx`, `src/main.tsx`, `tests/unit/pageGeometry.test.ts`, `tests/integration/{homography.browser.ts,ingestionWorkspace.browser.tsx}`, `package.json`, `package-lock.json`, `vite.config.ts`, and the associated files in `docs/`.
* **Verification Run**
  * `npm run lint`, `npm test` (22 tests), and `npm run build` passed. `git diff --check` passed.
  * With `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'`, `npm run test:browser` passed 13 tests. New cases verified pixels on both halves of a skewed spread, EXIF-oriented single-page cropping, contrast modes, invalid data, cancellation, a pointer drag, keyboard adjustment, preview URL release, and reopening the committed crop in a narrow viewport.
  * `node tmp/verify-crop-production.mjs` passed. Edge used the built image worker for preview and apply. The smoke script is machine-local under ignored `tmp/`.
  * Windows `npm run tauri -- build --debug --no-bundle -- --locked` updated `src-tauri/target/debug/machberet.exe`. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (one native test) passed. Native GUI, Linux, and mobile hardware checks remain pending.
* **License Gates:** `npm run check:licenses` exits 1 for the same seven npm entries. From `src-tauri`, `cargo-deny --format json --locked check licenses` exits 4 for the same 20 Rust rejections. Its machine-local output is in `tmp/cargo-deny-20261205-crop.jsonl`.
* **Resume From:** `WBS-1.6` — implement manual drawing boxes on the corrected preview, extract unmasked PNGs, and mask the selected areas with `[DRAWING_N]` placeholders. The corrected page bytes are retained in memory by `App`; hand them to the region detector through its domain interface.

## 2026-12-06 22:30 (+02:00) — [WBS-1.6] Completed Phase 1 drawing isolation

**Status** Phase 1 is implemented and verified. Codex completed `WBS-1.6`.

- Added manual drawing box editing after a crop. Pointer input creates and resizes boxes, arrow keys resize a focused handle, and visible remove controls close numbering gaps. Boxes use corrected image pixel edges, can share edges, and reject overlaps. Cancel discards a draft. Applying a changed crop clears its boxes and prepared images.
- Added `ManualBoxDetector` and reused the image worker's cancellation and transfer path. Native Canvas 2D extracts exact unmasked PNGs and paints framed, numbered placeholders onto a separate image. A small box that cannot fit its label gets a resize message. Pages with no drawings reuse the corrected PNG. The batch retains encoded results and releases editor previews on edit or close. The implementation reuses the browser canvas APIs without introducing a package.
- **Files changed** `src/App.tsx`, `src/main.tsx`, `src/components/ingest/PageThumbnailStrip.tsx`, `src/components/workspace/{CropWorkspace,DrawingWorkspace,DrawingBoxCanvas}.tsx`, `src/core/region/{IRegionDetector,drawingBoxes}.ts`, `src/adapters/image/{HomographyProcessor,runImageWorker}.ts`, `src/adapters/region/{ManualBoxDetector,prepareDrawingRegions}.ts`, `src/workers/image.worker.ts`, `tests/unit/drawingBoxes.test.ts`, `tests/integration/{drawingRegions.browser.ts,ingestionWorkspace.browser.tsx}`, and the associated `docs/` files.

**Verification**

- `npm run lint`, `npm test` (25 tests), `npm run build` (strict TypeScript and Vite), and `git diff --check` passed.
- `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` passed 17 tests. Coverage includes JPEG and PDF ingestion, real crop and mask output, visible labels on a bilingual spread, malformed inputs and cancellation, and pointer and keyboard editing at desktop and narrow viewport widths.
- `npm run tauri -- build --debug --no-bundle -- --locked` updated `src-tauri/target/debug/machberet.exe`. `node tmp/verify-phase1.mjs` passed against the production web bundle. `node tmp/verify-phase1.mjs --native` passed in an isolated Windows WebView2 profile using the built executable and its `http://tauri.localhost` origin. Both smoke tests imported a JPEG and PDF, applied a crop, and previewed and saved a drawing mask through the bundled worker. The native smoke used the app's HTML file input. The native file picker, Linux and mobile devices remain untested in a running app.
- `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed using the local toolchain. The native startup test verified dialog and filesystem plugin registration.
- `npm run check:licenses` still exits 1 with seven inherited npm rejections. From `src-tauri`, `cargo-deny --format json --locked check licenses` still exits 4 with 20 inherited Rust rejections. Its current output is in `tmp/cargo-deny-20261206-phase1.jsonl`. `WBS-0.5` and `WBS-2.1` remain blocked by the upstream license work.

**Next task** `WBS-2.2` can proceed independently. Implement the bilingual prompt builder and the Markdown resolver that connects `[[DRAWING_N]]` markers to saved drawing assets.

## 2026-12-06 23:18 (+02:00) — [WBS-1.3] Duplicate import fix

**Status** Fixed and verified. Supplying the same JPEG and two-page PDF twice originally produced six thumbnails. The shared importer now compares the filename and SHA-256 digest before decoding, and tracks which PDF page numbers are already in the batch. Both files together produce three thumbnails. Distinct files can have the same name. A retry can restore missing pages after failure or removal.

- **Files changed** `src/App.tsx`, `src/core/ingest/ingestSource.ts`, `tests/unit/App.test.tsx`, `tests/integration/repeatedImport.browser.tsx`, and the associated `docs/` files.
- **Verification** `npm run lint`, `npm test` (26 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), `npm run tauri -- build --debug --no-bundle -- --locked` (including `npm run build`), and `git diff --check` passed. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed.
- **Windows verification** `node tmp/verify-phase1.mjs` and `node tmp/verify-phase1.mjs --native` confirmed duplicate suppression in the built web bundle and the rebuilt `src-tauri/target/debug/machberet.exe`. They also verified crop and mask flow after import. The native executable smoke used the HTML file input. The Windows UI helper failed to start, so native dialog interaction was covered by the picker callback test and remains unverified through the dialog itself.
- **Next task** `WBS-2.2` remains next. The existing license gates still block `WBS-0.5` and `WBS-2.1`.

## 2026-12-06 23:33 (+02:00) — [WBS-1.3] Follow-up on duplicate thumbnails

**Status** The user reports duplicate thumbnails after the previous fix. The current workspace executable did not reproduce the report with the test files. Production code was left as tested while the affected path is being identified.

- `node tmp/check-import-entry.mjs` exercised a production **Choose files** click in Edge. The browser chooser produced one thumbnail from one JPEG. With the native IPC responses simulated, a single selection triggered one file read and one thumbnail. Reselecting the same JPEG kept one thumbnail. A two-page PDF produced two thumbnails with separate page numbers.
- `node tmp/verify-phase1.mjs --native` verified the existing executable using a synthetic drop and the WebView HTML file input. Both single-JPEG inputs produced one thumbnail. Repeated JPEG and PDF inputs still produced the expected three pages. The Windows automation helper returned `failed to start helper: The system cannot find the path specified. (os error 3)`, so the real native dialog still needs a direct test.
- `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser -- tests/integration/repeatedImport.browser.tsx` passed both duplicate-import and PDF retry tests. The diagnostic scripts are local under ignored `tmp/`.
- **Next task** Continue `WBS-1.3` using the user's import action, file type, and exact thumbnail captions. If the report is specific to the native dialog, reproduce it through that dialog before changing importer behavior again.

## 2026-12-06 23:39 (+02:00) — [WBS-1.3] Handle exact copies under different names

**Status** Reproduced and fixed a gap in the earlier filename-and-digest comparison. A JPEG and two-page PDF accompanied by copies under other names produced six thumbnails before the change. The batch now keys files by content digest alone. The same input yields three thumbnails and the original captions. A retry through a renamed PDF retains the first imported filename and only restores missing pages. Distinct files with the same name are still imported separately.

- **Files changed** `src/core/ingest/ingestSource.ts`, `src/App.tsx`, `tests/integration/{repeatedImport,ingestionWorkspace}.browser.tsx`, `tests/unit/App.test.tsx`, and associated `docs/` files.
- **Verification** `npm run lint`, `npm test` (26 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), and `git diff --check` passed. `npm run tauri -- build --debug --no-bundle -- --locked` passed with strict TypeScript and Vite and updated `src-tauri/target/debug/machberet.exe`. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed.
- **Packaged tests** `node tmp/verify-phase1.mjs` and `node tmp/verify-phase1.mjs --native` passed in Edge and the rebuilt Windows WebView2 app using the WebView input. Each tested repeat selections under different names, one thumbnail for the JPEG, both PDF pages, and crop and mask behavior after ingest.
- **Next task** Keep `WBS-1.3` open for confirmation through the user's original entry point and input. The renamed-copy reproduction is verified independently of the user's original file. `WBS-2.2` is the next implementation task after this follow-up.

## 2026-12-06 23:58 (+02:00) — [WBS-1.3] Trace the reported import

**Status** The user still reports duplicate thumbnails. Started a temporary diagnostic instance of the current executable using `node tmp/trace-user-import.mjs`. It connects only over loopback, uses an isolated WebView2 profile, and records the chosen import action, repeat-reference numbers for input bytes, and thumbnail counts and page numbers. The trace contains no filenames, file paths, file contents, or actual digests. It starts from an empty batch and closes after a time limit. The script is local under ignored `tmp/`.

- The tool confirmed the frontend opened and attached the trace. The process exposed the WebView2 test connection and no main window handle to the shell. Both diagnostic windows timed out with an empty trace after the initial page count. User visibility and the reported import remain unconfirmed. Production code and the packaged executable were left at the previously tested build.
- **Next task** Capture one affected import in the diagnostic window or reproduce from a shareable example file. Continue `WBS-1.3` using the trace to isolate the entry point or page-generation behavior.

## 2026-12-07 00:12 (+02:00) — [WBS-1.3] Keep PDF page labels visible

**Status** Checked the folder identified by the user. An independent local PDF parser counted four distinct PDFs with two pages each. File selection and folder import both showed eight distinct thumbnails with each source page represented exactly once. Before the change, all eight captions were truncated because they put the page number after a long filename. The strip now shows the source file and page counts, and displays each PDF page number and total on a separate line below the filename.

- **Files changed** `src/adapters/ingest/PdfJsIngestor.ts`, `src/core/ingest/{IPdfIngestor,ingestSource}.ts`, `src/components/ingest/PageThumbnailStrip.tsx`, `tests/integration/{pdfIngestor.browser.ts,repeatedImport.browser.tsx}`, and associated `docs/` files.
- **Verification** `npm run lint`, `npm test` (26 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), and `git diff --check` passed. Browser regression coverage checks the full PDF page label at 390, 768, and 1280 pixels. `npm run tauri -- build --debug --no-bundle -- --locked` passed with strict TypeScript and Vite and updated `src-tauri/target/debug/machberet.exe`. Rust fmt, strict Clippy and workspace tests passed.
- **Reported input** `node tmp/check-reported-folder.mjs --check-page-labels` passed with a real browser file chooser and directory chooser. The same script with `--native` passed in the rebuilt Windows app through its WebView file input and the **Choose folder** button. Each test confirmed four files, eight distinct previews and eight visible `Page N of 2` labels. The Windows native file picker itself was outside this automation. The diagnostic script and outputs use aggregate counts and the local files were left in place.
- **Next task** `WBS-2.2` remains available independently of the license work blocking `WBS-0.5` and `WBS-2.1`.

## 2026-12-07 00:55 (+02:00) — [WBS-2.2] Bilingual transcription prompts and drawing links

**Status** Phase 2 started with the verified provider-independent prompt and drawing-marker resolver. The prompt preserves Hebrew and English, applies the spread reading order, supplies only page-local drawing references, and quotes up to 300 graphemes of previous-page Markdown. The resolver reuses CodeMirror's Markdown parser to preserve surrounding formatting. It produces portable links and optional Obsidian wikilinks, with review warnings when it encounters unknown, missing, or repeated tags.

- **Files changed** `src/core/types.ts`, `src/adapters/vision/{PromptBuilder,markdownMarkerResolver}.ts`, `tests/unit/{promptBuilder,markdownMarkerResolver}.test.ts`, `tests/integration/visionMarkdown.test.ts`, and the associated `docs/` files.
- **Verification** `npm run lint`, `npm test` (38 tests), `npm run build`, `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), and `git diff --check` passed. A real `markdown-it` integration test verified the Hebrew heading, mixed-language list text, and ordered image URLs. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace`, and `npm run tauri -- build --debug --no-bundle -- --locked` passed.
- **License blocker** `npm run check:licenses` still exits 1 on seven npm entries. From `src-tauri`, `cargo-deny --format json --locked check licenses` still exits 4 on 20 Rust entries. `cargo tree --manifest-path src-tauri/Cargo.toml --locked --target x86_64-pc-windows-msvc -i unicode-ident --depth 3` confirmed the rejected crate comes through the procedural macro dependencies used by Tauri. The Rust receipt is local in `tmp/cargo-deny-20261207-vision.jsonl`. The WBS prerequisites for live providers remain blocked. No new packages were installed.
- **Next task** Resolve the inherited dependency license decisions in `WBS-0.2`, then complete the secure credential storage and IPC skeleton in `WBS-0.5`. `WBS-2.1` is the next Phase 2 implementation task, after that prerequisite is complete.

## 2026-12-07 07:29 (+02:00) — [WBS-0.2] Reduce and verify the license exceptions

**Status** Replaced jsdom with `happy-dom@21.0.4` in the frontend test environment. This removes the `lru-cache` license rejection and lets the import tests use actual `File.arrayBuffer()` and `crypto.subtle` instead of mocks. The regular audits now reject six npm entries and 20 Rust entries. The exact remaining scope is in [Dependency license audit](./DEPENDENCY_LICENSES.md). The project audit configurations still use the existing policy.

- **Files changed** `package.json`, `package-lock.json`, `vitest.config.ts`, `tests/unit/App.test.tsx`, `tests/integration/visionMarkdown.test.ts`, and the associated `docs/` files.
- **Dependency audit** Verified Happy DOM 21.0.4 against the npm registry and resolved it in an isolated workspace copy. All eight added lock entries declare MIT or BSD-2-Clause. `npm ci --offline --cache tmp/npm-cache --no-audit --no-fund` passed from the project root.
- **Verification** `npm run lint`, `npm test` (38 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), `git diff --check`, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace`, and `npm run tauri -- build --debug --no-bundle -- --locked` passed. `node tmp/verify-phase1.mjs --native` passed the synthetic import, crop and mask smoke test against the rebuilt executable.
- **Strict gates** `npm run check:licenses` exits 1 for the six entries in the audit. From `src-tauri`, `cargo-deny --format json --locked check licenses` exits 4 for 20 Rust crates. The current Rust receipt is in `tmp/cargo-deny-20261207-dependency-audit.jsonl`. `cargo tree -i icu_properties` and `cargo tree -i target-lexicon` trace the findings to Tauri and Linux system dependency build scripts.
- **Isolated policy trial** `node tmp/license-dom-trial/scripts/check-licenses-proposal.mjs` passed for 318 lock entries. The trial that changed the approved `graceful-fs` version failed. From `src-tauri`, `cargo-deny --locked --config ../tmp/cargo-deny-scoped-proposal.toml check licenses` passed. The trial that changed the approved `unicode-ident` version failed. A separate workspace copy with the proposed Reqwest and Windows and Linux keyring dependencies also passed `cargo-deny --workspace --locked --config tmp/cargo-deny-scoped-proposal.toml check licenses` with that same scoped list. The new native packages were not added to the project.
- **Next task** Approval is pending for the exact entries in the audit. Finish `WBS-0.2` by applying only the approved exceptions and rerunning both project gates. Continue with `WBS-0.5` secure credential storage and IPC, then `WBS-2.1`.

## 2026-12-07 09:36 (+02:00) — [WBS-0.2 and WBS-0.5] Dependency notices and native provider connection

**Status** Applied the approved exceptions to six npm lockfile entries and 20 Rust crate versions. Added a repository notice and recorded the exact scope. The regular npm and Rust audit commands now pass. Started `WBS-0.5` with Tauri commands for saving, checking, and removing provider keys through Windows Credential Manager or Linux Secret Service, and a Reqwest probe for the provider's model-listing URL.

- **Files changed** `AGENTS.md`, `NOTICE`, `scripts/check-licenses.mjs`, `.gitignore`, `src-tauri/{Cargo.toml,Cargo.lock,deny.toml,build.rs,capabilities/default.json,src/lib.rs}`, `src-tauri/src/commands/`, `src-tauri/crates/machberet-backend/{Cargo.toml,src/lib.rs,src/provider.rs,tests/provider_probe.rs}`, and the associated `docs/` files.
- **License verification** `npm run check:licenses` passed for 318 npm entries. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed after including the new native dependencies. In an isolated npm lockfile copy, an unapproved version and an entry missing license data both failed the check.
- **Build and tests** `npm run lint`, `npm test` (38 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (five tests), `npm run tauri -- build --debug --no-bundle -- --locked`, and `git diff --check` passed. The Rust tests used wiremock to verify probe routes, authentication statuses, timeout, redirect handling and the HTTP credential restriction.
- **Windows smoke test** `node tmp/verify-phase1.mjs --native --provider` invoked the commands in the rebuilt app. The unauthenticated probe reached a loopback server. Windows Credential Manager stored and returned the presence of a unique test key, the server received it as the authorization header on request, and the test removed the key and verified its absence. Linux credential storage and mobile runtime behavior remain untested.
- **Next task** Finish the typed filesystem-export skeleton in `WBS-0.5`. Then implement `WBS-2.1` for cancellable model listing and transcription requests. Provider settings and UI integration follow under `WBS-2.5`.

## 2026-12-07 11:37 (+02:00) — [WBS-0.5] Native export command

**Status** Completed `WBS-0.5`. The main Tauri window can submit a typed export bundle with prepared files. The desktop folder picker selects the parent directory. Each export goes into its own named subfolder. The user chose **Replace only after confirmation**. The command checks the existing bundle against its manifest before offering replacement. It preserves unrelated folders and restores the old bundle if publishing fails. If another filesystem change prevents restoration, the error includes the backup location.

- **Files changed** `src/core/export/ExportWriter.ts`, `src/adapters/export/TauriExportWriter.ts`, `tests/unit/tauriExportWriter.test.ts`, `src-tauri/{Cargo.lock,build.rs,capabilities/default.json,src/lib.rs,src/commands/mod.rs,src/commands/fs_export.rs}`, `src-tauri/crates/machberet-backend/{Cargo.toml,src/lib.rs,src/export.rs,tests/export_bundle.rs}`, and the associated `docs/` files.
- **Dependency check** Verified `renamore` 0.3.2, `tempfile` 3.27.0, and `serde_json` 1.0.157 against the registry. Each is available under MIT or Apache-2.0. `npm run check:licenses` passed for 318 lockfile entries. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed.
- **Build and tests** `npm run lint`, `npm test` (39 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (10 tests), and `npm run tauri -- build --debug --no-bundle -- --locked` passed. Export tests exercise the real filesystem with simulated picker and confirmation responses. They cover exact bilingual file and asset bytes, cancellation, replacement, unsafe paths, changes after confirmation, and rollback.
- **Windows smoke tests** `node tmp/verify-phase1.mjs --native --export-command` reached the export command in the rebuilt Windows app and verified that an invalid path was rejected before opening a dialog. `node tmp/verify-phase1.mjs --native` passed the synthetic import, crop and mask regression. The native export dialogs have not been exercised interactively. Linux and mobile runtime behavior remain untested.
- **Next task** `WBS-2.1` for cancellable model listing and transcription requests. `WBS-3.2` reuses the writer when saving rendered Obsidian exports.

## 2026-12-07 12:10 (+02:00) — [WBS-2.1] Native provider HTTP proxy

**Status** Completed `WBS-2.1`. The Tauri bridge can list models and send one-page transcription requests for Ollama, llama.cpp, OpenRouter, and OpenAI-compatible endpoints. The transport keeps each provider's payload fields, applies configurable timeouts, and returns typed failure codes. An `AbortSignal` cancels the corresponding native request. Stored keys support bearer and custom API-key headers. The proxy retains the HTTPS requirement for credentials off loopback and rejects responses that echo the saved key. It requests complete JSON responses with an 8 MiB limit.

- **Files changed** `src/adapters/vision/rustHttpClient.ts`, `tests/unit/rustHttpClient.test.ts`, `src-tauri/{Cargo.toml,Cargo.lock,build.rs,capabilities/default.json,src/lib.rs,src/commands/llm_proxy.rs}`, `src-tauri/crates/machberet-backend/{src/provider.rs,tests/provider_proxy.rs}`, and the associated `docs/` files. The Tauri crate now uses the existing locked Tokio and Serde JSON versions directly. The lockfile gained no package versions.
- **Build and tests** `npm run lint`, `npm test` (44 tests), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser` (19 tests), `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (17 tests), `npm run tauri -- build --debug --no-bundle -- --locked`, and `git diff --check` passed. The Rust suites use real Reqwest and a local HTTP test server, and validate LAN URL construction and the HTTP credential policy.
- **License checks** `npm run check:licenses` passed for 318 locked npm packages. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed.
- **Windows smoke tests** `node tmp/verify-phase1.mjs --native --proxy` used the real TypeScript bridge and the rebuilt application to list models, send bilingual JSON with a saved custom key, and cancel while the server was sending its response. The server observed the connection close and the test removed its key. `node tmp/verify-phase1.mjs --native --provider` and `node tmp/verify-phase1.mjs --native` passed the native credential and Phase 1 regressions. The proxy tests used synthetic responses. External providers and Linux/mobile runtime behavior remain untested.
- **Next task** `WBS-2.3` for Ollama and llama.cpp adapters, including model capabilities and per-provider payloads. Provider settings and the transcription workflow follow in `WBS-2.5` and `WBS-2.6`.

## 2026-12-07 12:39 (+02:00) — [WBS-2.3] Ollama and llama.cpp vision adapters

**Status** Completed `WBS-2.3`. Both adapters implement `IVisionProvider` using the Rust proxy, bilingual prompt and image worker. Ollama discovers capability metadata through `/api/show` and uses its OpenAI-compatible chat route when native chat is unavailable. llama.cpp uses its model list and `/props`, with autoload disabled for capability requests. The adapters share OpenAI-compatible multimodal chat mapping and apply the 3200-pixel spread limit to oversized masked PNGs. No package dependencies were added.

- **Files changed** `src/adapters/vision/{OllamaProvider.ts,LlamaCppProvider.ts,openAiVisionChat.ts,visionProviderData.ts,rustHttpClient.ts}`, `src/adapters/image/encodeVisionImage.ts`, `src/workers/image.worker.ts`, `src-tauri/crates/machberet-backend/{src/provider.rs,tests/provider_proxy.rs}`, `tests/{unit/localVisionProviders.test.ts,integration/localVisionProviders.browser.ts}`, and the associated `docs/` files.
- **Build and tests** `npm run lint`, `npm test` (52 tests), `npm run build`, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (19 tests), `npm run tauri -- build --debug --no-bundle -- --locked`, and `git diff --check` passed. `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser -- --no-file-parallelism` passed (22 tests). The initial concurrent browser run timed out waiting for a page label in the existing repeated-import test. The serial run passed that test and the new adapter and image worker cases.
- **License checks** `npm run check:licenses` passed for 318 locked npm packages. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed.
- **Windows smoke tests** `node tmp/verify-phase1.mjs --native --local-adapters` exercised both production adapters through the rebuilt app and its packaged image worker against a loopback HTTP test server. It verified capability discovery, resized PNG dimensions, bilingual prompts and responses, token usage, and Ollama's compatible fallback. `node tmp/verify-phase1.mjs --native --live-ollama` transcribed the expected English and Hebrew text from a synthetic image using the already installed `qwen3.5:2b` on Ollama 0.40.21. Standalone `llama-server`, Linux, and mobile runtime behavior remain untested.
- **Next task** `WBS-2.4` for OpenRouter and OpenAI-compatible adapters. Reuse the shared chat mapping and give each provider its own capability and request options. Provider selection remains in `WBS-2.5`.

## 2026-12-07 15:27 (+02:00) — [WBS-2.4] OpenRouter and OpenAI-compatible vision providers

**Status** Completed `WBS-2.4`. Both adapters use the existing native proxy, bilingual prompt and image worker. OpenRouter reads the catalog and maps supported controls to `reasoning.effort`. The OpenAI-compatible adapter maps advertised or configured capabilities to `reasoning_effort` and accepts an explicit model capability manifest for ID-only catalogs. Each adapter omits unsupported temperature and reasoning controls. OpenRouter uses a native saved bearer key for transcription. No dependencies were added.

- **Files changed** `src/adapters/vision/{CloudVisionProvider,OpenRouterProvider,OpenAICompatProvider,openAiVisionChat,visionProviderData,OllamaProvider,LlamaCppProvider}.ts`, `tests/unit/cloudVisionProviders.test.ts`, `tests/integration/cloudVisionProviders.browser.ts`, and the WBS, workspace guide and logs under `docs/`.
- **Build and tests** `npm run lint`, `npx tsc --noEmit`, `npm test` (60 tests), `npm run build`, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (19 tests), `npm run tauri -- build --debug --no-bundle -- --locked`, and `git diff --check` passed. With native browser launch allowed, `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser -- --no-file-parallelism` passed (23 tests). The first sandboxed browser run could not start Edge.
- **License checks** `npm run check:licenses` passed for 318 locked npm packages. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed.
- **Windows smoke tests** `node tmp/verify-phase1.mjs --native --cloud-adapters` passed through production adapter code loaded in the rebuilt WebView2 app, the app's packaged image worker and native IPC. A loopback server checked both endpoint paths, bearer header injection, bilingual prompts, masked PNG dimensions, reasoning formats, temperature omission and HTTP 401/429 mapping. The test removed both synthetic keys from Credential Manager. `node tmp/verify-phase1.mjs --native --local-adapters` also passed the Ollama and llama.cpp regressions. Live cloud testing is pending.
- **Next task** `WBS-2.5` for the provider registry and settings. Connect all four adapters and supply an explicit capability manifest for selected models on ID-only compatible servers. The batch transcription workflow follows in `WBS-2.6`.

## 2026-12-07 16:13 (+02:00) — [WBS-2.5 to WBS-3.3] Settings, batch transcription, review, and exports

**Status** Completed Phase 2 and Phase 3. Provider settings cover all four adapters. They test the configured endpoint, persist one profile per provider type, and use native storage for API keys. The batch transcribes cropped pages in order, preserves prior-page context and drawing references, and keeps completed pages when a request fails or is cancelled. CodeMirror and the live preview handle Hebrew and English direction independently. Users can review the note or proceed directly to the export controls. Markdown supports relative image links and the optional Obsidian wikilink syntax. HTML embeds its drawing PNGs and styling.

- **Files changed** `src/App.tsx`, `src/main.tsx`, `src/index.css`, the provider settings and adapters under `src/components/settings/` and `src/adapters/vision/`, `src/core/vision/`, `src/core/session/batchStore.ts`, the review components under `src/components/review/`, the export adapters and contracts under `src/{adapters,core}/export/`, `src/core/types.ts`, the matching tests, and these project docs. The existing Rust export writer handles folder selection and confirmed replacement.
- **Build and tests** `npm test` (68 tests), `npm run lint`, `npm run tauri -- build --debug --no-bundle -- --locked` (includes `npm run build`), `git diff --check`, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (19 tests) passed. `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser -- --no-file-parallelism` passed (25 tests). The first run exceeded the old one-second waits in two PDF-import regressions. Both passed after allowing time for the real workers to start, with their original assertions intact. The final Vite build reports a large initial JavaScript chunk.
- **License checks** `npm run check:licenses` passed for 318 locked npm packages. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed. No dependencies were added.
- **Windows verification** `node tmp/verify-phase1.mjs --native --phase3 --native-picker` ran the rebuilt app using a loopback model server and two synthetic pages. It verified provider settings across reload, masked images, spread order, previous-page text, RTL/LTR editing, and live drawing preview. The real folder picker and native writer saved and verified both formats under `tmp/phase3-native-TCmx5b/`. An offline Edge check opened the actual HTML file and decoded its embedded drawing with zero HTTP requests. Live cloud and mobile runtime verification remain pending.
- **Live Ollama check** `node tmp/verify-phase1.mjs --native --phase3-live` selected `qwen3.5:2b` and reached transcription in the rebuilt app. It timed out waiting for review while the existing Ollama service was still processing a separate nine-billion-parameter model request. The existing workload was left running. The live bilingual result recorded in `WBS-2.3` was obtained before this busy-server check.
- **Next task** `WBS-4.1` for silent bilingual PDF rendering. Phase 4 also contains the scan appendix, per-page export mode, and desktop release verification.

## 2026-12-07 18:53 (+02:00) — [WBS-5.2, WBS-5.5 to WBS-5.8] OCR review and advanced-version proposals

**Status** Added the [OCR project comparison](../README.md#ocr-project-comparison) for Surya, HeOCR, PaddleOCR, and Qwen on Ollama. Recorded deferred work for comparing engines on the same pages, using trustworthy PDF text, testing curled-page correction, proposing editable drawing boxes with PaddleOCR, and evaluating specialized OCR and layout integrations. The comparison records the documented licenses, Machberet's Windows workflow evidence, and the limits of the available OCR results.

- **Files changed** `README.md`, `Master_Build_Plan_2026-12-02.md`, `docs/WBS.md`, `docs/PROGRESS_LOG.md`, and this log.
- **Verification** Opened the four upstream project and model links, checked relative Markdown links and heading anchors in the new documentation, and ran `git diff --check`. This entry records proposals. Accuracy comparisons require a same-page evaluation.
- **Next task** `WBS-4.1` for silent bilingual PDF rendering.

## 2026-12-08 — [WBS-4.1 to WBS-4.4] Bilingual PDFs, separate notes, and desktop packaging

**Status** Added silent PDF export with selectable text, inline drawings, and bundled Noto Sans Hebrew fonts. The optional verification appendix uses original or corrected scans compressed for approximately 150 DPI. Each scan has a link from the clean note and a return link. Separate-note mode keeps each page's draft and drawing assets together. An open notebook spread is one page in this mode. Markdown, HTML, and PDF export through the same folder picker and confirmed replacement workflow.

- **Renderer and licenses** A locked scratch audit of Typst 0.15.1 rejected 12 crate versions under the existing allowlist. The renderer uses React-pdf 4.9.2 in a dedicated worker. Its actual output preserved mixed Hebrew and English and niqqud in PDF.js extraction. `npm run check:licenses` passed for 369 locked packages. `cargo-deny --workspace --locked check licenses` passed with the existing Windows and Linux allowlists. The Linux build exposed a missing `crypto-rust` feature on the existing Secret Service credential-store dependency. Enabling the feature resolved the compile error and its added transitive dependencies passed the same audit.
- **Source and tests** Updated `src/{App.tsx,core/{types.ts,export,vision/transcriptionPipeline.ts},components/review,adapters/{export,image,workers},workers,assets/{fonts,licenses}}`, `src-tauri/{tauri.conf.json,tauri.linux.conf.json,Cargo.lock,crates/machberet-backend}`, `.github/workflows/ci.yml`, and the integration and unit tests. Updated the README, build plan, WBS, ontology, workspace guide, and licensing documentation.
- **Automated verification** `npm run lint`, `npm test` (68), `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm run test:browser -- --no-file-parallelism` (28), `npm run build`, and `git diff --check` passed. `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed on Windows (20 tests). The browser suite covers Hebrew, English, mixed text, niqqud, a landscape spread, multiple drawings, both note modes across all formats, the JPEG size bounds, and destinations for links in both directions.
- **Windows application** `node tmp/verify-phase1.mjs --native --phase3 --native-picker --phase4-pdf` passed with original scans. Running the same command with `--per-page` passed with corrected scans. The test used a loopback provider with synthetic responses and exercised the real Windows folder picker. Outputs are in `tmp/phase3-native-wi5f32/workflow-a-pdf/` and `tmp/phase3-native-aFAlJu/workflow-a-pdf-pages/`. `py -3.13 tmp/render-phase4-check.py` with those three PDF paths rendered all seven pages for visual inspection. Both verification links stayed on the clean page of the final combined sample. Images are under `tmp/phase4-rendered-pages/`.
- **Desktop packages** `npm run tauri -- build --debug --bundles nsis -- --locked` produced `src-tauri/target/debug/bundle/nsis/Machberet_0.1.0_x64-setup.exe`. From an isolated Ubuntu 24.04 build root in WSL, `npm run tauri -- build --debug --bundles deb -- --locked` produced `tmp/phase4-linux-artifacts/Machberet_0.1.0_amd64.deb`, and `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` passed all 21 Linux tests. `dpkg-deb --info` and `dpkg-deb --contents` confirmed the amd64 package metadata, executable, desktop entry, and license notices, including the MIT notice for Tauri's bundled GStreamer asset helper. Both builds reported Vite's chunk-size advisory. CI is configured to build and upload release bundles on Windows and Ubuntu. The local packaging checks used debug builds, and the Linux desktop UI and installer execution remain unverified.
- **Next task** `WBS-5.1` for evaluating automatic corner prefill.
