import os from "os";
import path from "path";
import FileStore from "../core/objectStore/file.js";
import SQLiteStore from "../core/objectStore/sqlite.js";

/**
 * Build a concrete `ObjectStore` based on user CLI flags.
 *
 * @param {'file'|'sqlite'} [kind='file'] - Backend selector.
 * @param {string} [rootPath]             - Custom filesystem path override.
 * @returns {ObjectStore}                 - Instance ready to use.
 */

export function buildStore(kind = "file", rootPath = undefined) {
  // Choose default root per backend if caller omitted --root
  const root =
    rootPath ??
    (kind === "sqlite"
      ? path.join(os.homedir(), ".backups", "backup.db")
      : path.join(os.homedir(), ".backups", "object_store"));

  if (kind === "sqlite") return new SQLiteStore(root);
  return new FileStore(root);
}
