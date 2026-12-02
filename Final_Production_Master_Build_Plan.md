# Production Master Development Plan: Hebrew OCR & Document Processing App
## (Fully Adjusted with Critical Engineering Fixes & Performance Enhancements)

---

## 1. Executive Summary & Core Architectural Principles

This document represents the finalized, production-ready development specification for a cross-platform Document OCR & Project Workspace application. It merges all functional requirements with critical engineering fixes:

* **Target Deployment Sequence**: Desktop first (**Windows & Linux**), expanding to Mobile (**iOS & Android**).
* **Zero C++ / Zero Python Runtime Stack**: Built 100% with **Tauri 2.0 (Rust Shell) + React & TypeScript + WebAssembly (OpenCV.js & Tesseract.js)**.
* **First-Class Hebrew & BiDi Support**: Full Right-to-Left (RTL) rendering, Bidirectional text handling, and Hebrew dictionary post-correction.
* **Photo Enhancement & Quad-Warping**: Automatic paper corner detection and perspective flattening running in Offscreen Web Workers.
* **Exact-Layout Searchable "Sandwich" PDF**: Generated using subsetted `NotoSansHebrew.ttf` fonts and exact geometric text coordinate positioning.
* **Hybrid Table Engine & Excel Export**: Spatial DBSCAN bounding-box clustering for offline tables, VLM fallback for complex tables, exporting to GFM Markdown and native Microsoft Excel (`.xlsx`).

---

## 2. Complete Technology Stack Matrix

| Architecture Layer | Technology Selection | Execution Runtime | Purpose & Technical Advantage |
| :--- | :--- | :--- | :--- |
| **Shell & OS Interop** | Tauri 2.0 (Rust) | Native Windows / Linux / iOS / Android | Lightweight native app windowing & OS file system writing. Zero C++ dependencies. |
| **UI & Application State** | React + TypeScript + Tailwind CSS | Webview / JS Engine | High maintainability, component modularity, native `dir="rtl"` support. |
| **Background Processing** | Web Workers | Offscreen Threads | Prevents main UI thread freeze during heavy image processing and OCR. |
| **Photo Edge Detection & Warp**| `OpenCV.js` (WebAssembly) | Web Worker (Downsampled 1000px) | Canny contour detection, homography matrix perspective warping, shadow removal. |
| **Offline Local OCR** | `Tesseract.js` (WASM) | Web Worker | Free offline OCR preloaded with Hebrew (`heb`) and English (`eng`) traineddata. |
| **Hebrew BiDi & Dictionary** | `bidi-js` + Hebrew Lexicon Filter | TypeScript Service | Resolves character ambiguity (`ן` vs `ו`, `ם` vs `ס`) and physical glyph ordering. |
| **Searchable PDF Engine** | `pdf-lib` + `fontkit` | TypeScript Service | Generates Sandwich PDFs with subsetted `NotoSansHebrew.ttf` invisible text. |
| **Spreadsheet Exporter** | `exceljs` | TypeScript Service | Exports extracted table grids directly into native Microsoft Excel `.xlsx` spreadsheets. |
| **Heavy Local / Cloud OCR** | Ollama REST API / Claude 3.5 API | REST HTTP Connector | Zero-shot Markdown table extraction for complex nested tables. |

---

## 3. End-to-End System Processing Flow

```
                               ┌───────────────────────────┐
                               │   Photo / Scan / PDF      │
                               └─────────────┬─────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │  Offscreen Web Worker     │
                               │  (OpenCV.js WASM Engine)  │
                               └─────────────┬─────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       │ Downsample to 1000px for Corner Detection │
                       │ Canny Edge + Quad Contour Detection       │
                       │ Perspective Homography Warp & Deskew      │
                       │ Adaptive Sauvola Binarization             │
                       └─────────────────────┬─────────────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │   Region Segmentation     │
                               │  [Text] [Table] [Image]   │
                               └─────────────┬─────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┘
                       │                                           │
                       ▼                                           ▼
         ┌───────────────────────────┐               ┌───────────────────────────┐
         │   Plain Text Regions      │               │   Table Grid Regions      │
         ├───────────────────────────┤               ├───────────────────────────┤
         │ Tesseract.js (Hebrew WASM)│               │ Mode A: 2D DBSCAN Spatial │
         │   or Local/Cloud API      │               │ Mode B: VLM (Ollama/Claude)│
         └─────────────┬─────────────┘               └─────────────┬─────────────┘
                       │                                           │
                       └─────────────────────┬─────────────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │  Hebrew Post-Processing   │
                               │  ├── BiDi Text Reordering │
                               │  └── Lexicon Spellchecker │
                               └─────────────┬─────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │  Multi-Format Exporter    │
                               │  ├── Searchable PDF       │
                               │  ├── GFM Markdown (.md)   │
                               │  └── Excel Sheet (.xlsx)  │
                               └───────────────────────────┘
```

