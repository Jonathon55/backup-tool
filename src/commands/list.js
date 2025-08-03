/* ---------------------------------------------------------------------------
 * `list` command: show snapshots + metrics.
 * Options mirror store flags plus `--json` for machine output.
 * ------------------------------------------------------------------------- */

import { Command } from "commander";
import { buildStore } from "./storeFactory.js";
import { listSnapshots } from "../core/snapshot.js";

/**
 * Factory for the `list` sub‑command.
 *
 * Lists all snapshots currently stored, printing either a human‑readable
 * table or a machine‑readable JSON blob when `--json` is supplied.
 *
 * @returns {import('commander').Command} Configured `list` command instance.
 */

export function makeListCommand() {
  const cmd = new Command("list")
    .option("--store <kind>", "storage backend: file|sqlite", "file")
    .option("--root <path>", "root path to store")
    .option("--json", "output JSON instead of table")
    .description("List snapshots in the store");

  cmd.action(async (opts) => {
    const store = buildStore(opts.store, opts.root);
    const { snapshots, dbTotal } = await listSnapshots(store);

    if (opts.json) {
      console.log(JSON.stringify({ snapshots, dbTotal }, null, 2));
      return;
    }

    /* Pretty table */
    const width = Math.max(
      ...snapshots.map((r) => String(r.size).length),
      ...snapshots.map((r) => String(r.distinctSize).length)
    );

    console.log(
      "SNAPSHOT  TIMESTAMP                 " +
        "SIZE".padStart(width) +
        "  DISTINCT".padStart(width + 2) // +2 for the two spaces we emit below
    );

    snapshots.forEach(({ num, timestamp, size, distinctSize }) => {
      console.log(
        `${String(num).padEnd(9)}  ${timestamp.padEnd(24)}  ` +
          `${String(size).padStart(width)}  ` +
          `${String(distinctSize).padStart(width)}`
      );
    });
    console.log(`total DB size: ${dbTotal} bytes`);
  });

  return cmd;
}
