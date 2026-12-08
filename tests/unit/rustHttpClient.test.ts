import { Channel } from '@tauri-apps/api/core';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { afterEach, expect, it, vi } from 'vitest';
import { requestProvider, type ProviderRequest } from '../../src/adapters/vision/rustHttpClient';

afterEach(clearMocks);

const list: ProviderRequest = {
  endpoint: { providerId: 'local', baseUrl: 'http://192.168.1.10:11434' },
  kind: 'local_ollama',
  operation: { type: 'listModels' },
};

it('passes provider-specific JSON and stored-key configuration to Rust and preserves typed errors', async () => {
  const request: ProviderRequest = {
    ...list,
    operation: { type: 'transcribe', body: { model: 'model', messages: [{ content: 'שלום, example' }] } },
    auth: { type: 'header', name: 'x-api-key' },
    timeoutMs: 90_000,
  };
  const handler = vi.fn().mockResolvedValueOnce({ message: { content: 'שלום, example' } })
    .mockRejectedValueOnce('RateLimited');
  mockIPC(handler);
  await expect(requestProvider(request)).resolves.toEqual({ message: { content: 'שלום, example' } });
  expect(handler).toHaveBeenCalledWith('request_provider', { request, ready: expect.any(Channel) });
  await expect(requestProvider(list)).rejects.toBe('RateLimited');
});

it('sends no IPC when an operation is already cancelled', async () => {
  const handler = vi.fn();
  mockIPC(handler);
  await expect(requestProvider(list, AbortSignal.abort())).rejects.toBe('Cancelled');
  expect(handler).not.toHaveBeenCalled();
});

it.each([true, false])('cancels the native operation when abort arrives before registration: %s', async (abortEarly) => {
  const controller = new AbortController();
  let finish = () => {};
  const response = new Promise<void>((resolve) => { finish = resolve; });
  const cancel = vi.fn((_args: unknown) => { finish(); });
  let channel: Channel<number> | undefined;
  mockIPC((command, args) => {
    if (command === 'request_provider' && args && 'ready' in args && args.ready instanceof Channel) {
      channel = args.ready;
      return response;
    }
    if (command === 'cancel_provider_request') return cancel(args);
    throw new Error(`Unexpected IPC command ${command}`);
  });

  const result = expect(requestProvider(list, controller.signal)).rejects.toBe('Cancelled');
  expect(channel).toBeInstanceOf(Channel);
  if (abortEarly) controller.abort();
  channel?.onmessage(0);
  if (!abortEarly) controller.abort();
  await result;
  expect(cancel).toHaveBeenCalledExactlyOnceWith({ id: 0 });
});

it('stops listening after the request is complete', async () => {
  const controller = new AbortController();
  const handler = vi.fn(() => ({ models: [] }));
  mockIPC(handler);
  await requestProvider(list, controller.signal);
  controller.abort();
  expect(handler).toHaveBeenCalledTimes(1);
});
