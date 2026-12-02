---
name: tauri-rust-bridge
description: >-
  Use when creating or modifying Tauri 2.0 Rust backend code, IPC commands,
  permissions/capabilities, secure API key storage, or the CORS-free LLM HTTP proxy.
---

# Tauri 2.0 & Rust Bridge Conventions

## Rules

1. **Strict Tauri 2.0 APIs Only**
   * Use Tauri v2 plugin architecture (`tauri-plugin-fs`, `tauri-plugin-dialog`, `tauri-plugin-http` or `reqwest`, Stronghold/keystore) and `src-tauri/capabilities/*.json` ACLs.
   * Never use deprecated Tauri v1 `tauri::api` modules or `allowlist` config keys.

2. **CORS-Free LLM Proxy (`llm_proxy.rs`)**
   * All requests to **Ollama** (`localhost` or LAN IP), **`llama.cpp` (`llama-server`)**, and **OpenRouter / cloud APIs** must pass through Rust commands so WebViews on Windows, Linux, and Android never hit CORS errors.
   * Support configurable timeouts (local VLMs on CPU/low-VRAM GPUs can take 30–120s per page) and request cancellation (`AbortSignal` mapped to task cancellation).
   * Stream or return structured typed errors (`NetworkUnreachable`, `AuthFailed`, `RateLimited`, `ModelError`) to TypeScript.

3. **Cross-Platform & Mobile Compatibility**
   * Avoid `std::process::Command` calls to desktop-only binaries inside core workflows; keep Rust dependencies compiling cleanly for `x86_64-pc-windows-msvc`, `x86_64-unknown-linux-gnu`, and `aarch64-linux-android`.
   * Gate any desktop-only feature flags with `#[cfg(desktop)]` / `#[cfg(mobile)]` cleanly so Android builds never break.

4. **Security & Secrets**
   * Never return raw API keys back to frontend state once saved unless explicitly editing credentials.
   * Validate all user-chosen export file paths safely; prevent path traversal when naming `assets/<slug>-drawing-N.png`.

## Validation
* Run `cargo fmt --check`
* Run `cargo clippy --all-targets -- -D warnings`
* Run `cargo test` inside `src-tauri/`
