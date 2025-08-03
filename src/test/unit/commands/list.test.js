import { jest } from "@jest/globals";

jest.unstable_mockModule("../../../../src/core/snapshot.js", () => ({
  listSnapshots: jest.fn(async () => ({
    snapshots: [{ num: 1, timestamp: "2025-01-01", size: 10, distinctSize: 5 }],
    dbTotal: 15,
  })),
}));

jest.unstable_mockModule("../../../../src/commands/storeFactory.js", () => ({
  buildStore: jest.fn(() => ({ dummy: true })),
}));

const { makeListCommand } = await import("../../../../src/commands/list.js");
const { listSnapshots } = await import("../../../../src/core/snapshot.js");
const { buildStore } = await import("../../../../src/commands/storeFactory.js");

describe("commands/list", () => {
  it("calls listSnapshots()", async () => {
    const cmd = makeListCommand();
    await cmd.parseAsync(["node", "x", "--json"]);
    expect(buildStore).toHaveBeenCalled();
    expect(listSnapshots).toHaveBeenCalledWith({ dummy: true });
  });
  it("prints total summary line", async () => {
    const logs = [];
    const orig = console.log;
    console.log = (m) => logs.push(m);

    const cmd = makeListCommand();
    await cmd.parseAsync(["node", "cli"]); // human mode (no --json)

    console.log = orig; // restore

    const last = logs.at(-1); // final log line
    expect(last.startsWith("total")).toBe(true);
    expect(last.match(/\d+/)).not.toBeNull(); // contains number of bytes
  });
  it("returns JSON when --json flag set", async () => {
    const logs = [];
    const orig = console.log;
    console.log = (m) => logs.push(m);

    const cmd = makeListCommand();
    await cmd.parseAsync(["node", "cli", "--json"]);

    console.log = orig;
    expect(JSON.parse(logs[0]).dbTotal).toBe(15);
  });
});
