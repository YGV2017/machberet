# Machberet handoff · 2026-12-23 · OCR line segmentation continuation

## State

- Working dir: `C:\work\mydev\my_doc_dcanner`. HEAD `27dbd74`.
- The older `docs/HANDOFF_2026-12-19.md` task (offline region grouping visual review) is complete. Continue from `docs/HANDOFF_2026-12-23.md` and this file.
- Keep all uncommitted work from 2026-12-22/23: `local_onnx` provider + line-reader mode (`src/adapters/vision/OnnxVisionProvider.ts`, `runOcrWorker.ts`, `src/core/ocr/`, `src/workers/ocr.worker.ts`, related settings/tests/docs). Existing gateway providers are unchanged.
- This session made **no production source edits**. Only untracked Node diagnostic scripts and PNG masks were added under `tmp/` (`tmp/proto-*.mjs`, `tmp/*-debug*.mjs`, `tmp/mask-*.png`, `tmp/comp-*.png`, `tmp/degrid*.png`, `tmp/clean-*.png`, etc.). They are scratch; do not commit. Keep `sample_scans/` private and uncommitted.
- Last green baseline (from prior session, not rerun now): `tsc --noEmit` pass, `npm run lint` pass, `npm test` 27 files / 103 tests, browser suite 13 files / 36 pass + 4 skip, `npm run build` pass.

## Reported problem

User loaded Rivok `server-svtrv2/ctc.int8.onnx` + `charset_v2f.txt` and reported: "It does not detect my font at all". The model is a **printed-text** recognizer; the user's page `C:\Users\yoavg\Downloads\OCR\20261222_153130.jpg` is **handwritten Hebrew**, so a handwriting model family is also required.

## This session's diagnostics (jpeg-js + pixel profiles; Edge/browser not run)

### 1. `OCR/20261222_153130.jpg` — handwritten Hebrew notepad (1645×2613)

- Beige gradient paper, **no grid**, ~21 handwritten Hebrew lines/items, numbered circles down the right margin, bottom drawings (squiggles, circled cross, trophy, `PLUS`).
- Current Otsu row projection produces giant bands because shadow/gradient/drawings keep rows continuously inked.
- Simple row projection on a local-adaptive/block-background mask with `minRowInk ≈ 0.025 * width` and `gapTol ≈ 0.004 * height` gave **21 bands matching the ~21 handwritten lines**, but:
  - lower thresholds (`0.012`–`0.018 * width`) merged lines through dots/descenders;
  - top date + first line can merge vertically (band ~128 px);
  - bottom drawing cluster merged into one tall band (~304 px) — reject drawing bands (e.g. band height > ~3.5× median band height, or overall height > threshold).
- No grid detected by autocorrelation (detrended autocorr row ~0.14, col ~0.0).

### 2. `sample_scans/20261216_142651.jpg` — grid notebook (871×1161 raw photo)

- Dark jeans top, dark spiral/shadow right edge, printed grid paper.
- Grid lines are **as dark as ink** (some vertical pixels gray ~64; typical grid contrast ~20–45 over paper). Intensity/adaptive threshold alone cannot separate grid; grid spacing ~16 px near top, increasing to ~19 px lower due to perspective; vertical grid lines are slanted/converging from perspective, horizontal grid lines are nearly horizontal.
- Important: production OCR receives the **masked corrected/rectified page** from the crop-warp pipeline (`transcriptionPipeline` sends `maskedPage.pngBytes`), not the raw photo. The raw-image diagnostic includes jeans/perspective; rectified pages should have axis-aligned grid.
- Attempts that failed:
  - global Otsu/mean projection: everything merges;
  - morphological 3×3 opening: destroys 2–3 px handwriting strokes (eroded 81k → 5k px);
  - component area/min-dimension filtering: grid crosses/pluses survive at area > 45, thin-stroke text also thin;
  - naive row/column median or raw coverage thresholds: grid rows weak in lower region, text/drawings also exceed thresholds.
- Findings that work / should drive the rewrite:
  - **Bilinear-interpolated block-median background** (blocks ~`max(12, min(48, round(min(w,h)*0.04)))`) removes gradient bias; piecewise block median alone creates false darkness in shaded blocks.
  - With `dark = bg - gray >= 6`, **per-row longest bridged dark span with ±1 row dilation and gapTol ≈ 6 px** cleanly exposes horizontal grid rows in the upper page: rows 125, 141, 156, 172, 187, 203, 218, 235, 250, 266, 283, 299, 315, 332, 348… have span ~220–500 px (~0.25–0.57 width) vs baseline ~80–100 px. Lower-page grid rows are weaker/occluded.
  - Detrended autocorrelation separates grid from non-grid: note row peak ~0.56 at lag 17/16, col peak ~0.48 at lag 18/17; hand max ~0.14 row / ~0.0 col. Use this as a grid-existence gate (beware periodic printed text lines: also require thin sharp peaks/long span).
  - Raw vertical columns drift across rows due to perspective, so fixed-column span detection fails on the raw image; rectified pages or slope-tolerant detection is needed for vertical grid lines.
