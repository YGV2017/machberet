# Application Ontology — Machberet

> **Purpose:** Single canonical vocabulary for all agents, UI copy, TypeScript domain types (`src/core/`), Rust structs (`src-tauri/`), VLM prompts, and documentation.  
> **Rule:** Never introduce synonyms or conflicting entity names (e.g., don't call a `PageItem` a `DocumentSlide` or `DrawingAsset` a `SketchImage`) without updating this ontology first.

---

## 1. Domain Entity Relationship Overview

```mermaid
erDiagram
    BatchSession ||--|{ SourceInput : "accepts"
    SourceInput ||--|{ PageItem : "unpacks into"
    PageItem ||--o| PageQuad : "bounded by"
    PageItem ||--o| WarpedPage : "normalizes to"
    WarpedPage ||--o{ DrawingBox : "contains"
    DrawingBox ||--|| DrawingAsset : "crops to"
    WarpedPage ||--|| MaskedPage : "masks drawings into"
    MaskedPage ||--o| TranscribedPage : "processed by VisionProvider"
    BatchSession ||--|{ ReviewDocument : "assembles"
    ReviewDocument ||--|{ ExportBundle : "writes"
    ExportBundle ||--o| ScanAppendix : "optionally attaches"
```

---

## 2. Canonical Entities & Definitions

### 2.1 Ingestion & Session Context
| Canonical Term | Definition | Key Attributes / Rules |
| :--- | :--- | :--- |
| **`BatchSession`** | A single ephemeral one-way digitization run (from drop/ingest until export). Not persisted as a long-term project DB in v1. | `id`, `pages: PageItem[]`, `exportMode: BatchExportMode`, `skipReview: boolean`, `providerConfig` |
| **`BatchExportMode`** | Controls how multi-page inputs map to output notes. | `'single_note'` (default) \| `'per_page_note'` |
| **`SourceInput`** | Raw user-supplied file entering the pipeline. | `fileName`, `mimeType` (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), `capturedAt?` (EXIF) |
| **`LoadedImage`** | Source metadata, EXIF-oriented full image dimensions, and one capped preview produced by `IImageLoader`. | `sourceInput`, `width`, `height`, `preview` |
| **`ImagePreview`** | An encoded display image owned by its caller until release. | `url`, `width`, `height`, idempotent `release()` |
| **`PageItem`** | One logical page unit in the `BatchSession` (either one image file, one PDF page, or one open 2-page notebook spread). | `id`, zero-based `orderIndex`, `sourceInputId`, `status: PageStatus`, `isTwoPageSpread`, `quad?`, `drawingBoxes` |
| **`PageStatus`** | Lifecycle state of a `PageItem`. | `'ingested'` → `'cropped'` → `'masked'` → `'transcribing'` → `'transcribed'` → `'reviewed'` \| `'failed'` |
| **`IngestedPage`** | Encoded source page produced by `IPdfIngestor`. | One-based `pageNumber`, source PDF `pageCount`, `imageBytes`, `width`, `height` |
| **`ImportedPage`** | In-memory image and preview for a `PageItem` in the ingestion workspace. | `id`, `sourceInput`, optional PDF `pageNumber` and `pageCount`, encoded `image`, oriented `width` and `height`, `preview` |

`BatchSession` holds page metadata. Adding a page can transfer a cleanup callback to the store for preview URLs and image buffers. The store releases it once when the page leaves the batch. Changing a crop resets the page to `ingested` and clears drawing boxes because their coordinates refer to the previous warped image. Changing drawing boxes on a cropped page resets it to `cropped` so the next transcription uses a fresh mask.

A failed or cancelled transcription can retry from the first missing `TranscribedPage` within the current batch and settings. Changing the input or transcription settings invalidates the cached transcripts and returns prepared pages to `masked`.

`SourceInput.capturedAt` uses ISO 8601. An EXIF UTC offset is normalized to UTC; camera timestamps without an offset retain their local clock value.

Within a `BatchSession`, a `SourceInput` is identified at import by its SHA-256 content digest. The filename from its first successfully imported page supplies the display name. Identical copies add only pages absent from the batch, even under different filenames. PDF page numbers distinguish different pages of the same source, including pages with identical content.

### 2.2 Geometry & Drawing Isolation Context
| Canonical Term | Definition | Key Attributes / Rules |
| :--- | :--- | :--- |
| **`PageQuad`** | Clockwise 4-corner paper boundary in oriented source-image coordinates. Coordinates refer to pixel edges and span `0..width` and `0..height`. | `topLeft`, `topRight`, `bottomRight`, `bottomLeft`, `isTwoPageSpread` |
| **`Point2D`** | One point in image pixels with the origin at the top left. | Finite `x`, `y`, with `x` increasing rightward and `y` downward |
| **`EnhanceMode`** | Visual normalization preset applied during perspective warping. | `'original'` \| `'clean_color'` \| `'bw_doc'` |
| **`WarpedPage`** | Flattened, perspective-corrected, EXIF-normalized PNG produced by `IPageProcessor`. A two-page spread stays one wide image. | `imageBytes`, `width`, `height`, `enhanceMode` |
| **`DrawingBox`** | User-marked (or auto-proposed) rectangle on a `WarpedPage` isolating a diagram/sketch that OCR must **not** transcribe. | `id`, `index` (`1..N`), `x`, `y`, `width`, `height`, `label?` |
| **`DrawingAsset`** | Unmasked PNG crop extracted from a `WarpedPage` at a `DrawingBox`. Saved cleanly for Markdown/HTML/PDF embedding. | `boxId`, `assetFileName` (`<slug>-drawing-N.png`), `pngBytes`, `width`, `height` |
| **`MaskedPage`** | Copy of `WarpedPage` sent to an `IVisionProvider`, where each `DrawingBox` is covered by a framed `[DRAWING_N]` placeholder tag. | `pngBytes`, `drawingRefs: string[]` (`["DRAWING_1", ...]`) |

**Auto-detect corners** asks `IPageProcessor.detectPageBoundary` for an editable `PageQuad`. **Two-page spread** requests a single outer boundary around both leaves. A missing boundary returns `null` and leaves the handles in place. Only **Apply crop** saves the edited boundary.

**Suggest drawing boxes** asks `IRegionDetector.suggestDrawingBoxes` to run the selected local **layout model** on a `WarpedPage`. Suggested `DrawingBox` entries join the editable draft where they fit beside existing boxes. Only **Save drawing boxes** commits them. The selected layout model file is held for the current app session.

Drawing boxes use integer pixel edges in the corrected `WarpedPage`. Boxes can touch edges and must have disjoint interiors. Their 1-based indices follow creation order within each page and close gaps after deletion. Changing the crop clears the saved boxes and derived images. `IRegionDetector.prepare` returns `PreparedRegions`, the `MaskedPage` together with its unmasked `DrawingAsset` PNGs. `assetFileName` is `<note-slug>-drawing-N.png` when a note slug is known, and `drawing_N.png` for the in-memory, page-local preparation before export naming. Pages with zero boxes reuse the corrected PNG and have empty drawing references.

### 2.3 Vision AI & Continuity Context
| Canonical Term | Definition | Key Attributes / Rules |
| :--- | :--- | :--- |
| **`VisionProvider`** | Configured AI backend implementing `IVisionProvider` (local or remote). | `id`, `name`, `kind: ProviderKind`, `baseUrl`, `hasStoredApiKey` |
| **`ProviderKind`** | Supported backend families. | `'local_ollama'` \| `'local_llamacpp'` \| `'openrouter'` \| `'openai_compat'` \| `'local_onnx'` |
| **`ProviderEndpoint`** | A provider configuration's identity and base URL for native credential and connection commands. | `providerId`, `baseUrl`. The normalized endpoint and provider ID identify a stored credential. |
| **`ProviderConnection`** | Result of the native connection check to the selected provider's model listing endpoint. | HTTP `status` on success, a typed `ProviderError` otherwise. |
| **`ProviderRequest`** | Native transport request for listing models, reading local model capabilities, or transcribing one masked page. | `endpoint`, `kind`, `operation`, `auth?`, `timeoutMs?`. The `describeModel` operation supplies a local model ID. Transcription carries provider-specific JSON. Authentication selects a saved key and its header format. |
| **`ProviderError`** | Stable native provider failure code. | Covers invalid settings, missing or rejected authentication, insecure key transport, unreachable network, timeout, rate limits, cancellation, and invalid or oversized provider responses. |
| **`ModelCapabilities`** | Per-model capability manifest governing request payload construction. | `supportsVision`, `supportsThinking`, `thinkingLevels?`, `thinkingStyle`, `supportsTemperature`, `supportsBoxProposal?`, `maxRecommendedImagePx` |
| **`VisionModel`** | A selectable model advertised by an `IVisionProvider`. | `id`, `label`, `capabilities` |
| **`OnnxModelConfig`** | Session-scoped tensor settings for a user-supplied ONNX OCR checkpoint loaded through the local ONNX worker. Weights are BYOK and never bundled. | `id`, `inputSize` (line height in line mode), `lineMode?` (default true: split the page into text lines), `modelFamily?` (`'paddle_ctc'` default \| `'heocr_handwriting'` grayscale 64 px ink-on-white HeOCR line model), `mean`, `std`, `vocab?` (character list in class order), `maxRecommendedImagePx`. For `local_onnx`, `ProviderProfile.baseUrl` holds the model ID and the registry stores its bytes only for the current session. |
| **`LineBand` / `RecognizedLineBand`** | A detected text-line segment from `src/core/ocr/lineBands.ts` (pixel-space ink bounds and vertical gap) and its decoded text passed to `src/core/ocr/readingOrder.ts`. | `LineBand`: `top`, `bottom`, `left`, `right`, `gapBefore`. `RecognizedLineBand`: those bounds plus `text`. Columns are clustered by x-overlap and ordered RTL-first for Hebrew / LTR-first for Latin; wide lines act as full-width separators. |
| **`BoxDetectionMode`** | Selectable drawing-box proposal source. | `'opencv'` (default) \| `'vlm'` (requires a model with `supportsBoxProposal`) \| `'layout'` (PP-DocLayout-S) |
| **`VisionUsage`** | Token counts supplied by the provider when available. | `promptTokens`, `completionTokens` |
| **`ProviderConfig`** | Selected provider and model options for one `BatchSession`. | `providerId`, `modelId`, `temperature?`, `thinkingLevel?`, `spreadDirection?`. Credentials stay in the native store. |
| **`ProviderProfile`** | Editable endpoint settings for one provider kind. | `kind`, `baseUrl`, optional `manualVisionModel` for a compatible catalog without capabilities. |
| **`ProviderSelection`** | The provider profile and inference options selected for transcription. | `profile`, `config`. The registry remembers selections and obtains key availability from the native store. |
| **`SpreadDirection`** | Reading order hint for open 2-page notebook spreads. | `'auto'` \| `'rtl_spread'` (Right → Left for Hebrew) \| `'ltr_spread'` (Left → Right for English) |
| **`VisionRequestOptions`** | Normalized per-page inference parameters passed to an adapter. | `modelId`, `temperature?`, `thinkingLevel?`, `spreadDirection?`, `isTwoPageSpread?`, `drawingRefs?`, `previousPageTailMarkdown?` |
| **`TranscriptionPrompt`** | Provider-independent instruction and request text for one `MaskedPage`. | `system`, `user`. The request includes the reading order, page-local drawing markers and up to 300 graphemes of previous-page Markdown when present. |
| **`TranscribedPage`** | Raw Markdown returned for one `MaskedPage`, containing `[[DRAWING_N]]` inline markers before/after asset link resolution. | `pageId`, `rawMarkdown`, `resolvedMarkdown`, `usage?`, `warnings?` |

### 2.4 Review & Export Context
| Canonical Term | Definition | Key Attributes / Rules |
| :--- | :--- | :--- |
| **`ReviewDocument`** | Assembled bilingual Markdown + referenced `DrawingAsset[]` ready for optional CodeMirror 6 editing prior to export. | `slug`, `title`, `markdown`, `assets: DrawingAsset[]`, `sourcePageIds: string[]`. Drawing filenames use the document slug and indices within that note. |
| **`BatchReview`** | The transcription result shown for editing and exported as a unit. | `slug`, `title`, `documents`, `pages`. In separate-note mode each document has one source page and its own numbered drawing assets. |
| **`MarkdownLinkStyle`** | Image reference syntax used in Markdown exports. | `'relative_markdown'` (`![Drawing 1](assets/...)`, default) \| `'obsidian_wikilink'` (`![[...]]`) |
| **`ExportBundle`** | Output artifact package written by an `IExporter`. | `targetDir`, `obsidianFiles?`, `htmlFile?`, `pdfFile?` |
| **`ExportWriteRequest`** | A named bundle of prepared files for the native writer. | `bundleName`, `files` with `relativePath` and `bytes`. The writer creates a folder for the bundle inside the selected directory. Separate notes use `page-N/` subfolders within one published bundle. |
| **`ExportReceipt`** | Result returned after the native writer publishes a bundle. | `directory`, `files`, optional `cleanupPending`. Cancellation returns no receipt. |
| **`ScanAppendix`** | Compressed (~150 DPI JPEG) sequence of original/warped `PageItem` scans appended at the end of a Clean PDF for human verification. | `enabled: boolean`, `maxDpi: 150`, `pageLinks: Array<{ sourcePageIndex: number; appendixPdfPage: number }>` |

### 2.5 Extension Context (Outside Core v1)
| Canonical Term | Definition | Placement |
| :--- | :--- | :--- |
| **`PluginExtension`** | Deferred optional capability (`Tesseract.js`, DBSCAN tables, `.xlsx`, `.docx`, Sandwich PDF) strictly isolated from `src/core/` and `src/adapters/`. | `src/plugins/<plugin-name>/` |

---

## 3. Standard Marker & File Naming Conventions
* **VLM Visual Placeholder (inside image):** `[DRAWING_1]`, `[DRAWING_2]`, ...
* **VLM Inline Text Marker (in raw Markdown):** `[[DRAWING_1]]`, `[[DRAWING_2]]`, ...
* **Marker resolution:** A page-local reference maps to its `DrawingAsset`. An unresolved reference stays as literal text with a review warning. A repeated reference embeds once. Missing images are added separately with a review warning.
* **Exported Drawing Filename:** `<note-slug>-drawing-<N>.png` inside `assets/`
* **BiDi Directionality Rule:** Never use `dir="rtl"` globally. Preview and HTML block elements derive `dir` from their text — `rtl` for pure Hebrew, `ltr` for pure English, `auto` for mixed or neutral runs (`src/core/bidi/blockDirection.ts`); the CodeMirror editor applies the same derivation per line.

- **InkRegion** — temporary corrected-page rectangle estimated from local contrast, labeled writing, drawing or uncertain. Preview regions never mask pixels or create DrawingBoxes.

- **InkGroup** — preview-only envelope of linked InkRegions on one leaf. Members retain their original rectangles. Links describe duplicates, containment, aligned writing or drawing fragments. Show fragments switches back to the original rectangles.
