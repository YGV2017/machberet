# Master Build Plan: Machberet — Bilingual Document & Idea Digitizer (2026-12-02)

> **Status:** Aligned Architecture Baseline (Ready for Work Breakdown Structure / Task Splitting)  
> **Supersedes:** [Final_Production_Master_Build_Plan.md](./Final_Production_Master_Build_Plan.md) (legacy printed-table / Tesseract-first spec retained for reference)

---

## 1. Product Vision & Core Architectural Principles

A **modular, desktop-first (Windows & Linux), mobile-ready** application for digitizing handwritten thoughts, inline drawings/diagrams, open 2-page notebook spreads, and scanned documents/PDFs into clean, usable notes.

### Core Design Rules
1. **Equal First-Class Hebrew & English Support:** Mixed RTL/LTR documents, paragraphs, headings, and lists handled via per-block `dir="auto"` and native BiDi editing—never forced global `dir="rtl"`.
2. **One-Way Simple Workflow:** `Ingest → Crop & Mask Drawings → AI Vision Processing → Optional Review/Fix → Export → Done`. No heavy project database, sync engine, or post-export re-editing complexity in v1.
3. **Single Combined Note by Default:** Multi-page batches (including open 2-page notebook spreads) merge into one continuous note by default, with an optional radio toggle (`Single Note` vs. `Separate Note per Page`) layered cleanly on top.
4. **Wrapper-First Modularity:** Every processing stage (image warping, drawing detection, vision AI provider, PDF ingestion, export) sits behind a **domain-level interface**—never leaking backend-specific APIs (`cv.Mat`, OpenAI raw payloads, etc.) into the UI or pipeline.
5. **Reuse Existing Libraries — Don't Reinvent:** Prefer existing libraries (`pdfjs-dist`, `CodeMirror 6`, `markdown-it`, `pdf-lib`, React-pdf, `jscanify`) over custom parsers, layout engines, or math.
6. **Incremental Step-by-Step Delivery:** Build a working manual-first end-to-end slice early; layer automation (auto-corners, auto-drawing boxes), PDF appendix merging, and mobile targets incrementally.
7. **Complex Legacy Features Excluded from Core:** Offline `Tesseract.js`, 2D DBSCAN table clustering, `.xlsx` (`exceljs`), `.docx`, and word-exact Sandwich PDFs are **out of core scope** and isolated as optional future plugins.
8. **Automated Testing for Every Module + Real-Library Integration:** Every first-party module ships with automated unit tests (`Vitest` / `cargo test`). External third-party libraries do not require standalone/manual user testing, **but automated integration tests must run against the real external libraries** (`pdfjs-dist`, `markdown-it`, React-pdf, `pdf-lib`, etc.) across module boundaries.

---

## 2. Complete Technology Stack Matrix

| Layer | Technology Selection | Runtime | Purpose & Advantage |
| :--- | :--- | :--- | :--- |
| **Desktop/Mobile Shell** | Tauri 2.0 (Rust) | Native Windows / Linux (iOS & Android later) | Lightweight native windowing, FS access, OS keychain API key storage, and CORS-free HTTP proxy. |
| **UI & State** | React + TypeScript + Tailwind CSS | WebView | Modular UI, canvas overlays, fast state transitions. |
| **PDF Ingestion** | `pdfjs-dist` | Web Worker / JS | Unpacks input PDF pages to bitmaps. Reading an existing digital text layer is an advanced-version proposal. |
| **Image Processing (v1 → v2)** | Domain Wrapper `IPageProcessor` (Lightweight Homography v1 → `OpenCV.js` / `jscanify` / Rust `imageproc` v2) | Web Worker / Rust | Manual 4-point perspective warp (single page & 2-page spread) + illumination cleanup; auto-corner pre-fill later. |
| **Drawing Segmentation** | Domain Wrapper `IRegionDetector` (Manual Box UI v1 → Layout/ONNX option later) | Frontend Canvas / Worker | Marks drawing rectangles, saves unmasked PNG crops, and paints `[DRAWING_N]` placeholders on VLM input. |
| **AI Vision Providers** | Unified `IVisionProvider` Adapters (Ollama, `llama.cpp`, OpenRouter, OpenAI-v1 compat) | Rust HTTP Proxy (`reqwest`) | Hot-swappable local (private) & cloud models with parameter/capability normalization (`thinking`, `temperature`, max resolution). |
| **Pre-Export Review Editor** | `CodeMirror 6` (`@codemirror/lang-markdown`) + `markdown-it` | WebView | Native per-line BiDi RTL/LTR cursor behavior + raw Markdown fidelity + live split preview (with "Skip Review" toggle). |
| **Markdown & HTML Exporters** | TypeScript Export Services | Frontend / Rust FS | Obsidian bundle (`note.md` + `assets/*.png`) and self-contained single-file `.html` (embedded base64 PNGs, `dir="auto"`). |
| **Clean PDF + Scan Appendix** | `IPdfRenderer` (React-pdf) + `pdf-lib` | TS worker / Rust writer | Silent bilingual PDF rendering and links to compressed verification scans. |

