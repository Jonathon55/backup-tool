import { promises as fs } from "fs";
import path from "path";
import { writeChunks } from "./chunker.js";
import { sha256 } from "./utils/hash.js";

function buildRefStore(store) {
  if ("root" in store) {
    const refsDir = path.join(store.root, "refs", "snapshots");
    const counterFile = path.join(store.root, "next_snapshot_number.txt");

    return {
      async nextId() {
        try {
          const n = await fs.readFile(counterFile, "utf8");
          return Number(n.trim());
        } catch {
          return 1;
        }
      },
      async bumpId(next) {
        await fs.mkdir(path.dirname(counterFile), { recursive: true });
        await fs.writeFile(counterFile, String(next));
      },
      async writeRef(num, hash) {
        const file = path.join(refsDir, String(num));
        await fs.mkdir(refsDir, { recursive: true });
        await fs.writeFile(file, hash);
      },
      async readRef(num) {
        const file = path.join(refsDir, String(num));
        return (await fs.readFile(file, "utf8")).trim();
      },
      async allIds() {
        try {
          const files = await fs.readdir(refsDir);
          return files.map(Number).sort((a, b) => a - b);
        } catch {
          return [];
        }
      },
      async deleteRef(num) {
        const file = path.join(refsDir, String(num));
        await fs.unlink(file);
      },
    };
  }

  if ("db" in store) {
    store.db.exec(`
      CREATE TABLE IF NOT EXISTS refs (
        num  INTEGER PRIMARY KEY,
        hash TEXT NOT NULL
      );
    `);

    const nextStmt = store.db.prepare(
      "SELECT IFNULL(MAX(num), 0)+1 AS next FROM refs"
    );
    const insertStmt = store.db.prepare(
      "INSERT INTO refs(num, hash) VALUES (?, ?)"
    );
    const selectStmt = store.db.prepare("SELECT hash FROM refs WHERE num = ?");
    const allStmt = store.db.prepare("SELECT num FROM refs ORDER BY num");
    const delStmt = store.db.prepare("DELETE FROM refs WHERE num = ?");

    return {
      async nextId() {
        return nextStmt.get().next;
      },
      async bumpId() {
        /* noop: nextId already derives from MAX(num)+1 */
      },
      async writeRef(num, hash) {
        insertStmt.run(num, hash);
      },
      async readRef(num) {
        const row = selectStmt.get(num);
        if (!row) throw new Error(`Snapshot ${num} not found`);
        return row.hash;
      },
      async allIds() {
        return allStmt.all().map((r) => r.num);
      },
      async deleteRef(num) {
        delStmt.run(num);
      },
    };
  }

  throw new Error("Unknown ObjectStore implementation");
}

/**
 * Recursively scans `targetDir`, stores new blobs/trees/chunks,
 * and writes a new snapshot object + numbered ref.
 *
 * @async
 * @param {string}   targetDir - Absolute or relative directory path.
 * @param {object}   options
 * @param {ObjectStore} options.store - Object store backend instance.
 * @param {() => Date} [options.clock=()=>new Date()] - Injected clock for tests.
 * @returns {Promise<{id:number, timestamp:string, rootHash:string,
 *          size:number, distinctSize:number}>}
 */

export async function createSnapshot(
  targetDir,
  { store, clock = () => new Date() }
) {
  const refs = buildRefStore(store);
  const nextId = await refs.nextId();

  /* Recursive walk produces {treeHash,total,distinct}. */
  async function walkDir(absDir) {
    const entries = await fs.readdir(absDir, { withFileTypes: true });

    const dirEntries = [];
    let total = 0;
    let distinct = 0;

    for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = path.join(absDir, ent.name);

      if (ent.isDirectory()) {
        const child = await walkDir(fullPath);
        dirEntries.push({ name: ent.name, type: "tree", hash: child.treeHash });
        total += child.total;
        distinct += child.distinct;
      } else if (ent.isFile()) {
        const buf = await fs.readFile(fullPath);
        total += buf.length;

        const { hashes, newBytes } = await writeChunks(buf, store);
        distinct += newBytes;

        const blobHash = await store.writeJson("blob", {
          chunks: hashes,
          size: buf.length,
        });
        dirEntries.push({ name: ent.name, type: "blob", hash: blobHash });
      }
    }

    const treeHash = await store.writeJson("tree", { entries: dirEntries });
    return { treeHash, total, distinct };
  }

  const { treeHash, total, distinct } = await walkDir(targetDir);

  const snapshotObj = {
    timestamp: clock().toISOString(),
    rootHash: treeHash,
    size: total,
    distinctSize: distinct,
  };
  const snapshotHash = await store.writeJson("snapshot", snapshotObj);

  // Persist the ref and bump counter
  await refs.writeRef(nextId, snapshotHash);
  await refs.bumpId(nextId + 1);

  return { id: nextId, ...snapshotObj };
}

