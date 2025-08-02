import * as api from "../../../src/index.js";

describe("index.js re‑exports", () => {
  it("re‑exports core.createSnapshot and store.buildStore", () => {
    expect(typeof api.core.createSnapshot).toBe("function");
    expect(typeof api.store).toBe("function");
  });
});
