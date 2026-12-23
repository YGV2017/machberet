# Dependency license audit

The six npm lockfile entries and 20 Rust crate versions below were approved as project-specific exceptions on December 7, 2026. The general allowlist in `AGENTS.md` applies to all other dependencies. Machberet's own code uses Apache-2.0.

The npm findings come from ESLint, Tailwind, markdown-it, and PDF-Lib. The Rust findings come from Tauri's Unicode URL handling and procedural macros, plus a Linux WebView build dependency. Using a different HTTP or credential-storage library would leave those existing Rust entries in the graph.

Both project audits pass with the scoped entries below. The version-mismatch trials verified that these exceptions do not apply to other versions. The Rust audit also passed after adding `reqwest@0.13.5`, `keyring-core@1.1.0`, `windows-native-keyring-store@1.1.0`, and `zbus-secret-service-keyring-store@1.0.1`, with the same scoped list.

## Approved npm exceptions

The audit matches the exact lockfile path, version, and declared license for each entry. An exception does not carry over when any of those fields changes.

| Lockfile path | Version | SPDX license | Introduced by |
| --- | --- | --- | --- |
| `node_modules/@isaacs/nonrecursive-glob-match` | `1.1.0` | `BlueOak-1.0.0` | ESLint via minimatch |
| `node_modules/minimatch` | `11.0.10` | `BlueOak-1.0.0` | ESLint |
| `node_modules/graceful-fs` | `4.2.12` | `BlueOak-1.0.0` | Tailwind's build plugin via enhanced-resolve |
| `node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/tslib` | `2.8.1` | `0BSD` | Tailwind's optional WASI build package |
| `node_modules/argparse` | `3.0.4` | `PSF-2.0` | markdown-it's CLI dependency |
| `node_modules/tslib` | `1.14.1` | `0BSD` | PDF-Lib |

## Approved Rust exceptions