---

## 4. Deep-Dive Core Systems & Architectural Solutions

### 4.1 Photo Quality & Corner Quad-Warping (Web Worker)
To prevent UI freezing on mobile devices, image enhancement is executed inside a Web Worker:

1. **Downsampled Detection**: Image is temporarily scaled down to $1000\text{px}$ width.
2. **Contour Extraction**: Applies Gaussian Blur, Canny edge filter, and finds the largest 4-point convex polygon (`cv.approxPolyDP`).
3. **Scaled Warping**: Scales the 4 corner points back to full image resolution and executes `cv.warpPerspective`.
4. **Binarization**: Applies illumination normalization and adaptive thresholding to convert low-contrast photos into crisp white-paper scans.

---

### 4.2 Exact-Position Searchable "Sandwich" PDF Engine
To ensure **text appears visually identical to the original scan in its original place, but remains selectable**:

```
 ┌─────────────────────────────────────────────────────────────┐
 │ LAYER 2 (TOP): Invisible Text Layer                         │
 │  • Font: Subsetted NotoSansHebrew.ttf via fontkit           │
 │  • Opacity: 0 (invisible)                                   │
 │  • Position: Exact (x, y, width, height) bounding boxes     │
 │  • BiDi: Glyph order adjusted for mouse text selection      │
 └──────────────────────────────┬──────────────────────────────┘
                                │
 ┌──────────────────────────────▼──────────────────────────────┐
 │ LAYER 1 (BOTTOM): Quad-Warped Enhanced Scanned Document     │
 └─────────────────────────────────────────────────────────────┘
```

#### TypeScript Implementation (`src/services/export/sandwichPdf.ts`):

```typescript
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

export async function generateSandwichPdf(
  deskewedImageBytes: Uint8Array,
  regions: DocumentRegion[],
  hebrewFontBuffer: ArrayBuffer,
  pageWidth: number,
  pageHeight: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  // 1. Embed Custom Hebrew Subsetting Font (Prevents Encoding Crash!)
  const hebrewFont = await pdfDoc.embedFont(hebrewFontBuffer, { subset: true });

  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // 2. Layer 1: Background Scanned Image
  const image = await pdfDoc.embedJpg(deskewedImageBytes);
  page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });

  // 3. Layer 2: Invisible Searchable Text
  for (const region of regions) {
    if (region.text) {
      const pdfX = region.box.x;
      const pdfY = pageHeight - (region.box.y + region.box.height);

      page.drawText(region.text, {
        x: pdfX,
        y: pdfY,
        size: Math.max(8, region.box.height * 0.75),
        font: hebrewFont,
        color: rgb(0, 0, 0),
        opacity: 0, // INVISIBLE TEXT OVERLAY
      });
    }
  }

  return await pdfDoc.save();
}
```

---

### 4.3 Hebrew Contextual Post-Correction Filter
Fixes common Hebrew character misidentifications caused by OCR ambiguity:

```typescript
export function correctHebrewOcrErrors(text: string): string {
  return text
    // Rule 1: Final Nun (ן) can only appear at the end of a word. If inside a word, fix to Vav (ו) or Zayin (ז)
    .replace(/(?<=[֐-׿])ן(?=[֐-׿])/g, 'ו')
    // Rule 2: Final Mem (ם) cannot appear at the beginning of a word. Fix to Regular Mem (מ)
    .replace(/(?<=\s|^)ם(?=[֐-׿])/g, 'מ')
    // Rule 3: Normalize Hebrew quotation marks
    .replace(/''/g, '"');
}
```

---

### 4.4 Hybrid Table Engine & Excel Exporter

1. **Spatial DBSCAN Clustering (Offline)**: Groups adjacent word bounding boxes horizontally into lines, then detects vertical column alignment gaps to build a 2D table grid matrix.
2. **Vision Model Fallback (Ollama / Cloud)**: Automatically routed when nested cells or complex borders are detected.
3. **Multi-Page Table Stitcher**: Detects table column matching across page boundaries and merges rows into a continuous spreadsheet.
4. **Excel Exporter (`exceljs`)**: Converts extracted table matrices directly into `.xlsx` files:

