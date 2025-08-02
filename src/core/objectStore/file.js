import { promises as fs } from "fs";
import path from "path";
import { sha256 } from "../utils/hash.js";
import { stringifyDeterministic } from "../utils/canonicalJson.js";

/**
 * Filesystem‑backed, content‑addressable **ObjectStore**.
 *
 * * Layout on disk: `<root>/objects/<2‑char‑prefix>/<38‑char‑suffix>`
 * * Each object is stored as `"<type> <len>\\0<raw‑bytes>"`,
 *   mirroring Git’s loose‑object format so tools like `sha256sum`
 *   reproduce the exact digest.
 *
 * Public asynchronous API (shared with {@link SQLiteObjectStore}):
 *
 *  | Method            | Purpose                              |
 *  |-------------------|--------------------------------------|
 *  | `writeRaw()`      | Store arbitrary bytes (deduped)      |
 *  | `writeJson()`     | Store deterministic‑JSON payload     |
 *  | `readRaw()`       | Retrieve & validate header           |
 *  | `readJson()`      | Convenience JSON wrapper             |
 *  | `exists()`        | Fast existence check                 |
 *  | `sweepObjects()`  | Mark‑&‑sweep GC helper               |
 *  | `diskUsage()`     | Sum of all object file sizes         |
 *
 * All methods are **async** to match the SQLite implementation, allowing the
 * rest of the codebase to remain backend‑agnostic.
 *
 * @class
 * @param {string} rootDir – Absolute path that will contain the `objects/` tree.
 */

export default class FileObjectStore {
  constructor(rootDir) {
    this.root = rootDir;
  }

  /* Helper: returns full on‑disk path for a given hex hash. */
  #pathFor(hash) {
    return path.join(this.root, "objects", hash.slice(0, 2), hash.slice(2));
  }

  async writeRaw(type, buffer) {
    const header = Buffer.from(`${type} ${buffer.length}\0`);
    const full = Buffer.concat([header, buffer]);
    const hash = sha256(full);

    const filePath = this.#pathFor(hash);
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    try {
      // `wx` ensures we do *not* overwrite if the object already exists
      await fs.writeFile(filePath, full, { flag: "wx" });
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    return hash;
  }

  async writeJson(type, obj) {
    const buf = Buffer.from(stringifyDeterministic(obj));
    return this.writeRaw(type, buf);
  }

  async exists(hash) {
    try {
      await fs.access(this.#pathFor(hash));
      return true;
    } catch {
      return false;
    }
  }

  async readRaw(hash, expectedType = null) {
    const full = await fs.readFile(this.#pathFor(hash));

    const zeroIdx = full.indexOf(0);
    if (zeroIdx === -1) throw new Error("Corrupt object: missing header");
    const header = full.slice(0, zeroIdx).toString();
    const [type, lenStr] = header.split(" ");
    const body = full.slice(zeroIdx + 1);

    if (expectedType && type !== expectedType)
      throw new Error(`Type mismatch (want ${expectedType}, got ${type})`);
    if (body.length !== Number(lenStr))
      throw new Error("Length mismatch inside object");

    return { type, body };
  }

  async readJson(hash, expectedType) {
    const { body } = await this.readRaw(hash, expectedType);
    return JSON.parse(body.toString());
  }

  async sweepObjects(shouldDelete) {
    const objectsDir = path.join(this.root, "objects");
    try {
      for (const prefix of await fs.readdir(objectsDir)) {
        const dir = path.join(objectsDir, prefix);
        for (const file of await fs.readdir(dir)) {
          const hash = prefix + file;
          if (await shouldDelete(hash)) {
            await fs.unlink(path.join(dir, file));
          }
        }
        // Optionally remove empty directory
        if ((await fs.readdir(dir)).length === 0) await fs.rmdir(dir);
      }
    } catch (err) {
      if (err.code !== "ENOENT") throw err; // ignore missing dir
    }
  }

  async diskUsage() {
    let total = 0;
    const objectsDir = path.join(this.root, "objects");
    try {
      for (const prefix of await fs.readdir(objectsDir)) {
        const dir = path.join(objectsDir, prefix);
        for (const file of await fs.readdir(dir)) {
          const { size } = await fs.stat(path.join(dir, file));
          total += size;
        }
      }
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
    return total;
  }
}
