import { beforeEach, expect, it, vi } from 'vitest';
import { runImageWorker } from '../../src/adapters/image/runImageWorker';
import { OpenAICompatProvider } from '../../src/adapters/vision/OpenAICompatProvider';
import { OpenRouterProvider } from '../../src/adapters/vision/OpenRouterProvider';
import type { requestProvider } from '../../src/adapters/vision/rustHttpClient';

vi.mock('../../src/adapters/image/runImageWorker', () => ({ runImageWorker: vi.fn() }));

const settings = { id: 'fixture', baseUrl: 'https://example.test/api/v1', hasStoredApiKey: true };
const architecture = { input_modalities: ['text', 'image'], output_modalities: ['text'] };
const bytes = Uint8Array.of(1, 2, 3);
const image = 'data:image/png;base64,AQID';
const options = { modelId: 'vision', temperature: 0, isTwoPageSpread: true, spreadDirection: 'rtl_spread', drawingRefs: ['DRAWING_1'] } as const;
const markdown = '# שלום and English\n\n[[DRAWING_1]]';
const completion = { choices: [{ message: { content: markdown, reasoning: 'hidden' } }], usage: { prompt_tokens: 9, completion_tokens: 3 } };

beforeEach(() => { vi.mocked(runImageWorker).mockReset().mockResolvedValue(image); });

it.each([
  { supported: ['low', 'none'], level: 'off', mandatory: false, expected: 'none' },
  { supported: null, level: 'high', mandatory: false, expected: 'high' },
  { supported: ['medium', 'none'], level: 'off', mandatory: true, expected: undefined },
  { supported: ['low'], level: 'medium', mandatory: false, expected: undefined },
  { supported: undefined, level: 'high', mandatory: false, expected: undefined },
] as const)('maps OpenRouter effort $level using catalog levels $supported and mandatory=$mandatory', async ({ supported, level, mandatory, expected }) => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ data: [
      { id: 'vision', name: 'Vision', architecture, supported_parameters: ['temperature', 'reasoning'],
        reasoning: { supported_efforts: supported, mandatory } },
      { id: 'vision' },
      { id: 'text', architecture: { input_modalities: ['text'] } },
      { id: 'image-generator', architecture: { input_modalities: ['image'], output_modalities: ['image'] } },
    ] })
    .mockResolvedValueOnce(completion);
  const provider = new OpenRouterProvider(settings, request);
  expect(await provider.listModels()).toMatchObject([
    { id: 'vision', label: 'Vision', capabilities: { supportsVision: true, supportsTemperature: true } },
    { id: 'text', label: 'text', capabilities: { supportsVision: false } },
    { id: 'image-generator', capabilities: { supportsVision: false } },
  ]);
  await expect(provider.transcribePage(bytes, { ...options, thinkingLevel: level })).resolves.toEqual({
    markdown, usage: { promptTokens: 9, completionTokens: 3 },
  });
  const chat = request.mock.calls[1]?.[0];
  expect(chat).toMatchObject({
    kind: 'openrouter', endpoint: { providerId: settings.id, baseUrl: settings.baseUrl },
    auth: { type: 'bearer' },
    operation: { type: 'transcribe', body: { model: 'vision', temperature: 0, messages: [
      { role: 'system', content: expect.stringContaining('Hebrew and English') },
      { role: 'user', content: [{ type: 'text', text: expect.stringContaining('right page first') }, { type: 'image_url', image_url: { url: image } }] },
    ] } },
  });
  if (chat?.operation.type !== 'transcribe') throw new Error('Expected an OpenRouter chat request.');
  expect(chat.operation.body).not.toHaveProperty('reasoning_effort');
  if (expected) expect(chat.operation.body.reasoning).toEqual({ effort: expected, exclude: true });
  else expect(chat.operation.body).not.toHaveProperty('reasoning');
});

