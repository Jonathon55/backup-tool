import Database from "better-sqlite3";
import { sha256 } from "../utils/hash.js";
import { stringifyDeterministic } from "../utils/canonicalJson.js";
import fs from "fs";
import path from "path";

/**
 * SQLite‑backed **ObjectStore** companion to {@link FileObjectStore}.
 *
 * Each object is stored as a row in a single table:
 *
 * ```
 * CREATE TABLE objects (
 *   hash  TEXT PRIMARY KEY,
 *   type  TEXT NOT NULL,
 *   size  INTEGER NOT NULL,
 *   body  BLOB NOT NULL
 * );
 * ```
 *
 * WAL mode is enabled to ensure durability even if multiple CLI invocations
 * run sequentially.  The public API matches the file‑backend 1:1 so callers
 * can swap storage with the `--store` CLI flag.
 *
 * @class
 * @param {string} dbFile – Filesystem path to the SQLite database file.
 */

export default class SQLiteObjectStore {
  constructor(dbFile) {
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });

    this.db = new Database(dbFile);
    this.db.pragma("journal_mode = WAL");

    // table schema: hash (PK), type, size, body blob
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS objects (
        hash TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        size INTEGER NOT NULL,
        body BLOB NOT NULL
      );
    `);

    // prepared statements for speed
    this.insertStmt = this.db.prepare(
      "INSERT OR IGNORE INTO objects(hash,type,size,body) VALUES (?, ?, ?, ?)"
    );
    this.getStmt = this.db.prepare(
      "SELECT type,size,body FROM objects WHERE hash = ?"
    );
    this.existsStmt = this.db.prepare(
      "SELECT 1 FROM objects WHERE hash = ? LIMIT 1"
    );
    this.delStmt = this.db.prepare("DELETE FROM objects WHERE hash = ?");
    this.sumStmt = this.db.prepare("SELECT SUM(size) AS total FROM objects");
    this.iterStmt = this.db.prepare("SELECT hash FROM objects");
  }

  async writeRaw(type, buffer) {
    const header = Buffer.from(`${type} ${buffer.length}\0`);
    const full = Buffer.concat([header, buffer]);
    const hash = sha256(full);
    this.insertStmt.run(hash, type, full.length, full);
    return hash;
  }

  async writeJson(type, obj) {
    const buf = Buffer.from(stringifyDeterministic(obj));
    return this.writeRaw(type, buf);
  }

  async exists(hash) {
    return Boolean(this.existsStmt.get(hash));
  }

  async readRaw(hash, expectedType = null) {
    const row = this.getStmt.get(hash);
    if (!row) throw new Error(`Object not found: ${hash}`);

    const full = row.body;
    const zeroIdx = full.indexOf(0);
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
    const toDelete = [];
    for (const row of this.iterStmt.iterate()) {
      if (await shouldDelete(row.hash)) toDelete.push(row.hash);
    }
    const trx = this.db.transaction((arr) => {
      arr.forEach((h) => this.delStmt.run(h));
    });
    trx(toDelete);
  }

  async diskUsage() {
    const row = this.sumStmt.get();
    return row.total ?? 0;
  }
}
