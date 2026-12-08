# Project Agent Guidelines (`AGENTS.md`)

This file is the authoritative instruction set for **all AI coding agents and tools** working in this repository (Antigravity, OpenAI/Codex, OpenRouter-backed agents, Claude, Cursor, etc.).

Read [Master_Build_Plan_2026-12-02.md](./Master_Build_Plan_2026-12-02.md) before designing or implementing any feature.  
*(Note: `Final_Production_Master_Build_Plan.md` and `Architecture_Challenge_And_Critical_Review.md` are superseded historical artifacts—do **not** follow their Tesseract/DBSCAN/Excel/Sandwich-PDF architecture.)*

---

## 1. Core Engineering Mandates

### 1.1 Never Reinvent What Already Exists
* **Search before writing:** Before implementing any non-trivial utility (perspective/homography math, PDF rasterization, PDF merging, Markdown parsing/rendering, BiDi text editing, EXIF parsing, HTTP retries, image compression), you **must** first check whether an actively maintained npm package, Rust crate, or official Tauri 2.0 plugin already solves it.
* **Wrap, don't rewrite:** Use the existing library and place it behind a clean domain wrapper interface in `src/core/` so the backend remains swappable.
* **Threshold rule:** Do not write > ~50 lines of custom algorithmic or protocol code when a well-maintained OSS package exists—unless existing packages fail a concrete technical requirement (document why in a code comment or ADR).

### 1.2 Latest & Greatest Software Only (No Legacy Stack)
* **Verify latest stable versions at install time:** Never hardcode stale package versions from memory. Before adding any dependency, query `npm view <pkg> version` / `cargo info <crate>` (or official Tauri v2 docs) and install the **current latest stable** release.
* **Modern baseline stack:**
  * **Shell / Native:** **Tauri 2.x** (never Tauri v1 APIs) + current stable **Rust** (2021/2024 edition).
  * **Frontend:** **React 19+**, **TypeScript 5.x** (`strict: true`), **Vite 6+** (never CRA/Webpack), **Tailwind CSS v4+** (CSS-first `@import "tailwindcss";` config, never legacy v3 patterns unless explicitly required by a plugin).
  * **State / Testing:** Modern lightweight state (`zustand` or React 19 state), **Vitest** + Testing Library, `cargo test`.
  * **Core Libraries:** `pdfjs-dist` (latest v4/v5+), `@codemirror/view` / `@codemirror/lang-markdown` (CodeMirror 6), `markdown-it` (latest), `pdf-lib` (appendix merging only), **Typst** (or modern native silent PDF renderer).
* **Reject 5-year-old patterns:** No class components, no deprecated React lifecycle methods, no CommonJS (`require()`), no `var`, no legacy `@tauri-apps/api` v1 imports, no unmaintained packages without recent releases.

### 1.3 PC-First, Mobile-Ready Architecture (Desktop → Android Tablet/Phone → iOS)
Every line of code must assume the app starts on **Windows & Linux PCs** and will expand to **Android tablets/phones (first mobile target)** and iOS without a rewrite:
1. **Zero Node.js APIs in Frontend:** Never import `fs`, `path`, `child_process`, or `os` in `src/`. Use Tauri 2.0 plugins (`@tauri-apps/plugin-fs`, `@tauri-apps/plugin-dialog`, etc.) or typed Rust commands.
2. **Pointer Events Only (Touch + Mouse + Stylus):** Canvas interactions (4-corner handles, drawing boxes, pan/zoom) **must** use unified Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `touch-action: none`) with ≥ 44×44px hit targets. Never rely on mouse-only events or hover-only tooltips for critical actions.
3. **Responsive Layouts:** Design workspaces to adapt cleanly from desktop dual-pane to tablet/phone stacked/stepped views.
4. **Strict Mobile WebView Memory Discipline:**
   * Never hold full-resolution bitmaps for an entire multi-page batch in RAM simultaneously. Downscale previews, revoke `URL.createObjectURL()` immediately after use, and dispose decoded image buffers when a page finishes processing.
   * If any WASM module (`OpenCV.js`, `onnxruntime-web`, etc.) is loaded in later phases, **every** native/WASM allocation (e.g., `cv.Mat`) must live inside `try { ... } finally { obj.delete(); }` inside a dedicated Web Worker.
5. **No Desktop-Only Sidecars/Print Hacks in Core Flow:** Never rely on `window.print()`, local OS CLI binaries assumed installed on PATH, or hardcoded `127.0.0.1` URLs (local Ollama / `llama.cpp` endpoints must support configurable LAN host/IPs so Android devices can connect over Wi-Fi).

---

## 2. Architecture & Domain Boundaries

