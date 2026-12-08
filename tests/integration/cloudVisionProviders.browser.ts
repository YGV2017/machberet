import { expect, it } from 'vitest';
import { OpenAICompatProvider } from '../../src/adapters/vision/OpenAICompatProvider';
import { OpenRouterProvider } from '../../src/adapters/vision/OpenRouterProvider';
import type { JsonObject, requestProvider } from '../../src/adapters/vision/rustHttpClient';

it('sends a proportionally resized masked spread with the reasoning format expected by each provider', async () => {
  const canvas = new OffscreenCanvas(4000, 500);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 4000, 500);
  context.fillStyle = '#000';
  context.font = '30px sans-serif';
  context.fillText('[DRAWING_1]', 2100, 180);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  const markdown = '# שלום and English\n\n[[DRAWING_1]]';
  const bodies: JsonObject[] = [];
  const transport: typeof requestProvider = async ({ kind, operation }) => {
    if (operation.type === 'listModels') return { data: [{
      id: 'vision',
      architecture: { input_modalities: ['image'], output_modalities: ['text'] },
      supported_parameters: [kind === 'openrouter' ? 'reasoning' : 'reasoning_effort'],
    }] };
    if (operation.type !== 'transcribe') throw new Error('Expected a transcription request.');
    bodies.push(operation.body);
    return { choices: [{ message: { content: markdown } }] };
  };
  const endpoint = { id: 'cloud-fixture', baseUrl: 'https://example.test/v1', hasStoredApiKey: true };
  const providers = [new OpenRouterProvider(endpoint, transport), new OpenAICompatProvider(endpoint, transport)];
  for (const provider of providers) {
    await expect(provider.transcribePage(bytes, {
      modelId: 'vision', thinkingLevel: 'low', temperature: 0, isTwoPageSpread: true,
      spreadDirection: 'rtl_spread', drawingRefs: ['DRAWING_1'],
    })).resolves.toEqual({ markdown });
  }
  expect(bodies[0]).toMatchObject({ reasoning: { effort: 'low', exclude: true } });
  expect(bodies[1]).toMatchObject({ reasoning_effort: 'low' });
  for (const body of bodies) {
    expect(body).not.toHaveProperty('temperature');
    const messages = body.messages as { content: unknown }[];
    const content = messages[1]?.content as { text?: string; image_url?: { url: string } }[];
    expect(content[0]?.text).toContain('[[DRAWING_1]]');
    const url = content[1]?.image_url?.url;
    expect(url).toMatch(/^data:image\/png;base64,/);
    const bitmap = await createImageBitmap(await (await fetch(String(url))).blob());
    try {
      expect([bitmap.width, bitmap.height]).toEqual([3200, 400]);
    } finally {
      bitmap.close();
    }
  }
});
