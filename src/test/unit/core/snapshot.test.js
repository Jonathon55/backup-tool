import tmp from "tmp-promise";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import FileStore from "../../../../src/core/objectStore/file.js";
import {
  createSnapshot,
  listSnapshots,
  restoreSnapshot,
  pruneSnapshot,
  checkIntegrity,
} from "../../../../src/core/snapshot.js";
import SQLiteStore from "../../../../src/core/objectStore/sqlite.js";

describe("core/snapshot workflow (file store)", () => {
  let tmpDir, cleanup, workDir, storeDir, store;

  beforeEach(async () => {
    ({ path: tmpDir, cleanup } = await tmp.dir({ unsafeCleanup: true }));
    workDir = path.join(tmpDir, "work");
    storeDir = path.join(tmpDir, "store");
    await fs.mkdir(workDir);

    store = new FileStore(storeDir);
  });

  afterEach(async () => {
    await cleanup();
  });

  it("create → list → restore round‑trip with dedup + prune", async () => {
    // Snapshot 1
    await fs.writeFile(path.join(workDir, "file.txt"), "alpha");
    const snap1 = await createSnapshot(workDir, { store });
    expect(snap1.id).toBe(1);

    // Snapshot 2 (identical dir) ⇒ distinctSize should be 0
    const snap2 = await createSnapshot(workDir, { store });
    expect(snap2.distinctSize).toBe(0);

    // List
    const list = await listSnapshots(store);
    expect(list.snapshots).toHaveLength(2);

    // Restore #1
    const outDir = path.join(tmpDir, "out");
    await restoreSnapshot(1, outDir, store);
    const restored = await fs.readFile(path.join(outDir, "file.txt"), "utf8");
    expect(restored).toBe("alpha");

    // Prune #1, ensure #2 still restorable
    await pruneSnapshot(1, store);
    const out2 = path.join(tmpDir, "out2");
    await restoreSnapshot(2, out2, store);
    const txt = await fs.readFile(path.join(out2, "file.txt"), "utf8");
    expect(txt).toBe("alpha");
  });

  it("handles binary file round‑trip", async () => {
    const bin = crypto.randomBytes(512);
    await fs.writeFile(path.join(workDir, "bin.dat"), bin);

    const snap = await createSnapshot(workDir, { store });
    const out = path.join(tmpDir, "outBin");
    await restoreSnapshot(snap.id, out, store);

    const restored = await fs.readFile(path.join(out, "bin.dat"));
    expect(restored.equals(bin)).toBe(true);
  });

  it("relative path snapshot works", async () => {
    const old = process.cwd();
    process.chdir(workDir);

    await fs.writeFile("rel.txt", "hi");
    const snap = await createSnapshot(".", { store }); // snap relative "."

    process.chdir(old);

    const out = path.join(tmpDir, "relOut");
    await restoreSnapshot(snap.id, out, store);

    const txt = await fs.readFile(path.join(out, "rel.txt"), "utf8");
    expect(txt).toBe("hi");
  });
  it("checkIntegrity detects corruption", async () => {
    await fs.writeFile(path.join(workDir, "c.txt"), "x");
    await createSnapshot(workDir, { store });

    // manually corrupt first object
    const objectsDir = path.join(storeDir, "objects");
    const prefix = (await fs.readdir(objectsDir))[0];
    const file = path.join(
      objectsDir,
      prefix,
      (await fs.readdir(path.join(objectsDir, prefix)))[0]
    );
    const buf = await fs.readFile(file);
    buf[buf.length - 1] ^= 0xff; // flip bit
    await fs.writeFile(file, buf);

    const { corrupt } = await checkIntegrity(store);
    expect(corrupt).toBe(1);
  });

  it("prune keeps shared data intact", async () => {
    await fs.writeFile(path.join(workDir, "shared.txt"), "S");
    const s1 = await createSnapshot(workDir, { store });
    await fs.writeFile(path.join(workDir, "unique.txt"), "U");
    const s2 = await createSnapshot(workDir, { store });

    await pruneSnapshot(s2.id, store); // prune newest
    const out = path.join(tmpDir, "prOut");
    await restoreSnapshot(s1.id, out, store); // should still succeed
    const txt = await fs.readFile(path.join(out, "shared.txt"), "utf8");
    expect(txt).toBe("S");
  });

  it("uses existing next_snapshot_number.txt (starts at 5)", async () => {
    const counter = path.join(storeDir, "next_snapshot_number.txt");
    await fs.mkdir(path.dirname(counter), { recursive: true });
    await fs.writeFile(counter, "5");
    await fs.writeFile(path.join(workDir, "c.txt"), "c");

    const snap = await createSnapshot(workDir, { store });
    expect(snap.id).toBe(5);
  });

  it("walks nested sub‑directories", async () => {
    await fs.mkdir(path.join(workDir, "sub"), { recursive: true });
    await fs.writeFile(path.join(workDir, "sub", "a.txt"), "a");
    const snap = await createSnapshot(workDir, { store });

    const out = path.join(tmpDir, "nest");
    await restoreSnapshot(snap.id, out, store);
    const txt = await fs.readFile(path.join(out, "sub", "a.txt"), "utf8");
    expect(txt).toBe("a");
  });
  it("listSnapshots handles empty store (no refs dir)", async () => {
    const result = await listSnapshots(store);
    expect(result.snapshots).toHaveLength(0);
  });
  it("snapshots an empty directory without errors", async () => {
    const emptyDir = path.join(tmpDir, "empty");
    await fs.mkdir(emptyDir);
    const snap = await createSnapshot(emptyDir, { store });
    expect(snap.size).toBe(0);
  });
});
describe("snapshot workflow (sqlite store)", () => {
  it("prunes latest snapshot and keeps shared data", async () => {
    const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
    const dbFile = path.join(dir, "backup.db");
    const work = path.join(dir, "w");
    await fs.mkdir(work);
    const storeSql = new SQLiteStore(dbFile);

    await fs.writeFile(path.join(work, "x.txt"), "1");
    const s1 = await createSnapshot(work, { store: storeSql });

    await fs.writeFile(path.join(work, "x.txt"), "2");
    const s2 = await createSnapshot(work, { store: storeSql });

    await pruneSnapshot(s2.id, storeSql);

    const out = path.join(dir, "out");
    await restoreSnapshot(s1.id, out, storeSql);
    const txt = await fs.readFile(path.join(out, "x.txt"), "utf8");
    expect(txt).toBe("1");

    await cleanup();
  });
});
