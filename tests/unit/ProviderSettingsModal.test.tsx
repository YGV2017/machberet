import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProviderSettingsModal } from '../../src/components/settings/ProviderSettingsModal';
import type { IProviderRegistry } from '../../src/core/vision/IProviderRegistry';

function registryFixture() {
  return {
    getProfile: vi.fn<IProviderRegistry['getProfile']>((kind) => ({ kind, baseUrl: 'http://localhost:11434' })),
    getSelection: vi.fn(),
    select: vi.fn(),
    hasKey: vi.fn().mockResolvedValue(false),
    saveKey: vi.fn().mockResolvedValue(undefined),
    removeKey: vi.fn().mockResolvedValue(undefined),
    listModels: vi.fn<IProviderRegistry['listModels']>(),
    connect: vi.fn(),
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
