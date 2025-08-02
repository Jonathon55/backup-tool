import { jest } from "@jest/globals";

jest.unstable_mockModule("../../../../src/core/snapshot.js", () => ({
  pruneSnapshot: jest.fn(async () => {}),
}));

jest.unstable_mockModule("../../../../src/commands/storeFactory.js", () => ({
  buildStore: jest.fn(() => ({ dummy: true })),
}));

const { makePruneCommand } = await import("../../../../src/commands/prune.js");
const { pruneSnapshot } = await import("../../../../src/core/snapshot.js");
const { buildStore } = await import("../../../../src/commands/storeFactory.js");

describe("commands/prune", () => {
  it("calls pruneSnapshot with store and id", async () => {
    const cmd = makePruneCommand();
    await cmd.parseAsync(["node", "z", "--snapshot", "9"]);

    expect(buildStore).toHaveBeenCalled();
    expect(pruneSnapshot).toHaveBeenCalledWith(9, { dummy: true });
  });
});
