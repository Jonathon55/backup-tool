import { jest } from "@jest/globals";

jest.unstable_mockModule("../../../../src/core/snapshot.js", () => ({
  restoreSnapshot: jest.fn(async () => {}),
}));

jest.unstable_mockModule("../../../../src/commands/storeFactory.js", () => ({
  buildStore: jest.fn(() => ({ dummy: true })),
}));

const { makeRestoreCommand } = await import(
  "../../../../src/commands/restore.js"
);
const { restoreSnapshot } = await import("../../../../src/core/snapshot.js");
const { buildStore } = await import("../../../../src/commands/storeFactory.js");

describe("commands/restore", () => {
  it("passes numeric id and output dir", async () => {
    const cmd = makeRestoreCommand();
    await cmd.parseAsync([
      "node",
      "y",
      "--snapshot-number",
      "7",
      "--output-directory",
      "/tmp/out",
    ]);

    expect(buildStore).toHaveBeenCalled();
    expect(restoreSnapshot).toHaveBeenCalledWith(7, "/tmp/out", {
      dummy: true,
    });
  });
});
