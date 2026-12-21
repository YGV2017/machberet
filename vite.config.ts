import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function pdfAssets(): Plugin {
  // Keep PDF.js worker entry points and decoder modules intact in dev and production.
  const decoders = [
    'jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js',
    'LICENSE_JBIG2', 'LICENSE_PDFJS_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_OPENJPEG',
  ];
  const workers = ['pdf.worker.min.mjs', 'pdf.renderer.min.mjs'];
  const files = new Map([
    ...workers.map((file) => [file, `build/${file}`] as const),
    ...decoders.map((file) => [file, `wasm/${file}`] as const),
  ]);
  const readAsset = (path: string) => readFile(new URL(`./node_modules/pdfjs-dist/${path}`, import.meta.url));

  return {
    name: 'machberet-pdf-assets',
    configureServer(server) {
      server.middlewares.use(`${server.config.base}pdfjs`, (request, response, next) => {
        const file = request.url?.split('?', 1)[0]?.slice(1);
        const path = file && files.get(file);
        if (!file || !path) return next();
        void readAsset(path).then((source) => {
          response.setHeader('Content-Type', /\.m?js$/.test(file) ? 'text/javascript' : 'text/plain');
          response.end(source);
        }, next);
      });
    },
    async generateBundle() {
      for (const [file, path] of files) {
        const source = await readAsset(path);
        this.emitFile({ type: 'asset', fileName: `pdfjs/${file}`, source });
      }
      for (const pkg of ['exifreader', 'pdfjs-dist', 'ml-matrix', 'is-any-array', 'ml-array-rescale', 'ml-array-max', 'ml-array-min', '@quannqit/doc-scanner']) {
        const source = await readFile(new URL(`./node_modules/${pkg}/LICENSE`, import.meta.url));
        this.emitFile({ type: 'asset', fileName: `licenses/${pkg}.txt`, source });
      }
      for (const file of ['ONNXRuntime-MIT.txt', 'ONNXRuntime-ThirdPartyNotices.txt']) {
        const source = await readFile(new URL(`./src/assets/licenses/${file}`, import.meta.url));
        this.emitFile({ type: 'asset', fileName: `licenses/${file}`, source });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pdfAssets()],
  clearScreen: false,
  server: {
    port: 1421,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  worker: {
    format: 'es',
  },
});
