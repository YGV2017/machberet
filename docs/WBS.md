# Work Breakdown Structure (WBS) — Machberet

> **Source Plan:** [Master_Build_Plan_2026-12-02.md](../Master_Build_Plan_2026-12-02.md)  
> **Ontology:** [ONTOLOGY.md](./ONTOLOGY.md)  
> **Rules:** [AGENTS.md](../AGENTS.md)  
> **Testing Mandate:** Every first-party task includes automated unit tests; tasks touching external libraries (`pdfjs-dist`, perspective warp, `markdown-it`, React-pdf, `pdf-lib`, Rust `reqwest`) must include automated **integration tests using the real external library** (no standalone user tests for library internals).

---

## Phase 0: Core Scaffolding, Contracts & Test Harness

### `WBS-0.1` — Initialize Tauri 2.0 + React 19 + TypeScript + Tailwind v4 Workspace
* **Scope:** Scaffold `machberet` with latest stable Tauri 2.x, Rust, React 19+, TypeScript 5.x (`"strict": true`, `"noUncheckedIndexedAccess": true`), Vite 6+, and Tailwind CSS v4. Verify every dependency's SPDX license (`MIT`/`Apache-2.0`/`BSD`/`ISC`).
* **Targets:** `package.json`, `tsconfig.json`, `vite.config.ts`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/`.
* **Depends on:** None
* **Verification:** `tsc --noEmit`, `vite build`, `cargo check` pass cleanly.

### `WBS-0.2` — Configure Automated Test Harnesses & License/Lint CI Gates
* **Scope:** Set up `Vitest` + React Testing Library (`tests/unit/`, `tests/integration/`), Rust `cargo test` + mock HTTP test crate (e.g., `wiremock` / `mockito` — verify permissive license), golden `tests/fixtures/` directory, `cargo-deny` / npm license check, ESLint, and `cargo clippy --all-targets -- -D warnings`.
* **Targets:** `vitest.config.ts`, `tests/`, `deny.toml`, `.github/workflows/ci.yml`.
* **Depends on:** `WBS-0.1`
* **Verification:** Sample unit test, sample integration test, `cargo test`, `cargo clippy`, and license check pass.

### `WBS-0.3` — Define Core Domain Types & Wrapper Interfaces
* **Scope:** Implement pure domain models and interfaces matching `docs/ONTOLOGY.md` (`BatchSession`, `PageItem`, `PageQuad`, `DrawingBox`, `DrawingAsset`, `MaskedPage`, `VisionProvider`, `ModelCapabilities`, `IPageProcessor`, `IRegionDetector`, `IVisionProvider`, `IPdfIngestor`, `IExporter`, `IPdfRenderer`).
* **Targets:** `src/core/types.ts`, `src/core/image/IPageProcessor.ts`, `src/core/region/IRegionDetector.ts`, `src/core/vision/IVisionProvider.ts`, `src/core/ingest/IPdfIngestor.ts`, `src/core/export/IExporter.ts`.
* **Depends on:** `WBS-0.2`
* **Tests:** Unit tests validating type guards, state transition helpers, and schema invariants.

### `WBS-0.4` — Implement `BatchSession` State Store
* **Scope:** Build reactive session store managing `PageItem[]` ordering, `BatchExportMode`, `skipReview` flag, per-page `PageQuad` / `DrawingBox[]` updates, and explicit buffer/ObjectURL disposal hooks.
* **Targets:** `src/core/session/batchStore.ts` (using `zustand` or React 19 store — check latest version).
* **Depends on:** `WBS-0.3`
* **Tests:** Unit tests for add/reorder/remove pages, mode toggling, state transitions, and cleanup callbacks.

### `WBS-0.5` — Implement Rust Secret Storage & `llm_proxy` Command Skeleton
* **Scope:** Set up OS secure key storage (Stronghold / OS keyring crate — verify Apache-2.0/MIT + Android compatibility) and typed Tauri IPC skeleton for `llm_proxy.rs` and `fs_export.rs` with `#[cfg(desktop)]`/`#[cfg(mobile)]` safety.
* **Targets:** `src-tauri/src/commands/llm_proxy.rs`, `src-tauri/src/commands/secrets.rs`, `src-tauri/src/commands/fs_export.rs`, `src-tauri/src/lib.rs`, `src-tauri/crates/machberet-backend/src/export.rs`, `src/core/export/ExportWriter.ts`, `src/adapters/export/TauriExportWriter.ts`.
* **Depends on:** `WBS-0.2`
* **Tests:** Rust unit tests for typed errors and restoring an export after a failed replacement. Integration tests exercise the proxy against a local test HTTP server and the export writer on disk. TypeScript tests cover serialization and cancellation.