---

## 3. End-to-End Processing Pipeline

```
 ┌─────────────────────────────────────────────────────────────────────────┐
 │ 1. INGESTION (One-Way Batch Session)                                    │
 │  • Photos (JPEG/PNG/WebP with EXIF orientation normalization)           │
 │  • PDFs (unpacked page-by-page via pdfjs-dist)                          │
 │  • Auto-sorted by EXIF timestamp / filename + thumbnail drag-reorder    │
 │  • Mode: [● Single Combined Note]  [○ Separate Note per Page]           │
 └───────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │ 2. PAPER CROP & DRAWING BOXES (IPageProcessor + IRegionDetector)        │
 │  • Manual 4-point corner handles (supports single page & 2-pg spread)   │
 │    └─► Perspective warp + optional illumination/contrast cleanup        │
 │  • Optional [Auto-Detect Corners] pre-fill (Phase 5)                    │
 │  • Manual rectangle boxes over drawings/diagrams on flattened page:     │
 │    ├─► Raw Crop saved cleanly as `assets/drawing_N.png`                 │
 │    └─► VLM-copy image masks box with visible `[DRAWING_N]` tag          │
 └───────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │ 3. AI VISION PROCESSING (IVisionProvider via Tauri Rust Proxy)          │
 │  • User selects Provider + Model + Parameters (thinking, temp, spread)  │
 │  • Processed page-by-page (avoids local Ollama/llama.cpp VRAM overflow) │
 │  • Trailing Markdown context from Page N passed to Page N+1             │
 │  • VLM transcribes Hebrew/English & emits `[[DRAWING_N]]` inline        │
 └───────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │ 4. REVIEW & QUICK FIX (Optional — Skippable via "Direct Export")        │
 │  • Left Pane: Flattened scan + drawing thumbnails                       │
 │  • Right Pane: CodeMirror 6 (BiDi Markdown) + Live Preview              │
 └───────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │ 5. ONE-WAY EXPORT (IExporter)                                           │
 │  ├── Obsidian Bundle: `note.md` + `assets/drawing_*.png`                │
 │  ├── Self-Contained HTML: Single `.html` (embedded PNGs, `dir="auto"`)  │
 │  └── Clean Bilingual PDF + Appendix:                                    │
 │       • Front: Clean typeset Hebrew/English + inline drawings           │
 │       • Back: Compressed original scans (150 DPI JPEG) for verification │
 └─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Core Architectural Modules & Contracts

### 4.1 `IPageProcessor` — Domain-Level Image & Warp Wrapper
Avoids exposing `cv.Mat` or backend-specific primitives so `v1` can start with a tiny homography library and swap to `OpenCV.js` / `jscanify` / Rust `imageproc` / mobile native scanners later:

```typescript
export interface Point2D { x: number; y: number; }
export interface PageQuad {
  topLeft: Point2D;
  topRight: Point2D;
  bottomRight: Point2D;
  bottomLeft: Point2D;
  isTwoPageSpread?: boolean;
}

