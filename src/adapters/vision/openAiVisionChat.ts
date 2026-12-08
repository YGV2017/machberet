import type { ModelCapabilities, VisionRequestOptions } from '../../core/types';
import type { TranscriptionPrompt } from './PromptBuilder';
import type { JsonObject } from './rustHttpClient';
import { record, transcriptionResult } from './visionProviderData';

export function openAiVisionBody(
  options: VisionRequestOptions,
  capabilities: ModelCapabilities,
  prompt: TranscriptionPrompt,
  image: string,
  supportedEfforts: readonly string[] = [],
): JsonObject {
  const effort = options.thinkingLevel === 'off' ? 'none' : options.thinkingLevel;
  return {
    model: options.modelId,
    messages: [
      { role: 'system', content: prompt.system },
      { role: 'user', content: [
        { type: 'text', text: prompt.user },
        { type: 'image_url', image_url: { url: image } },
      ] },
    ],
    ...(capabilities.supportsTemperature && options.temperature !== undefined && { temperature: options.temperature }),
    ...(capabilities.supportsThinking && effort && supportedEfforts.includes(effort) && { reasoning_effort: effort }),
  };
}

export function supportsImageToText(model: Record<string, unknown>): boolean {
  const architecture = record(model.architecture);
  const inputs = architecture?.input_modalities;
  const outputs = architecture?.output_modalities;
  return Array.isArray(inputs) && inputs.includes('image')
    && (!Array.isArray(outputs) || outputs.includes('text'));
}

export function openAiVisionResult(value: unknown) {
  const response = record(value);
  const choices = response?.choices;
  const choice = Array.isArray(choices) ? record(choices[0]) : undefined;
  const usage = record(response?.usage);
  return transcriptionResult(record(choice?.message)?.content, usage?.prompt_tokens, usage?.completion_tokens);
}
