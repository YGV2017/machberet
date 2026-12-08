import type { ModelCapabilities, VisionRequestOptions } from '../../core/types';
import { CloudVisionProvider, reasoningEfforts, type CloudModelInfo } from './CloudVisionProvider';
import { openAiVisionBody, supportsImageToText } from './openAiVisionChat';
import type { TranscriptionPrompt } from './PromptBuilder';
import { requestProvider } from './rustHttpClient';
import { defaultVisionImageLimit, levelsForEfforts, type ProviderEndpointSettings } from './visionProviderData';

type ModelManifest = Partial<Omit<ModelCapabilities, 'thinkingStyle' | 'thinkingLevels'>> & {
  readonly reasoningEfforts?: readonly ('none' | typeof reasoningEfforts[number])[];
};

interface OpenAICompatSettings extends ProviderEndpointSettings {
  readonly modelCapabilities?: ReadonlyMap<string, ModelManifest>;
}

export class OpenAICompatProvider extends CloudVisionProvider {
  constructor(private readonly config: OpenAICompatSettings, transport = requestProvider) {
    super('openai_compat', config, transport);
  }

  protected readModel(row: Record<string, unknown>, id: string): CloudModelInfo {
    const manifest = this.config.modelCapabilities?.get(id);
    const parameters = Array.isArray(row.supported_parameters) ? row.supported_parameters : [];
    const allowsEffort = manifest?.supportsThinking ?? parameters.includes('reasoning_effort');
    const efforts = allowsEffort ? manifest?.reasoningEfforts ?? reasoningEfforts : [];
    const supportsThinking = efforts.length > 0;
    return {
      capabilities: {
        supportsVision: manifest?.supportsVision ?? supportsImageToText(row),
        supportsThinking,
        thinkingLevels: levelsForEfforts(efforts),
        thinkingStyle: supportsThinking ? 'openai_effort' : 'none',
        supportsTemperature: manifest?.supportsTemperature ?? parameters.includes('temperature'),
        maxRecommendedImagePx: manifest?.maxRecommendedImagePx ?? defaultVisionImageLimit,
      },
      efforts,
    };
  }

  protected buildBody(options: VisionRequestOptions, model: CloudModelInfo, prompt: TranscriptionPrompt, image: string) {
    return openAiVisionBody(options, model.capabilities, prompt, image, model.efforts);
  }
}
