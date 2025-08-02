import { jest } from "@jest/globals";

jest.unstable_mockModule("../../../../src/core/snapshot.js", () => ({
  createSnapshot: jest.fn(async () => ({ id: 1, distinctSize: 42 })),
}));

jest.unstable_mockModule("../../../../src/commands/storeFactory.js", () => ({
  buildStore: jest.fn(() => ({ dummy: true })),
}));

const { makeSnapshotCommand } = await import(
  "../../../../src/commands/snapshot.js"
);
const { createSnapshot } = await import("../../../../src/core/snapshot.js");
const { buildStore } = await import("../../../../src/commands/storeFactory.js");

describe("commands/snapshot", () => {
  it("wires flags to core workflow", async () => {
    const cmd = makeSnapshotCommand();
    await cmd.parseAsync(["node", "cli", "--target-directory", "/tmp/dir"]);

    expect(buildStore).toHaveBeenCalled();
    expect(createSnapshot).toHaveBeenCalledWith("/tmp/dir", {
      store: { dummy: true },
    });
  });
});
