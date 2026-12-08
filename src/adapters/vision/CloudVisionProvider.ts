import type { IVisionProvider } from '../../core/vision/IVisionProvider';
import type { ModelCapabilities, VisionModel, VisionRequestOptions } from '../../core/types';
import { openAiVisionResult } from './openAiVisionChat';
import type { TranscriptionPrompt } from './PromptBuilder';
import { requestProvider, type JsonObject } from './rustHttpClient';
import {
  bindProviderRequest, modelRows, prepareVisionPage, readModelId, record, type ProviderEndpointSettings,
} from './visionProviderData';

export const reasoningEfforts = ['low', 'medium', 'high'] as const;

export interface CloudModelInfo {
  readonly capabilities: ModelCapabilities;
  readonly efforts: readonly string[];
}

export abstract class CloudVisionProvider implements IVisionProvider {
  readonly id: string;
  private readonly request: ReturnType<typeof bindProviderRequest>;
  private models = new Map<string, VisionModel & CloudModelInfo>();

  protected constructor(
    readonly kind: 'openrouter' | 'openai_compat',
    private readonly settings: ProviderEndpointSettings,
    transport = requestProvider,
  ) {
    this.id = settings.id;
    this.request = bindProviderRequest(settings, kind, transport);
  }

  protected abstract readModel(row: Record<string, unknown>, id: string): CloudModelInfo;

  protected abstract buildBody(
    options: VisionRequestOptions, model: CloudModelInfo, prompt: TranscriptionPrompt, image: string,
  ): JsonObject;

  async listModels(signal?: AbortSignal): Promise<readonly VisionModel[]> {
    const rows = modelRows(await this.request({ type: 'listModels' }, signal), 'data');
    const models = new Map<string, VisionModel & CloudModelInfo>();
    for (const row of rows) {
      const id = readModelId(row.id);
      if (models.has(id)) continue;
      const label = typeof row.name === 'string' && row.name.trim() ? row.name : id;
      models.set(id, { id, label, ...this.readModel(row, id) });
    }
    this.models = models;
    return Array.from(models.values(), ({ id, label, capabilities }) => ({ id, label, capabilities }));
  }

  async transcribePage(bytes: Uint8Array, options: VisionRequestOptions, signal?: AbortSignal) {
    if (signal?.aborted) throw 'Cancelled';
    if (this.kind === 'openrouter' && !this.settings.hasStoredApiKey) throw 'AuthFailed';
    if (!this.models.has(options.modelId)) await this.listModels(signal);
    const model = this.models.get(options.modelId);
    if (!model) throw new Error('The selected model is not available from this provider.');
    const { prompt, image } = await prepareVisionPage(bytes, options, model.capabilities, signal);
    const result = await this.request({ type: 'transcribe', body: this.buildBody(options, model, prompt, image) }, signal);
    const response = record(result);
    const firstChoice = Array.isArray(response?.choices) ? record(response.choices[0]) : undefined;
    const error = response?.error ?? firstChoice?.error;
    if (error != null) {
      const code = String(record(error)?.code);
      if (code === '401' || code === '403') throw 'AuthFailed';
      if (code === '429') throw 'RateLimited';
      throw 'ModelError';
    }
    return openAiVisionResult(result);
  }
}
