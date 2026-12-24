# Progress Log — Machberet

> **Last Updated:** 2026-12-23 (+02:00)
>
> **Current Phase:** Phase 5, WBS-5.9 in progress. Region-preview grouped-view errors resolved; local ONNX OCR (`local_onnx`) now supports line segmentation, column-aware reading order, and a `heocr_handwriting` model family. 117 unit/integration and 36 browser tests green (4 skipped without a real model checkpoint).
>
> **Next Planned Task:** WBS-5.9 — evaluate the HeOCR handwriting family with real HeOCR weights/alphabet, then batch preview-first flow and the two local OCR modes comparison ([WORK_LOG](./WORK_LOG.md)).
>
> **License approvals:** The audit applies the [approved exact dependency exceptions](./DEPENDENCY_LICENSES.md).
> **Development URL:** `http://localhost:1421` for Vite and Tauri.

---

## Legend
* `[ ]` Pending
* `[/]` In Progress
* `[x]` Completed & Verified
* `[!]` Blocked

---

## Pre-Implementation Setup (Completed)
* `[x]` Architecture challenge, product scope alignment, and date-stamped build plan ([Master_Build_Plan_2026-12-02.md](../Master_Build_Plan_2026-12-02.md))
* `[x]` Multi-agent rules & workspace skills ([AGENTS.md](../AGENTS.md), `.agents/skills/*/SKILL.md`)
* `[x]` Open-source licensing & anti-proprietary rules ([LICENSE](../LICENSE) — Apache-2.0)
* `[x]` Repository ignore rules ([.gitignore](../.gitignore))
* `[x]` Application Ontology, WBS, Progress Log, and Work Log (`docs/`)

---

## Phase 0: Core Scaffolding, Contracts & Test Harness
* `[x]` **WBS-0.1** — Scaffold, Windows build and dependency license checks verified.
* `[x]` **WBS-0.2** — Test harness and desktop CI gates implemented. Both project license checks pass with the approved exact versions.
* `[x]` **WBS-0.3** — Define Core Domain Types & Wrapper Interfaces
* `[x]` **WBS-0.4** — Implement `BatchSession` State Store
* `[x]` **WBS-0.5** — Native credentials, connection probe, and typed bundle writer implemented. The Windows build and export command smoke test passed. Filesystem tests cover cancellation, confirmed replacement, and restoring the original bundle after a failed replacement.

## Phase 1: Ingestion, Manual 4-Point Warp & Drawing Box Masking (Completed)
* `[x]` **WBS-1.1** — EXIF-oriented image loader, capture dates, and preview cleanup verified in Edge.
* `[x]` **WBS-1.2** — Sequential PDF ingestion verified with PDF.js's own parser and renderer workers, including an 11-page batch and CCITT Group 4 compression.
* `[x]` **WBS-1.3** — Import skips identical files. The reported folder contained four distinct two-page PDFs. File selection and folder import yielded eight distinct pages, and the rebuilt interface keeps all eight page labels visible below the filenames.
* `[x]` **WBS-1.4** — EXIF-aware perspective correction, capped output, and three appearance modes verified in a worker with single-page and skewed spread fixtures.
* `[x]` **WBS-1.5** — Four-corner crop editor wired to imported pages, with pointer and keyboard editing, preview, apply, cancel, and reopening. Browser automation and the Windows debug build passed.
* `[x]` **WBS-1.6** — Create, resize, remove and save drawing boxes on corrected pages. Verified exact drawing PNGs, masked placeholders on a bilingual spread, and the packaged Windows WebView2 workflow.

## Phase 2: Modular AI Vision Engine (Local & Cloud)
* `[x]` **WBS-2.1** — Rust HTTP proxy for model listing and single-page transcription. Verified provider routing, typed errors, saved-key headers and actual in-flight cancellation with a local HTTP server in the rebuilt Windows app.
* `[x]` **WBS-2.2** — Bilingual `PromptBuilder` and drawing-marker resolution verified. Supports reading order, bounded previous-page excerpts, both asset link styles, and warnings for unknown, missing, and repeated markers.
* `[x]` **WBS-2.3** — Ollama and llama.cpp adapters verified through Windows IPC and the image worker against a local test server. Live Ollama transcribed a synthetic Hebrew and English page with `qwen3.5:2b`.
* `[x]` **WBS-2.4** — OpenRouter and OpenAI-compatible adapters verified through the Windows app with synthetic credentials and a local HTTP test server. Covers model discovery, provider-specific reasoning, temperature, masked images and typed HTTP errors.
* `[x]` **WBS-2.5** — Provider settings select a model, persist endpoint settings, use native key storage, and expose supported inference controls. Verified model discovery and selection persistence in the Windows app.
* `[x]` **WBS-2.6** — Sequential transcription supplies prior-page context and unique drawing links across pages. Verified failure and cancellation recovery and ran the two-page flow through the native proxy and image worker.

## Phase 3: Pre-Export Review, Obsidian Markdown & Self-Contained HTML
* `[x]` **WBS-3.1** — Verified per-line Hebrew and English direction in CodeMirror, live previews with drawings, narrow-screen view switching, and direct export after skipping review.
* `[x]` **WBS-3.2** — Exported Markdown and its PNG asset through the Windows folder picker and native writer. Verified relative links and the optional Obsidian wikilink format.
* `[x]` **WBS-3.3** — Exported standalone HTML through the Windows folder picker and native writer. Opened the result in Edge offline and decoded the embedded drawing.

