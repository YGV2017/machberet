---
name: dependency-and-reuse-check
description: >-
  Use before implementing any non-trivial utility, UI widget, math/image routine,
  or adding any npm/Cargo dependency to verify existing OSS solutions and install
  the latest stable software versions.
---

# Dependency & Reuse Check

## Purpose
Enforce two core project rules across all agents:
1. **Do not write what already exists in the world.**
2. **Always use modern, actively maintained latest-stable versions.**

## Steps

1. **Search for an Existing Solution First**
   * For JS/TS needs: search npm (`npm search <term>` or registry lookup) and verify TypeScript types, bundle size, browser/WebView compatibility, and mobile memory footprint.
   * For Rust/native needs: check official **Tauri 2.0 plugins** (`@tauri-apps/plugin-*` / `tauri-plugin-*`) first, then `crates.io` (`cargo search <term>`).
   * Check **SPDX license compatibility** with the project's **Apache-2.0** license:
     * **Allowed:** `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `Unlicense`, `CC0-1.0`, `Zlib` (and `OFL-1.1` for bundled fonts with `OFL.txt` preserved).
     * **Forbidden (hard stop):** Proprietary/closed-source SDKs, commercial-only binaries, non-OSI "source-available" / non-commercial licenses (`BUSL`, `SSPL`, `CC-BY-NC`, PolyForm Noncommercial), and strong copyleft (`GPL-*`, `AGPL-*` such as `MuPDF` or `Poppler`). Never bundle OS system fonts or copyrighted assets.

2. **Verify Latest Stable Version & Maintenance Health**
   * Run `npm view <package> version license time.modified` (or `cargo info <crate>`) instead of trusting model memory.
   * Reject packages that have been unmaintained for years, rely on Node-only APIs in browser contexts, or target Tauri v1 / React < 18 / Webpack.
   * Pin major/minor ranges cleanly via package manager (`pnpm add` / `npm install` / `cargo add`).

3. **Wrap Behind Domain Interfaces**
   * Place third-party usage inside `src/adapters/` or `src-tauri/src/commands/`, implementing interfaces from `src/core/`.
   * Never expose library-specific data structures (e.g., `cv.Mat`, `PDFDocument`, raw OpenAI JSON) outside the adapter boundary.

## Validation
* Confirm `package.json` / `Cargo.toml` lockfiles update cleanly.
* Confirm `tsc --noEmit` and `cargo check` pass with no deprecated API warnings.
