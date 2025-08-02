import { Command } from "commander";
import { buildStore } from "./storeFactory.js";
import { pruneSnapshot } from "../core/snapshot.js";

/**
 * Factory for the `prune` sub‑command.
 *
 * Deletes a snapshot and immediately performs garbage‑collection on the
 * ObjectStore to free any data no longer referenced by remaining snapshots.
 *
 * @returns {import('commander').Command} Configured `prune` command instance.
 */

export function makePruneCommand() {
  const cmd = new Command("prune")
    .requiredOption("--snapshot <n>", "snapshot id to prune", Number)
    .option("--store <kind>", "storage backend: file|sqlite", "file")
    .option("--root <path>", "root path to store")
    .description("Prune a snapshot and garbage‑collect unreferenced data");

  cmd.action(async (opts) => {
    const store = buildStore(opts.store, opts.root);
    await pruneSnapshot(opts.snapshot, store);
    console.log(`Pruned snapshot #${opts.snapshot}`);
  });

  return cmd;
}