export interface IPageProcessor {
  readonly id: string;
  detectPageBoundary?(image: ImageBitmap | Uint8Array, spreadHint?: boolean): Promise<PageQuad>;
  warpAndNormalize(
    imageBytes: Uint8Array,
    quad: PageQuad,
    options: { enhanceMode: 'original' | 'clean_color' | 'bw_doc'; maxLongEdgePx?: number }
  ): Promise<{ cleanImageBytes: Uint8Array; width: number; height: number }>;
}
```

> **Key Engineering Guardrails:**
> * Normalize **EXIF orientation** immediately on load before rendering to canvas or storing coordinates.
> * If using `OpenCV.js` WASM in later phases, enforce strict `try/finally { mat.delete(); }` lifecycle management inside an offscreen Web Worker.
> * Preserve sufficient resolution on **open 2-page notebook spreads** before VLM submission so handwriting doesn't blur.

---

### 4.2 `IRegionDetector` — Drawing Isolation & `[DRAWING_N]` Tagging
Prevents OCR/VLMs from transcribing diagram labels as prose while guaranteeing exact inline placement:

1. User draws (or later confirms auto-proposed) bounding boxes `[x, y, width, height]` on the flattened page.
2. **Cropper:** Extracts the **unmasked** pixels from the warped image and encodes crisp PNGs (`drawing_1.png`, `drawing_2.png`).
3. **Masker:** Generates a separate copy of the page for the VLM where each drawing region is replaced by a high-contrast framed placeholder labeled **`[DRAWING_1]`**, **`[DRAWING_2]`**, etc.
4. **Prompt Contract:** Instructs the VLM never to transcribe inside placeholder frames and to place `[[DRAWING_N]]` in the exact reading position of the Markdown output.
5. **Post-Processor:** Replaces `[[DRAWING_N]]` with standard relative Markdown image links `![Drawing N](assets/<slug>-drawing-N.png)` (or Obsidian wikilink `![[<slug>-drawing-N.png]]` if toggled).

---

### 4.3 `IVisionProvider` — Modular Local & Cloud AI Layer
Because `thinking`/`reasoning` parameters, image resolution limits, and endpoint paths differ across **Ollama**, **`llama.cpp`**, **OpenRouter**, and direct cloud APIs, providers use a **Capability Manifest + Payload Mapper** executed through Tauri's Rust HTTP client:

```typescript
export interface ModelCapabilities {
  supportsVision: boolean;
  supportsThinking: boolean;
  thinkingStyle?: 'openai_effort' | 'openrouter_reasoning' | 'ollama_think' | 'anthropic_budget' | 'none';
  supportsTemperature: boolean;
  maxRecommendedImagePx: number;
}

export interface VisionRequestOptions {
  modelId: string;
  temperature?: number;
  thinkingLevel?: 'off' | 'low' | 'medium' | 'high';
  spreadDirection?: 'auto' | 'rtl_spread' | 'ltr_spread';
  previousPageTailMarkdown?: string;
}

