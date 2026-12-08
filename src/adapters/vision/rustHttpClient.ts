import { Channel, invoke } from '@tauri-apps/api/core';
import type { ProviderKind } from '../../core/types';

type Json = null | boolean | number | string | readonly Json[] | JsonObject;
export interface JsonObject {
  readonly [key: string]: Json;
}

export interface ProviderRequest {
  readonly endpoint: { readonly providerId: string; readonly baseUrl: string };
  readonly kind: ProviderKind;
  readonly operation:
    | { readonly type: 'listModels' }
    | { readonly type: 'describeModel'; readonly modelId: string }
    | { readonly type: 'transcribe'; readonly body: JsonObject; readonly openaiCompatible?: boolean };
  readonly auth?: { readonly type: 'bearer' } | { readonly type: 'header'; readonly name: string };
  readonly timeoutMs?: number;
}

export type ProviderError =
  | 'InvalidEndpoint' | 'InvalidKey' | 'InvalidTimeout' | 'InvalidAuthHeader'
  | 'CredentialStoreUnavailable' | 'AuthFailed' | 'InsecureCredentialTransport'
  | 'NetworkUnreachable' | 'TimedOut' | 'RateLimited' | 'ModelError' | 'EndpointUnsupported'
  | 'RequestTooLarge' | 'ResponseTooLarge' | 'InvalidResponse' | 'Cancelled';

export async function requestProvider(request: ProviderRequest, signal?: AbortSignal): Promise<unknown> {
  const cancelled = 'Cancelled' satisfies ProviderError;
  if (signal?.aborted) throw cancelled;

  const ready = new Channel<number>();
  let id: number | undefined;
  const cancel = () => {
    if (id !== undefined) {
      void invoke('cancel_provider_request', { id }).catch(() => undefined);
      id = undefined;
    }
  };
  ready.onmessage = (requestId) => {
    id = requestId;
    if (signal?.aborted) cancel();
  };
  signal?.addEventListener('abort', cancel, { once: true });
  let response: unknown;
  try {
    response = await invoke<unknown>('request_provider', { request, ready });
  } catch (error) {
    throw signal?.aborted ? cancelled : error;
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
  if (signal?.aborted) throw cancelled;
  return response;
}
