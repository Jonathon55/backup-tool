import { jest } from "@jest/globals";

jest.unstable_mockModule("../../../../src/core/snapshot.js", () => ({
  checkIntegrity: jest.fn(async () => ({ corrupt: 0, mismatches: [] })),
}));

jest.unstable_mockModule("../../../../src/commands/storeFactory.js", () => ({
  buildStore: jest.fn(() => ({ dummy: true })),
}));

const { makeCheckCommand } = await import("../../../../src/commands/check.js");
const { checkIntegrity } = await import("../../../../src/core/snapshot.js");
const { buildStore } = await import("../../../../src/commands/storeFactory.js");

describe("commands/check", () => {
  it("invokes integrity checker", async () => {
    const cmd = makeCheckCommand();
    await cmd.parseAsync(["node", "cli"]);

    expect(buildStore).toHaveBeenCalled();
    expect(checkIntegrity).toHaveBeenCalledWith({ dummy: true });
  });

  it("prints error + sets exitCode when corruption found", async () => {
    // re‑mock checkIntegrity to simulate corruption
    const snapshotMod = await import("../../../../src/core/snapshot.js");
    snapshotMod.checkIntegrity.mockResolvedValueOnce({
      corrupt: 2,
      mismatches: ["deadbeef", "cafebabe"],
    });

    const logs = [];
    const errs = [];
    const origLog = console.log;
    const origErr = console.error;
    console.log = (m) => logs.push(m);
    console.error = (m) => errs.push(m);

    const cmd = makeCheckCommand();
    await cmd.parseAsync(["node", "cli"]);

    console.log = origLog;
    console.error = origErr;

    expect(errs[0]).toMatch(/FAILED/);
    expect(errs).toHaveLength(3); // header + 2 hashes
    expect(process.exitCode).toBe(1);

    // reset exitCode for other suites
    process.exitCode = 0;
  });
});
