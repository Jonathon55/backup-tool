/* ---------------------------------------------------------------------------
 * Aggregates all command factories.
 * `bin/backuptool` will simply import this file and call program.parseAsync().
 * ------------------------------------------------------------------------- */

import { Command } from "commander";

import { makeSnapshotCommand } from "./snapshot.js";
import { makeListCommand } from "./list.js";
import { makeRestoreCommand } from "./restore.js";
import { makePruneCommand } from "./prune.js";
import { makeCheckCommand } from "./check.js";

export function buildProgram() {
  const program = new Command();
  program.name("backuptool").description("Incremental backup CLI");

  program
    .addCommand(makeSnapshotCommand())
    .addCommand(makeListCommand())
    .addCommand(makeRestoreCommand())
    .addCommand(makePruneCommand())
    .addCommand(makeCheckCommand());

  return program;
}
