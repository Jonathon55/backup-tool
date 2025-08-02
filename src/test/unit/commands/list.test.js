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
  it("prints minimal two‑column table by default", async () => {
    const logs = [];
    const orig = console.log;
    console.log = (m) => logs.push(m);

    const cmd = makeListCommand();
    await cmd.parseAsync(["node", "cli"]);

    console.log = orig;

    expect(logs[0]).toBe("SNAPSHOT  TIMESTAMP");
    expect(logs[1]).toMatch(/^1\s+/);
    expect(logs.some((l) => l.includes("SIZE"))).toBe(false);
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
  it("prints extended metrics table when --metrics flag set", async () => {
    const logs = [];
    const orig = console.log;
    console.log = (m) => logs.push(m);

    const cmd = makeListCommand();
    await cmd.parseAsync(["node", "cli", "--metrics"]);

    console.log = orig;

    expect(logs[0]).toMatch(/SIZE/);
    expect(logs.at(-1)).toMatch(/total/);
  });
});
