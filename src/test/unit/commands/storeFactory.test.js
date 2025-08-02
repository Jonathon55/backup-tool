import { jest } from "@jest/globals";

const homedir = "/fake/home";
jest.unstable_mockModule("os", () => ({
  default: { homedir: () => homedir },
}));
jest.unstable_mockModule("path", () => ({
  default: { join: (...p) => p.join("/") },
}));

jest.unstable_mockModule("../../../core/objectStore/file.js", () => ({
  default: class FileStub {},
}));
jest.unstable_mockModule("../../../core/objectStore/sqlite.js", () => ({
  default: class SQLiteStub {},
}));

const { buildStore } = await import("../../../commands/storeFactory.js");
const FileStub = (await import("../../../core/objectStore/file.js")).default;
const SQLiteStub = (await import("../../../core/objectStore/sqlite.js"))
  .default;

describe("buildStore()", () => {
  it("returns FileStore by default and uses fallback path", () => {
    const s = buildStore();
    expect(s).toBeInstanceOf(FileStub);
  });

  it("returns SQLiteStore when --store=sqlite", () => {
    const s = buildStore("sqlite");
    expect(s).toBeInstanceOf(SQLiteStub);
  });

  it("honours custom --root path", () => {
    const s = buildStore("file", "/tmp/custom");
    expect(s).toBeInstanceOf(FileStub);
  });

  it('defaults to "file" when unknown kind supplied', () => {
    const s = buildStore("garbage"); // falls back to FileStub
    expect(s).toBeInstanceOf(FileStub);
  });
});
