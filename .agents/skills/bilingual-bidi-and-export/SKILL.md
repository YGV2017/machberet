---
name: bilingual-bidi-and-export
description: >-
  Use when working on pre-export Markdown editing (CodeMirror 6), Hebrew/English
  BiDi rendering, Obsidian Markdown + assets export, self-contained HTML export,
  or silent Clean PDF + scan appendix generation.
---

# Bilingual BiDi Editing & Export Standards

## Hebrew + English BiDi Rules

1. **Equal Support (`dir="auto"`, Never Forced Global RTL)**
   * Do not set `dir="rtl"` on root containers, editors, or whole exported notes.
   * Use `dir="auto"` per block element (`p`, `h1`-`h6`, `li`, `blockquote`, `table`) in `HtmlExporter` and preview panes so Hebrew paragraphs flow RTL and English/code blocks flow LTR automatically.

2. **Pre-Export Review Editor**
   * Use **CodeMirror 6** (`@codemirror/lang-markdown`) with native per-line BiDi (`perLineTextDirection` / CSS `unicode-bidi: plaintext`) + a `markdown-it` split preview pane.
   * Keep raw `.md` files free of injected `<div dir="rtl">` HTML tags unless a user explicitly enables a compatibility toggle.

## Export Formats

1. **Obsidian (`ObsidianExporter`)**
   * Output `<note-slug>.md` + `<assets-dir>/<note-slug>-drawing-N.png`.
   * Default to standard portable Markdown links `![Drawing N](assets/<note-slug>-drawing-N.png)` (URL-safe filenames); offer `![[<note-slug>-drawing-N.png]]` wikilinks as an optional toggle.

2. **Self-Contained HTML (`HtmlExporter`)**
   * Must work offline as a **single `.html` file**—embed cropped PNG drawings as `data:image/png;base64,...` rather than linking external `assets/`.

3. **Clean Bilingual PDF + Scan Appendix (`PdfAppendixExporter`)**
   * **Never** use `window.print()` (inconsistent dialogs across Windows/Linux/Android) and **never** try to typeset multi-page Markdown/BiDi manually with `pdf-lib.drawText`.
   * Render the clean front half silently via `IPdfRenderer` (e.g., **Typst** with native HarfBuzz/BiDi Hebrew+English shaping and embedded PNG figures).
   * Use `pdf-lib` (or Rust `lopdf`) strictly to append **compressed (~150 DPI JPEG) original/warped scan pages** at the back as a verification appendix, with clear page cross-references.

## Validation
* Test fixtures must include: pure Hebrew, pure English, mixed Hebrew+English in the same line (e.g., `"הרעיון של Caching במערכת"`), and notes with multiple `[[DRAWING_N]]` figures.
* Verify exported HTML opens cleanly standalone with no broken image paths, and exported PDF opens with selectable bilingual text + readable appendix scans.
