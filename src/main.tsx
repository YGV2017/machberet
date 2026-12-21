import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { HomographyProcessor } from './adapters/image/HomographyProcessor';
import { ImageLoader } from './adapters/ingest/ImageLoader';
import { nativeFilePicker } from './adapters/ingest/TauriFilePicker';
import { AutoLayoutDetector } from './adapters/region/AutoLayoutDetector';
import { resolveDrawingMarkers } from './adapters/vision/markdownMarkerResolver';
import { ProviderRegistry } from './adapters/vision/ProviderRegistry';
import type { IngestionServices } from './core/ingest/ingestSource';
import './index.css';

const services: IngestionServices = {
  imageLoader: new ImageLoader(),
  pdfIngestor: {
    async *ingest(bytes, signal) {
      const { PdfJsIngestor } = await import('./adapters/ingest/PdfJsIngestor');
      yield* new PdfJsIngestor().ingest(bytes, signal);
    },
  },
};

const providerRegistry = new ProviderRegistry({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
const loadReviewServices = async () => (await import('./adapters/export/reviewServices')).reviewServices;

const container = document.getElementById('root');
if (!container) {
  throw new Error('Machberet could not find its root element.');
}

createRoot(container).render(
  <StrictMode>
    <App services={services} pickFiles={nativeFilePicker()} pageProcessor={new HomographyProcessor()}
      regionDetector={new AutoLayoutDetector()} providerRegistry={providerRegistry}
      resolveMarkers={resolveDrawingMarkers} loadReviewServices={loadReviewServices} />
  </StrictMode>,
);
