import tmp from "tmp-promise";
import fs from "fs/promises";
import nodePath from "path";
import { Buffer } from "buffer";
import FileStore from "../../core/objectStore/file.js";
import {
  createSnapshot,
  restoreSnapshot,
  pruneSnapshot,
} from "../../core/snapshot.js";

describe("Sanity Checks", () => {
  let tmpDir, store, cleanup;

  beforeEach(() => {
    const tmpResult = tmp.dirSync({ unsafeCleanup: true });
    tmpDir = tmpResult.name;
    cleanup = tmpResult.removeCallback;
    store = new FileStore(nodePath.join(tmpDir, "store"));
  });

  afterEach(() => {
    if (cleanup) cleanup();
  });

  it("handles binary, paths, dedup, prune safety, identical restore", async () => {
    const target = nodePath.join(tmpDir, "target");
    await fs.mkdir(target);
    const binaryContent = Buffer.from([0x00, 0xff]);
    await fs.writeFile(nodePath.join(target, "bin.bin"), binaryContent);
    const relPath = nodePath.relative(process.cwd(), target);

    // Snapshot 1 with relative path
    const snap1 = await createSnapshot(relPath, { store });
    expect(snap1.distinctSize).toBeGreaterThan(0);

    // Snapshot 2 with absolute path, unchanged → dedup (no new bytes)
    const snap2 = await createSnapshot(target, { store });
    expect(snap2.distinctSize).toBe(0); // Assert no duplicate storage

    // Restore snap1 and check identicality (bit-for-bit)
    const out1 = nodePath.join(tmpDir, "out1");
    await restoreSnapshot(1, out1, store);
    const restored1 = await fs.readFile(nodePath.join(out1, "bin.bin"));
    expect(restored1).toEqual(binaryContent); // Bit-for-bit identical

    // Prune snap1, then restore snap2 to verify shared data not lost
    await pruneSnapshot(1, store);
    const out2 = nodePath.join(tmpDir, "out2");
    await restoreSnapshot(2, out2, store);
    const restored2 = await fs.readFile(nodePath.join(out2, "bin.bin"));
    expect(restored2).toEqual(binaryContent); // Still restorable after prune
  });
});
