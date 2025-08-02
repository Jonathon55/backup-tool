import { stringifyDeterministic } from "../../../core/utils/canonicalJson";

describe("canonicalJson.stringifyDeterministic", () => {
  it("produces identical output for different key orders", () => {
    const a = { x: 1, y: 2 };
    const b = { y: 2, x: 1 };
    expect(stringifyDeterministic(a)).toBe(stringifyDeterministic(b));
  });

  it("distinguishes arrays with same items but different order", () => {
    expect(stringifyDeterministic([1, 2])).not.toBe(
      stringifyDeterministic([2, 1])
    );
  });
});
