/* ---------------------------------------------------------------------------
 * Deterministic JSON serializer.
 * Converts any JSON‑safe JS value into a *stable* string such that
 * logically identical structures always hash to the same bytes.
 * ------------------------------------------------------------------------- */

export function stringifyDeterministic(value) {
  if (value === null || typeof value !== "object") {
    // primitives can be delegated to native JSON
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    // arrays keep *input order* (semantic) but recurse deterministically
    return "[" + value.map(stringifyDeterministic).join(",") + "]";
  }

  // objects: sort keys -> stable order
  const keys = Object.keys(value).sort();
  return (
    "{" +
    keys
      .map(
        (k) =>
          // stringify key *and* value recursively
          JSON.stringify(k) + ":" + stringifyDeterministic(value[k])
      )
      .join(",") +
    "}"
  );
}
