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
    .option("--metrics", "include SIZE / DISTINCT columns and DB total")
    .description("List snapshots in the store");

  cmd.action(async (opts) => {
    const store = buildStore(opts.store, opts.root);
    const { snapshots, dbTotal } = await listSnapshots(store);

    /* JSON for automation -------------------------------------------------- */
    if (opts.json) {
      console.log(JSON.stringify({ snapshots, dbTotal }, null, 2));
      return;
    }

    /* Minimal human table --------------------------------------------------- */
    if (!opts.metrics) {
      console.log("SNAPSHOT  TIMESTAMP");
      snapshots.forEach((row) =>
        console.log(`${row.num.toString().padEnd(9)}  ${row.timestamp}`)
      );
      return;
    }

    /* Extended metrics table ----------------------------------------------- */
    console.log("SNAPSHOT  TIMESTAMP                 SIZE  DISTINCT");
    snapshots.forEach((row) => {
      console.log(
        `${row.num.toString().padEnd(9)}  ${row.timestamp.padEnd(
          24
        )}  ${row.size.toString().padEnd(5)}  ${row.distinctSize}`
      );
    });
    console.log(`total DB size: ${dbTotal} bytes`);
  });

  return cmd;
}
