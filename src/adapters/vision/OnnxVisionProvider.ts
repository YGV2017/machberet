import type { ModelCapabilities, OnnxModelConfig, VisionModel, VisionRequestOptions } from '../../core/types';
import type { IVisionProvider } from '../../core/vision/IVisionProvider';
import type { VisionProvider } from '../../core/types';
import { runOcrWorker } from './runOcrWorker';

type OnnxSettings = Pick<VisionProvider, 'id' | 'baseUrl' | 'hasStoredApiKey'> & {
  readonly modelBytes?: Uint8Array;
  readonly config?: OnnxModelConfig;
};

const defaultOnnxConfig = (modelId: string): OnnxModelConfig => ({
  id: modelId,
  inputSize: 48,
  lineMode: true,
  modelFamily: 'paddle_ctc',
  mean: [0.5, 0.5, 0.5],
  std: [0.5, 0.5, 0.5],
  maxRecommendedImagePx: 3200,
});

export class OnnxVisionProvider implements IVisionProvider {
  readonly kind = 'local_onnx';
  readonly id: string;
  private modelBytes: Uint8Array | undefined;
  private readonly modelId: string;
  private readonly config: OnnxModelConfig;

  constructor(settings: OnnxSettings) {
    this.id = settings.id;
    this.config = settings.config ?? defaultOnnxConfig(settings.baseUrl);
    this.modelId = this.config.id || settings.baseUrl;
    this.modelBytes = settings.modelBytes;
  }

  async listModels(): Promise<readonly VisionModel[]> {
    if (!this.modelBytes) return [];
    const capabilities: ModelCapabilities = {
      supportsVision: true,
      supportsThinking: false,
      supportsTemperature: false,
      supportsBoxProposal: false,
      maxRecommendedImagePx: this.config.maxRecommendedImagePx,
    };
    return [{ id: this.modelId, label: this.modelId, capabilities }];
  }

  async transcribePage(pngBytes: Uint8Array, _options: VisionRequestOptions, signal?: AbortSignal): Promise<{ markdown: string; usage?: never }> {
    if (!this.modelBytes) {
      throw new Error('No ONNX model is loaded. Choose an ONNX model file in provider settings first.');
    }
    if (signal?.aborted) throw 'Cancelled';
    // runOcrWorker transfers these buffers to the worker, so pass copies and keep
    // the stored model bytes reusable for every page in the batch.
    const result = await runOcrWorker({
      kind: 'ocr',
      modelBytes: this.modelBytes.slice(),
      vocabBytes: this.config.vocab ? new TextEncoder().encode(JSON.stringify(this.config.vocab)) : undefined,
      pngBytes: pngBytes.slice(),
      inputSize: this.config.inputSize,
      mean: this.config.mean,
      std: this.config.std,
      lineMode: this.config.lineMode ?? true,
      modelFamily: this.config.modelFamily ?? 'paddle_ctc',
    }, signal);
    return { markdown: result.value };
  }
}
