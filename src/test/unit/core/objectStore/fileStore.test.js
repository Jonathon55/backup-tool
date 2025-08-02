import tmp from "tmp-promise";
import FileStore from "../../../../core/objectStore/file.js";
import fs from 'node:fs/promises'

describe("FileObjectStore", () => {
  it("write/read cycle works and deduplicates", async () => {
    const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
    const store = new FileStore(dir);

    const buf = Buffer.from("alpha");
    const hash = await store.writeRaw("blob", buf);
    // write again → same hash, no duplicate file
    const hash2 = await store.writeRaw("blob", buf);
    expect(hash2).toBe(hash);

    const { type, body } = await store.readRaw(hash, "blob");
    expect(type).toBe("blob");
    expect(body.toString()).toBe("alpha");

    expect(await store.exists(hash)).toBe(true);
    expect(await store.diskUsage()).toBeGreaterThan(0);

    // sweep deletes when predicate true
    await store.sweepObjects((h) => h === hash);
    expect(await store.exists(hash)).toBe(false);

    await cleanup();
  });
  it('exists() returns false for unknown hash', async () => {
  const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
  const store = new FileStore(dir);
  expect(await store.exists('00'.repeat(32))).toBe(false);
  await cleanup();
});
it('readRaw throws on expectedType mismatch', async () => {
  const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
  const store = new FileStore(dir);

  const hash = await store.writeRaw('blob', Buffer.from('x'));
  await expect(store.readRaw(hash, 'tree')).rejects.toThrow(/Type mismatch/);

  await cleanup();
});
it('readRaw detects header length mismatch', async () => {
  const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
  const store = new FileStore(dir);

  const hash = await store.writeRaw('blob', Buffer.from('1234'));

  // corrupt the stored object: truncate body
  const objPath = `${dir}/objects/${hash.slice(0, 2)}/${hash.slice(2)}`;
  const full    = await fs.readFile(objPath);
  await fs.writeFile(objPath, full.subarray(0, full.length - 2)); // remove 2 bytes

  await expect(store.readRaw(hash, 'blob')).rejects.toThrow(/Length mismatch/);
  await cleanup();
});
});
