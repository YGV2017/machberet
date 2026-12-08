import { beforeEach, expect, it, vi } from 'vitest';
import { LlamaCppProvider } from '../../src/adapters/vision/LlamaCppProvider';
import { OllamaProvider } from '../../src/adapters/vision/OllamaProvider';
import { openAiVisionBody } from '../../src/adapters/vision/openAiVisionChat';
import { runImageWorker } from '../../src/adapters/image/runImageWorker';
import type { requestProvider } from '../../src/adapters/vision/rustHttpClient';

vi.mock('../../src/adapters/image/runImageWorker', () => ({ runImageWorker: vi.fn() }));

const settings = { id: 'fixture', baseUrl: 'http://localhost:11434', hasStoredApiKey: false };
const dataUrl = 'data:image/png;base64,YWJj';
const bytes = Uint8Array.of(1, 2, 3);
const options = { modelId: 'vision', temperature: 0, isTwoPageSpread: true, spreadDirection: 'rtl_spread', drawingRefs: ['DRAWING_1'] } as const;
const markdown = '# שלום and English\n\n[[DRAWING_1]]';

beforeEach(() => { vi.mocked(runImageWorker).mockReset().mockResolvedValue(dataUrl); });

it.each([
  { controls: [false, true], level: 'high', expected: true },
  { controls: [false, true], level: 'off', expected: false },
  { controls: ['low', 'medium', 'high'], level: 'medium', expected: 'medium' },
  { controls: ['low', 'high'], level: 'medium', expected: undefined },
  { controls: [false], level: 'high', expected: undefined },
] as const)('maps Ollama thinking from $controls for $level', async ({ controls, level, expected }) => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ models: [{ name: 'vision' }, { model: 'vision' }] })
    .mockResolvedValueOnce({ capabilities: ['vision', 'thinking'], thinking: { values: controls } })
    .mockResolvedValueOnce({ message: { content: markdown, thinking: 'private model reasoning' }, prompt_eval_count: 8, eval_count: 5 });
  const ollama = new OllamaProvider(settings, request);
  expect(await ollama.listModels()).toEqual([
    expect.objectContaining({ id: 'vision', capabilities: expect.objectContaining({ supportsVision: true, supportsThinking: controls.length > 1 }) }),
  ]);
  await expect(ollama.transcribePage(bytes, { ...options, thinkingLevel: level })).resolves.toEqual({ markdown, usage: { promptTokens: 8, completionTokens: 5 } });
  const operation = request.mock.calls[2]?.[0].operation;
  expect(operation?.type).toBe('transcribe');
  if (operation?.type !== 'transcribe') throw new Error('Expected an Ollama chat request.');
  if (expected === undefined) expect(operation.body).not.toHaveProperty('think');
  else expect(operation.body.think).toBe(expected);
  expect(operation.body).toMatchObject({ options: { temperature: 0 }, messages: [
    { role: 'system', content: expect.stringContaining('Hebrew and English') },
    { role: 'user', content: expect.stringContaining('right page first'), images: ['YWJj'] },
  ] });
});

it('uses the shared compatible body only after Ollama reports an unavailable native route', async () => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ capabilities: ['vision', 'thinking'] })
    .mockRejectedValueOnce('EndpointUnsupported')
    .mockResolvedValueOnce({ choices: [{ message: { content: markdown } }] })
    .mockRejectedValueOnce('ModelError');
  const provider = new OllamaProvider(settings, request);
  await expect(provider.transcribePage(bytes, { ...options, thinkingLevel: 'low' })).resolves.toEqual({ markdown });
  const operation = request.mock.calls[2]?.[0].operation;
  expect(operation).toMatchObject({ type: 'transcribe', openaiCompatible: true, body: { reasoning_effort: 'low', temperature: 0, messages: [
    { role: 'system' }, { role: 'user', content: [{ type: 'text' }, { type: 'image_url', image_url: { url: dataUrl } }] },
  ] } });
  if (operation?.type !== 'transcribe') throw new Error('Expected a fallback transcription.');
  expect(operation.body).not.toHaveProperty('think');
  await expect(provider.transcribePage(bytes, options)).rejects.toBe('ModelError');
  expect(request).toHaveBeenCalledTimes(4);
});

it('maps llama.cpp vision, supported effort levels and token usage with the stored key option', async () => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ data: [{ id: 'vision' }, { id: 'text-only', status: { value: 'unloaded' }, architecture: { input_modalities: ['text'] } }] })
    .mockResolvedValueOnce({ modalities: { vision: true }, chat_template_caps: { reasoning_effort_levels: ['none', 'low', 'high'], reasoning_effort_rejected: ['high'] } })
    .mockResolvedValue({ choices: [{ message: { content: markdown } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  const provider = new LlamaCppProvider({ ...settings, hasStoredApiKey: true }, request);
  expect(await provider.listModels()).toMatchObject([
    { id: 'vision', capabilities: { supportsVision: true, supportsThinking: true } },
    { id: 'text-only', capabilities: { supportsVision: false, supportsThinking: false } },
  ]);
  expect(request).toHaveBeenCalledTimes(2);
  await expect(provider.transcribePage(bytes, { ...options, thinkingLevel: 'off' })).resolves.toEqual({ markdown, usage: { promptTokens: 10, completionTokens: 5 } });
  expect(request.mock.calls[2]?.[0]).toMatchObject({ auth: { type: 'bearer' }, operation: { body: { reasoning_effort: 'none', temperature: 0 } } });
  await provider.transcribePage(bytes, { ...options, thinkingLevel: 'high' });
  const operation = request.mock.calls[3]?.[0].operation;
  if (operation?.type !== 'transcribe') throw new Error('Expected a llama.cpp chat request.');
  expect(operation.body).not.toHaveProperty('reasoning_effort');
  await expect(provider.transcribePage(bytes, { ...options, modelId: 'text-only' })).rejects.toThrow('image input');
  expect(request).toHaveBeenCalledTimes(4);
});

it('omits unsupported temperature and propagates malformed lists and cancelled requests', async () => {
  const body = openAiVisionBody(options, {
    supportsVision: true, supportsThinking: false, supportsTemperature: false, maxRecommendedImagePx: 3200,
  }, { system: '', user: '' }, dataUrl, []);
  expect(body).not.toHaveProperty('temperature');
  const request = vi.fn<typeof requestProvider>().mockResolvedValueOnce({ models: null }).mockRejectedValueOnce('Cancelled');
  const model = new OllamaProvider(settings, request);
  await expect(model.listModels()).rejects.toThrow('invalid model list');
  const signal = new AbortController().signal;
  await expect(model.transcribePage(bytes, options, signal)).rejects.toBe('Cancelled');
  expect(request.mock.calls[1]?.[1]).toBe(signal);
  expect(runImageWorker).not.toHaveBeenCalled();
});
