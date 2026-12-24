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

## 2026-12-08 — [WBS-5.5] Add a local OCR reference

- Added a short summary of VDF AI's October 2026 local OCR comparison and linked the original article in `README.md`. Opened the source, matched the model and workflow descriptions to the article, and ran `git diff --check`. OCR evaluation remains pending.
- **Next task** `WBS-5.1` for evaluating automatic corner prefill.

## 2026-12-16 — [WBS-5.1] Editable corner suggestions

- **Completed** Added **Auto-detect corners** to the crop editor for processors supporting detection. The user sets **Two-page spread** when needed. The worker suggests one outer boundary, the user can adjust it, and only **Apply crop** changes the saved crop. Detection failure or a missing outline keeps the current draft. The [workspace guide](./WORKSPACE.md#perspective-correction) records the acceptance heuristics.
- **Files changed** `src/core/image/IPageProcessor.ts`, `src/adapters/image/{HomographyProcessor,runImageWorker,detectPageBoundary}.ts`, `src/workers/image.worker.ts`, `src/components/workspace/CropWorkspace.tsx`, `package.json`, `package-lock.json`, `vite.config.ts`, `vitest.browser.config.ts`, `src-tauri/tauri.conf.json`, `src/assets/licenses/doc-scanner-MIT.txt`, `tests/unit/detectPageBoundary.test.ts`, `tests/integration/{homography.browser.ts,autoCorners.browser.tsx}`, and the ontology, workspace, dependency review, WBS and logs under `docs/`. Preserved the earlier local OCR reference and log entry.
- **Candidate review** Used `npm.cmd search "document scanner corners" --offline=false` and `npm.cmd view` with `version license time.modified dependencies` for jscanify, @techstark/opencv-js, scanic and @quannqit/doc-scanner. The [decision record](./DEPENDENCY_LICENSES.md#phase-5-corner-detection) separates package screening from the fixture tests. Installed with `npm.cmd install --save-exact @quannqit/doc-scanner@0.2.3 --ignore-scripts --no-audit --no-fund --offline=false`. The registry required network permission. `npm.cmd run check:licenses` passed for 370 locked packages. `Get-FileHash -Algorithm SHA256 node_modules/@quannqit/doc-scanner/LICENSE,dist/licenses/@quannqit/doc-scanner.txt,src/assets/licenses/doc-scanner-MIT.txt,src-tauri/target/debug/licenses/doc-scanner-MIT.txt` confirmed four identical notices.
- **Frontend** `npm.cmd test` passed 72 tests. `npm.cmd run lint`, `npx.cmd tsc --noEmit`, `npm.cmd run build` and `git diff --check` passed. With Edge launch allowed, `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; npm.cmd run test:browser -- --no-file-parallelism` passed all 32 tests across 11 files. Restricted launch returned `spawn EPERM`. Initial focused runs exposed two test issues, a blank bitmap created without a canvas context and an exact text assertion on part of an alert. Both were corrected. The first full run timed out after Vite reloaded an active test while discovering a PDF worker dependency. Prebundling the worker packages in the browser test config resolved this on the rerun.
- **Worker and editor** The real detector met the per-axis bounds at all four corners of the skewed EXIF-rotated bilingual page (under 5 source pixels) and the two-tone skewed spread (under 3). An 11-image batch covered the crop editor on 1280×800, 768×1024 and 390×844 viewports, a bilingual spread with a fold, editing, cancellation, saved geometry, blank-page fallback and URL cleanup. Worker tests checked borrowed bitmap ownership, termination, aborts and decoding failure. Unit tests checked bounded readback and cleanup on success and failure.
- **Windows** With `CARGO_HOME` and `RUSTUP_HOME` set to the absolute paths of `tmp/rust-toolchain/cargo` and `tmp/rust-toolchain/rustup` and the Cargo bin directory on PATH, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo check --manifest-path src-tauri/Cargo.toml --locked --workspace`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (20 tests), and `npm.cmd run tauri -- build --debug --no-bundle -- --locked` passed. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed with unused BSD-2-Clause and MPL-2.0 allowances. Existing Vite chunk-size and Tauri identifier warnings remain.
- **Windows WebView2** Ran the ignored local helper `node tmp/verify-corner-suggestions-native.mjs` against `src-tauri/target/debug/machberet.exe` with an isolated profile and the HTML file input. Numbered synthetic filenames corrected an initial ordering mistake in the test. Single-page and spread top corners matched expected horizontal positions within 4% of image width. Keyboard adjustment, preview, apply, reopen, spread retention and manual preview after a blank-image miss passed. `node tmp/verify-phase1.mjs --native` also passed duplicate JPEG/PDF import, manual crop, and drawing mask preview and save.
- **Limits and next task** These synthetic checks do not establish real-camera accuracy. Real notebooks, the Linux GUI, mobile devices and installers were not tested in this task. Next is `WBS-5.2` for optional drawing box proposals.

## 2026-12-16 — [WBS-5.2] Optional drawing box suggestions

- **Implementation** **Mark drawings** accepts a local PP-DocLayout-S ONNX file for the current app session. **Suggest drawing boxes** analyzes one corrected image in the image worker. It processes spread halves in sequence and restores the second half's horizontal offset. The geometry adapter retains picture and chart candidates with scores of at least 0.5, rounds and clamps edges, and prefers stronger overlapping candidates. Existing boxes take precedence. The user can edit each suggestion before saving. The worker releases the session, tensors, canvas and bitmap. Cancellation terminates the worker.
- **Comparison** Used `npm.cmd view onnxruntime-web version license dependencies time.modified --offline=false` and the Hugging Face model metadata, verified both pinned checkpoint hashes with `Get-FileHash`, and ran `node tmp/layout-eval-runtime/evaluate.mjs` plus `node tmp/layout-eval-runtime/evaluate.mjs --split`. These local commands use Edge-generated fixtures and single-threaded ONNX Runtime Web in Node for inference timings. At score 0.5 and drawing IoU 0.75, the compact model missed both drawings when it processed the spread as a single input. Processing each half separately recovered both. The compact model with the per-half strategy found all four annotated drawings across the spread, printed chart, and sketch, with IoU 0.804–0.901 and 95–201 ms inference per input. V4 found all four on full pages, with IoU 0.872–0.936 and 13.3–14.9 s inference per input. Neither run proposed a box on the text-only page or covered at least 10% of any annotated text line. The full and split results are in `tmp/layout-eval-models/results.json` and `tmp/layout-eval-models/results-split.json`. These are synthetic fixtures and local measurements.
- **Files** `src/{App.tsx,main.tsx,components/workspace/DrawingWorkspace.tsx,core/region/{IRegionDetector,drawingBoxes}.ts,adapters/region/{AutoLayoutDetector,detectLayout}.ts,workers/image.worker.ts,assets/licenses/ONNXRuntime-*.txt}`, `src-tauri/tauri.conf.json`, `vite.config.ts`, `vitest.browser.config.ts`, `package*.json`, and `tests/{fixtures/layoutPages.ts,integration/drawingSuggestions.browser.tsx,unit/{drawingBoxes,detectLayout}.test.ts}`. Updated ontology, WBS, progress, licensing and usage documentation. Earlier local edits were retained.
- **Dependencies and build** The isolated 18-package ONNX Runtime Web license check passed. Installed the pinned version with `npm.cmd install --save-exact onnxruntime-web@1.31.1 --ignore-scripts --no-audit --no-fund --offline=false`. `npm.cmd run check:licenses` passed 386 locked packages. The debug Tauri build ran `npm run build`, including `tsc --noEmit` and Vite. `dist` contains one 14,848,852-byte WASM binary and zero ONNX files. `Get-FileHash` verified each ONNX Runtime notice has the same SHA-256 across the sources, standalone build, and Tauri resources.
- **Windows Rust and Tauri** With `CARGO_HOME` and `RUSTUP_HOME` set to the absolute repo paths `tmp/rust-toolchain/cargo` and `tmp/rust-toolchain/rustup` and the Cargo bin directory on PATH, `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check`, `cargo check --manifest-path src-tauri/Cargo.toml --locked --workspace`, `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --workspace --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml --locked --workspace` (20 tests), and `npm.cmd run tauri -- build --debug --no-bundle -- --locked` passed. From `src-tauri`, `cargo-deny --workspace --locked check licenses` passed with the existing unused-allowance warnings. The Vite chunk-size and Tauri identifier warnings remain.
- **Packaged WebView2** `node tmp/verify-drawing-suggestions-native.mjs` verified two suggestions on the bilingual spread, keyboard resizing, mask preview and save, the edited box after reopening, model retention while changing pages, and manual preview after a text-only miss. `node tmp/verify-phase1.mjs --native` passed the JPEG/PDF import, manual crop, and drawing mask regression on the rebuilt executable. Both used an isolated local profile and synthetic inputs.
- **Frontend verification** `npm.cmd test` passed 75 tests. `npx.cmd tsc --noEmit`, `npm.cmd run lint` and `git diff --check` passed. With Edge launch allowed and the checkpoint at `tmp/layout-eval-models/small.onnx`, `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; $env:VITE_MACHBERET_LAYOUT_TEST_MODEL='/tmp/layout-eval-models/small.onnx'; npm.cmd run test:browser -- --no-file-parallelism` passed 35 tests across 12 files. The real-model tests verified bounding boxes, editable suggestions, overlap filtering, model reuse, cancellation and worker termination. The invalid-model test originally asserted visibility before image decode and then assumed the preview had kept the source dimensions. The final test waits for a valid decoded preview. Without the checkpoint environment variable, the two tests requiring model weights are skipped.
- **Limits and next task** The comparison covers synthetic pages. Real notebooks, drawings crossing the spine, Linux and mobile runtime behavior remain unevaluated. The next task is `WBS-5.3`, the Tauri Android target.

## 2026-12-16 — [WBS-5.9] Batch scanning and OCR workflow planning

- **User feedback** Automatic page cropping worked nearly perfectly on the user's scans. One scan with text and drawings produced a result with missing drawings. The scan and intermediate results are needed to determine where the drawing was lost.
- **Agreed workflow** Show automatic crop previews and let the user continue the batch without approving each page. Individual crop review and correction are optional. The plan also records a single larger local vision-language model mode and a separate layout-plus-OCR mode. Compare them on the same real pages and use the results to select model defaults.
- **Files updated** The master roadmap, `docs/WBS.md`, `docs/PROGRESS_LOG.md`, and this log. This entry records planned work.
- **Verification** `git diff --check` passed. `rg -n 'Next Planned Task|WBS-5\.9|per-image|Reported drawing miss|Single model|Separate layout and OCR models' Master_Build_Plan_2026-12-02.md docs/WBS.md docs/PROGRESS_LOG.md` confirmed the task, both OCR modes, and the new priority.
- **Next task** `WBS-5.9`. Start with automatic crop previews and the batch path that uses them. Use the affected scan when available to diagnose the drawing loss and begin the same-page comparison. `WBS-5.3` remains pending after this desktop workflow task.

## 2026-12-19 — WBS-5.9 notebook region diagnostic
- Tested sample_scans/20261216_142651.jpg with temporary scripts adapted from tmp/layout-eval-runtime/evaluate.mjs and System.Drawing resized inputs. From tmp/layout-eval-runtime, node sample.mjs returned one nearly full-frame PP-DocLayout-S candidate (0.759) and zero V4 candidates at 0.5. node crop.mjs --split (small model only) on rectangle x90 y100 width680 height1010 returned zero candidates. Neither isolated the triangle. Temporary scripts and images under tmp only.
- Next WBS-5.9 repeat on the actual app perspective correction and inspect suggested boxes before masking. Original loss remains unconfirmed.

## 2026-12-19 — WBS-5.9 offline region preview
- Updated ONTOLOGY, WORKSPACE, PROGRESS_LOG, IRegionDetector, AutoLayoutDetector, previewInk, image.worker, DrawingWorkspace, DrawingBoxCanvas and drawingSuggestions.browser tests. Canvas and bounded grid in existing worker. No dependencies added.
- npm.cmd test passed 75. npm.cmd run lint, npx.cmd tsc --noEmit, npm.cmd run build and git diff --check passed (chunk and line ending warnings). Sandbox Edge spawn EPERM resolved by approved launch. Fixed blank canvas test setup after initial failure.
- $env:VITE_INK_SAMPLES='1'; $env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; $env:VITE_MACHBERET_LAYOUT_TEST_MODEL='/tmp/layout-eval-models/small.onnx'; npm.cmd run test:browser -- tests/integration/drawingSuggestions.browser.tsx --silent=false --reporter=verbose
- 6 passed including 390x844, 768x1024, 1280x800 and bounds on 12 local inputs. Adjusting contrast and minimum cluster size reduced the corrected notebook from 100 displayed regions to 56. Triangle still fragmented. Screenshot 2026-08-20 yielded zero. No accuracy score, physical mobile, native packaging or Linux verification.
- Next WBS-5.9 label the triangle and adjacent writing, then test grouping before enabling any automation.

## 2026-12-19 — WBS-5.9 reversible ink groups
- Updated ONTOLOGY, WORKSPACE, PROGRESS_LOG, IRegionDetector, groupInk, AutoLayoutDetector, previewInk, DrawingWorkspace, groupInk.test and drawingSuggestions.browser. Reused existing connected components instead of adding OpenCV. Contrast cutoff 30 recovered faint fragments. Bounded per-leaf graph links overlaps, containment and aligned fragments. Estimates only.
- npm.cmd test -- tests/unit/groupInk.test.ts passed 4. npm.cmd test passed 79. npm.cmd run lint and npm.cmd run build passed with Vite chunk-size warning. git diff --check passed (line ending warnings).
- $env:VITE_INK_SAMPLES='1'; $env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; $env:VITE_MACHBERET_LAYOUT_TEST_MODEL='/tmp/layout-eval-models/small.onnx'; npm.cmd run test:browser -- tests/integration/drawingSuggestions.browser.tsx --silent=false --reporter=verbose
- 6 passed including 12 local samples and responsive Edge views. Corrected JPG 794x1103 had 69 fragments and 56 groups. Triangle group x427 y83 w235 h220 meets calibration check. Partial overlap near top remains. No independent accuracy, native mobile or Linux claims.
- Next WBS-5.9 evaluate label coverage and partial overlaps against annotated pages before masking.

## 2026-12-19 — WBS-5.9 cross-agent handoff
- Created docs/HANDOFF_2026-12-19.md and linked it from docs/PROGRESS_LOG.md and docs/WBS.md. Preserved the working tree and local scans.
- Documentation checks only. git status --short confirmed uncommitted files. git diff --check -- docs passed. Test-Path confirmed handoff, JPG and local checkpoint. Earlier test results above were not rerun.
- Next WBS-5.9 compare grouped and fragment views of 20261216_142651.jpg with the user. Visual review pending.

## 2026-12-20 — WBS-5.9 grouped vs fragment visual comparison
- Reproduced the handoff flow headlessly in Edge against the Vite dev server with scratch script tmp/verify-region-preview.mjs: import sample_scans/20261216_142651.jpg, Auto-detect corners, Apply crop (single page), Preview regions, Show fragments. Captured tmp/ink-review/{groups,fragments}-{full,top}.png plus regions-{groups,fragments}.json. No app code changed.
- Result matches the 2026-12-19 run: corrected page 794x1103, 69 fragments (8 drawing, 29 uncertain, 32 writing), 56 groups. Triangle group x427 y83 w235 h220 meets the calibration check again; in fragments the square splits along its diagonal into two drawing fragments, so grouping fixes that case. Top heading labels stay separate blue writing regions.
- Observed grouping errors. (1) Over-merge: the two adjacent middle sketches become one drawing envelope x55 y503 w621 h242 that also covers writing x331 y682 and two uncertain fragments between the sketches. (2) Writing absorbed into a drawing envelope: the lower-left cluster is grouped as drawing x62 y813 w207 h173 although its paragraph fragments are uncertain/writing, so masking it would drop that paragraph from transcription. (3) The known top overlap remains: writing x552 y76 w103 h62 crosses the triangle envelope top edge y83. (4) Right-margin spiral shadows stay orange/uncertain and are not offered as drawings.
- Next WBS-5.9 pick the most important error with the user, record the chosen case, and add a regression test before tuning groupInk.

## 2026-12-20 — WBS-5.9 paragraph envelope fix (user pick #2)
- User chose the lower-left paragraph absorbed into a drawing envelope as the most important error. Minimal fix in src/core/region/groupInk.ts: adjacent fragment links now require two drawing strokes, so uncertain or writing fragments beside a sketch keep their own labels; containment still joins labels into drawings (duplicate, contains, nested pass). No dependencies added; ONTOLOGY wording already matched.
- Added regression test tests/unit/groupInk.test.ts (real 794x1103 geometry: paragraph fragments x62..269 y813..986 stay outside the sketch envelope x145 y896 w124 h90 while the triangle keeps x427 y83 w235 h220 with its vertex label) and the browser assertion in tests/integration/drawingSuggestions.browser.tsx for the same scan. Verified the new unit test fails against the old guard (1 failed | 4 passed, envelope [62,813,207,173]) and passes after the fix.
- npm.cmd test passed 23 files / 85 tests. npm.cmd run lint passed. npm.cmd run build passed (known chunk-size warning). $env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'; $env:VITE_INK_SAMPLES='1'; $env:VITE_MACHBERET_LAYOUT_TEST_MODEL='/tmp/layout-eval-models/small.onnx'; npm.cmd run test:browser -- tests/integration/drawingSuggestions.browser.tsx --silent=false --reporter=verbose passed 6/6; notebook groups 56 -> 61 with triangle d x427 y83 w235 h220 unchanged. git diff --check passed (line ending warnings).
- Re-ran tmp/verify-region-preview.mjs: the grouped view now shows small orange/blue paragraph labels and a green box only around the bottom sketch. Error #1 (621px middle envelope across two sketches and a caption) and error #3 (triangle-top writing overlap) remain open by design.
- Next WBS-5.9 error #1 per the recommended order #2 -> #1 -> #3, or re-discuss priority with the user.

## 2026-12-20 — WBS-5.9 over-merged middle envelope fix (user pick #1)
- User approved proceeding with error #1. Minimal fix in src/core/region/groupInk.ts: the existing fragment envelope guard now also skips links whose combined outline would span more than 70 percent of the leaf width, so the side-by-side screen and television sketches keep separate envelopes instead of one 621px envelope whose lower edge covered a caption. Containment links are unaffected. No dependencies added.
- Added regression test tests/unit/groupInk.test.ts (real 794x1103 geometry: screen x55 y510 w379 h159 and television x448 y503 w228 h242 stay separate; caption writing x331 y682 w69 h21 stays outside both; the television envelope still contains its uncertain inner fragments). Extended the browser assertions for the same scan. Verified the new test fails without the cap (1 failed | 5 passed, envelope [55,503,621,242]) and passes after the fix. Fixed a test-only bug found on the way: envelope list comparisons must sort numerically, not by default string sort.
- npm.cmd test passed 23 files / 86 tests. npm.cmd run lint passed. npm.cmd run build passed (known chunk-size warning). Browser suite with the handoff environment passed 6/6; notebook groups 61 -> 64 with triangle d x427 y83 w235 h220 unchanged. git diff --check passed (line ending warnings).
- Re-ran tmp/verify-region-preview.mjs: the grouped view now shows two separate green envelopes for the middle sketches, the caption as a blue writing box and the corner fragment as orange. Error #3 (writing x552 y76 w103 h62 crossing the triangle envelope top edge) remains open.
- Next WBS-5.9 error #3 or stop for user review of the fixed preview in the app.

## 2026-12-20 — WBS-5.9 triangle-top overlap accepted (user pick #3)
- User examined the reproduced views and judged the wavy line above the square (writing x552 y76 w103 h62 crossing the triangle envelope top edge y83) to be writing, not part of the figure. The overlap is accepted with no app code change: masks come from the drawing envelope and the writing label stays separately clickable.
- Recorded the accepted case as guard tests only: tests/unit/groupInk.test.ts asserts the partially overlapping writing is never absorbed into the triangle drawing group, and tests/integration/drawingSuggestions.browser.tsx asserts the writing label remains separate on the real scan. No production code changed in this step.
- npm.cmd test passed 23 files / 87 tests. npm.cmd run lint passed. npm.cmd run build passed (known chunk-size warning). Browser suite passed 6/6. git diff --check passed (line ending warnings).
- All three recorded grouped-view errors are now resolved: #2 and #1 fixed in groupInk with regression tests, #3 accepted with guard tests. The WBS-5.9 region-preview diagnostic work is complete pending user review in the app.
- Next WBS-5.9 batch preview-first flow: automatic crops by default with readable previews and zero per-image confirmations, then the two local OCR modes comparison on this page.

## 2026-12-21 — WBS-5.9 content-derived BiDi direction + column-aware prompts + box-mode types
* **Agent / Tool:** Kilo (code agent, GLM)
* **Status:** Completed (direction + prompt phases). Box-detection wiring remains open.
* **Summary of Changes:**
  * New `src/core/bidi/blockDirection.ts`: `detectBlockDirection(text)` returns `rtl` for pure Hebrew (U+0590–U+05FF), `ltr` for pure Latin, `auto` for mixed or neutral text. Fixes the reported case of English transcriptions rendering right-to-left.
  * `bilingualMarkdown.ts`: the blanket `dir="auto"` core rule is replaced by `block_direction`, which walks each block's inline tokens (open tokens carry no text in the core stream) and sets the derived direction per block.
  * `mountMarkdownEditor.ts`: CodeMirror line decorations now derive per-line direction from line text instead of the fixed `dir="auto"` decoration; viewport scoping preserved.
  * `PromptBuilder.ts`: added a column-aware transcription instruction (column-by-column order, Hebrew right-first / English left-first, blank line between columns) targeting the reported multi-column newspaper miss. Deliberately did NOT add `[HE]/[EN]/[MIX]` output tags — they would leak into exported `.md`; direction is derived from the transcribed text itself.
  * `src/core/types.ts`: added `BoxDetectionMode = 'opencv' | 'vlm' | 'layout'`, optional `ModelCapabilities.supportsBoxProposal`, and optional `ProviderConfig.boxDetectionMode`. Type-level groundwork only; pipeline branching, the OpenCV worker adapter, VLM box parsing, and the settings selector are not implemented yet.
  * `docs/ONTOLOGY.md` BiDi rule updated to the content-derived per-block/per-line rule.
  * `noteExport.test.ts` assertions updated from "all blocks dir=auto" to per-element expectations (Hebrew h1/li/td → rtl, mixed p/table → auto, English p → ltr). New `tests/unit/blockDirection.test.ts` covers Hebrew, niqqud, English, mixed, numeric/punctuation, and empty inputs.
* **Files Touched:** `src/core/bidi/blockDirection.ts`, `src/adapters/export/bilingualMarkdown.ts`, `src/adapters/export/mountMarkdownEditor.ts`, `src/adapters/vision/PromptBuilder.ts`, `src/core/types.ts`, `docs/ONTOLOGY.md`, `tests/unit/blockDirection.test.ts`, `tests/integration/noteExport.test.ts`, `docs/PROGRESS_LOG.md`.
* **Verification Run:**
  * `npx tsc --noEmit` → Pass.
  * `npm run lint` → Pass.
  * `npm test` → Pass, 24 files / 91 tests.
  * `npm run test:browser` (Edge channel, `--no-file-parallelism`) → Pass, 12 files / 35 passed + 3 skipped. One earlier failure was my 0-indexed `doc.line(i)` loop (CodeMirror lines are 1-based) — fixed before the passing runs.
  * `npm run build` → Pass (pre-existing >500 kB chunk warning only).
* **Decisions / Notes / Open Issues:**
  * `opencv-js` on npm is unpublished (E404, user-verified). The screened candidate is `@techstark/opencv-js` 5.0.0-release.1 (Apache-2.0, already listed in DEPENDENCY_LICENSES.md Phase 5 corner detection). Its WASM must stay inside the image worker with `try/finally mat.delete()` per AGENTS.md §3.3.
  * Code blocks keep `pre { direction: ltr; }` in the HTML exporter and preview CSS on purpose — code is LTR regardless of note language.
  * Open: wire `boxDetectionMode` through `transcriptionPipeline` with capability fallback, add `OpenCVBoxDetector` worker adapter, VLM grounding parse in `OllamaProvider`, and the settings selector; verify the user's WebP newspaper case against the new column instruction.
* **Resume From:** `WBS-5.9` — remaining box-detection-mode wiring above, then batch preview-first flow.

## 2026-12-22 — Optional local ONNX OCR provider (`local_onnx`)
* **Agent / Tool:** Kilo (code agent, GLM)
* **Status:** Completed — implementation, tests, and docs. Existing providers and the native gateway path are unchanged.
* **Summary of Changes:**
  * New `src/adapters/vision/OnnxVisionProvider.ts` implementing `IVisionProvider` for `ProviderKind 'local_onnx'`. Model weights are user-supplied BYOK bytes held in session memory with an optional CTC vocabulary. `listModels` advertises the loaded model (`supportsVision: true`, thinking/temperature/box-proposal `false`); `transcribePage` sends the masked PNG to the OCR worker.
  * New `src/adapters/vision/runOcrWorker.ts` and `src/workers/ocr.worker.ts`: decodes the PNG with `createImageBitmap`, normalizes RGB into `[1, 3, inputSize, inputSize]`, runs the first ONNX Runtime Web tensor, and greedy-CTC-decodes rank-2/rank-3 logits with the optional vocabulary. `InferenceSession.release()` and `Tensor.dispose()` run in `finally` blocks; WASM uses one thread.
  * `src/core/types.ts`: `'local_onnx'` added to `ProviderKind`; new `OnnxModelConfig`. `IProviderRegistry.ts`: `providerNames.local_onnx` and optional `registerOnnxModel?` (keeps existing mocks backward compatible). `ProviderRegistry.ts`: session model-byte map, `connect` returns `OnnxVisionProvider`, ONNX key methods resolve without native calls, and ONNX base URLs bypass HTTP URL validation.
  * `ProviderSettingsModal.tsx`: for `local_onnx` shows ONNX model/vocab file pickers, input size, and **Load model**; swaps **Endpoint** for **Model name** (text input, not `type="url"`), hides API key controls, and registers the chosen file bytes through the registry.
  * Bug caught before tests: the worker transfer list originally detached the provider's stored model bytes on the first page; `transcribePage` now slices model and page bytes so batches stay reusable.
* **Files Touched:** `src/adapters/vision/OnnxVisionProvider.ts` (new), `src/adapters/vision/runOcrWorker.ts` (new), `src/workers/ocr.worker.ts` (new), `src/adapters/vision/ProviderRegistry.ts`, `src/core/vision/IProviderRegistry.ts`, `src/core/types.ts`, `src/components/settings/ProviderSettingsModal.tsx`, `tests/unit/onnxVisionProvider.test.ts` (new), `tests/integration/onnxVisionProvider.browser.ts` (new), `tests/unit/ProviderSettingsModal.test.tsx`, `docs/ONTOLOGY.md`, `docs/WBS.md`, `docs/WORKSPACE.md`, `docs/DEPENDENCY_LICENSES.md`, `docs/PROGRESS_LOG.md`.
* **Verification Run:**
  * `npx tsc --noEmit` → Pass.
  * `npm run lint` → Pass.
  * `npm test` → Pass, 25 files / 97 tests.
  * `npm run test:browser -- --no-file-parallelism` (Edge channel) → Pass, 13 files / 36 passed + 4 skipped (real-model ONNX test skips without `VITE_MACHBERET_ONNX_OCR_TEST_MODEL`; the real worker + ONNX Runtime rejection test runs).
  * `npm run build` → Pass (pre-existing >500 kB chunk warning only).
* **Decisions / Notes / Open Issues:**
  * `onnxruntime-web` 1.31.1 is MIT (user re-confirmed with `npm view`); reused without new dependencies.
  * The worker is created per page and reloads the model on each call — correct but not optimized; a persistent cached session per model is the next refinement for multi-page batches or large checkpoints.
  * The worker currently assumes CTC-style rank-2/rank-3 logits; encoder-decoder heOCR checkpoints would need an additional decoder path.
  * Model bytes are session-scoped only and are not persisted; users re-select the file after restarting the app.
* **Resume From:** `WBS-5.9` — verify with a real heOCR checkpoint if available, then continue the remaining box-detection-mode wiring and batch preview-first flow.

## 2026-12-23 — LINE-READER mode for the local ONNX OCR provider
* **Agent / Tool:** Kilo (code agent, GLM)
* **Status:** Completed — implementation, tests and docs. Existing gateway providers unchanged.
* **Summary of Changes:**
  * New `src/core/ocr/ctcDecoding.ts`: `parseCharset(text)` reads one-character-per-line files (like Rivok `charset_v2f.txt`) and JSON string arrays; `decodeCtcLogits(logits, timeSteps, numClasses, charset)` performs greedy CTC decoding with class 0 = blank, 1..N = charset order, N+1 = space. Output stays in logical Unicode order (Hebrew is not reversed).
  * New `src/core/ocr/lineBands.ts`: `findTextLineBands(gray, width, height)` uses Otsu thresholding plus ink row projection (merging small gaps, dropping tiny bands) to return line bands with ink extents and gaps.
  * Rewrote `src/workers/ocr.worker.ts`: new `lineMode` request flag. Line mode builds the page grayscale map, finds line bands, crops each line with padding, resizes to the configured height keeping aspect ratio, pads right with white to a multiple of 16, writes BGR planes normalized as `(x/255 - mean)/std`, runs the first output tensor per line, and joins decoded lines (blank line across large paragraph gaps). Non-line mode runs the whole page as one crop. `InferenceSession.release()`, `Tensor.dispose()`, canvas and ImageBitmap cleanup stay in `finally` blocks.
  * `OnnxVisionProvider.ts`: default config now height 48 + `lineMode: true`; sends `lineMode` and serializes `vocab` as a JSON array for the worker.
  * `ProviderSettingsModal.tsx`: label changed to **Input height** (default 48), added **Read page line by line** checkbox (default checked), and character-list files are parsed through `parseCharset` (validation for empty lists).
  * `src/core/types.ts`: `OnnxModelConfig.lineMode?` added.
  * Docs updated: `WORKSPACE.md`, `ONTOLOGY.md`, `WBS.md`, `PROGRESS_LOG.md`, `WORK_LOG.md`.
* **Files Touched:** `src/core/ocr/ctcDecoding.ts` (new), `src/core/ocr/lineBands.ts` (new), `src/workers/ocr.worker.ts`, `src/adapters/vision/OnnxVisionProvider.ts`, `src/core/types.ts`, `src/components/settings/ProviderSettingsModal.tsx`, `tests/unit/ctcDecoding.test.ts` (new), `tests/unit/lineBands.test.ts` (new), `tests/unit/onnxVisionProvider.test.ts`, `tests/unit/ProviderSettingsModal.test.tsx`, `tests/integration/onnxVisionProvider.browser.ts`, `docs/WORKSPACE.md`, `docs/ONTOLOGY.md`, `docs/WBS.md`, `docs/PROGRESS_LOG.md`.
* **Verification Run:**
  * `npx tsc --noEmit` → Pass.
  * `npm run lint` → Pass.
  * `npm test` → Pass, 27 files / 103 tests.
  * `npx vitest run --config vitest.browser.config.ts tests/integration/onnxVisionProvider.browser.ts` with the user's downloaded `server-svtrv2/ctc.int8.onnx` + `charset_v2f.txt` served over a temporary local CORS server → 2 passed (real model loaded, line detection, 48 px crop inference and CTC decode succeeded).
  * `npm run test:browser -- --no-file-parallelism` → Pass, 13 files / 36 passed + 4 skipped (real-model ONNX test skips without `VITE_MACHBERET_ONNX_OCR_TEST_MODEL`).
  * `npm run build` → Pass (pre-existing >500 kB chunk warning only).
* **Decisions / Notes / Open Issues:**
  * Line segmentation is row-projection based; multi-column pages are read top-to-bottom per row band rather than column-aware yet, and heavy graphics can merge bands. `line-det/det.onnx` from the same repo could replace it later.
  * The enc/decoder NRTR head of `server-svtrv2` is not implemented (CTC only, which the model card lists as the single-pass option).
  * Worker still created per page and reloads the model each call; caching the session is the next performance refinement.
  * `rec_v6.onnx` is the repo's word-level `server-v6/rec.onnx`; it shares the charset and will run through the same path, but a line crop is out of its training regime (max 25 chars) — use `server-svtrv2/ctc.int8.onnx` for lines.
* **Resume From:** `WBS-5.9` — verify OCR quality on real Hebrew/English pages with the Rivok model, then continue box-detection-mode wiring and batch preview-first flow.

## 2026-12-23 — Line segmentation rewrite, reading order & handwriting model family

* **Agent / Tool:** Kilo (code agent)
* **Status:** Completed — implementation, tests, docs. Real-weight HeOCR evaluation remains optional/open.
* **Summary of Changes:**
  * Rewrote `src/core/ocr/lineBands.ts` (same `LineBand` API): local-mean adaptive ink mask (integral image, radius ≥ 8 so synthetic solid-rect fixtures keep exact pixel bboxes), bilinear block-median background + detrended-autocorrelation-gated horizontal/vertical grid detection (thin bridged spans with ±1 dilation; strip-based drifting-column detection for photographed grids), connected-component noise/border/giant filtering, ±10° skew estimation (1° coarse + 0.1° refine, snapped to 0 under 0.2°), deskewed row projection with gap merging, horizontal-gap splitting using global median line height, and tiny/tall-sparse drawing-band rejection.
  * Added `src/core/ocr/readingOrder.ts`: `detectReadingDirection` and `orderOcrLines` cluster x-overlapping segments into columns, order columns RTL-first for Hebrew / LTR-first for Latin, treat wide lines as full-width separators, keep top-to-bottom in each column, and insert blank lines across large paragraph gaps.
  * Added `heocr_handwriting` model family: `OnnxModelFamily` and `OnnxModelConfig.modelFamily?` in `src/core/types.ts`; settings **Model family** selector (auto-sets input height 64 / 48) and registration in `ProviderSettingsModal.tsx`; provider forwards `modelFamily`. Worker uses grayscale ink-on-white `1 - gray/255`, input `[1,1,height,width]`, width rounded up to a multiple of 4 clamped 4..2048, `pixels` input when present, greedy CTC against alphabet JSON (class 0 blank, 1..N alphabet), and `src/core/ocr/visualOrder.ts` approximate visual→logical conversion for Hebrew (run reversal + RTL cluster reversal). `parseCharset` also accepts JSON objects with `alphabet`/`characters`/`chars`/`vocab` arrays.
  * `src/workers/ocr.worker.ts`: recognizes all line segments, then returns `orderOcrLines(recognized, width)` instead of joining raw bands.
  * `eslint.config.js`: ignore `.kilo` worktree directories (local Agent Manager worktrees made typescript-eslint report multiple TSConfig roots).
* **Files Touched:** `src/core/ocr/lineBands.ts`, `src/core/ocr/readingOrder.ts` (new), `src/core/ocr/visualOrder.ts` (new), `src/core/ocr/ctcDecoding.ts`, `src/workers/ocr.worker.ts`, `src/adapters/vision/OnnxVisionProvider.ts`, `src/core/types.ts`, `src/components/settings/ProviderSettingsModal.tsx`, `tests/unit/lineBands.test.ts`, `tests/unit/readingOrder.test.ts` (new), `tests/unit/onnxVisionProvider.test.ts`, `tests/unit/ProviderSettingsModal.test.tsx`, `eslint.config.js`, `docs/ONTOLOGY.md`, `docs/WORKSPACE.md`, `docs/WBS.md`, `docs/PROGRESS_LOG.md`, `docs/WORK_LOG.md`.
* **Verification Run:**
  * `npx tsc --noEmit` → Pass.
  * `npm.cmd test` → Pass, 28 files / 117 tests.
  * `npm.cmd run lint` → Pass.
  * `npm.cmd run build` → Pass (pre-existing >500 kB chunk warning only).
  * `npm.cmd run test:browser -- --no-file-parallelism` (default Chromium) → Pass, 13 files / 36 passed + 4 skipped (real-model tests skip without env). Edge channel (`MACHBERET_TEST_BROWSER_CHANNEL=msedge`) failed `batchReview.browser.tsx` waiting for auto-crop to finish; the same test passes alone and in the full suite under default Chromium, so this looks like an Edge-channel timing/environment issue unrelated to OCR.
  * `node tmp/diag-onnx.mjs` (scratch; raw JPG/WebP) → line count/order diagnostic ran: handwritten notebook now yields 23 bands (was 37 fragmented outputs) with the real Rivok model loading and decoding; raw grid-notebook photo still has border/drawing artifacts; newspaper WebP now splits row segments and orders columns. HeOCR path was not exercised with real weights because the HeOCR checkpoint/alphabet are not present locally.
* **Decisions / Notes / Open Issues:**
  * No new dependencies added; heuristic grid/floor detection lives in pure TypeScript inside the existing worker.
  * Production OCR receives the masked corrected page, so raw-photo border artifacts are not expected there; rectified-page regression should be checked if a fixture is added.
  * HeOCR visual→logical conversion is approximate (common Hebrew/Latin/digit runs); real-weight accuracy and optional priors/beam search remain for WBS-5.5.
* **Resume From:** `WBS-5.9` — evaluate `heocr_handwriting` with real HeOCR weights + alphabet, then continue batch preview-first flow and local OCR mode comparison.

## 2026-12-24 — Windows x64 rebuild

- Rebuilt commit `141fb7f` using `npm.cmd ci --offline --cache tmp/npm-cache --no-audit --no-fund` and `npm.cmd run tauri -- build --debug --bundles nsis -- --locked`. Used the workspace Rust toolchain and cached dependencies. TypeScript, Vite, Cargo, and NSIS completed. Vite reported its chunk-size advisory.
- Outputs are `src-tauri/target/debug/machberet.exe` and `src-tauri/target/debug/bundle/nsis/Machberet_0.1.0_x64-setup.exe`. Started the executable with a temporary WebView2 profile and verified the Machberet window title. Installer execution and feature flows were outside this startup check.
- Files updated were `docs/PROGRESS_LOG.md` and `docs/WORK_LOG.md`. Resume from `WBS-5.9`.
