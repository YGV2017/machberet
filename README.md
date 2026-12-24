# Machberet

Machberet turns notebook photos and scanned pages into editable Hebrew and English notes. Import images or PDFs, correct each page's perspective, and mark the drawings you want to keep. Transcribe with a local or remote vision provider, then edit the Markdown beside a live preview.

The desktop workflow supports two-page spreads, resuming interrupted transcription batches, and export to Obsidian Markdown, self-contained HTML, or clean bilingual PDF with optional linked scan pages. Each format supports a combined note or a separate note for each page. [Project progress](docs/PROGRESS_LOG.md)

## Try it locally

With the Tauri build prerequisites installed, run this from the repository root.

```powershell
npm ci
npm run tauri -- dev
```

For a local OCR option, start Ollama with a vision-capable model available. In Machberet, open **Provider settings**, choose **Ollama**, and select **Test connection**. Choose the model and click **Use model**. The [workspace walkthrough](docs/WORKSPACE.md#transcribe-review-and-export) covers crop, transcription, review, and export.

## OCR project comparison

Machberet focuses on converting a notebook into an editable bilingual note with its original drawings. The published results below cover different datasets and conditions. Recognition accuracy on the same real notebook pages remains an open comparison.

| Project | Strengths | What Machberet can take | Sources |
| --- | --- | --- | --- |
| Surya | Detects document regions, reconstructs reading order, and represents complex tables. It publishes a Hebrew result. | Use as a layout and reading-order reference and a separate benchmark candidate. The client is Apache-2.0. The model's separate license restricts use and places those weights outside Machberet's bundling policy. | [Project](https://github.com/datalab-to/surya) · [Hebrew results](https://huggingface.co/datalab-to/surya-ocr-2.5/blob/main/static/docs/multilingual.md) · [Model license](https://github.com/datalab-to/surya/blob/master/MODEL_LICENSE) |
| HeOCR | Fully offline extraction, with models for printed Hebrew, including old print and niqqud. It reads usable digital PDF text directly and can flatten curled pages. Its older handwriting test had a high error rate. | Borrow the per-page PDF text decision. Evaluate its MIT-licensed UVDoc variant for curled notebook photos and its printed-Hebrew OCR as an optional plugin. The complete pipeline uses Tesseract. | [Project site](https://heocr.org/) · [Print benchmarks](https://heocr.org/en/benchmarks.html) · [Pipeline and handwriting test](https://github.com/HeOCR/heocr) |
| PaddleOCR | Extracts structured tables, formulas, charts, and document layout. PP-DocLayoutV4 can run separately and predicts region boundaries, reading order, and page deformation. PaddleOCR code and the published VL-1.8 checkpoint are Apache-2.0. | Try the layout module for editable drawing-box suggestions. Evaluate full-page Hebrew recognition separately before selecting an engine. Verify the license of the specific layout checkpoint and its runtime dependencies before distribution. | [Project](https://github.com/PaddlePaddle/PaddleOCR) · [Layout module](https://www.paddleocr.ai/main/en/version3.x/module_usage/layout_analysis.html) · [VL-1.8 model card](https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.8) |
| Qwen on Ollama | A general-purpose vision model can follow Machberet's reading-order and drawing-placeholder instructions and produce Markdown directly. The installed `qwen3.5:2b` passed one synthetic Hebrew and English check. A later retest timed out while Ollama was processing another request. | Keep the existing Ollama adapter and use the pinned model as the local baseline for a same-page comparison. Measure omissions, invented text, and latency alongside recognition accuracy. | [Ollama](https://ollama.com/) · [Qwen model](https://ollama.com/library/qwen3.5:2b) · [Local test record](docs/WORK_LOG.md#2026-12-07-1239-0200--wbs-23-ollama-and-llamacpp-vision-adapters) |

VDF AI's October 2026 guide highlights GLM-OCR as an Ollama option for structured forms and MinerU2.5-Pro for tables spanning PDF pages. It also recommends using a PDF's existing text layer when usable and testing handwriting separately. For Machberet, the guide suggests candidates for a side-by-side test on the same Hebrew and mixed-language notebook pages. [VDF AI's local OCR model comparison](https://vdf.ai/blog/best-local-ocr-models/)

Machberet can suggest editable drawing boxes locally using a user-selected PP-DocLayout-S ONNX file. The [workspace guide](docs/WORKSPACE.md#drawing-boxes-and-masks) explains how to select the file and review suggestions. The [work breakdown](docs/WBS.md) tracks the separate OCR engine evaluation.

## License

Machberet is licensed under [Apache-2.0](LICENSE). The [dependency license record](docs/DEPENDENCY_LICENSES.md) documents the project's approved exceptions.

## Development status (paused 2026-12-24)

Completed through Phase 4 (WBS 0.x–4.x) and most of Phase 5 (WBS-5.1, 5.2). In progress: WBS-5.9 (preview-first batch flow, local ONNX OCR, handwriting family). Not started: WBS-5.3 (Android), WBS-5.4 (iOS), WBS-5.5 (OCR engine comparison), WBS-5.6 (PDF text layer), WBS-5.7 (curled pages), WBS-5.8 (specialized OCR/layout). Full task list: [docs/WBS.md](docs/WBS.md), progress: [docs/PROGRESS_LOG.md](docs/PROGRESS_LOG.md).

