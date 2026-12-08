import { afterEach, describe, expect, it, vi } from 'vitest';
import { createImagePreview } from '../../src/core/ingest/memoryManager';

afterEach(() => vi.unstubAllGlobals());

describe('createImagePreview', () => {
  it('releases each object URL once even when called repeatedly', () => {
    const createObjectURL = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const blob = new Blob(['preview']);

    const first = createImagePreview(blob, 90, 60);
    const second = createImagePreview(blob, 60, 90);
    expect(first).toMatchObject({ url: 'blob:first', width: 90, height: 60 });
    expect(createObjectURL).toHaveBeenCalledWith(blob);

    first.release();
    first.release();
    second.release();
    expect(revokeObjectURL.mock.calls).toEqual([['blob:first'], ['blob:second']]);
  });

  it('propagates URL creation failures without trying to revoke a URL', () => {
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: () => { throw new Error('Preview URL failed'); },
      revokeObjectURL,
    });
    expect(() => createImagePreview(new Blob(), 1, 1)).toThrow('Preview URL failed');
    expect(revokeObjectURL).not.toHaveBeenCalled();
  });
});