---

## Phase 1: Ingestion, Manual 4-Point Warp & Drawing Box Masking

### `WBS-1.1` — Implement EXIF-Safe Image Loader & Memory Lifecycle Helper
* **Scope:** Load JPEG/PNG/WebP `SourceInput`, extract EXIF capture date & normalize orientation (`createImageBitmap` / verified OSS EXIF lib), produce capped display previews, and guarantee `URL.revokeObjectURL` cleanup.
* **Targets:** `src/adapters/ingest/ImageLoader.ts`, `src/core/ingest/memoryManager.ts`.
* **Depends on:** `WBS-0.4`
* **Tests:** Unit tests for memory cleanup tracking; integration tests with real rotated EXIF JPEG fixtures verifying normalized dimensions/timestamp extraction.

### `WBS-1.2` — Implement `PdfJsIngestor` in Web Worker
* **Scope:** Use `pdfjs-dist` (`Apache-2.0`) and its parser and renderer workers to implement `IPdfIngestor`. Yield each bounded, encoded PDF page before rendering the next.
* **Targets:** `src/adapters/ingest/PdfJsIngestor.ts`, `vite.config.ts` worker and decoder packaging.
* **Depends on:** `WBS-0.3`, `WBS-0.4`
* **Tests:** Real-library integration test running `PdfJsIngestor` + `pdfjs-dist` on a synthetic multi-page PDF fixture and verifying page count & output PNG/bitmap dimensions.

### `WBS-1.3` — Build Responsive Ingestion Dropzone & Reorderable Thumbnail Strip
* **Scope:** Build file/folder dropzone + Tauri file picker, auto-sorting by EXIF timestamp/filename, pointer/touch-friendly drag-to-reorder thumbnails, and desktop/mobile responsive layout.
* **Targets:** `src/components/ingest/IngestDropzone.tsx`, `src/components/ingest/PageThumbnailStrip.tsx`.
* **Depends on:** `WBS-1.1`, `WBS-1.2`
* **Tests:** Testing Library component tests covering drop/select, sorting order, reorder actions, and narrow mobile viewport layout. Browser regressions cover repeated and renamed copies across entry points, PDF page preservation, page labels with long filenames, and retrying a partially imported PDF.

### `WBS-1.4` — Implement `HomographyProcessor` (`IPageProcessor`) in Web Worker
* **Scope:** Find and wrap an actively maintained permissive-license OSS perspective-warp library (or clean bilinear/homography shader/routine if no lightweight non-OpenCV lib fits—document check per `dependency-and-reuse-check`), plus basic illumination/contrast cleanup (`original`, `clean_color`, `bw_doc`), running in `image.worker.ts`.
* **Targets:** `src/adapters/image/HomographyProcessor.ts`, `src/workers/image.worker.ts`.
* **Depends on:** `WBS-0.3`, `WBS-1.1`
* **Tests:** Unit tests for quad coordinate clamping & aspect-ratio calculation (including wide 2-page spreads); real-library integration test warping a skewed fixture photo into a clean `WarpedPage`.
* **Implementation:** Use `ml-matrix` for the four-corner projective solve and sample RGBA pixels bilinearly in a bounded worker canvas. The browser suite uses a synthetic skewed spread and a rotated JPEG.

