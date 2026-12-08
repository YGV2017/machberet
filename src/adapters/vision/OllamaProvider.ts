import type { ModelCapabilities, ThinkingLevel, VisionModel, VisionRequestOptions } from '../../core/types';
import type { IVisionProvider } from '../../core/vision/IVisionProvider';
import { openAiVisionBody, openAiVisionResult } from './openAiVisionChat';
import { requestProvider, type JsonObject } from './rustHttpClient';
import {
  bindProviderRequest, defaultVisionImageLimit, modelRows, prepareVisionPage, readModelId, record, thinkingLevels, transcriptionResult,
  type ProviderEndpointSettings,
} from './visionProviderData';

interface OllamaModelInfo {
  readonly capabilities: ModelCapabilities;
  readonly thinkingValues: readonly unknown[];
}

function ollamaModelInfo(value: unknown): OllamaModelInfo {
  const response = record(value);
  const capabilities = Array.isArray(response?.capabilities) ? response.capabilities : [];
  const reported = record(response?.thinking)?.values;
  const thinkingValues: readonly unknown[] = Array.isArray(reported) ? reported
    : capabilities.includes('thinking') ? [true, false] : [];
  const supportsThinking = thinkingValues.some((value) => value === true || value === 'low' || value === 'medium' || value === 'high');
  return {
    capabilities: {
      supportsVision: capabilities.includes('vision'), supportsTemperature: true, supportsThinking,
      thinkingLevels: supportsThinking
        ? thinkingLevels.filter((level) => level === 'off' || thinkingValues.includes(true) || thinkingValues.includes(level)) : [],
      thinkingStyle: supportsThinking ? 'ollama_think' : 'none', maxRecommendedImagePx: defaultVisionImageLimit,
    },
    thinkingValues,
  };
}

function ollamaThink(level: ThinkingLevel | undefined, model: OllamaModelInfo): boolean | string | undefined {
  if (!level || !model.capabilities.supportsThinking) return undefined;
  if (level === 'off') return false;
  if (model.thinkingValues.includes(level)) return level;
  return model.thinkingValues.includes(true) ? true : undefined;
}

export class OllamaProvider implements IVisionProvider {
  readonly kind = 'local_ollama';
  readonly id: string;
  private readonly request: ReturnType<typeof bindProviderRequest>;
  private models = new Map<string, OllamaModelInfo>();

  constructor(settings: ProviderEndpointSettings, transport = requestProvider) {
    this.id = settings.id;
    this.request = bindProviderRequest(settings, this.kind, transport);
  }

  private async describe(modelId: string, signal?: AbortSignal) {
    const response = await this.request({ type: 'describeModel', modelId }, signal);
    return ollamaModelInfo(response);
  }

  async listModels(signal?: AbortSignal): Promise<readonly VisionModel[]> {
    const rows = modelRows(await this.request({ type: 'listModels' }, signal), 'models');
    const models = new Map<string, OllamaModelInfo>();
    for (const row of rows) {
      const id = readModelId(row.model ?? row.name);
      if (!models.has(id)) models.set(id, await this.describe(id, signal));
    }
    this.models = models;
    return Array.from(models, ([id, { capabilities }]) => ({ id, label: id, capabilities }));
  }

  async transcribePage(bytes: Uint8Array, options: VisionRequestOptions, signal?: AbortSignal) {
    const { modelId, temperature, thinkingLevel } = options;
    const model = this.models.get(modelId) ?? await this.describe(modelId, signal);
    this.models.set(modelId, model);
    const { prompt, image } = await prepareVisionPage(bytes, options, model.capabilities, signal);
    const think = ollamaThink(thinkingLevel, model);
    const body: JsonObject = {
      model: modelId,
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user, images: [image.slice(image.indexOf(',') + 1)] },
      ],
      ...(model.capabilities.supportsTemperature && temperature !== undefined && { options: { temperature } }),
      ...(think !== undefined && { think }),
    };
    let response: unknown;
    try {
      response = await this.request({ type: 'transcribe', body }, signal);
    } catch (error) {
      if (error !== 'EndpointUnsupported') throw error;
      const efforts = ['none', ...['low', 'medium', 'high'].filter((level) =>
        model.thinkingValues.includes(true) || model.thinkingValues.includes(level))];
      return openAiVisionResult(await this.request({
        type: 'transcribe', openaiCompatible: true,
        body: openAiVisionBody(options, model.capabilities, prompt, image, efforts),
      }, signal));
    }
    const result = record(response);
    return transcriptionResult(record(result?.message)?.content, result?.prompt_eval_count, result?.eval_count);
  }
}