it('uses explicit compatible model capabilities for an ID-only catalog', async () => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ data: [{ id: 'vision' }, { id: 'unknown' }] })
    .mockResolvedValueOnce(completion);
  const provider = new OpenAICompatProvider({
    ...settings,
    modelCapabilities: new Map([['vision', {
      supportsVision: true, supportsThinking: true, supportsTemperature: false, maxRecommendedImagePx: 2400,
      reasoningEfforts: ['none', 'low'],
    }]]),
  }, request);
  expect(await provider.listModels()).toMatchObject([
    { id: 'vision', capabilities: { supportsVision: true, thinkingStyle: 'openai_effort', maxRecommendedImagePx: 2400 } },
    { id: 'unknown', capabilities: { supportsVision: false, supportsThinking: false, supportsTemperature: false } },
  ]);
  await expect(provider.transcribePage(bytes, { ...options, thinkingLevel: 'off' })).resolves.toMatchObject({ markdown });
  const chat = request.mock.calls[1]?.[0];
  expect(chat).toMatchObject({ kind: 'openai_compat', auth: { type: 'bearer' }, operation: { body: { reasoning_effort: 'none' } } });
  if (chat?.operation.type !== 'transcribe') throw new Error('Expected a compatible chat request.');
  expect(chat.operation.body).not.toHaveProperty('temperature');
  expect(chat.operation.body).not.toHaveProperty('reasoning');
  expect(runImageWorker).toHaveBeenCalledWith({ kind: 'visionImage', bytes, maxRecommendedImagePx: 2400 }, undefined);
  await expect(provider.transcribePage(bytes, { ...options, modelId: 'unknown' })).rejects.toThrow('image input');
  expect(request).toHaveBeenCalledTimes(2);
});

it('accepts advertised compatible vision with no optional controls and propagates proxy failures', async () => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ data: [{ id: 'vision', architecture }] })
    .mockRejectedValueOnce('RateLimited');
  const provider = new OpenAICompatProvider({ ...settings, hasStoredApiKey: false }, request);
  const signal = new AbortController().signal;
  await expect(provider.transcribePage(bytes, { ...options, thinkingLevel: 'low' }, signal)).rejects.toBe('RateLimited');
  const [chat, requestSignal] = request.mock.calls[1] ?? [];
  expect(requestSignal).toBe(signal);
  expect(chat).not.toHaveProperty('auth');
  if (chat?.operation.type !== 'transcribe') throw new Error('Expected a compatible chat request.');
  expect(chat.operation.body).not.toHaveProperty('temperature');
  expect(chat.operation.body).not.toHaveProperty('reasoning_effort');
});

it('maps errors embedded in successful HTTP responses and rejects missing authentication before preparing the image', async () => {
  const request = vi.fn<typeof requestProvider>()
    .mockResolvedValueOnce({ data: [{ id: 'vision', architecture, supported_parameters: ['reasoning'] }] })
    .mockResolvedValueOnce({ choices: [{ error: { code: 429 }, message: { content: 'partial' } }] })
    .mockResolvedValueOnce({ error: { code: '403' } });
  const publicRouter = new OpenRouterProvider({ ...settings, hasStoredApiKey: false }, request);
  await expect(publicRouter.transcribePage(bytes, options)).rejects.toBe('AuthFailed');
  await expect(publicRouter.transcribePage(bytes, options, AbortSignal.abort())).rejects.toBe('Cancelled');
  expect(request).not.toHaveBeenCalled();
  expect(runImageWorker).not.toHaveBeenCalled();

  const router = new OpenRouterProvider(settings, request);
  await expect(router.transcribePage(bytes, { ...options, thinkingLevel: 'low' })).rejects.toBe('RateLimited');
  expect(request.mock.calls[1]?.[0].operation).toMatchObject({ body: { reasoning: { effort: 'low', exclude: true } } });
  await expect(router.transcribePage(bytes, options)).rejects.toBe('AuthFailed');
});
