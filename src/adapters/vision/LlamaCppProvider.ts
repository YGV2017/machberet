import type { ModelCapabilities, VisionModel, VisionRequestOptions } from '../../core/types';
import type { IVisionProvider } from '../../core/vision/IVisionProvider';
import { openAiVisionBody, openAiVisionResult, supportsImageToText } from './openAiVisionChat';
import { requestProvider } from './rustHttpClient';
import {
  bindProviderRequest, defaultVisionImageLimit, levelsForEfforts, modelRows, prepareVisionPage, readModelId, record,
  type ProviderEndpointSettings,
} from './visionProviderData';

interface LlamaModelInfo {
  readonly capabilities: ModelCapabilities;
  readonly efforts: readonly string[];
}

function llamaModelInfo(row: Record<string, unknown>, properties: unknown): LlamaModelInfo {
  const props = record(properties);
  const architecture = record(row.architecture);
  const outputs = architecture?.output_modalities;
  const vision = record(props?.modalities)?.vision;
  const template = record(props?.chat_template_caps);
  const levels = template?.reasoning_effort_levels;
  const rejected = template?.reasoning_effort_rejected;
  const efforts = (['none', 'low', 'medium', 'high']).filter((level) =>
    Array.isArray(levels) && levels.includes(level) && !(Array.isArray(rejected) && rejected.includes(level)));
  const supportsThinking = efforts.some((level) => level !== 'none');
  return {
    capabilities: {
      supportsVision: typeof vision === 'boolean'
        ? vision && (!Array.isArray(outputs) || outputs.includes('text'))
        : supportsImageToText(row),
      supportsTemperature: true, supportsThinking, thinkingLevels: levelsForEfforts(efforts),
      thinkingStyle: supportsThinking ? 'openai_effort' : 'none', maxRecommendedImagePx: defaultVisionImageLimit,
    },
    efforts,
  };
}

export class LlamaCppProvider implements IVisionProvider {
  readonly kind = 'local_llamacpp';
  readonly id: string;
  private readonly request: ReturnType<typeof bindProviderRequest>;
  private models = new Map<string, LlamaModelInfo>();

  constructor(settings: ProviderEndpointSettings, transport = requestProvider) {
    this.id = settings.id;
    this.request = bindProviderRequest(settings, this.kind, transport);
  }

  async listModels(signal?: AbortSignal): Promise<readonly VisionModel[]> {
    const rows = modelRows(await this.request({ type: 'listModels' }, signal), 'data');
    const models = new Map<string, LlamaModelInfo>();
    for (const row of rows) {
      const id = readModelId(row.id);
      if (models.has(id)) continue;
      const status = record(row.status)?.value;
      let props: unknown;
      if (status === undefined || status === 'loaded') {
        try {
          props = await this.request({ type: 'describeModel', modelId: id }, signal);
        } catch (error) {
          if (error !== 'EndpointUnsupported') throw error;
        }
      }
      models.set(id, llamaModelInfo(row, props));
    }
    this.models = models;
    return Array.from(models, ([id, { capabilities }]) => ({ id, label: id, capabilities }));
  }

  async transcribePage(bytes: Uint8Array, options: VisionRequestOptions, signal?: AbortSignal) {
    if (!this.models.has(options.modelId)) await this.listModels(signal);
    const model = this.models.get(options.modelId);
    if (!model) throw new Error('The selected model is not available on this llama.cpp server.');
    const { prompt, image } = await prepareVisionPage(bytes, options, model.capabilities, signal);
    return openAiVisionResult(await this.request({
      type: 'transcribe', body: openAiVisionBody(options, model.capabilities, prompt, image, model.efforts),
    }, signal));
  }
}