### `WBS-1.5` — Build Interactive 4-Corner Paper Boundary Canvas (Pointer Events)
* **Scope:** Build canvas overlay with 4 draggable corner handles (`PointerEvents`, `touch-action: none`, ≥44×44px hit targets, touch loupe offset, `"2-Page Spread"` toggle) that drives `HomographyProcessor` preview & commit.
* **Targets:** `src/components/workspace/CornerWarpCanvas.tsx`.
* **Depends on:** `WBS-1.4`
* **Tests:** Component/pointer interaction tests simulating drag/move/up events, out-of-bounds clamping, and spread toggle state.
* **Implementation:** Open `CropWorkspace` from an imported page. Arrange the corners in `CornerWarpCanvas`, optionally preview, then apply the crop to the batch. Reopening uses the original source image and committed settings.

### `WBS-1.6` — Implement `ManualBoxDetector` (`IRegionDetector`) & Drawing Box Canvas
* **Scope:** Build interactive drawing-box overlay on `WarpedPage` (create/resize/delete boxes via Pointer Events), crop unmasked `DrawingAsset` PNGs, and paint framed `[DRAWING_N]` placeholders onto `MaskedPage`.
* **Targets:** `src/adapters/region/ManualBoxDetector.ts`, `src/components/workspace/DrawingBoxCanvas.tsx`, `src/components/workspace/DrawingWorkspace.tsx`, `src/workers/image.worker.ts`.
* **Depends on:** `WBS-1.5`
* **Tests:** Unit tests for box normalization, overlap and indexing. Worker integration tests compare PNG crops pixel for pixel and verify visible, separately numbered `[DRAWING_N]` labels on a bilingual spread. Browser integration exercises pointer editing, keyboard resizing, preview cleanup, saved boxes and recropping.

---

## Phase 2: Modular AI Vision Engine (Local & Cloud)

### `WBS-2.1` — Complete Rust CORS-Free HTTP Proxy (`llm_proxy.rs`)
* **Scope:** Implement `reqwest`-based proxy supporting custom base URLs (`localhost` & LAN IPs), bearer/custom headers injected from OS secret store, configurable request timeouts, abort handles, and structured error mapping.
* **Targets:** `src-tauri/src/commands/llm_proxy.rs`, `src/adapters/vision/rustHttpClient.ts`.
* **Depends on:** `WBS-0.5`
* **Tests:** Rust integration tests exercising real `reqwest` calls against a local mock HTTP server (`200`, `401`, `429`, timeout, cancellation, LAN URL).
* **Implementation:** `rustHttpClient.ts` sends typed requests to the native proxy and forwards `AbortSignal` to the corresponding native request. The transport returns bounded JSON for model listing and single-page transcription. Provider adapters own payload construction and response interpretation.

### `WBS-2.2` — Implement Bilingual `PromptBuilder` & `[[DRAWING_N]]` Post-Processor
* **Scope:** Build prompt generator supporting equal Hebrew & English transcription, `SpreadDirection` (`auto`, `rtl_spread`, `ltr_spread`), `[DRAWING_N]` exclusion + `[[DRAWING_N]]` placement contract, trailing ~300-char `previousPageTailMarkdown` continuity, and marker-to-asset resolver.
* **Targets:** `src/adapters/vision/PromptBuilder.ts`, `src/adapters/vision/markdownMarkerResolver.ts`.
* **Depends on:** `WBS-0.3`
* **Tests:** Unit tests covering Hebrew, English, mixed BiDi, missing/duplicate `[[DRAWING_N]]` recovery, and spread prompt variants.
* **Implementation:** `buildTranscriptionPrompt` supplies provider-independent system and request text. `resolveDrawingMarkers` uses the CodeMirror Markdown parser to preserve source formatting while replacing page-local markers. A real `markdown-it` integration test checks the generated image links and bilingual text.

### `WBS-2.3` — Implement Local Vision Providers (`OllamaProvider` & `LlamaCppProvider`)
* **Scope:** Implement `IVisionProvider` for Ollama (`/api/tags`, `/api/chat` with `think`, fallback `/v1/chat/completions`) and `llama.cpp` `llama-server` (`/v1/models`, `/v1/chat/completions`), including `ModelCapabilities` manifests & image resizing respects `maxRecommendedImagePx`.
* **Targets:** `src/adapters/vision/OllamaProvider.ts`, `src/adapters/vision/LlamaCppProvider.ts`.
* **Depends on:** `WBS-2.1`, `WBS-2.2`
* **Tests:** Unit tests for payload mapping (`thinkingLevel`, `temperature`); integration tests through Rust proxy mock server verifying end-to-end request/response parsing.
* **Implementation:** Both adapters reuse the native proxy, bilingual prompt, and image worker. Ollama reads `/api/show` and falls back to OpenAI-compatible chat when native chat is unavailable. llama.cpp uses the model list and `/props` metadata. Its chat body and response parser are shared with the Ollama fallback.

