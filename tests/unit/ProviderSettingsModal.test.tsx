import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProviderSettingsModal } from '../../src/components/settings/ProviderSettingsModal';
import type { IProviderRegistry } from '../../src/core/vision/IProviderRegistry';

function registryFixture() {
  return {
    getProfile: vi.fn<IProviderRegistry['getProfile']>((kind) => ({ kind, baseUrl: kind === 'local_onnx' ? '' : 'http://localhost:11434' })),
    getSelection: vi.fn(),
    select: vi.fn(),
    hasKey: vi.fn().mockResolvedValue(false),
    saveKey: vi.fn().mockResolvedValue(undefined),
    removeKey: vi.fn().mockResolvedValue(undefined),
    listModels: vi.fn<IProviderRegistry['listModels']>(),
    connect: vi.fn(),
    registerOnnxModel: vi.fn(),
  } satisfies IProviderRegistry;
}

it('tests a configured endpoint and only presents the options supported by the selected model', async () => {
  const registry = registryFixture();
  registry.listModels.mockResolvedValue([
    { id: 'vision', label: 'Vision model', capabilities: {
      supportsVision: true, supportsThinking: true, thinkingLevels: ['low'], supportsTemperature: false, maxRecommendedImagePx: 3200,
    } },
    { id: 'text', label: 'Text model', capabilities: {
      supportsVision: false, supportsThinking: false, supportsTemperature: true, maxRecommendedImagePx: 3200,
    } },
  ]);
  const select = vi.fn();
  render(<ProviderSettingsModal registry={registry} onSelect={select} onClose={vi.fn()} />);
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Use model' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Endpoint'), { target: { value: 'http://192.168.1.7:11434' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
  await screen.findByText('Connected · 2 models found.');
  expect(screen.getByRole('option', { name: 'Text model' })).toBeDisabled();
  expect(screen.queryByLabelText('Temperature')).toBeNull();
  expect(screen.queryByRole('option', { name: 'Off' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Thinking'), { target: { value: 'low' } });
  fireEvent.change(screen.getByLabelText('Spread reading order'), { target: { value: 'rtl_spread' } });
  fireEvent.click(screen.getByRole('button', { name: 'Use model' }));
  expect(select).toHaveBeenCalledWith({
    profile: { kind: 'local_ollama', baseUrl: 'http://192.168.1.7:11434' },
    config: { providerId: 'local_ollama', modelId: 'vision', thinkingLevel: 'low', spreadDirection: 'rtl_spread' },
  });
});

it('clears key input after saving, handles a connection failure, and permits an explicit compatible vision manifest', async () => {
  const registry = registryFixture();
  registry.listModels.mockRejectedValueOnce('NetworkUnreachable').mockResolvedValueOnce([
    { id: 'vision', label: 'Vision ID only', capabilities: {
      supportsVision: false, supportsThinking: false, supportsTemperature: false, maxRecommendedImagePx: 3200,
    } },
  ]);
  const select = vi.fn();
  render(<ProviderSettingsModal registry={registry} onSelect={select} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Provider'), { target: { value: 'openai_compat' } });
  const key = screen.getByLabelText('API key');
  fireEvent.change(key, { target: { value: 'synthetic-key' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save key' }));
  await screen.findByText('API key saved in system credentials.');
  expect(key).toHaveValue('');
  expect(registry.saveKey).toHaveBeenCalledWith(expect.objectContaining({ kind: 'openai_compat' }), 'synthetic-key');
  fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the provider');
  fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
  const confirmation = await screen.findByLabelText('This model accepts images and returns text');
  expect(screen.getByRole('button', { name: 'Use model' })).toBeDisabled();
  fireEvent.click(confirmation);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Use model' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Use model' }));
  expect(select).toHaveBeenCalledWith({
    profile: { kind: 'openai_compat', baseUrl: 'http://localhost:11434', manualVisionModel: 'vision' },
    config: { providerId: 'openai_compat', modelId: 'vision', spreadDirection: 'auto' },
  });
});

it('allows selecting and clearing the optional local layout model in the same dialog', () => {
  const onSelectLayoutModel = vi.fn();
  const onClearLayoutModel = vi.fn();
  const model = new File(['onnx'], 'pp_doclayout_s.onnx');
  const { rerender } = render(
    <ProviderSettingsModal onSelect={vi.fn()} onClose={vi.fn()}
      onSelectLayoutModel={onSelectLayoutModel} onClearLayoutModel={onClearLayoutModel} />,
  );
  expect(screen.getByText('2. Drawing detection model (optional, local)')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Use model' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Choose PP-DocLayout-S model'), { target: { files: [model] } });
  expect(onSelectLayoutModel).toHaveBeenCalledWith(model);

  rerender(
    <ProviderSettingsModal onSelect={vi.fn()} onClose={vi.fn()} layoutModel={model}
      onSelectLayoutModel={onSelectLayoutModel} onClearLayoutModel={onClearLayoutModel} />,
  );
  expect(screen.getByText('pp_doclayout_s.onnx')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Remove model' }));
  expect(onClearLayoutModel).toHaveBeenCalledTimes(1);
});

it('loads a local ONNX OCR model from a file and selects it without endpoint or key fields', async () => {
  const registry = registryFixture();
  registry.listModels.mockResolvedValue([
    { id: 'heocr.onnx', label: 'heocr.onnx', capabilities: {
      supportsVision: true, supportsThinking: false, supportsTemperature: false, maxRecommendedImagePx: 1280,
    } },
  ]);
  const select = vi.fn();
  render(<ProviderSettingsModal registry={registry} onSelect={select} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Provider'), { target: { value: 'local_onnx' } });
  expect(screen.queryByLabelText('API key')).toBeNull();
  expect(screen.queryByLabelText('Endpoint')).toBeNull();
  const model = new File([Uint8Array.of(4, 5, 6)], 'heocr.onnx');
  const charset = new File(['א\nב\n'], 'charset_v2f.txt');
  fireEvent.change(screen.getByLabelText('Choose ONNX model (.onnx)'), { target: { files: [model] } });
  fireEvent.change(screen.getByLabelText('Choose character list (.txt/.json)'), { target: { files: [charset] } });
  fireEvent.change(screen.getByLabelText('Input height'), { target: { value: '320' } });
  expect(screen.getByLabelText('Read page line by line')).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Load model' }));
  await screen.findByText('ONNX model "heocr.onnx" loaded.');
  expect(registry.registerOnnxModel).toHaveBeenCalledWith('heocr.onnx', new Uint8Array([4, 5, 6]), expect.objectContaining({
    id: 'heocr.onnx', inputSize: 320, lineMode: true, modelFamily: 'paddle_ctc',
    mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5],
    maxRecommendedImagePx: 3200, vocab: ['א', 'ב'],
  }));
  expect(registry.hasKey).toHaveBeenCalledWith(expect.objectContaining({ kind: 'local_onnx', baseUrl: 'heocr.onnx' }));
  fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
  await screen.findByText('Connected · 1 models found.');
  expect(registry.listModels).toHaveBeenCalledWith(expect.objectContaining({
    kind: 'local_onnx', baseUrl: 'heocr.onnx',
  }), expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: 'Use model' }));
  expect(select).toHaveBeenCalledWith({
    profile: { kind: 'local_onnx', baseUrl: 'heocr.onnx' },
    config: { providerId: 'local_onnx', modelId: 'heocr.onnx', spreadDirection: 'auto' },
  });
});

it('loads a HeOCR handwriting model with its grayscale height default', async () => {
  const registry = registryFixture();
  registry.listModels.mockResolvedValue([
    { id: 'heocr-hand-v1.4.onnx', label: 'heocr-hand-v1.4.onnx', capabilities: {
      supportsVision: true, supportsThinking: false, supportsTemperature: false, maxRecommendedImagePx: 3200,
    } },
  ]);
  render(<ProviderSettingsModal registry={registry} onSelect={vi.fn()} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Provider'), { target: { value: 'local_onnx' } });
  fireEvent.change(screen.getByLabelText('Model family'), { target: { value: 'heocr_handwriting' } });
  expect(screen.getByLabelText('Input height')).toHaveValue(64);
  const model = new File([Uint8Array.of(7, 8)], 'heocr-hand-v1.4.onnx');
  const alphabet = new File([JSON.stringify(['א', 'ב'])], 'heocr_lines_handwriting.alphabet.json');
  fireEvent.change(screen.getByLabelText('Choose ONNX model (.onnx)'), { target: { files: [model] } });
  fireEvent.change(screen.getByLabelText('Choose character list (.txt/.json)'), { target: { files: [alphabet] } });
  fireEvent.click(screen.getByRole('button', { name: 'Load model' }));
  await screen.findByText('ONNX model "heocr-hand-v1.4.onnx" loaded.');
  expect(registry.registerOnnxModel).toHaveBeenCalledWith('heocr-hand-v1.4.onnx', new Uint8Array([7, 8]), expect.objectContaining({
    id: 'heocr-hand-v1.4.onnx', inputSize: 64, lineMode: true, modelFamily: 'heocr_handwriting',
    vocab: ['א', 'ב'],
  }));
});