Each Rust exception is restricted to the exact crate version and rejected license. Cargo-deny continues to check the rest of each SPDX expression and the rest of the graph. [Cargo-deny license exceptions](https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html), [Exact version matching](https://embarkstudios.github.io/cargo-deny/checks/cfg.html#exact)

| License to allow for these crates | Locked crates |
| --- | --- |
| `Unicode-3.0` | `icu_collections@2.4.0`, `icu_locale_core@2.4.0`, `icu_normalizer@2.4.0`, `icu_normalizer_data@2.4.0`, `icu_properties@2.4.0`, `icu_properties_data@2.4.0`, `icu_provider@2.4.0`, `litemap@0.8.3`, `potential_utf@0.1.6`, `tinystr@0.8.5`, `unicode-ident@1.0.27`, `writeable@0.6.4`, `yoke@0.8.4`, `yoke-derive@0.8.4`, `zerofrom@0.1.8`, `zerofrom-derive@0.1.8`, `zerotrie@0.2.5`, `zerovec@0.11.9`, `zerovec-derive@0.11.7` |
| `Apache-2.0 WITH LLVM-exception` | `target-lexicon@0.13.5` |

The Apache Software Foundation lists Blue Oak, Zero-Clause BSD, the Python Software Foundation license and the Unicode data and software license in its third-party policy. The SPDX entry for `PSF-2.0` gives its exact text. LLVM separately documents the exceptions to Apache 2.0. Keep the relevant third-party notices with any distributed copies of those components. [ASF third-party policy](https://apache.org/legal/resolved#category-a), [SPDX `PSF-2.0`](https://spdx.org/licenses/PSF-2.0.html), [LLVM license terms](https://llvm.org/docs/DeveloperPolicy.html#new-llvm-project-license-framework)

## Phase 4 PDF renderer

`cargo info` confirmed Typst, typst-layout, and typst-pdf 0.15.1 were the current Apache-2.0 libraries. A scratch `cargo-deny` audit of that graph rejected 12 crate versions under the existing policy, including `ar_archive_writer@0.5.5` under Apache-2.0 with LLVM exception, plus ICU packages and Unicode libraries under Unicode-3.0. The existing approvals are scoped to exact crate versions. [Typst crate](https://docs.rs/crate/typst/0.15.1)

`npm view` confirmed React-pdf 4.9.2 was the current MIT release. Its scratch graph and Machberet's full 369-package npm lockfile passed the existing allowlist. The renderer runs in a dedicated PDF worker and loads fonts from the application. Built packages carry the React-pdf and Yoga MIT notices and the Noto Sans Hebrew OFL notice. [React-pdf text direction](https://react-pdf.org/docs/v4/styling) · [React-pdf MIT notice](../src/assets/licenses/React-pdf-MIT.txt) · [Yoga MIT notice](../src/assets/licenses/Yoga-MIT.txt)

The bundled Noto Sans Hebrew regular and bold static TTFs come from the full font builds in Noto Sans Hebrew v3.001. Their SHA-256 digests are `671951828bd5c95db818e5bb12dcea2d0c0dda00311888522be061ee6835125e` and `96f88305d31a8432f0fe6648c853cb9ef77db8e52ada8948ed0c577037d45423`, respectively. [Upstream font release](https://github.com/notofonts/hebrew/releases/tag/NotoSansHebrew-v3.001) · [SIL OFL notice](../src/assets/fonts/OFL.txt)

Tauri CLI 2.13.0 includes its GStreamer asset helper in Debian bundles. The helper's v0.0.2 source declares `MIT OR Apache-2.0` and the Linux package includes its MIT notice. [Tauri bundler release](https://github.com/tauri-apps/tauri/releases/tag/tauri-cli-v2.13.0) · [Helper source and license](https://github.com/tauri-apps/tauri-gstreamer-plugin/tree/gst-plugin-tauri-v0.0.2)

## Phase 5 corner detection

The December 16, 2026 registry review screened the following candidates before running fixture tests on the selected package.

| Candidate | License | Worker and packaging assessment |
| --- | --- | --- |
| [jscanify 1.4.3](https://www.npmjs.com/package/jscanify/v/1.4.3) | MIT | The npm package depends on Node canvas and jsdom. Its [contour API](https://github.com/puffinsoft/jscanify/wiki/API) also needs OpenCV matrices. |
| [@techstark/opencv-js 5.0.0-release.1](https://www.npmjs.com/package/@techstark/opencv-js/v/5.0.0-release.1) | Apache-2.0 | 14,731,296 bytes unpacked, with a WASM heap and explicit matrix lifetimes. |
| [scanic 1.8.0](https://github.com/marquaye/scanic) | MIT | Includes a compiled Rust WASM module for scanning. |
| [@quannqit/doc-scanner 0.2.3](https://github.com/quannqit/doc-scanner#without-react) | MIT | Selected for its typed RGBA detector, no required runtime dependencies, no native heap and no model assets. |

Only the selected package was installed. The npm audit passed with 370 locked packages and no additional exceptions. Its [MIT notice](../src/assets/licenses/doc-scanner-MIT.txt) ships in the Tauri resources and Vite emits the upstream license under `dist/licenses/@quannqit/doc-scanner.txt`. The Windows build produced a 14.26 kB lazy detection chunk. Other candidates were screened from their metadata and documentation, without measuring their accuracy or bundle size.

## Phase 5 drawing detection

| Checkpoint | License | Artifact size | SHA-256 |
| :--- | :--- | ---: | :--- |
| [PaddlePaddle PP-DocLayoutV4 ONNX, `beb3488`](https://huggingface.co/PaddlePaddle/PP-DocLayoutV4_onnx/tree/beb3488e0d7f3a3610d5dc9c2277de8fbdf40d1c) | Apache-2.0 | 136,832,715 bytes | `47e158c877ba082674a00463e01a52aa84917f3ba5a2c77731688c85eb4b6e75` |
| [PP-DocLayout-S ONNX conversion, `7e851b9`](https://huggingface.co/stefanj0/PP-DocLayout-S-ONNX/tree/7e851b9e5ad66613d7318a3213ab3336ebe0a514) | Apache-2.0 | 4,917,852 bytes | `33688dbee1c23e34b81777e97cb428eb40f24b242c02b5f623484959e830aec8` |

The compact conversion derives from Paddle's [PP-DocLayout-S checkpoint](https://huggingface.co/PaddlePaddle/PP-DocLayout-S). The adapter checks the selected file against the pinned conversion. No model weights ship with Machberet. The application loads the user-selected file into the worker for each detection request.

`npm view` verified `onnxruntime-web` 1.31.1 is MIT. The scratch dependency check and the application's 386-package lockfile passed the existing policy. The app ships the 14.85 MB ONNX Runtime Web CPU WASM binary from that exact package and configures it to use one thread. The [MIT license](../src/assets/licenses/ONNXRuntime-MIT.txt) and [upstream notices](../src/assets/licenses/ONNXRuntime-ThirdPartyNotices.txt) ship with the build. The same pinned package also powers the optional local ONNX OCR provider; user-supplied `.onnx` weights stay outside the repository and are never bundled.