### `WBS-2.4` — Implement Cloud Vision Providers (`OpenRouterProvider` & `OpenAICompatProvider`)
* **Scope:** Implement `IVisionProvider` for OpenRouter (`reasoning` object, model list/capabilities) and generic OpenAI-v1 endpoints (`reasoning_effort`, omitting `temperature` when `supportsTemperature: false`), reading API keys only inside Rust.
* **Targets:** `src/adapters/vision/OpenRouterProvider.ts`, `src/adapters/vision/OpenAICompatProvider.ts`.
* **Depends on:** `WBS-2.1`, `WBS-2.2`
* **Tests:** Unit tests for capability-driven parameter stripping; integration tests via Rust mock HTTP server checking auth header injection and error handling.
* **Implementation:** Both adapters reuse the native proxy, image worker, bilingual prompt, and multimodal chat format. OpenRouter reads catalog capabilities and maps supported levels to `reasoning.effort`. The OpenAI-compatible adapter accepts an explicit capability manifest for ID-only catalogs and maps supported levels to `reasoning_effort`.

### `WBS-2.5` — Build `ProviderRegistry` & Provider/Model Settings UI
* **Scope:** Implement dynamic provider/model registry and responsive UI for configuring Ollama/llama.cpp/OpenRouter endpoints, testing connection, saving BYOK keys securely, and picking `thinking` / `temperature` / `spreadDirection`.
* **Targets:** `src/adapters/vision/ProviderRegistry.ts`, `src/components/settings/ProviderSettingsModal.tsx`.
* **Depends on:** `WBS-2.3`, `WBS-2.4`
* **Tests:** Unit tests for registry persistence (without secrets); Testing Library component tests for provider form, connection test state, and capability-driven control visibility.
* **Capability inputs:** Supply a model capability manifest when the selected OpenAI-compatible server reports model IDs alone.
* **Implementation:** The settings dialog tests the configured endpoint by loading its catalog. It offers provider/model selection, native key storage, and capability-driven controls. The registry remembers one profile per provider kind and keeps keys in the system credential store.

### `WBS-2.6` — Implement Sequential Multi-Page Transcription Orchestrator
* **Scope:** Execute page-by-page VLM transcription across `BatchSession`, passing trailing Markdown from Page $N$ to Page $N+1$, updating `PageStatus`, handling retries/cancellation, and assembling `ReviewDocument`.
* **Targets:** `src/core/vision/transcriptionPipeline.ts`.
* **Depends on:** `WBS-1.6`, `WBS-2.5`
* **Tests:** Integration test with stubbed `IVisionProvider` + real `ManualBoxDetector` outputs verifying sequential order, trailing context propagation, and `[[DRAWING_N]]` resolution across multi-page notes.
* **Implementation:** The workflow prepares cropped pages on demand, sends them in batch order, and reuses completed pages when resuming after a failure or cancellation. It assembles one `ReviewDocument` with unique drawing filenames across pages.

---

## Phase 3: Pre-Export Review, Obsidian Markdown & Self-Contained HTML

### `WBS-3.1` — Build Bilingual `CodeMirror 6` Review Screen & Live Preview
* **Scope:** Integrate `CodeMirror 6` (`@codemirror/lang-markdown`, per-line BiDi) + `markdown-it` split preview (`dir="auto"` per block, inline `DrawingAsset` thumbnails), plus `"Skip Review / Direct Export"` toggle and responsive mobile tabs.
* **Targets:** `src/components/review/MarkdownReviewPane.tsx`, `src/components/review/BilingualPreview.tsx`.
* **Implementation:** CodeMirror applies automatic direction to each line. Markdown and preview appear side by side on desktop and switch views on narrow screens. Skip Review opens the export controls after transcription.
* **Depends on:** `WBS-2.6`
* **Tests:** Component tests with pure Hebrew, pure English, mixed Hebrew+English line fixtures, and inline image rendering; real `markdown-it` integration test verifying `dir="auto"` block attributes.

