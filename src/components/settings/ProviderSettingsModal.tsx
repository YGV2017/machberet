import { useEffect, useRef, useState } from 'react';
import { parseCharset } from '../../core/ocr/ctcDecoding';
import type { OnnxModelConfig, OnnxModelFamily, ProviderKind, SpreadDirection, ThinkingLevel, VisionModel } from '../../core/types';
import {
  providerErrorMessage, providerNames, type IProviderRegistry, type ProviderSelection,
} from '../../core/vision/IProviderRegistry';

interface Props {
  readonly registry?: IProviderRegistry;
  readonly selection?: ProviderSelection;
  readonly layoutModel?: File;
  readonly onSelectLayoutModel?: (file: File) => void;
  readonly onClearLayoutModel?: () => void;
  readonly onClose: () => void;
  readonly onSelect: (selection: ProviderSelection) => void;
}

const field = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-950';
const button = 'min-h-11 rounded-lg border border-slate-300 px-3 font-medium enabled:hover:bg-slate-100 disabled:opacity-50';
const levelLabels: Record<ThinkingLevel, string> = { off: 'Off', low: 'Low', medium: 'Medium', high: 'High' };

export function ProviderSettingsModal({
  registry, selection, layoutModel, onSelectLayoutModel, onClearLayoutModel, onClose, onSelect,
}: Props) {
  const [profile, setProfile] = useState(() => selection?.profile ?? registry?.getProfile('local_ollama'));
  const [models, setModels] = useState<readonly VisionModel[]>([]);
  const [modelId, setModelId] = useState(selection?.config.modelId ?? '');
  const [manualVision, setManualVision] = useState(Boolean(selection?.profile.manualVisionModel));
  const [hasKey, setHasKey] = useState<boolean>();
  const [spreadDirection, setSpreadDirection] = useState<SpreadDirection>(selection?.config.spreadDirection ?? 'auto');
  const [thinking, setThinking] = useState<ThinkingLevel | ''>(selection?.config.thinkingLevel ?? '');
  const [temperature, setTemperature] = useState(selection?.config.temperature?.toString() ?? '');
  const [onnxModelFile, setOnnxModelFile] = useState<File | null>(null);
  const [onnxVocabFile, setOnnxVocabFile] = useState<File | null>(null);
  const [onnxInputSize, setOnnxInputSize] = useState('48');
  const [onnxLineMode, setOnnxLineMode] = useState(true);
  const [onnxFamily, setOnnxFamily] = useState<OnnxModelFamily>('paddle_ctc');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>(null);
  const chosen = models.find(({ id }) => id === modelId);
  const supportsVision = chosen?.capabilities.supportsVision || (chosen && profile?.kind === 'openai_compat' && manualVision);
  const levels = chosen?.capabilities.thinkingLevels ?? (Object.keys(levelLabels) as ThinkingLevel[]);
  const selectedLevel = thinking && levels.includes(thinking) ? thinking : '';
  const canSelect = Boolean(registry && profile) && !busy && supportsVision && (profile?.kind !== 'openrouter' || hasKey === true);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!registry || !profile) return;
    let current = true;
    void (async () => {
      try {
        const saved = await registry.hasKey({ kind: profile.kind, baseUrl: profile.baseUrl });
        if (current) setHasKey(saved);
      } catch {
        if (current) setHasKey(undefined);
      }
    })();
    return () => { current = false; };
  }, [profile, registry]);

  useEffect(() => () => request.current?.abort(), []);

  function resetConnection() {
    setModels([]);
    setHasKey(undefined);
    setNotice(undefined);
    setError(undefined);
    if (keyInput.current) keyInput.current.value = '';
    setOnnxModelFile(null);
    setOnnxVocabFile(null);
    setOnnxInputSize('48');
    setOnnxLineMode(true);
    setOnnxFamily('paddle_ctc');
  }

  async function perform(action: 'test' | 'save' | 'remove') {
    if (request.current || !registry || !profile) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    const key = keyInput.current?.value.trim() ?? '';
    if (keyInput.current) keyInput.current.value = '';
    try {
      if (action === 'test') {
        setModels([]);
        const modelList = await registry.listModels({ kind: profile.kind, baseUrl: profile.baseUrl }, signal);
        if (signal.aborted) return;
        setModels(modelList);
        if (!modelList.some(({ id }) => id === modelId)) {
          setModelId(modelList.find(({ capabilities }) => capabilities.supportsVision)?.id ??
            (profile.kind === 'openai_compat' ? modelList[0]?.id : undefined) ?? '');
          setManualVision(false);
        }
        setNotice(modelList.length ? `Connected · ${modelList.length} models found.` : 'Connected. The provider reported no models.');
      } else {
        if (action === 'save') await registry.saveKey(profile, key);
        else await registry.removeKey(profile);
        if (signal.aborted) return;
        setHasKey(action === 'save');
        setModels([]);
        setNotice(action === 'save' ? 'API key saved in system credentials.' : 'API key removed.');
      }
    } catch (cause) {
      if (!signal.aborted) setError(providerErrorMessage(cause));
    } finally {
      if (request.current === controller) request.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  async function registerOnnxFiles() {
    if (!registry || !profile || profile.kind !== 'local_onnx' || typeof registry.registerOnnxModel !== 'function') return;
    if (!onnxModelFile) return;
    setBusy(true);
    setError(undefined);
    try {
      const modelBytes = new Uint8Array(await onnxModelFile.arrayBuffer());
      const inputSize = Number.parseInt(onnxInputSize, 10);
      if (!Number.isSafeInteger(inputSize) || inputSize < 1 || inputSize > 4096) {
        throw new Error('Input height must be an integer between 1 and 4096.');
      }
      let vocab: string[] | undefined;
      if (onnxVocabFile) {
        const characters = parseCharset(new TextDecoder().decode(new Uint8Array(await onnxVocabFile.arrayBuffer())));
        if (characters.length === 0) throw new Error('The character list file is empty.');
        vocab = [...characters];
      }
      const config: OnnxModelConfig = {
        id: onnxModelFile.name,
        inputSize,
        lineMode: onnxLineMode,
        modelFamily: onnxFamily,
        mean: [0.5, 0.5, 0.5],
        std: [0.5, 0.5, 0.5],
        maxRecommendedImagePx: 3200,
        ...(vocab && { vocab }),
      };
      registry.registerOnnxModel(config.id, modelBytes, config);
      setProfile({ kind: profile.kind, baseUrl: config.id });
      setNotice(`ONNX model "${config.id}" loaded.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the ONNX model.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="provider-settings-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }} className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:p-7">
      <h2 id="provider-settings-title" className="mb-4 text-xl font-semibold">Model settings</h2>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!profile || !chosen || !canSelect) return;
        onSelect({
          profile: { kind: profile.kind, baseUrl: profile.baseUrl,
            ...(manualVision && !chosen.capabilities.supportsVision && { manualVisionModel: chosen.id }) },
          config: {
            providerId: profile.kind, modelId: chosen.id, spreadDirection,
            ...(chosen.capabilities.supportsThinking && selectedLevel && { thinkingLevel: selectedLevel }),
            ...(chosen.capabilities.supportsTemperature && temperature !== '' && { temperature: Number(temperature) }),
          },
        });
      }} className="space-y-4 text-sm">
        {registry && profile && <fieldset disabled={busy} className="space-y-3">
          <legend className="text-base font-semibold text-slate-900">1. Transcription model (OCR / Vision)</legend>
          <label className="block space-y-1 font-medium">Provider
            <select className={field} value={profile.kind} onChange={(event) => {
              const kind = event.target.value as ProviderKind;
              const savedProfile = registry.getProfile(kind);
              setProfile(savedProfile);
              setModelId(savedProfile.manualVisionModel ?? '');
              setManualVision(Boolean(savedProfile.manualVisionModel));
              setThinking('');
              setTemperature('');
              resetConnection();
            }}>
              {Object.entries(providerNames).map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
            </select>
          </label>
          <label className="block space-y-1 font-medium">{profile.kind === 'local_onnx' ? 'Model name' : 'Endpoint'}
            <input className={field} value={profile.baseUrl} type={profile.kind === 'local_onnx' ? 'text' : 'url'} required spellCheck={false} onChange={(event) => {
              setProfile({ kind: profile.kind, baseUrl: event.target.value });
              setManualVision(false);
              resetConnection();
            }} />
          </label>
          {profile.kind !== 'local_onnx' && (
            <>
              <label className="block space-y-1 font-medium">API key
                <input ref={keyInput} className={field} type="password" autoComplete="new-password"
                  placeholder={hasKey ? 'Key saved' : 'Enter a key if required'} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={() => { void perform('save'); }}>Save key</button>
                {hasKey && <button type="button" className={button} onClick={() => { void perform('remove'); }}>Remove key</button>}
                <button type="button" className={button} onClick={() => { void perform('test'); }}>Test connection</button>
              </div>
            </>
          )}
          {profile && profile.kind === 'local_onnx' && (
            <div className="flex flex-wrap gap-2">
              <label className={`${button} flex items-center focus-within:outline-2 ${busy ? 'opacity-50' : 'cursor-pointer'}`}>
                {onnxModelFile ? 'Change ONNX model' : 'Choose ONNX model (.onnx)'}
                <input type="file" className="sr-only" accept=".onnx" disabled={busy} onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  setOnnxModelFile(file);
                  event.currentTarget.value = '';
                }} />
              </label>
              <label className={`${button} flex items-center focus-within:outline-2 ${busy ? 'opacity-50' : 'cursor-pointer'}`}>
                {onnxVocabFile ? 'Change character list' : 'Choose character list (.txt/.json)'}
                <input type="file" className="sr-only" accept=".txt,.json" disabled={busy} onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  setOnnxVocabFile(file);
                  event.currentTarget.value = '';
                }} />
              </label>
              <label className="block space-y-1 font-medium">Model family
                <select className={field} value={onnxFamily} disabled={busy} onChange={(event) => {
                  const family = event.target.value as OnnxModelFamily;
                  setOnnxFamily(family);
                  setOnnxInputSize(family === 'heocr_handwriting' ? '64' : '48');
                }}>
                  <option value="paddle_ctc">PaddleOCR / Rivok CTC</option>
                  <option value="heocr_handwriting">HeOCR handwriting</option>
                </select>
              </label>
              <label className="block space-y-1 font-medium">Input height
                <input className={field} type="number" min="1" max="4096" value={onnxInputSize} disabled={busy}
                  onChange={(event) => setOnnxInputSize(event.target.value)} />
              </label>
              <label className="flex min-h-11 items-center gap-2 font-medium">
                <input type="checkbox" checked={onnxLineMode} disabled={busy}
                  onChange={(event) => setOnnxLineMode(event.target.checked)} />
                Read page line by line
              </label>
              <button type="button" className={button} disabled={busy || !onnxModelFile} onClick={() => { void registerOnnxFiles(); }}>
                Load model
              </button>
              <button type="button" className={button} onClick={() => { void perform('test'); }}>Test connection</button>
            </div>
          )}
          {profile.kind === 'openrouter' && !hasKey && <p className="text-slate-600">Save an OpenRouter key to use a model for transcription.</p>}
          {models.length > 0 && (
            <>
              <label className="block space-y-1 font-medium">Model
                <select className={field} value={modelId} onChange={(event) => {
                  setModelId(event.target.value);
                  setManualVision(profile.manualVisionModel === event.target.value);
                  setTemperature('');
                  setThinking('');
                }}>
                  <option value="" disabled>Choose a vision model</option>
                  {models.map(({ id, label, capabilities }) => (
                    <option key={id} value={id} disabled={!capabilities.supportsVision && profile.kind !== 'openai_compat'}>{label}</option>
                  ))}
                </select>
              </label>
              {chosen && !chosen.capabilities.supportsVision && profile.kind === 'openai_compat' && (
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" checked={manualVision} onChange={(event) => setManualVision(event.target.checked)} />
                  This model accepts images and returns text
                </label>
              )}
            </>
          )}
          {supportsVision && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 font-medium">Spread reading order
                <select className={field} value={spreadDirection} onChange={(event) => setSpreadDirection(event.target.value as SpreadDirection)}>
                  <option value="auto">Automatic</option>
                  <option value="rtl_spread">Right page first</option>
                  <option value="ltr_spread">Left page first</option>
                </select>
              </label>
              {chosen?.capabilities.supportsThinking && (
                <label className="space-y-1 font-medium">Thinking
                  <select className={field} value={selectedLevel} onChange={(event) => setThinking(event.target.value as ThinkingLevel | '')}>
                    <option value="">Model default</option>
                    {levels.map((level) => <option key={level} value={level}>{levelLabels[level]}</option>)}
                  </select>
                </label>
              )}
              {chosen?.capabilities.supportsTemperature && (
                <label className="space-y-1 font-medium">Temperature
                  <input className={field} type="number" min={0} max={2} step="any" placeholder="Model default"
                    value={temperature} onChange={(event) => setTemperature(event.target.value)} />
                </label>
              )}
            </div>
          )}
        </fieldset>}
        {onSelectLayoutModel && (
          <section aria-labelledby="layout-model-title" className="space-y-2 border-t border-slate-200 pt-4">
            <h3 id="layout-model-title" className="text-base font-semibold text-slate-900">2. Drawing detection model (optional, local)</h3>
            <p className="text-slate-600">Separate PP-DocLayout-S <code>.onnx</code> file used inside Mark drawings. Leave empty to use offline Preview regions or manual boxes.</p>
            <div className="flex flex-wrap items-center gap-2">
              <label className={`${button} flex items-center focus-within:outline-2 ${busy ? 'opacity-50' : 'cursor-pointer'}`}>
                {layoutModel ? 'Change PP-DocLayout-S model' : 'Choose PP-DocLayout-S model'}
                <input type="file" className="sr-only" accept=".onnx" disabled={busy} onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  onSelectLayoutModel(file);
                  event.currentTarget.value = '';
                }} />
              </label>
              {layoutModel && onClearLayoutModel && (
                <button type="button" className={button} disabled={busy} onClick={onClearLayoutModel}>Remove model</button>
              )}
            </div>
            {layoutModel && <p dir="auto" className="break-all text-slate-700">{layoutModel.name}</p>}
          </section>
        )}
        {busy && <p role="status" className="text-slate-600">Contacting the provider or credential store…</p>}
        {notice && <p role="status" className="text-teal-800">{notice}</p>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={button} disabled={busy} onClick={onClose}>Close</button>
          {registry && profile && (
            <button type="submit" disabled={!canSelect}
              className="min-h-11 rounded-lg bg-teal-800 px-4 font-medium text-white enabled:hover:bg-teal-900 disabled:opacity-50">Use model</button>
          )}
        </div>
      </form>
    </dialog>
  );
}
