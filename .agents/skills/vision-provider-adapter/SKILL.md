---
name: vision-provider-adapter
description: >-
  Use when implementing or modifying AI Vision providers (Ollama, llama.cpp,
  OpenRouter, OpenAI-compat), model capability manifests, thinking/temperature
  controls, or VLM transcription prompts for Hebrew/English and [DRAWING_N] tags.
---

# Vision Provider Adapters & Prompt Contract

## Architecture Rules

1. **Adapter + Capability Manifest**
   * Every provider in `src/adapters/vision/` must implement `IVisionProvider` from `src/core/vision/IVisionProvider.ts`.
   * Every selectable model must expose `ModelCapabilities`:
     * `supportsVision`, `supportsThinking`, `thinkingStyle`, `supportsTemperature`, `maxRecommendedImagePx`.
   * **Never assume one OpenAI-v1 JSON payload fits all:**
     * Omit `temperature` if `supportsTemperature === false` (some reasoning models reject it).
     * Map `thinkingLevel` per `thinkingStyle` (`openai_effort`, `openrouter_reasoning`, `ollama_think`, `anthropic_budget`, or omit if `none`).

2. **Image Sizing & 2-Page Spread Preservation**
   * Resize images to fit `capabilities.maxRecommendedImagePx` **only** when larger—never blindly crush high-density handwritten 2-page notebook spreads down to tiny thumbnails before VLM inference.
   * Always send the **`[DRAWING_N]`-masked image** to the VLM (never the unmasked drawing if the user boxed it, so OCR skips the sketch).

3. **Prompt Contract (`PromptBuilder.ts`)**
   * Instruct the model explicitly:
     * Transcribe **Hebrew and English equally** in their original languages without translating.
     * Preserve structure (headings, bullet lists, numbered ideas) in clean GitHub-Flavored Markdown.
     * Respect `spreadDirection` (`rtl_spread` = right page then left page; `ltr_spread` = left page then right page; `auto`).
     * Treat framed `[DRAWING_N]` boxes as opaque placeholders—do **not** transcribe anything inside them; emit `[[DRAWING_N]]` on its own line at the exact reading position.
   * For multi-page batches, pass the trailing ~300 characters of Page $N$ as `previousPageTailMarkdown` so Page $N+1$ continues split sentences/lists seamlessly.

## Validation
* Unit-test payload mappers for each `thinkingStyle` and capability combination.
* Unit-test `[[DRAWING_N]]` replacement when images are missing, duplicated, or out of order.
