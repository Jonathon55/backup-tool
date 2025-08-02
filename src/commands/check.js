import { Command } from "commander";
import { buildStore } from "./storeFactory.js";
import { checkIntegrity } from "../core/snapshot.js";

/**
 * Factory for the `check` sub‑command.
 *
 * Scans every stored object, recomputes its SHA‑256 digest, and reports any
 * corruption.  Exits with `process.exitCode = 1` when corrupt objects
 * are found so CI pipelines can fail fast.
 *
 * @returns {import('commander').Command} Configured `check` command instance.
 */

export function makeCheckCommand() {
  const cmd = new Command("check")
    .option("--store <kind>", "storage backend: file|sqlite", "file")
    .option("--root <path>", "root path to store")
    .description("Verify SHA‑256 integrity of every stored object");

  cmd.action(async (opts) => {
    const store = buildStore(opts.store, opts.root);
    const { corrupt, mismatches } = await checkIntegrity(store);

    if (corrupt === 0) {
      console.log("Integrity check passed ✔");
    } else {
      console.error(`Integrity check FAILED – ${corrupt} corrupt objects`);
      mismatches.forEach((h) => console.error("  ", h));
      process.exitCode = 1; // non‑zero for CI detection
    }
  });

  return cmd;
}
