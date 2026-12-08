import type { VisionRequestOptions } from '../../core/types';
import { CloudVisionProvider, reasoningEfforts, type CloudModelInfo } from './CloudVisionProvider';
import { openAiVisionBody, supportsImageToText } from './openAiVisionChat';
import type { TranscriptionPrompt } from './PromptBuilder';
import { requestProvider } from './rustHttpClient';
import { defaultVisionImageLimit, levelsForEfforts, record, type ProviderEndpointSettings } from './visionProviderData';

function readEfforts(value: unknown, parameters: readonly unknown[]): readonly string[] {
  const reasoning = record(value);
  if (!reasoning) {
    return parameters.includes('reasoning') || parameters.includes('reasoning_effort') ? reasoningEfforts : [];
  }
  const supported = reasoning.supported_efforts;
  const options = reasoning.mandatory === true ? reasoningEfforts : ['none', ...reasoningEfforts];
  if (supported === null) return options;
  return Array.isArray(supported) ? options.filter((effort) => supported.includes(effort)) : [];
}

export class OpenRouterProvider extends CloudVisionProvider {
  constructor(settings: ProviderEndpointSettings, transport = requestProvider) {
    super('openrouter', settings, transport);
  }

  protected readModel(row: Record<string, unknown>): CloudModelInfo {
    const parameters = Array.isArray(row.supported_parameters) ? row.supported_parameters : [];
    const efforts = readEfforts(row.reasoning, parameters);
    const supportsThinking = efforts.length > 0;
    return {
      capabilities: {
        supportsVision: supportsImageToText(row),
        supportsThinking,
        thinkingLevels: levelsForEfforts(efforts),
        thinkingStyle: supportsThinking ? 'openrouter_reasoning' : 'none',
        supportsTemperature: parameters.includes('temperature'),
        maxRecommendedImagePx: defaultVisionImageLimit,
      },
      efforts,
    };
  }

  protected buildBody(options: VisionRequestOptions, model: CloudModelInfo, prompt: TranscriptionPrompt, image: string) {
    const effort = options.thinkingLevel === 'off' ? 'none' : options.thinkingLevel;
    return {
      ...openAiVisionBody(options, model.capabilities, prompt, image),
      ...(effort && model.efforts.includes(effort) && { reasoning: { effort, exclude: true } }),
    };
  }
}
