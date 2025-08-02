import { writeChunks } from '../../../../src/core/chunker.js';
import FileStore from '../../../../src/core/objectStore/file.js';
import tmp from 'tmp-promise';

describe('core/chunker', () => {
  it('splits buffer into deterministic 4 KiB chunks and dedups', async () => {
    const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
    const store = new FileStore(dir);

    // 8200 bytes → 4 096 + 4 096 + 8
    const buf = Buffer.alloc(8200, 0x41);
    const { hashes, newBytes } = await writeChunks(buf, store);

    expect(hashes).toHaveLength(3);
    expect(newBytes).toBe(4104); // 1 unique full‑chunk + 1 unique tail chunk

    const again = await writeChunks(buf, store);
    expect(again.newBytes).toBe(0);

    await cleanup();
  });

  it('writes identical second chunk only once', async () => {
  const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
  const store = new FileStore(dir);

  // 2 identical 4 KiB chunks
  const buf = Buffer.concat([Buffer.alloc(4096, 1), Buffer.alloc(4096, 1)]);

  const first = await writeChunks(buf, store);
  const second = await writeChunks(buf, store);

  expect(first.newBytes).toBe(4096); // only first chunk new
  expect(second.newBytes).toBe(0);   // all chunks already stored
  await cleanup();
});
});