export interface IVisionProvider {
  readonly id: string;
  readonly kind: 'local_ollama' | 'local_llamacpp' | 'openrouter' | 'openai_compat';
  listModels(): Promise<Array<{ id: string; label: string; capabilities: ModelCapabilities }>>;
  transcribePage(
    maskedPagePng: Uint8Array,
    options: VisionRequestOptions,
    signal?: AbortSignal
  ): Promise<{ markdown: string; usage?: { promptTokens: number; completionTokens: number } }>;
}
```

> **Key Engineering Guardrails:**
> * **Rust HTTP Proxy:** All outbound requests to `localhost:11434` (Ollama), `localhost:8080` (`llama-server`), LAN IPs, and `openrouter.ai` go through Tauri Rust commands—eliminating WebView CORS errors and keeping API keys in OS secure storage instead of `localStorage`.
> * **Multi-Page Continuity:** Pages are processed **sequentially** (or pipelined), injecting the last ~300 characters of Page $N$ into Page $N+1$'s prompt so split sentences, bullet lists, and heading hierarchy merge cleanly without overflowing local VRAM.

---

### 4.4 `IExporter` & `IPdfRenderer` — Obsidian, HTML, and Clean PDF + Scan Appendix

1. **Obsidian Markdown (`ObsidianExporter`):**
   * Writes `<note-name>.md` + `<assets-dir>/<note-name>-drawing-N.png` into the user-selected folder / Obsidian vault path.
   * Uses standard relative Markdown links (`![Drawing 1](assets/...)`) by default for cross-tool portability, with an optional Obsidian `![[...]]` wikilink setting.
   * Keeps `.md` output clean of raw `<div dir="rtl">` HTML pollution; relies on Unicode BiDi + Obsidian's native auto-direction.
2. **Self-Contained HTML (`HtmlExporter`):**
   * Renders Markdown via `markdown-it` with `dir="auto"` on block elements (`p`, `li`, `h1`-`h6`, `blockquote`, `table`) and clean print/screen CSS.
   * Embeds cropped PNG drawings directly as inline `data:image/png;base64,...` so the `.html` file is 100% portable in a single file.
3. **Clean Bilingual PDF + Scan Appendix (`PdfExporter`):**
   * **Front Section:** Rendered silently via `IPdfRenderer` with React-pdf, a dedicated worker, and Noto Sans Hebrew. Direction is set per block. [Renderer choice and license evidence](docs/DEPENDENCY_LICENSES.md#phase-4-pdf-renderer)
   * **Back Section (Verification Appendix):** Compressed original/warped page scans (downscaled to readable ~150 DPI JPEG) appended via `pdf-lib` (or Rust `lopdf`) with page markers / internal cross-reference links (`"Original Scan: Appendix Page N"`), toggleable on export.

---

## 5. Modular Directory Architecture

```
machberet/
├── docs/                              # WBS, Ontology, Progress Log, Work Log & ADRs
│   ├── WBS.md
│   ├── ONTOLOGY.md
│   ├── PROGRESS_LOG.md
│   └── WORK_LOG.md
├── src-tauri/                          # Tauri 2.0 Rust Shell
│   ├── src/
│   │   ├── main.rs / lib.rs
│   │   ├── commands/
│   │   │   ├── llm_proxy.rs            # CORS-free HTTP client + provider auth/keychain
│   │   │   └── fs_export.rs            # Safe vault/folder writes & asset creation
│   │   └── capabilities/               # Tauri 2.0 permissions
├── src/
│   ├── core/                           # Pure domain types & wrapper interfaces
│   │   ├── types.ts                    # PageItem, PageQuad, DrawingBox, BatchSession
│   │   ├── image/IPageProcessor.ts
│   │   ├── region/IRegionDetector.ts
│   │   ├── vision/IVisionProvider.ts
│   │   └── export/IExporter.ts
│   ├── adapters/                       # Swappable concrete implementations
│   │   ├── image/
│   │   │   ├── HomographyProcessor.ts  # v1 lightweight 4-point perspective warp
│   │   │   └── OpenCvProcessor.ts      # Optional v2 auto-corner / deskew backend
│   │   ├── region/
│   │   │   ├── ManualBoxDetector.ts    # v1 manual boxes + [DRAWING_N] masker
│   │   │   └── AutoLayoutDetector.ts   # Optional v2 ONNX/VLM box proposer
│   │   ├── vision/
│   │   │   ├── OllamaProvider.ts
│   │   │   ├── LlamaCppProvider.ts
│   │   │   ├── OpenRouterProvider.ts
│   │   │   ├── OpenAICompatProvider.ts
│   │   │   ├── PromptBuilder.ts        # Bilingual + 2-page spread + [DRAWING_N] prompt
│   │   │   └── ProviderRegistry.ts     # Dynamic model/provider registry
│   │   ├── ingest/
│   │   │   └── PdfJsIngestor.ts        # pdfjs-dist PDF -> page images
│   │   └── export/
│   │       ├── ObsidianExporter.ts
│   │       ├── HtmlExporter.ts
│   │       ├── ReactPdfRenderer.ts     # IPdfRenderer backed by the PDF worker
│   │       └── PdfAppendixExporter.ts  # PDF-Lib scan merger
│   ├── workers/
│   │   ├── image.worker.ts             # Offscreen perspective warp & crop encoding
│   │   └── pdfIngest.worker.ts         # Offscreen pdfjs-dist page rasterization
│   ├── components/
│   │   ├── ingest/                     # Dropzone + thumbnail strip + drag reorder
│   │   ├── workspace/                  # 4-point corner handles + drawing box canvas
│   │   ├── review/                     # CodeMirror 6 BiDi editor + markdown-it preview
│   │   └── settings/                   # Provider manager (Ollama/llama.cpp/OpenRouter)
│   └── plugins/                        # Isolated future extensions (Tesseract, Excel, etc.)
└── tests/
    ├── unit/                           # Per-module automated unit tests
    ├── integration/                    # Cross-module + real external library integration suites
    └── fixtures/                       # Synthetic & real Hebrew/English + diagram test pages
