# Machberet workspace

`src/main.tsx` mounts the React application. `src-tauri/src/main.rs` delegates desktop startup to the Tauri library so mobile targets can use the same entry point later. `src-tauri/crates/machberet-backend` is reserved for native services that can be tested without starting a WebView.

## Domain contracts

`src/core/types.ts` follows `ONTOLOGY.md`. The image, region, PDF ingestion, vision and export interfaces expose encoded bytes and application types. `IPdfIngestor` yields one encoded page at a time so callers can consume each page before requesting the next. `pageValidation.ts` validates supported source MIME types, clockwise convex crop geometry, drawing box shape and forward workflow transitions. The adapters check image dimensions and region overlap when processing a page.

`createBatchStore` opens an independent in-memory `BatchSession`. Adapters can register a release callback per page. The store releases resources after page removal or batch clearing, even when one release fails. It keeps ordering and processing metadata observable with Zustand; adapters own encoded images and other per-page resources.

## Ingestion workspace

`ImageLoader` uses ExifReader for capture dates and the browser decoder for EXIF orientation. It closes each full-size bitmap after drawing a preview capped at 512 pixels on its longest edge. The session retains the original file for later cropping. Removing a page or leaving the workspace releases its thumbnail object URL and the session's reference to the encoded image.

`PdfJsIngestor` uses PDF.js's parser and renderer workers directly. It reads one page per iterator request, caps the raster at 2400 pixels on its longest edge, and frees the page canvas before yielding the encoded PNG. The thumbnail strip shows separate file and page counts. Each PDF thumbnail displays its original page number and the PDF's total below the filename, where long filenames cannot hide it. The build ships the workers and their JavaScript scan decoders with upstream notices. Installed system fonts supply standard font fallback. PDFs requiring a password have no prompt in the current workspace.

Choose files with the native Tauri dialog on desktop and the browser picker in Vite. Choose folders with the browser file input or drop them into the workspace. Each import sorts its newly added pages by available EXIF time and natural filename, with undated files after dated ones. Pages with the same sort keys retain their input order. A failed file leaves pages already imported available for use. Reorder with the drag handle or the earlier and later buttons. The filesystem plugin reads only paths selected through the native dialog.

The importer compares SHA-256 digests within the current batch before decoding. A repeat skips pages already in the batch even when the file has been renamed or copied. The first imported copy supplies the display name. A PDF retry can add missing pages after an import error or page removal. Files with the same name and different contents are kept separately. PDF pages retain their own page numbers even when visually identical. [Web Crypto file hashing](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API/Non-cryptographic_uses_of_subtle_crypto)

## Perspective correction

For an optional starting crop, select **Crop**, check **Two-page spread** if both leaves should stay together, then choose **Auto-detect corners**. Check all four handles before applying. **Reset corners** returns to the full image. **Cancel** discards the draft. If detection fails or finds no clear outline, you can continue with the current handles and preview.