- Existing `src/core/ocr/lineBands.ts` is still the old Otsu + row projection implementation (89 lines), with `LineBand { top, bottom, left, right, gapBefore }`. Keep API and existing `tests/unit/lineBands.test.ts` exact expectations green.

### 3. Newspaper WebP (850×425, printed English 2-column figure) — from prior handoff

- Still produces 2 giant bands and `(a) (b)` output; needs horizontal-gap column splitting + column reading order.

## Recommended implementation plan (next window)

1. **Rewrite `src/core/ocr/lineBands.ts`** with:
   - local-mean adaptive ink mask (choose window/delta so existing synthetic 120×80 / 100×60 rect tests keep exact pixel bboxes; local mean with radius ≥ 8 handles solid rects, whereas block median fails inside solid ink);
   - separate grid-line suppression using bilinear block-median background + thin bridged-span/peak detection (gate with detrended autocorrelation/sharpness; remove detected grid rows/cols from the analysis mask only — OCR crops still use the original bitmap);
   - connected-component noise/giant/border/drawing filtering (drop tiny specks, huge/border components, drawings; keep real words/letters);
   - skew estimation (bilinear-bin projection over angles −10..10°, refine 0.1°), deskewed row projection with gap merge;
   - horizontal-gap column splitting (gap > ~1.5× median line height) so newspaper columns become separate line segments;
   - reject drawing bands (tall, sparse) and tiny bands; keep `LineBand` shape/API; add unit tests using synthetic grid/shadow/tilted fixtures plus real-geometry regression cases if practical.
2. **Reading order in `src/workers/ocr.worker.ts`**: decode segments, cluster into columns by x-overlap, order columns RTL-first for Hebrew / LTR-first for Latin from decoded script; keep top-to-bottom within column; blank line across large paragraph gaps. Avoid splitting ordinary Hebrew word spaces (`gap > ~1.5× line height`).
3. **Handwriting model family** (`heocr_handwriting`, Apache-2.0 HeOCR `heocr-reader-handwriting-v1.4.onnx`, user-supplied BYOK):
   - add `modelFamily` (`paddle_ctc` default | `heocr_handwriting`) to `OnnxModelConfig`, settings UI, provider, worker;
   - grayscale height 64, width `(round((w*64/h)*scale)+3)//4*4` clamped 4..2048, pixel `1 - gray/255` (ink high), input name `pixels` float32 `[1,1,64,width]`;
   - alphabet JSON (`heocr_lines_handwriting.alphabet.json`, 54 chars), class 0 blank, visual-order CTC output; convert visual→logical (bidi) for Hebrew;
   - optional priors/beam search later; start with greedy CTC + visual→logical.
   - Model is not currently local (`Downloads/OCR/heocr/rec_v6.onnx` is Rivok word-level `rec_v6`, not HeOCR handwriting). Optional: download HeOCR model/alphabet into `tmp/` for real eval if network available.
4. **Re-run diagnostics**: `node tmp/diag-onnx.mjs` against the 3 images (currently raw JPGs/WebP; consider adding rectified notebook page). Update `tmp/diag-onnx.mjs` only as scratch. Validate column output and line count/order.
5. **Verify + document**: `npx tsc --noEmit`, `npm run lint`, `npm test`, browser suite with `$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'` (and `VITE_MACHBERET_ONNX_OCR_TEST_MODEL` etc. if model available), `npm run build`, `git diff --check`; update `docs/WORK_LOG.md`, `PROGRESS_LOG.md`, `WBS.md`, `ONTOLOGY.md`, `WORKSPACE.md`; commit only as appropriate (prior handoff includes commit).

## Environment commands

```powershell
Set-Location C:\work\mydev\my_doc_dcanner
npm.cmd test
npm.cmd run lint
npm.cmd run build
$env:MACHBERET_TEST_BROWSER_CHANNEL='msedge'
npm.cmd run test:browser -- --no-file-parallelism
node tmp/diag-onnx.mjs
```

User prefers short answers and one step at a time. Do not touch `sample_scans/` contents or print private scan contents into committed files.