/**
 * Retrieve all snapshot refs and decorate them with SIZE, DISTINCT_SIZE, and
 * total DB disk usage (for stretch‑goal reporting).
 *
 * @async
 * @param {ObjectStore} store
 * @returns {Promise<{snapshots:Array, dbTotal:number}>}
 */

export async function listSnapshots(store) {
  const refs = buildRefStore(store);
  const ids = await refs.allIds();

  const rows = [];
  let dbTotal = await store.diskUsage();

  for (const num of ids) {
    const hash = await refs.readRef(num);
    const snap = await store.readJson(hash, "snapshot");
    rows.push({ num, ...snap });
  }

  return { snapshots: rows, dbTotal };
}

/**
 * Reconstruct snapshot `num` into `outputDir`. Directory is created if absent.
 *
 * @async
 * @param {number}     num        - Snapshot number.
 * @param {string}     outputDir  - Destination directory (must be empty or new).
 * @param {ObjectStore} store
 * @returns {Promise<void>}
 */

export async function restoreSnapshot(num, outputDir, store) {
  const refs = buildRefStore(store);
  const snapHash = await refs.readRef(num);
  const { rootHash } = await store.readJson(snapHash, "snapshot");

  async function restoreTree(treeHash, dir) {
    await fs.mkdir(dir, { recursive: true });
    const { entries } = await store.readJson(treeHash, "tree");

    for (const { name, type, hash } of entries) {
      const dest = path.join(dir, name);
      if (type === "tree") {
        await restoreTree(hash, dest);
      } else {
        const { chunks } = await store.readJson(hash, "blob");
        const bufs = [];
        for (const ch of chunks) {
          const { body } = await store.readRaw(ch, "chunk");
          bufs.push(body);
        }
        await fs.writeFile(dest, Buffer.concat(bufs));
      }
    }
  }

  await restoreTree(rootHash, outputDir);
}

/**
 * Delete snapshot `num` and garbage‑collect any unreferenced objects while
 * preserving data needed by other snapshots.
 *
 * @async
 * @param {number} num
 * @param {ObjectStore} store
 * @returns {Promise<void>}
 */

export async function pruneSnapshot(num, store) {
  const refs = buildRefStore(store);
  await refs.deleteRef(num);

  // mark‑and‑sweep using store.sweepObjects
  const remainingRefs = await refs.allIds();
  const reachable = new Set();

  // First mark reachable starting points
  for (const id of remainingRefs) {
    const snapHash = await refs.readRef(id);
    reachable.add(snapHash);
    const { rootHash } = await store.readJson(snapHash, "snapshot");
    await markTree(rootHash);
  }

  // DFS on trees / blobs / chunks
  async function markTree(treeHash) {
    if (reachable.has(treeHash)) return;
    reachable.add(treeHash);
    const { entries } = await store.readJson(treeHash, "tree");
    for (const { type, hash } of entries) {
      reachable.add(hash);
      if (type === "tree") await markTree(hash);
      else if (type === "blob") {
        const { chunks } = await store.readJson(hash, "blob");
        chunks.forEach((h) => reachable.add(h));
      }
    }
  }

  await store.sweepObjects((hash) => !reachable.has(hash));
}

/**
 * Brute‑force integrity check: recomputes SHA‑256 of every stored object and
 * counts mismatches.
 *
 * @async
 * @param {ObjectStore} store
 * @returns {Promise<{corrupt:number, mismatches:string[]}>}
 */

export async function checkIntegrity(store) {
  let corrupt = 0;
  const mismatches = [];

  await store.sweepObjects(async (hash) => {
    // we *never* delete in check; we just iterate
    return false;
  }); // no-op sweep to walk object dirs

  // We don’t have iteration in the interface; use backend internals
  const iterate =
    "root" in store
      ? async function* () {
          const objectsDir = path.join(store.root, "objects");
          for (const prefix of await fs.readdir(objectsDir)) {
            const dir = path.join(objectsDir, prefix);
            for (const file of await fs.readdir(dir)) {
              yield prefix + file;
            }
          }
        }
      : /* sqlite backend */
        function* () {
          for (const row of store.db
            .prepare("SELECT hash FROM objects")
            .iterate()) {
            yield row.hash;
          }
        };

  for await (const hash of iterate()) {
    const { type, body } = await store.readRaw(hash);
    const full = Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]);
    const digest = sha256(full);
    if (digest !== hash) {
      corrupt++;
      mismatches.push(hash);
    }
  }

  return { corrupt, mismatches };
}