### `WBS-3.2` — Implement `ObsidianExporter` Using the Native Export Writer
* **Scope:** Implement `ObsidianExporter` preparing `<slug>.md` + `assets/<slug>-drawing-N.png` (standard relative Markdown default + optional `![[...]]` wikilink toggle). Submit the prepared files to the native writer from `WBS-0.5`.
* **Targets:** `src/adapters/export/ObsidianExporter.ts`.
* **Depends on:** `WBS-0.5`, `WBS-3.1`
* **Tests:** Unit tests for slug/path sanitization & link styles; integration tests writing real `.md` + PNG asset files into a temp directory and verifying link integrity.
* **Implementation:** The exporter submits the Markdown and drawing PNGs as one native bundle. The format option converts existing inline drawing links to wikilinks while preserving surrounding edits and code spans.

### `WBS-3.3` — Implement `HtmlExporter` (Self-Contained Single File)
* **Scope:** Render `ReviewDocument` via `markdown-it` with per-block `dir="auto"`, clean responsive/print CSS, and base64-inlined `DrawingAsset` PNGs into a single portable `.html` file.
* **Targets:** `src/adapters/export/HtmlExporter.ts`.
* **Implementation:** The same renderer powers the preview and standalone HTML. The export embeds drawing PNGs and uses a separate bundle name so the user can keep both formats in the same parent folder.
* **Depends on:** `WBS-3.1`
* **Tests:** Real-library `markdown-it` integration test on bilingual + multi-drawing fixtures verifying valid HTML structure, `dir="auto"` blocks, and zero external image references.

---

## Phase 4: Clean Bilingual PDF + Scan Appendix & Batch Split Mode