```typescript
import ExcelJS from 'exceljs';

export async function exportTableToExcel(tableData: OcrTableData): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Scanned Table', { views: [{ rtl: true }] }); // Native Hebrew RTL sheet!

  worksheet.addRow(tableData.headers);
  tableData.rows.forEach(row => worksheet.addRow(row));

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
```

---

## 5. Production Directory Architecture

```
ocr-app/
├── src-tauri/                     # Tauri 2.0 Rust Shell (OS Windows/Linux/Mobile)
├── src/                           # TypeScript / React Frontend
│   ├── workers/                   # OFFSCREEN WEB WORKERS
│   │   ├── imageProcessor.worker.ts # OpenCV.js Canny & Quad Warp
│   │   └── ocr.worker.ts          # Tesseract.js WASM Worker
│   ├── services/
│   │   ├── ocr/                   # Pluggable OCR Adapter System
│   │   │   ├── IOcrEngine.ts      # Abstract Engine Interface
│   │   │   ├── TesseractWasm.ts   # Local Hebrew WASM
│   │   │   ├── OllamaEngine.ts    # Local Ollama REST API (Qwen2-VL)
│   │   │   ├── ClaudeEngine.ts    # Anthropic API
│   │   │   └── OcrFactory.ts      # Engine Factory
│   │   ├── layout/                # Spatial DBSCAN & Region Segmentation
│   │   ├── hebrew/                # BiDi Engine & Lexicon Spellchecker
│   │   └── export/                # Exporters
│   │       ├── sandwichPdf.ts     # Invisible PDF Text Layer
│   │       ├── markdown.ts        # RTL GFM Markdown Generator
│   │       └── excel.ts           # ExcelJS Spreadsheet Generator
│   ├── components/
│   │   ├── canvas/                # Quad Warp Corner Handle UI
│   │   ├── editor/                # Dual Pane Image / RTL Markdown Editor
│   │   └── settings/              # Engine & LAN Ollama Config
└── public/
    ├── fonts/
    │   └── NotoSansHebrew.ttf     # Embedded Subset Font for PDFs
    └── tessdata/
        ├── heb.traineddata        # Offline Hebrew OCR model
        └── eng.traineddata        # Offline English OCR model
```

---

## 6. Comprehensive Implementation Roadmap

### **Phase 1: Web Worker Foundation & Photo Quad-Warping (Desktop Win/Linux)**
* [ ] Setup Tauri 2.0 + React + TypeScript workspace.
* [ ] Integrate OpenCV.js WASM inside an Offscreen Web Worker.
* [ ] Build automatic page boundary detection (`Canny` + 4-point contour detection).
* [ ] Implement interactive canvas with 4 corner drag-handles for manual quad adjustments.
* [ ] Add shadow removal, adaptive Sauvola thresholding, and deskew filters.

### **Phase 2: Offline Hebrew OCR & Hybrid Table Parser**
* [ ] Integrate `Tesseract.js` WASM inside an Offscreen Worker (`heb` + `eng`).
* [ ] Build 2D Spatial DBSCAN Bounding Box Clustering for offline table cell extraction.
* [ ] Build Hebrew BiDi text re-orderer and contextual lexicon spellchecker filter.
* [ ] Implement GFM Markdown RTL table generator.

### **Phase 3: Searchable Sandwich PDF & Multi-Format Exports**
* [ ] Integrate `pdf-lib` + `fontkit` with embedded `NotoSansHebrew.ttf` font.
* [ ] Implement `generateSandwichPdf` drawing invisible text over exact bounding box coordinates.
* [ ] Implement Excel (`.xlsx`) export via `exceljs` with native RTL sheet orientation.
* [ ] Build Dual-Pane Workspace UI (Left: Scanned Canvas with Region overlays, Right: TipTap RTL Markdown Editor).

### **Phase 4: Heavy Local VLM (Ollama) & Cloud API Providers**
* [ ] Add `OllamaEngine` REST connector (`http://localhost:11434` - `qwen2-vl`).
* [ ] Add Cloud API connectors (Anthropic Claude 3.5 Sonnet / OpenAI GPT-4o).
* [ ] Add multi-page table stitching across page breaks.

### **Phase 5: Mobile Port (iOS & Android) & Memory Optimization**
* [ ] Configure Tauri 2.0 mobile build targets for iOS and Android.
* [ ] Connect native camera plugin with live edge-detection overlay.
* [ ] Implement LAN Bridge to connect mobile app to Desktop Ollama server.
* [ ] Add virtualized page canvas rendering and lazy buffer garbage collection.
