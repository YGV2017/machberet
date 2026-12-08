import { useRef, type DragEvent } from 'react';

const acceptedFiles = '.jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf';
const supportedFileName = /\.(jpe?g|png|webp|pdf)$/i;
const buttonStyle = 'min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium enabled:hover:bg-slate-100 disabled:opacity-50';

interface Props {
  readonly busy: boolean;
  readonly pickFiles?: () => AsyncIterable<File>;
  readonly onImport: (files: Iterable<File> | AsyncIterable<File>) => void;
}

async function* filesInEntry(entry: FileSystemEntry): AsyncIterable<File> {
  if (entry.isFile) {
    yield await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
  } else if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // Browsers may return directory entries in several chunks.
    for (;;) {
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (entries.length === 0) return;
      for (const child of entries) {
        if (child.isDirectory || supportedFileName.test(child.name)) yield* filesInEntry(child);
      }
    }
  }
}

async function* droppedFiles(entries: readonly FileSystemEntry[]): AsyncIterable<File> {
  for (const entry of entries) yield* filesInEntry(entry);
}

export function IngestDropzone({ busy, pickFiles, onImport }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  function drop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (busy) return;
    const entries = Array.from(event.dataTransfer.items ?? [], (item) => item.webkitGetAsEntry?.())
      .filter((entry): entry is FileSystemEntry => entry != null);
    onImport(entries.some((entry) => entry.isDirectory) ? droppedFiles(entries) : Array.from(event.dataTransfer.files));
  }

  return (
    <section
      aria-label="Import pages"
      className="rounded-2xl border-2 border-dashed border-slate-300 bg-white px-5 py-8 text-center sm:py-10"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={drop}
    >
      <p className="text-slate-700">Drop scans, photos, or a folder here</p>
      <p className="mb-5 mt-1 text-sm text-slate-500">JPEG, PNG, WebP, and PDF</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          className={buttonStyle}
          disabled={busy}
          onClick={() => pickFiles ? onImport(pickFiles()) : fileInput.current?.click()}
        >
          Choose files
        </button>
        <button type="button" className={buttonStyle} disabled={busy} onClick={() => folderInput.current?.click()}>
          Choose folder
        </button>
      </div>
      <input
        ref={fileInput} type="file" aria-label="Select files" accept={acceptedFiles} multiple hidden
        onChange={(event) => {
          onImport(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }}
      />
      <input
        ref={folderInput} type="file" aria-label="Select folder" webkitdirectory="" hidden
        onChange={(event) => {
          onImport(Array.from(event.currentTarget.files ?? []).filter((file) => supportedFileName.test(file.name)));
          event.currentTarget.value = '';
        }}
      />
    </section>
  );
}