### 2.1 Wrapper-First Modularity
UI components and workflow orchestrators in `src/components/` **must only** depend on domain interfaces in `src/core/`, never on concrete adapters:
* `IPageProcessor` — EXIF-safe image loading, 4-point perspective warp (single page & 2-page notebook spreads), optional illumination cleanup. *(Never leak `cv.Mat` or OpenCV types outside adapters.)*
* `IRegionDetector` — Drawing box isolation, unmasked PNG cropping (`drawing_N.png`), and `[DRAWING_N]` placeholder masking for VLM inputs.
* `IVisionProvider` — Normalized vision transcription across **Ollama**, **`llama.cpp`**, **OpenRouter**, and OpenAI-v1 compatible endpoints via **Capability Manifests** (`thinking`, `temperature`, `maxRecommendedImagePx`, `spreadDirection`).
* `IPdfIngestor` — Unpacks PDFs into page images via `pdfjs-dist` inside a Web Worker.
* `IExporter` & `IPdfRenderer` — Obsidian Markdown (`note.md` + `assets/`), self-contained single-file HTML, and silent clean bilingual PDF + compressed scan appendix.

### 2.2 AI Networking & Security Rules
* **All LLM/VLM HTTP requests go through Tauri Rust (`src-tauri/src/commands/llm_proxy.rs`)**, never direct WebView `fetch()`. This prevents CORS failures against LAN Ollama/`llama-server` and OpenRouter, and keeps API keys out of browser storage.
* **Secrets:** Store API keys in OS secure storage / Tauri Stronghold—never in `localStorage`, `.env` files committed to git, or plain JSON settings.
* **No rigid OpenAI-v1 payload assumptions:** Thinking/reasoning fields differ across providers (`reasoning_effort`, OpenRouter `reasoning`, Ollama `think`, Anthropic `thinking`). Each provider adapter maps `VisionRequestOptions` using its model's `ModelCapabilities` and omits unsupported parameters (e.g., `temperature` on strict reasoning models).

### 2.3 Equal Hebrew & English (BiDi) Rules
* **Never force global `dir="rtl"`** on documents, editors, or previews.
* Use **`dir="auto"` per block element** (`p`, `h1`–`h6`, `li`, `blockquote`, `table`) in HTML exports and UI previews.
* Keep exported `.md` files clean of raw `<div dir="rtl">` HTML wrappers by default.
* Use **CodeMirror 6** (`@codemirror/lang-markdown`) with native per-line BiDi for pre-export editing—not TipTap/WYSIWYG.
* Default image links in Obsidian Markdown to standard portable relative paths (`![Drawing 1](assets/<slug>-drawing-1.png)`), with an optional `![[...]]` wikilink export toggle.

### 2.4 Scope Guardrails (One-Way v1)
* **One-way flow:** Do not add persistent project databases, cloud sync, or post-export re-editing workflows unless explicitly requested in a future phase.
* **Keep excluded legacy features out of core:** Do not implement `Tesseract.js`, DBSCAN table clustering, `exceljs` (`.xlsx`), `.docx`, or word-coordinate Sandwich PDFs inside `src/core/` or `src/adapters/`. If ever built later, they belong strictly under `src/plugins/`.

---

## 3. Code Quality, Build & Verification Standards

* **TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`, zero `@ts-ignore` / `any` without an explanatory comment.
* **Rust:** Pass `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, and `cargo test`.
* **Frontend:** Pass `tsc --noEmit`, linter, Vitest unit/integration tests, and `vite build` / `tauri build` before marking a task complete.
* **Automated Testing per Module (Mandatory):**
  * **Every first-party module** created (`src/core/`, `src/adapters/`, `src/components/`, `src/workers/`, `src-tauri/src/`, and future `src/plugins/`) **must** have automated tests (`Vitest` / Testing Library or `cargo test`) covering happy paths, edge cases (including mixed Hebrew/English BiDi and 2-page spreads), and failure modes.
  * **External libraries need no standalone/manual user testing:** Do not write tests for the internals of third-party packages (`pdfjs-dist`, `pdf-lib`, `markdown-it`, `CodeMirror 6`, `Typst`, `OpenCV.js`, `reqwest`).
  * **Integration tests must include real external libraries:** Automated integration suites (`tests/integration/` and Rust integration tests) must exercise our adapters **together with the real external libraries** on synthetic/real fixtures (e.g., real `pdfjs-dist` unpacking, real image crop/warp output, real `markdown-it` HTML generation, real `Typst` + `pdf-lib` PDF + scan appendix assembly, and Rust `reqwest` against a local test HTTP server)—do not mock away external library boundaries in integration tests.
* **Keep files focused:** Small single-purpose functions and components; extract shared helpers instead of duplicating logic; preserve existing comments/docstrings unrelated to your diff.
* **Do not fake verification:** Report exact commands run and exact pass/fail scope. Never claim mobile or OS behavior works unless tested on that target.

---