The image worker loads the [detector](./DEPENDENCY_LICENSES.md#phase-5-corner-detection) only on request. It decodes a single EXIF-oriented image, reads at most 1000 pixels on the longer side, releases the bitmap and canvas, then maps the proposed corners back to the source dimensions. The adapter requires at least 0.6 mean edge support and a clockwise, convex, in-bounds boundary. Spread mode declines portrait proposals to avoid selecting one leaf. These are heuristics. Low contrast, a strong vertical fold, or a tall spread can require manual placement. The worker terminates after each request, including failures and cancellation.

Select **Crop** on an imported page, drag the four corners to the paper edges, and choose **Preview crop** or **Apply crop**. Use arrow keys to move a focused corner and hold Shift for a larger step. Toggle **Two-page spread** to keep both notebook pages together at a higher resolution limit. **Apply crop** saves the corrected PNG and replaces the thumbnail. Reopening the crop shows the original image and restores the saved corners and appearance setting.

`HomographyProcessor` transfers one encoded image to a Web Worker per request. The worker decodes with EXIF orientation, crops to the quadrilateral's bounding rectangle for readback, and uses the four labeled corners to solve the inverse mapping with `ml-matrix`. It samples using bilinear interpolation and writes a PNG. The long-edge limits are 512 pixels for previews, 2400 for single-page output, 3200 for spreads, and 3600 for the worker's source readback. The two cleanup presets use global contrast and a black-and-white threshold. The worker closes its decoded bitmap and clears its canvas buffers. Closing the crop editor cancels active work and releases the preview.

The inherited `perspective-transform` package was replaced after the reuse check. ImageJS supports perspective warping but its installed graph includes a license declaration outside the repository allowlist. The scanner package's worker-ready warp subpath also comes with Svelte and plugin peer dependencies. The smaller MIT linear algebra dependency handles the matrix solve. The application supplies pixel-edge sampling and preserves the user's corner order. [ImageJS perspective transform](https://api.image-js.org/functions/index.getPerspectiveWarp.html), [Scanner package](https://www.npmjs.com/package/@xcwds/plugin-scanner), [ml-matrix](https://www.npmjs.com/package/ml-matrix)

## Drawing boxes and masks

After applying a crop, select **Mark drawings**. Drag a box around each drawing. Select a box on the page or in the list, then drag either corner handle to resize it. Focused resize handles also accept arrow keys, with Shift for a larger step. Use **Remove** to delete a box. Boxes can share an edge. Removing one closes the gap in page-local numbering.

For local suggestions, get the [PP-DocLayout-S ONNX file](https://huggingface.co/stefanj0/PP-DocLayout-S-ONNX/resolve/7e851b9e5ad66613d7318a3213ab3336ebe0a514/pp_doclayout_s.onnx). Enable **Two-page spread** when cropping an open notebook. In **Mark drawings**, choose the downloaded model and select **Suggest drawing boxes**. The choice is available until you close or reload the app.

The model looks for pictures and charts on the corrected page. On a spread, it runs once per half and maps each proposal back to the shared page. Check that each box covers the drawing and leaves adjacent writing visible. Suggestions that overlap existing boxes are skipped. Use manual placement for drawings across the fold and for areas the model misses. The page and checkpoint stay on the device. **Cancel** ends any running detection and discards the draft.

Choose **Preview mask** to inspect the framed `[DRAWING_N]` placeholders. If a box is too small to fit its label, enlarge it and retry. **Save drawing boxes** keeps the masked PNG and the original drawing crops in the batch. Pages without drawings can be saved with zero boxes. **Cancel** discards edits made since opening the editor. Applying a changed crop clears its saved boxes and generated images.

`ManualBoxDetector` uses the image worker and the native Canvas 2D crop and PNG encoding APIs. It decodes one corrected page, extracts each asset from the original bitmap, and masks a separate full-size canvas. It reuses one crop canvas and closes or clears decoded buffers before returning. No additional dependencies are needed. [Canvas source-rectangle cropping](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/drawImage), [OffscreenCanvas PNG encoding](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)

## Transcription prompts and drawing references

`buildTranscriptionPrompt` keeps Hebrew and English in logical text order and asks the provider to preserve the source Markdown structure. It supports single pages and the automatic, right-first, and left-first spread settings. The last 300 graphemes of the previous page can be included as a quoted excerpt. The request maps each framed `[DRAWING_N]` label in the image to the corresponding `[[DRAWING_N]]` marker at its reading position.

`resolveDrawingMarkers` uses the existing CodeMirror Markdown parser to replace markers without rewriting adjacent text. It emits relative image links by default and supports Obsidian wikilinks. Repeated markers produce one image. Missing markers place the associated images separately, and unknown labels remain literal text. Each of these cases produces a review warning. These modules are ready for the provider adapters and the batch transcription workflow.

## Native provider connection

The Windows backend uses Credential Manager and the Linux backend uses Secret Service. Keys are scoped to the provider ID and normalized base URL. The frontend can save a key, check whether one exists, or remove it. The native connection check tries the model-listing route for the selected provider and returns the HTTP status on success. The native HTTP client disables redirects and system proxies. The commands are available to the main Tauri window. [Tauri capabilities](https://v2.tauri.app/security/capabilities/)

`rustHttpClient.ts` sends `ProviderRequest` to list models or transcribe a masked page. Each adapter supplies the JSON payload for its provider. The proxy selects the provider route, preserves the configured base path, and requests one complete JSON response. It caps request bodies at 64 MiB and response bodies at 8 MiB. The defaults are 10 seconds for model listing and 120 seconds for transcription. Callers can set a timeout up to 10 minutes. `AbortSignal` cancels the corresponding native request, including while it is reading a response. [Reqwest response APIs](https://docs.rs/reqwest/latest/reqwest/struct.Response.html), [Tokio cancellation signal](https://docs.rs/tokio/latest/tokio/sync/oneshot/index.html)

Requests can use an anonymous LAN endpoint or a key retrieved from native storage. A saved key can use a bearer token or a custom API-key header such as `x-api-key`. The HTTPS requirement for authenticated requests also applies to LAN hosts. Failures return typed codes such as `AuthFailed`, `RateLimited`, `TimedOut`, or `Cancelled`.

## Local vision providers

`OllamaProvider` lists installed models and reads each model's vision and thinking controls. It sends the masked PNG as base64 in the native chat request. If the native chat route is unavailable, it uses the OpenAI-compatible chat endpoint and maps the same thinking selection to `reasoning_effort` when supported. [Ollama model information](https://github.com/ollama/ollama/blob/main/docs/api.md#show-model-information) · [Ollama chat compatibility](https://docs.ollama.com/api/openai-compatibility)

`LlamaCppProvider` uses `/v1/models` and reads `/props` for the loaded model's vision and reasoning settings. It uses model-list metadata for unloaded router models, and its properties requests disable model autoload. Older servers that omit vision metadata need to report vision through `/props` before Machberet can send an image. [llama.cpp server API](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)

Both adapters use the bilingual prompt and send only the masked page supplied by the workflow. The image worker sends PNG bytes unchanged at or below the recommended size and downscales larger pages by their longest edge while keeping their aspect ratio. The local manifests use the existing 3200-pixel spread limit.

`OnnxVisionProvider` is a separate local OCR option that bypasses the native HTTP proxy. In model settings the user picks an `.onnx` OCR checkpoint (for example Rivok's `server-svtrv2/ctc.int8.onnx`), an optional character list (`charset_v2f.txt` with one character per line, a JSON string array, or a JSON object with an `alphabet`/`characters`/`chars`/`vocab` array), the model family (`PaddleOCR / Rivok CTC` default, or `HeOCR handwriting`), the input height (48 for PP-OCR line recognizers, 64 for HeOCR handwriting), and whether to read the page line by line. The adapter runs it in `ocr.worker.ts` through the already bundled ONNX Runtime Web. Model bytes stay in session memory only and are never bundled or written to browser storage.

In line mode the worker finds text-line segments with `findTextLineBands` (`src/core/ocr/lineBands.ts`): a local-mean adaptive ink mask, bilinear block-median background grid suppression gated by detrended autocorrelation and thin long spans (with strip-based drifting-column detection for photographed grids), connected-component noise/border/giant filtering, skew estimation over ±10°, deskewed row projection with gap merging, horizontal-gap splitting for columns, and rejection of tiny or tall sparse drawing bands. Each line is cropped with padding. For `paddle_ctc` the crop is resized to the configured height, right-padded with white to a multiple of 16, converted RGB → BGR, normalized `(x / 255 - mean) / std`, and decoded with greedy CTC (`src/core/ocr/ctcDecoding.ts`: class 0 blank, 1..N characters in order, N+1 space). For `heocr_handwriting` the crop is converted to grayscale ink-on-white (`1 - gray / 255`), resized to height 64 and width rounded up to a multiple of 4 clamped to 4..2048, fed as `[1, 1, 64, width]` to the `pixels` input when present, decoded against the alphabet JSON (class 0 blank, 1..N alphabet order), and converted from HeOCR visual order to logical Unicode order for Hebrew (`src/core/ocr/visualOrder.ts`). Decoded lines are arranged by `orderOcrLines` (`src/core/ocr/readingOrder.ts`): segments are clustered into columns by x-overlap, columns are read RTL-first for Hebrew or LTR-first for Latin, wide lines act as full-width separators, and large paragraph gaps become blank lines. The worker releases the session, input tensors, canvases, and bitmaps in `finally` blocks; encoder-decoder OCR models remain unsupported. A real local checkpoint can run in the browser suite via `VITE_MACHBERET_ONNX_OCR_TEST_MODEL`, with optional `VITE_MACHBERET_ONNX_OCR_TEST_VOCAB` and `VITE_MACHBERET_ONNX_OCR_TEST_INPUT_SIZE`.

## Cloud vision providers

`OpenRouterProvider` uses the model catalog's image input, text output, and supported parameters to populate its capability manifests. It sends supported thinking levels in `reasoning.effort` and omits the off setting for models that require reasoning. OpenRouter transcription uses a bearer key from native storage. [OpenRouter model catalog](https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties) · [OpenRouter reasoning](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens)

`OpenAICompatProvider` accepts a configurable API base URL. It uses capability metadata when a server provides it. For an ID-only catalog, the caller supplies a per-model capability manifest keyed by the exact model ID. The manifest can include supported `reasoningEfforts` and a recommended image size. The adapter sends `reasoning_effort` and `temperature` only for supported settings. Both cloud adapters use the existing image worker, bilingual prompts, and native HTTP proxy. [OpenAI model list](https://developers.openai.com/api/reference/resources/models/methods/list) · [Chat Completions](https://developers.openai.com/api/reference/resources/chat)

## Transcribe, review, and export

1. Open **Provider settings**. Choose a provider and enter its endpoint. Save an API key if the server requires one.
2. Select **Test connection**, choose a vision model, and select **Use model**. For a compatible server that lists model IDs alone, confirm image input and text output for the model you choose.
3. Import your scans and apply a crop to every page. Use **Mark drawings** for any sketch you want to keep as a PNG. Arrange the thumbnails in the order you want them transcribed.
4. Choose a note title and either **Single combined note** or **Separate note per page**. Select **Transcribe batch**. For a cancelled or failed run, **Resume transcription** keeps completed pages. Changing batch input, its title, or its provider settings clears the saved transcription.
5. Edit the Markdown beside its live preview, or enable **Skip review and go to export** before starting the batch. In the export controls, choose a format and select **Export note** to open the folder picker.

Obsidian Markdown writes a note and a folder of drawing PNGs. Its default links work in ordinary Markdown renderers, and the wikilink option switches drawing embeds to Obsidian syntax. Self-contained HTML embeds its drawing images and styling in one document. Its separate bundle folder lets both formats coexist in the same selected parent. Preview and HTML rendering use automatic direction on each paragraph, heading, list item, quote, and table. [CodeMirror](https://codemirror.net/) · [markdown-it](https://markdown-it.github.io/markdown-it/)

**Clean PDF** creates selectable bilingual text with the drawing PNGs inline. Enable **Include verification scans** to append the corrected or original imported page images. The clean note links to each source scan, and each scan links back to the clean note. An image worker compresses each scan as a JPEG sized for approximately 150 DPI. Wide scans use landscape pages. The original option uses the imported raster for PDF pages.

In separate-note mode, **Page to review** selects the draft to edit. **Export notes** writes the current format for the entire batch in a single folder-selection operation. Each note lives in its own `page-N/` subfolder with local links to its drawing assets. A two-page spread exports as one note in this mode.

## Native export writer

`TauriExportWriter` submits prepared Markdown, HTML, or PDF files and optional `assets/*.png` drawings to `write_export_bundle`. The native dialog lets the user select the parent folder. Each export has its own named subfolder and a manifest that lists the files Machberet wrote. [Tauri dialog plugin](https://v2.tauri.app/plugin/dialog/)

If the subfolder already contains a Machberet export, the app asks the user to confirm replacement. Cancelling the folder picker or replacement returns no receipt. An unrelated folder or a bundle with extra files triggers an error. The writer stages the replacement on the same filesystem before moving the old bundle. If publishing fails, it restores the old bundle or reports where the backup is kept. [Exclusive directory rename](https://docs.rs/renamore/latest/renamore/)

`WBS-3.2` uses this command to save rendered Obsidian notes and drawing assets. The export command is desktop-only at this stage.

## Development checks

Run these commands from the repository root after installing the project dependencies. Tauri lists the platform-specific system prerequisites for Windows and Linux. [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/)

```powershell
npm ci
npm run lint
npm test
npm exec -- playwright install chromium
npm run test:browser
npm run build
npm run check:licenses
cargo fmt --manifest-path src-tauri/Cargo.toml --all --check
cargo clippy --manifest-path src-tauri/Cargo.toml --workspace --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --workspace
npm run tauri -- build --no-bundle
```

Use `npm run dev` and open `http://localhost:1421` for the browser shell. Use `npm run tauri -- dev` for the desktop shell, which connects to the same development URL. Start at [PROGRESS_LOG.md](./PROGRESS_LOG.md) and [WORK_LOG.md](./WORK_LOG.md) when resuming implementation.

Set `$env:MACHBERET_TEST_BROWSER_CHANNEL = 'msedge'` before `npm run test:browser` to use an installed Microsoft Edge on Windows. Desktop CI runs the browser tests in Chromium on both platforms.

To build the Windows NSIS installer, run `npm run tauri -- build --bundles nsis -- --locked` on Windows. For the Debian package, run `npm run tauri -- build --bundles deb -- --locked` on Linux. Look under `src-tauri/target/release/bundle/` for the package. Add `--debug` before `--bundles` for a local debug package under `src-tauri/target/debug/bundle/`.

Run `cargo deny --locked check licenses` from `src-tauri` with `cargo-deny` installed. The npm audit covers the complete lockfile, including CI and build tools. The Rust audit covers the Windows and Linux dependency graphs, including development dependencies. Both gates enforce the allowlist in `AGENTS.md` and the approved versions in [Dependency license audit](./DEPENDENCY_LICENSES.md).

### Preview regions (experimental)
After applying a crop, open **Mark drawings → Preview regions**. Local contrast and connected cells estimate writing (blue), drawings (green) and uncertain areas (dashed orange). Hide regions to compare with the scan. These estimates never affect saved boxes, masks or exports. Mark and save drawings separately. Each leaf uses a maximum 960 px working edge and displays up to 100 areas. Faint strokes can disappear, grid lines can connect unrelated marks and drawings crossing the fold can split.

Preview regions starts grouped. Use Show fragments / Show groups when links exist. Grouping runs separately per leaf. It links nearly identical boxes, short gaps between aligned drawing fragments, and contained labels of any kind. Faint writing beside a sketch keeps its own label, and very large combined outlines stay separate. Partial overlaps can remain separate. The toggle reuses the same detections without reprocessing. The 100-area limit applies before grouping.
