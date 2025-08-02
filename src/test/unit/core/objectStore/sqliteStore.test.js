import tmp from "tmp-promise";
import path from "path";
import SQLiteStore from "../../../../core/objectStore/sqlite.js";

describe("SQLiteObjectStore", () => {
  it("mirrors FileObjectStore behaviour", async () => {
    const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
    const dbFile = path.join(dir, "store.db");
    const store = new SQLiteStore(dbFile);

    const hash = await store.writeRaw("blob", Buffer.from("beta"));
    expect(await store.exists(hash)).toBe(true);

    const { body } = await store.readRaw(hash, "blob");
    expect(body.toString()).toBe("beta");

    const before = await store.diskUsage();
    await store.sweepObjects((h) => h === hash);
    const after = await store.diskUsage();

    expect(before).toBeGreaterThan(0);
    expect(after).toBe(0);

    await cleanup();
  });
  it("readRaw detects length mismatch", async () => {
    const { path: dir, cleanup } = await tmp.dir({ unsafeCleanup: true });
    const dbFile = path.join(dir, "store.db");
    const store = new SQLiteStore(dbFile);

    const hash = await store.writeRaw("blob", Buffer.from("abc"));
    // corrupt body length inside DB
    store.db
      .prepare("UPDATE objects SET body = substr(body,1,5) WHERE hash = ?")
      .run(hash);

    await expect(store.readRaw(hash, "blob")).rejects.toThrow(
      /Length mismatch/
    );
    await cleanup();
  });
});