## 3.5 Open-Source Licensing & Anti-Proprietary Rules (`Apache-2.0`)
This repository is licensed under the **Apache License 2.0** ([LICENSE](./LICENSE)) for free public download and commercial-safe distribution. Every agent **must** protect that license compatibility:
* **Allowed dependency licenses only:** `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `Unlicense`, `CC0-1.0`, `Zlib`, `MPL-2.0` (only unmodified or cleanly isolated crates/packages), and `OFL-1.1` for open-source fonts (retaining their `OFL.txt` notice).
* **Approved exceptions:** Only the exact dependencies, versions, and licenses recorded in [docs/DEPENDENCY_LICENSES.md](./docs/DEPENDENCY_LICENSES.md). Every other dependency follows the list above.
* **Strictly forbidden in code, dependencies, assets, or binaries:**
  * Any **proprietary, closed-source, paid SDK, or non-free / "source-available"** software (e.g., `BUSL`, `SSPL`, PolyForm Noncommercial, `CC-BY-NC`, proprietary binaries/DLLs, or restricted commercial APIs bundled into the app).
  * Any **strong copyleft (`GPL-*`, `AGPL-*`)** packages, crates, or native tools (e.g., `MuPDF`, `Poppler`) that conflict with `Apache-2.0` distribution or future Android/iOS app stores.
  * **Proprietary system fonts or copyrighted assets:** Never copy OS-bundled fonts (`Arial`, `David`, `Calibri`, `Times New Roman`, etc.) or unlicensed icons/assets into the repo—use `OFL-1.1` fonts (`Noto Sans Hebrew`, `Rubik`, `Heebo`) and permissive open-source icons (`lucide-react`, MIT/ISC).
  * **Zero embedded credentials or model weights with commercial restrictions:** Cloud AI access must remain strictly user-supplied (**BYOK**), and any optional local models must only be downloaded/configured by the user at runtime, never bundled with restricted weights.
* **Verify license before adding any dependency:** Check `npm view <pkg> license` / `cargo info <crate>` before installation, and configure automated license checking (`cargo-deny` / npm license check) in CI once scaffolded.

---

## 3.6 Documentation, Ontology & Session Continuity (`docs/`)
* **Implementation documentation folder (`docs/`):** Document architecture decisions, module contracts, WBS tasks, and implementation notes inside `docs/`. Keep docs updated in the same change whenever code or architecture changes.
* **Application Ontology (`docs/ONTOLOGY.md`):** Maintain [docs/ONTOLOGY.md](./docs/ONTOLOGY.md) as the single canonical vocabulary for all domain entities, lifecycle states, TypeScript/Rust types, UI labels, and prompt tags (`BatchSession`, `PageItem`, `PageQuad`, `DrawingBox`, `MaskedPage`, `VisionProvider`, `ExportBundle`, etc.). Never invent conflicting aliases across modules or agents—update the ontology first when introducing new concepts.
* **Progress Log & Work Log (`docs/PROGRESS_LOG.md`, `docs/WORK_LOG.md`):**
  * **Before starting or resuming work:** Read [docs/PROGRESS_LOG.md](./docs/PROGRESS_LOG.md), the latest entries in [docs/WORK_LOG.md](./docs/WORK_LOG.md), and [docs/WBS.md](./docs/WBS.md) to pick up cleanly from the last checkpoint.
  * **Before stopping or handing off:** Update task statuses in [docs/PROGRESS_LOG.md](./docs/PROGRESS_LOG.md) and append a dated entry in [docs/WORK_LOG.md](./docs/WORK_LOG.md) recording completed work, files modified, exact verification commands/results, open questions/blockers, and the exact next WBS task ID.

---

## 4. Workspace Skills & Common Usage Guides

Detailed procedural runbooks live in `.agents/skills/` (following standard workspace `SKILL.md` conventions). Read the relevant guide before touching that subsystem:

| Skill / Guide | Location | When to Read |
| :--- | :--- | :--- |
| **Dependency & Reuse Check** | [SKILL.md](./.agents/skills/dependency-and-reuse-check/SKILL.md) | Before adding any dependency, utility, or algorithm |
| **Tauri 2.0 & Rust Bridge** | [SKILL.md](./.agents/skills/tauri-rust-bridge/SKILL.md) | When editing `src-tauri/`, HTTP proxies, capabilities, or FS commands |
| **Vision Provider Adapters** | [SKILL.md](./.agents/skills/vision-provider-adapter/SKILL.md) | When adding/updating Ollama, `llama.cpp`, OpenRouter, or VLM prompts |
| **Bilingual BiDi & Exporters** | [SKILL.md](./.agents/skills/bilingual-bidi-and-export/SKILL.md) | When working on CodeMirror 6, Obsidian `.md`, HTML, or PDF + appendix export |
| **Mobile-Ready Canvas & UI** | [SKILL.md](./.agents/skills/mobile-ready-ui-canvas/SKILL.md) | When building crop handles, drawing boxes, Web Workers, or responsive views |
