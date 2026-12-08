import { expect, it } from 'vitest';
import { OllamaProvider } from '../../src/adapters/vision/OllamaProvider';
import { LlamaCppProvider } from '../../src/adapters/vision/LlamaCppProvider';
import type { ProviderRequest } from '../../src/adapters/vision/rustHttpClient';

const settings = { id: 'local-fixture', baseUrl: 'http://localhost:11434', hasStoredApiKey: false };
const options = { modelId: 'vision', isTwoPageSpread: true, drawingRefs: ['DRAWING_1'] } as const;
const markdown = '# עברית and English\n\n[[DRAWING_1]]';

async function spread(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#000';
  context.font = '16px sans-serif';
  context.fillText('[DRAWING_1]', width / 2, 24);
  const png = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await png.arrayBuffer());
}

it('passes under-limit masked PNG bytes unchanged from the worker to Ollama', async () => {
  const bytes = await spread(512, 120);
  let nativeImage: unknown;
  const provider = new OllamaProvider(settings, async ({ operation }) => {
    if (operation.type === 'describeModel') return { capabilities: ['vision'] };
    expect(operation.type).toBe('transcribe');
    if (operation.type === 'transcribe') {
      const messages = operation.body.messages as { images?: string[] }[];
      nativeImage = messages[1]?.images?.[0];
    }
    return { message: { content: markdown } };
  });
  await expect(provider.transcribePage(bytes, options)).resolves.toEqual({ markdown });
  expect(typeof nativeImage).toBe('string');
  expect(Uint8Array.from(atob(String(nativeImage)), (char) => char.charCodeAt(0))).toEqual(bytes);
});

it('downscales a wide spread proportionally for llama.cpp and preserves the source bytes', async () => {
  const bytes = await spread(4000, 500);
  const original = bytes.slice();
  let sent: unknown;
  const provider = new LlamaCppProvider(settings, async ({ operation }: ProviderRequest) => {
    if (operation.type === 'listModels') return { data: [{ id: 'vision', status: { value: 'unloaded' }, architecture: { input_modalities: ['text', 'image'] } }] };
    expect(operation.type).toBe('transcribe');
    if (operation.type === 'transcribe') {
      const messages = operation.body.messages as { content: unknown }[];
      const content = messages[1]?.content as { image_url?: { url: string } }[];
      sent = content[1]?.image_url?.url;
    }
    return { choices: [{ message: { content: markdown } }] };
  });
  await expect(provider.transcribePage(bytes, options)).resolves.toEqual({ markdown });
  expect(bytes).toEqual(original);
  expect(sent).toMatch(/^data:image\/png;base64,/);
  const image = await createImageBitmap(await (await fetch(String(sent))).blob());
  try {
    expect([image.width, image.height]).toEqual([3200, 400]);
  } finally {
    image.close();
  }
});

it('rejects a corrupt PNG and lets an active encoding be cancelled before transcribing', async () => {
  let transcriptions = 0;
  const provider = new OllamaProvider(settings, async ({ operation }) => {
    if (operation.type === 'describeModel') return { capabilities: ['vision'] };
    transcriptions += 1;
    return { message: { content: markdown } };
  });
  await expect(provider.transcribePage(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), options)).rejects.toThrow();
  const bytes = await spread(512, 120);
  const abort = new AbortController();
  const pending = provider.transcribePage(bytes, options, abort.signal);
  abort.abort();
  await expect(pending).rejects.toBe('Cancelled');
  expect(transcriptions).toBe(0);
});