```

---

## 6. Phased Incremental Build Roadmap (Structured for WBS)

### **Phase 0: Core Scaffolding & Domain Contracts**
* Initialize Tauri 2.0 + React + TypeScript + Tailwind workspace (Windows & Linux targets).
* Configure automated testing harnesses (`Vitest` + Testing Library, `cargo test`, integration fixture runner) and CI license/lint checks.
* Define core wrapper interfaces (`IPageProcessor`, `IRegionDetector`, `IVisionProvider`, `IExporter`, `IPdfRenderer`) and batch session store.
* Configure Rust secure storage + HTTP proxy command skeleton (with unit + local HTTP mock integration tests).

### **Phase 1: Ingestion, Manual 4-Point Warp & Drawing Box Masking**
* Implement image loader with EXIF orientation normalization + `pdfjs-dist` PDF-to-page unpacker.
* Build thumbnail batch list with automatic timestamp/filename sorting and drag-to-reorder.
* Implement `HomographyProcessor` inside a Web Worker + interactive 4-corner drag canvas (supporting single pages & open 2-page spreads).
* Implement manual drawing box tool (`ManualBoxDetector`) producing clean `drawing_N.png` crops + `[DRAWING_N]`-masked VLM images.
* **Tests:** Automated unit tests for batch store/sorting/coords + integration tests running real `pdfjs-dist` unpacking and image warp/crop pipelines on fixture pages.

### **Phase 2: Modular AI Vision Engine (Local & Cloud)**
* Implement Rust CORS-free HTTP proxy + Provider Settings UI (add/edit/test endpoints & API keys).
* Implement adapters for **Ollama**, **`llama.cpp`**, and **OpenRouter / OpenAI-v1** with dynamic model listing and per-model capability controls (`thinking`, `temperature`, max resolution, spread direction).
* Implement `PromptBuilder` (equal Hebrew/English, `[[DRAWING_N]]` inline marker contract) and sequential page-by-page stitching using trailing Markdown context.
* **Tests:** Unit tests for capability/parameter mapping & prompt stitching + integration tests through the Rust HTTP proxy (`reqwest`) against a local test HTTP server.

### **Phase 3: Pre-Export Review, Obsidian Markdown & Self-Contained HTML**
* Build split-pane Review Screen using `CodeMirror 6` (native per-line BiDi) + `markdown-it` live preview with inline drawing rendering + *"Skip Review / Direct Export"* toggle.
* Implement `ObsidianExporter` (`note.md` + `assets/` PNGs, relative links default + wikilink option).
* Implement `HtmlExporter` (single-file HTML with embedded base64 PNGs and `dir="auto"`).
* **Tests:** Component/unit tests for BiDi review behavior + integration tests running real `markdown-it` rendering and Obsidian/HTML file-bundle exports on bilingual fixtures.

### **Phase 4: Clean Bilingual PDF + Scan Appendix & Batch Split Mode**
* Render clean Hebrew/English PDF with inline drawings through `IPdfRenderer`. The implementation uses React-pdf in a worker.
* Integrate `pdf-lib` appendix merger to append compressed (~150 DPI) original/warped scan pages at the end of the PDF with section/page cross-references (toggleable).
* Add `[Single Combined Note | Separate Note per Page]` batch export radio option.
* **Tests:** Integrate React-pdf, PDF-Lib, and PDF.js to verify selectable bilingual text, compressed verification scans, navigation, and both note modes.

### **Phase 5: Automation Upgrades & Mobile Port (Future Expansion)**
* Add optional `OpenCV.js` (`jscanify`) / Rust auto-corner detection (pre-filling the 4 handles, with 2-page spread detection mode).
* Add optional auto-drawing box proposals (ONNX layout model or grounded VLM bbox suggestions) feeding into the manual box editor as editable defaults.
* Prioritize preview-first desktop batch scanning before Android setup. Use automatic crop previews with optional per-image edits, investigate missing drawings on real notebook scans, and compare the single-model and separate layout/OCR workflows in [WBS-5.9](docs/WBS.md#wbs-59--preview-first-batch-scanning-and-local-ocr-modes).
* Configure Tauri 2.0 mobile targets (iOS & Android), camera capture, and LAN bridge to Desktop Ollama / `llama.cpp`.
* Evaluate OCR engines on the same pages, prototype digital PDF text extraction, and evaluate curled-page correction and optional specialized OCR. See [Phase 5 in the work breakdown](docs/WBS.md) and the [OCR project comparison](README.md#ocr-project-comparison).

### **Deferred Optional Plugins (Outside Core Roadmap)**
* Offline `Tesseract.js` adapter for printed text.
* Spatial table extraction + `.xlsx` (`exceljs`) & `.docx` exporters.
* Word-coordinate Sandwich PDF overlay for printed scans.
