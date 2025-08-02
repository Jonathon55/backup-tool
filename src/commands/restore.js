import { Command } from "commander";
import { buildStore } from "./storeFactory.js";
import { restoreSnapshot } from "../core/snapshot.js";

/**
 * Factory for the `restore` sub‑command.
 *
 * Restores an entire directory tree as it existed in a given snapshot,
 * writing the files to a user‑supplied output directory.
 *
 * @returns {import('commander').Command} Configured `restore` command instance.
 */

export function makeRestoreCommand() {
  const cmd = new Command("restore")
    .requiredOption("--snapshot-number <n>", "snapshot id to restore", Number)
    .requiredOption("--output-directory <dir>", "where to place restored tree")
    .option("--store <kind>", "storage backend: file|sqlite", "file")
    .option("--root <path>", "root path to store")
    .description("Restore a snapshot into a new directory");

  cmd.action(async (opts) => {
    const store = buildStore(opts.store, opts.root);
    await restoreSnapshot(opts.snapshotNumber, opts.outputDirectory, store);
    console.log(`Restored snapshot #${opts.snapshotNumber}`);
  });

  return cmd;
}
