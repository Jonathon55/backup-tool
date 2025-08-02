/* ---------------------------------------------------------------------------
 * `snapshot` CLI command factory (commander).
 * Flags:
 *   --target-directory <path>   (required)
 *   --store <file|sqlite>       (default file)
 *   --root  <path>              (override default store location)
 * ------------------------------------------------------------------------- */

import { Command } from "commander";
import { buildStore } from "./storeFactory.js";
import { createSnapshot } from "../core/snapshot.js";

/**
 * Factory for the `snapshot` sub‑command.
 *
 * Creates a Commander.js {@link import('commander').Command | Command}
 * that snapshots a target directory, storing only new or changed byte‑chunks
 * in the configured ObjectStore.
 *
 * The command can be added to any parent program:
 *
 * ```js
 * import { Command } from 'commander';
 * import { makeSnapshotCommand } from './commands/snapshot.js';
 *
 * const cli = new Command().addCommand(makeSnapshotCommand());
 * await cli.parseAsync(process.argv);
 * ```
 *
 * @returns {import('commander').Command} Configured `snapshot` command instance.
 */

export function makeSnapshotCommand() {
  const cmd = new Command("snapshot")
    .requiredOption("--target-directory <dir>", "directory to snapshot")
    .option("--store <kind>", "storage backend: file|sqlite", "file")
    .option(
      "--root <path>",
      "root directory/file of the store (optional, overrides default)"
    )
    .description("Create a snapshot of a directory");

  cmd.action(async (opts) => {
    /* Build the ObjectStore first */
    const store = buildStore(opts.store, opts.root);

    /* Delegate to core workflow */
    const result = await createSnapshot(opts.targetDirectory, { store });

    /* Human‑readable confirmation */
    console.log(
      `Snapshot #${result.id} created (${result.distinctSize} new bytes)`
    );
  });

  return cmd;
}
