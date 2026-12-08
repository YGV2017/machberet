export function pngDataUrl(bytes: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not embed a drawing.'));
    reader.onerror = () => reject(reader.error ?? new Error('Could not embed a drawing.'));
    reader.readAsDataURL(new Blob([Uint8Array.from(bytes)], { type: 'image/png' }));
  });
}
