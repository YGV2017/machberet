---
name: mobile-ready-ui-canvas
description: >-
  Use when implementing the image/PDF ingestion strip, 4-point paper corner
  handles, drawing box overlays, Web Workers, or responsive layouts intended
  for desktop PCs and Android tablets/phones.
---

# Mobile-Ready Canvas, Workers & UI Rules

## Interaction & Layout Rules

1. **Pointer Events & Touch Ergonomics**
   * Use unified Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`) with `setPointerCapture` and CSS `touch-action: none` on interactive canvases.
   * Make 4-corner paper handles and drawing-box resize handles at least **44×44px** hit areas (visual handle can be smaller, transparent hit target must be touch-friendly).
   * Provide a touch-friendly zoom/loupe offset when dragging corner handles on phones/tablets so the user's finger doesn't hide the corner.

2. **Responsive Desktop → Tablet → Android Phone**
   * Desktop uses side-by-side panes; narrow viewports (`< 768px`) must collapse cleanly into tabs or vertical steps without horizontal scrollbars.
   * Never gate essential actions (like deleting a drawing box or reordering pages) behind right-click context menus or mouse hover states only.

3. **EXIF, Workers & Memory Hygiene**
   * Normalize EXIF orientation on image load (`createImageBitmap(blob, { imageOrientation: 'from-image' })` or equivalent verified helper) before any corner coordinates are computed.
   * Run perspective warping (`HomographyProcessor` / future `OpenCV.js`) and `pdfjs-dist` page unpacking inside **Web Workers**, never on the UI thread.
   * Revoke temporary `ObjectURL`s on unmount/page change, keep preview canvases capped for display resolution, and explicitly `.delete()` any WASM heap objects in `try/finally` blocks.

## Validation
* Test UI at both desktop (`1280×800`) and narrow mobile/tablet (`390×844` and `768×1024`) viewports.
* Verify batch ingestion of a 10+ page PDF or photo set does not leave leaked `ObjectURL`s or un-disposed worker buffers.
