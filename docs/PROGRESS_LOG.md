# Progress Log — Machberet

> **Last Updated:** 2026-12-08 11:15 (+02:00)  
> **Current Phase:** Phase 4 complete. Combined and per-page export supports Markdown, HTML, and clean bilingual PDFs with optional linked scan pages.  
> **Next Planned Task:** `WBS-5.1`. Evaluate automatic corner prefill.  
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

## Phase 5: Automation Upgrades & Mobile Port (Future Expansion)
* `[ ]` **WBS-5.1** — Optional `OpenCV.js` (`jscanify`) Auto-Corner Pre-Fill (`IPageProcessor`)
* `[ ]` **WBS-5.2** — Optional Auto-Drawing Box Proposer (`AutoLayoutDetector`)
* `[ ]` **WBS-5.3** — Tauri 2.0 Android Target (Tablet & Phone)
* `[ ]` **WBS-5.4** — Tauri 2.0 iOS Target (Future)
* `[ ]` **WBS-5.5** — Compare OCR engines on the same pages
* `[ ]` **WBS-5.6** — Read trustworthy PDF text before OCR
* `[ ]` **WBS-5.7** — Optional curled-page correction
* `[ ]` **WBS-5.8** — Evaluate optional specialized OCR and layout integrations