## Phase 4: Clean Bilingual PDF + Scan Appendix & Batch Split Mode
* `[x]` **WBS-4.1** — React-pdf renders selectable Hebrew and English, including mixed lines and niqqud, in a dedicated worker using the bundled Noto Sans Hebrew fonts. Windows saves the PDF without a print dialog.
* `[x]` **WBS-4.2** — Optional verification scans use compressed JPEGs with portrait and landscape layout and links in both directions. Verified original and corrected scans through the Windows export flow.
* `[x]` **WBS-4.3** — Combined or separate Markdown, HTML, and PDF notes verified with a three-page batch. The review workspace keeps independent edits, and the native writer asks once before replacing a separate-note batch.
* `[x]` **WBS-4.4** — Golden bilingual suite and license audits passed. Windows NSIS and Ubuntu Debian debug packages built. The Windows app saved both PDF modes through its folder picker, and all seven sample pages were visually checked. Linux verification covered packaging and Rust tests.

## Phase 5: Automation Upgrades & Mobile Port
* `[x]` **WBS-5.1** — On-demand suggestions from the image worker verified in Edge and Windows WebView2 on synthetic skewed pages, spreads and blank input. Manual adjustment remains available. Real-photo accuracy and mobile runtime behavior remain unmeasured.
* `[x]` **WBS-5.2** — Verified local PP-DocLayout-S drawing box suggestions, editing and explicit save in Edge and Windows WebView2. Evaluation covered synthetic single pages, a bilingual spread and a text-only page. Real notebooks and mobile inference remain unmeasured.
* `[ ]` **WBS-5.3** — Tauri 2.0 Android Target (Tablet & Phone)
* `[ ]` **WBS-5.4** — Tauri 2.0 iOS Target (Future)
* `[ ]` **WBS-5.5** — Compare OCR engines on the same pages
* `[ ]` **WBS-5.6** — Read trustworthy PDF text before OCR
* `[ ]` **WBS-5.7** — Optional curled-page correction
* `[ ]` **WBS-5.8** — Evaluate optional specialized OCR and layout integrations
* `[ ]` **WBS-5.9** — Preview-first batch scanning and local OCR modes. The user can continue from automatic crop previews with optional per-image adjustments. Investigate the missed drawing on a real scan and compare single-model and separate layout/OCR workflows.
* WBS-5.9 in progress (2026-12-19). First real notebook diagnostic failed to isolate individual drawings on raw and rectangular-cropped inputs. App-corrected page check pending.
* WBS-5.9 experimental offline Preview regions available. Edge viewport and sample bounds checks passed. Grouping remains unreliable. Next check the triangle and nearby writing against labeled regions.
* WBS-5.9 reversible region grouping passed notebook triangle bounds and responsive Edge checks. Next assess partial overlaps and label coverage on annotated pages.
* WBS-5.9 grouped and fragment views reproduced headlessly on 2026-12-20 (56 groups / 69 fragments, triangle envelope correct). Recorded over-merge of two middle sketches, a paragraph envelope in the lower-left cluster and the top writing overlap. Error priority pending user pick.
* WBS-5.9 error #2 fixed 2026-12-20 (user pick): fragment links now require two drawing strokes; the paragraph stays outside the sketch envelope. 85 unit and 6 browser tests green; triangle bounds unchanged (61 groups / 69 fragments). Errors #1 and #3 remain.
* WBS-5.9 error #1 fixed 2026-12-20 (user approved): fragment unions wider than 70 percent of the leaf stay separate; the two middle sketches each get an envelope and the caption stays writing. 86 unit and 6 browser tests green (64 groups / 69 fragments). Error #3 remains.
* WBS-5.9 error #3 accepted 2026-12-20 (user pick): the squiggle above the square is writing; the overlap with the triangle envelope stays, guarded by unit and browser tests that keep partially overlapping writing out of drawing envelopes. 87 unit and 6 browser tests green. Region-preview diagnostics complete pending user review in the app.
* WBS-5.9 (2026-12-21) BiDi direction is now derived from transcribed text per block/line (`rtl`/`ltr`/`auto` via `src/core/bidi/blockDirection.ts`) instead of blanket `dir="auto"`, fixing English notes rendering right-to-left. Transcription prompts gained column-by-column instructions for multi-column pages. `BoxDetectionMode` (`opencv` default | `vlm` | `layout`) and `supportsBoxProposal` capability types added; adapter/pipeline/UI wiring still open. 91 unit/integration and 35 browser tests green.
* WBS-5.9 (2026-12-22) added an optional local ONNX OCR provider (`local_onnx`: `OnnxVisionProvider` + `ocr.worker.ts`, model/vocab file pickers in settings, session-scoped BYOK weights, greedy CTC decode) reusing the bundled MIT `onnxruntime-web` outside the native proxy; existing gateway providers are unchanged. 97 unit/integration and 36 browser tests green.
* WBS-5.9 (2026-12-23) ONNX provider supports line-recognizer models (Rivok `paddleocr-hebrew` `server-svtrv2/ctc.int8.onnx`): line detection (`src/core/ocr/lineBands.ts`), 48 px height with proportional width padded to a multiple of 16, BGR input, charset mapping (`src/core/ocr/ctcDecoding.ts`). Verified with the real model in the browser suite. 103 unit/integration and 36 browser tests green.
* WBS-5.9 (2026-12-23 line segmentation) rewrote `lineBands.ts` (adaptive mask, grid suppression, component filtering, skew/deskew projection, horizontal gaps, drawing-band rejection), added column-aware RTL/LTR reading order (`readingOrder.ts`), and added the `heocr_handwriting` model family (64 px grayscale ink input, 54-char alphabet, visual→logical Hebrew conversion in `visualOrder.ts`). Settings expose Model family (default `paddle_ctc`). 117 unit/integration and 36 browser tests green (default Chromium; 4 skipped).
- Windows x64 debug rebuild of `141fb7f` completed on 2026-12-24. The standalone executable opened a Machberet window, and the NSIS installer was produced.
