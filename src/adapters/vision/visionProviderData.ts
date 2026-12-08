import { runImageWorker } from '../image/runImageWorker';
import type { IVisionProvider } from '../../core/vision/IVisionProvider';
import type { ModelCapabilities, ThinkingLevel, VisionProvider, VisionRequestOptions } from '../../core/types';
import { buildTranscriptionPrompt } from './PromptBuilder';
import { requestProvider, type ProviderRequest } from './rustHttpClient';

export type ProviderEndpointSettings = Pick<VisionProvider, 'id' | 'baseUrl' | 'hasStoredApiKey'>;

export function bindProviderRequest(settings: ProviderEndpointSettings, kind: VisionProvider['kind'], transport = requestProvider) {
  const { id: providerId, baseUrl, hasStoredApiKey } = settings;
  return (operation: ProviderRequest['operation'], signal?: AbortSignal) => transport({
    endpoint: { providerId, baseUrl }, kind, operation,
    ...(hasStoredApiKey && { auth: { type: 'bearer' } }),
  }, signal);
}

export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

export function modelRows(value: unknown, listKey: string): Record<string, unknown>[] {
  const rows = record(value)?.[listKey];
  if (!Array.isArray(rows)) throw new Error('The provider returned an invalid model list.');
  return rows.map((row: unknown) => {
    const model = record(row);
    if (!model) throw new Error('The provider returned an invalid model entry.');
    return model;
  });
}

export function readModelId(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('The provider returned a missing model ID.');
  return value;
}

export const defaultVisionImageLimit = 3200;
export const thinkingLevels = ['off', 'low', 'medium', 'high'] as const;

export function levelsForEfforts(efforts: readonly string[]): readonly ThinkingLevel[] {
  return thinkingLevels.filter((level) => efforts.includes(level === 'off' ? 'none' : level));
}

export async function prepareVisionPage(bytes: Uint8Array, options: VisionRequestOptions, capabilities: ModelCapabilities, signal?: AbortSignal) {
  if (signal?.aborted) throw 'Cancelled';
  if (!capabilities.supportsVision) throw new Error('The selected model does not report support for image input.');
  const prompt = buildTranscriptionPrompt(options);
  try {
    const image = await runImageWorker<string>({
      kind: 'visionImage', bytes: bytes.slice(), maxRecommendedImagePx: capabilities.maxRecommendedImagePx,
    }, signal);
    return { prompt, image };
  } catch (error) {
    throw signal?.aborted ? 'Cancelled' : error;
  }
}

export function transcriptionResult(content: unknown, promptTokens: unknown, completionTokens: unknown): Awaited<ReturnType<IVisionProvider['transcribePage']>> {
  if (typeof content !== 'string') throw new Error('The provider returned no transcription text.');
  const isTokenCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
  return {
    markdown: content,
    ...(isTokenCount(promptTokens) && isTokenCount(completionTokens) && { usage: { promptTokens, completionTokens } }),
  };
}