### `WBS-4.1` — Integrate Silent `IPdfRenderer` with Open-Source Hebrew Fonts
* **Implementation:** Convert markdown-it tokens and drawing PNGs into a paginated React-pdf document behind `IPdfRenderer`. A dedicated PDF worker uses static Noto Sans Hebrew fonts and applies direction per text block. Typst 0.15.1 was evaluated first. See the [renderer license review](DEPENDENCY_LICENSES.md#phase-4-pdf-renderer).
* **Targets:** `src/adapters/export/ReactPdfRenderer.ts`, `src/adapters/export/renderPdfNote.tsx`, `src/workers/pdf.worker.ts`, and `src/assets/fonts/`.
* **Depends on:** `WBS-3.1`
* **Tests:** Real React-pdf and PDF.js integration with Hebrew, English, mixed text, niqqud, and drawing PNGs.

### `WBS-4.2` — Implement `PdfAppendixExporter` (`pdf-lib` Compressed Scan Merger)
* **Scope:** Downscale/compress original/warped `PageItem` scans (~150 DPI JPEG), append them to the clean front PDF via `pdf-lib` with verification appendix headers/page references, and add export toggle.
* **Targets:** `src/adapters/export/PdfAppendixExporter.ts`.
* **Depends on:** `WBS-4.1`
* **Tests:** Real-library integration with React-pdf, the JPEG worker, PDF-Lib, and PDF.js. Verify page count, JPEG size bounds, portrait and landscape scans, and links from the clean section to each scan and back.

### `WBS-4.3` — Implement `[Single Combined Note | Separate Note per Page]` Mode
* **Scope:** Wire `BatchExportMode` radio selector in the UI and update `transcriptionPipeline` + `ObsidianExporter` / `HtmlExporter` / `PdfAppendixExporter` to emit either 1 combined bundle or N per-page bundles cleanly.
* **Implementation:** Choose the mode before transcription. Separate mode provides an editor for each page and publishes the selected format as one batch folder with a portable subfolder per note. The existing native writer asks once before replacement.
* **Targets:** `src/core/vision/transcriptionPipeline.ts`, `src/components/review/ReviewWorkspace.tsx`, `src/adapters/export/BundleExporter.ts`, and the native export writer.
* **Depends on:** `WBS-3.2`, `WBS-3.3`, `WBS-4.2`
* **Tests:** Integration tests running a 3-page fixture batch in both `'single_note'` and `'per_page_note'` modes across all three exporters.

### `WBS-4.4` — Desktop Release Readiness & Golden Bilingual Suite
* **Scope:** Run full end-to-end integration tests with synthetic Hebrew, English, mixed BiDi, 2-page spread, and multi-drawing fixtures; verify Windows & Linux `tauri build` packaging and `cargo-deny` / npm license audits.
* **Targets:** `tests/integration/e2eExport.browser.ts` and `.github/workflows/ci.yml`, with Windows NSIS and Ubuntu Debian package builds.
* **Depends on:** `WBS-4.3`
* **Tests:** Full CI suite (`tsc --noEmit`, `vitest`, `cargo test`, `cargo clippy`, license audit, desktop build).

---

## Phase 5: Automation Upgrades & Mobile Port (Future Expansion)

### `WBS-5.1` — Optional automatic corner suggestions (`IPageProcessor`)
* **Scope:** Offer editable corners for a single page or the outer boundary of a two-page spread. Keep manual adjustment and explicit crop approval.
* **Implementation:** `HomographyProcessor.detectPageBoundary` loads a [JavaScript detector](./DEPENDENCY_LICENSES.md#phase-5-corner-detection) through `image.worker.ts`. The detector uses RGBA pixels and needs no OpenCV.js or WASM allocations.
* **Depends on:** `WBS-1.5`
* **Tests:** Real Worker integration on a skewed EXIF-oriented page, two-page spreads and blank input. Check coordinate accuracy, manual fallback, preview and crop persistence, cancellation, worker termination, bitmap and canvas cleanup, and preview URL release across an 11-photo batch.

### `WBS-5.2` — Optional Auto-Drawing Box Proposer (`AutoLayoutDetector`)
* **Scope:** Offer editable picture and chart boxes on a corrected page. Keep manual editing and explicit save.
* **Implementation:** `AutoLayoutDetector` uses ONNX Runtime Web and a user-selected PP-DocLayout-S checkpoint in the image worker. It processes each half of a two-page spread separately and maps the results to shared page coordinates. The editor appends proposals that fit beside the existing draft. [Checkpoint and runtime review](./DEPENDENCY_LICENSES.md#phase-5-drawing-detection)
* **Depends on:** `WBS-1.6`
* **Tests:** Unit and real-runtime integration tests cover coordinate mapping, overlap filtering, invalid model, cancellation, explicit save, and box correction. Check against annotated drawings and adjacent text on single pages and a bilingual spread. See the work log for the comparison with PP-DocLayoutV4 and the command that enables model-backed coverage.

### `WBS-5.3` — Tauri 2.0 Android Target (Tablet & Phone)
* **Scope:** Initialize `tauri android init`, verify responsive phone/tablet workflows, touch corner loupe ergonomics, native camera input, and LAN Wi-Fi connection to Desktop Ollama / `llama.cpp`.
* **Depends on:** `WBS-4.4`
* **Tests:** Android cross-compile build verification + mobile viewport UI integration tests + real-device manual smoke checklist.

### `WBS-5.4` — Tauri 2.0 iOS Target (Future)
* **Scope:** Configure iOS Tauri target, WKWebView memory validation, and App Store Apache-2.0 dependency verification.
* **Depends on:** `WBS-5.3`

### `WBS-5.5` — Compare OCR engines on the same pages

* Use `qwen3.5:2b` through the existing Ollama adapter as the local baseline. Compare HeOCR on printed Hebrew, PaddleOCR on full-page parsing, and Surya in a separate evaluation under its model terms. Record engine versions, checkpoints or quantizations, hardware, input image settings, and the prompt where applicable.
* Include printed Hebrew, handwritten Hebrew, mixed Hebrew and English, and two-page spreads with drawings. Supplement the notebook fixtures with the ivrit.ai handwriting benchmark under its dataset terms. Keep results by document type and measure character errors, omissions and invented text, reading order, drawing placement, time per page, and review correction time. [ivrit.ai handwriting benchmark](https://huggingface.co/datasets/ivrit-ai/hebrew-handwriting-ocr-benchmark)

### `WBS-5.6` — Read trustworthy PDF text before OCR

* Prototype per-page text extraction using PDF.js `getTextContent()`. Use the existing OCR path for pages with no usable text layer, including incomplete or garbled layers and pages whose order cannot be recovered reliably. Keep page order and source page numbers across the two paths. [PDF.js text API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html#getTextContent)
* Verify born-digital, scanned, and mixed PDFs, including Hebrew and English paragraphs, RTL columns, and a page with a misleading text layer.

### `WBS-5.7` — Optional curled-page correction

* Evaluate HeOCR's MIT-licensed UVDoc variant behind `IPageProcessor` for curvature in photographed notebooks. Keep the existing crop controls available, and check that text near the spine and drawing coordinates remain usable after correction. Compare OCR accuracy and processing time on flat pages and curled single pages and spreads. [HeOCR model catalog](https://heocr.org/en/)

### `WBS-5.8` — Evaluate optional specialized OCR and layout integrations

* Use the results of `WBS-5.5` to decide whether a HeOCR-based printed-Hebrew plugin merits integration. Include modern print, old print, and niqqud in the evaluation. Keep any Tesseract-based integration in the optional plugin layer and audit the selected runtime, models, and dependencies.
* Use Surya's region and reading-order output as a design reference. Keep its restricted model weights outside app distributions. Consider an optional PaddleOCR parsing adapter if its structured output and measured Hebrew results justify the deployment cost. Keep Qwen on Ollama available for the general notebook workflow. [Comparison and upstream sources](../README.md#ocr-project-comparison)

### `WBS-5.9` — Preview-first batch scanning and local OCR modes

**2026-12-19 checkpoint.** [Visual review of offline region grouping](./HANDOFF_2026-12-19.md) is next. Batch preview and OCR comparison remain pending.

**2026-12-20 checkpoint.** The grouped and fragment views of `sample_scans/20261216_142651.jpg` were reproduced headlessly (see [WORK_LOG](./WORK_LOG.md)). Triangle grouping is correct; the recorded errors are an over-merged 621px envelope across two middle sketches, a lower-left paragraph absorbed into a drawing envelope, and the writing overlap at the triangle top edge. The user picked the paragraph envelope first; `groupInk` now links adjacent fragments only between two drawing strokes, with regression tests in `tests/unit/groupInk.test.ts` and `tests/integration/drawingSuggestions.browser.tsx`. Errors #1 and #3 remain open. Batch preview and OCR comparison remain pending.

**2026-12-20 fixes.** With the user's approval, errors #2 and #1 were both fixed in `groupInk` with regression tests: fragment links require two drawing strokes, and fragment unions wider than 70 percent of the leaf stay separate. The notebook now shows 64 groups / 69 fragments with the triangle envelope unchanged. Error #3 was accepted by the user as writing above the square: the overlap stays, and guard tests keep partially overlapping writing out of drawing envelopes. Region-preview diagnostics are complete pending user review in the app; batch preview and OCR comparison remain pending.

**2026-12-22 checkpoint.** Preview and HTML blocks now derive BiDi direction from their text (`src/core/bidi/blockDirection.ts`: pure Hebrew → `rtl`, pure English → `ltr`, mixed → `auto`); the CodeMirror editor derives the same per line, and the transcription prompt asks for column-by-column transcription. `BoxDetectionMode` (`opencv` default | `vlm` | `layout`) and `ModelCapabilities.supportsBoxProposal?` are typed but not yet wired into the pipeline or settings. A local ONNX OCR option (`OnnxVisionProvider`, `local_onnx`) was added at the request of the user because Hebrew OCR checkpoints are scarce in GGUF; it reuses the bundled ONNX Runtime Web and ONNX worker path, accepts user-selected `.onnx` weights plus an optional vocabulary, and leaves existing providers unchanged.

**2026-12-23 checkpoint.** The local ONNX OCR provider now supports line-recognizer models such as Rivok `paddleocr-hebrew` `server-svtrv2/ctc.int8.onnx`: line mode splits the masked page into text lines (`src/core/ocr/lineBands.ts`), crops each line to the configured height (48 px, aspect-preserving width padded to a multiple of 16, BGR, `(x/255 - 0.5)/0.5`), and decodes greedy CTC against the supplied character list (`charset_v2f.txt`, class 0 blank, 1..120 characters, 121 space) in `src/core/ocr/ctcDecoding.ts`. Settings expose an Input height field (default 48) and a "Read page line by line" checkbox (default on); Hebrew output stays in logical Unicode order. Existing gateway providers are unchanged.

**2026-12-23 line-segmentation continuation.** `lineBands.ts` was rewritten for photographed notebook pages: local-mean adaptive ink mask, bilinear block-median grid suppression (autocorrelation-gated, with strip-based drifting-column detection), connected-component filtering, ±10° skew estimation, deskewed row projection, horizontal gap splitting, and tiny/drawing-band rejection. Reading order now clusters x-overlapping segments into columns (`src/core/ocr/readingOrder.ts`): RTL-first for Hebrew, LTR-first for Latin, wide lines as full-width separators, blank lines across paragraph gaps. A `heocr_handwriting` model family was added (settings + provider + worker: grayscale 64 px ink-on-white `[1,1,64,width]` input, 54-char alphabet JSON, greedy CTC, visual→logical Hebrew conversion in `src/core/ocr/visualOrder.ts`). Verified with synthetic grid/shadow/tilt/column/drawing fixtures and the real Rivok model; the raw notebook photo still contains border/drawing artifacts and the HeOCR path still needs a real checkpoint evaluation. Browser suite passes in default Chromium (Edge channel batchReview timing issue observed separately).

**Priority.** Begin this desktop workflow task before `WBS-5.3` Android setup. It builds on `WBS-5.1` and `WBS-5.2`. Use `WBS-5.5` for the same-page OCR evaluation.

**Batch cropping.** Use automatic crops by default and show a readable preview of the actual crop that will be transcribed. The user can start the batch without opening **Crop** or clicking **Apply crop** on each image. Let the user open any preview to inspect the original, adjust the four corners, change single-page or spread mode, or keep the full image. If automatic detection has no usable boundary, show the full-image preview and indicate that it will be used. A full-image fallback can continue with the batch. Use capped previews and create the processing-resolution crop from the same geometry when needed.

**Reported drawing miss.** The user found automatic page cropping nearly perfect on their scans and reported a page with text and drawings whose drawings were missing from the result. Reproduce with that page when available. Inspect proposed and saved boxes, the `[DRAWING_N]` placeholders in **Preview mask**, the extracted PNGs, and the review and exported note. Record the first stage where the drawing is lost. Keep manual box controls and use the existing extraction and export path for confirmed regions.

**Two selectable local OCR modes.**

1. **Single model.** A larger vision-language model sees the whole corrected page. It proposes drawing coordinates and returns transcription with drawing placement markers. Machberet validates the coordinates and extracts the actual drawing pixels from the corrected scan.
2. **Separate layout and OCR models.** A layout model proposes regions. Machberet uses the corrected scan to crop drawings and mask their locations. A second model transcribes the masked page or each leaf in the intended reading order. Start at page or leaf level. Try finer text regions where small handwriting or dense layouts justify it. Use the current PP-DocLayout-S and Ollama `qwen3.5:2b` workflow as the baseline. Include PP-DocLayoutV4 as a layout candidate if it helps reproduce the miss.

**Acceptance and evaluation.** Verify a mixed batch can proceed with zero per-image crop confirmations and that the OCR input matches the preview, including a user override, a full-image fallback, and a two-page spread. Compare both OCR modes on the reported page and the same real Hebrew/English notebook pages. Record missed drawings, false boxes, nearby writing covered by masks, OCR errors or omissions, reading order, runtime, and review correction time. Use those results to choose model defaults. Keep both modes on the same review and export flows.
