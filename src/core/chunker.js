import { sha256 } from "./utils/hash.js";

const CHUNK_SIZE = 4096; // 4 KiB

/**
 * Split a buffer into fixed 4 KiB chunks, write each chunk to the ObjectStore,
 * and return both the list of chunk hashes and the number of **new** bytes
 * stored (i.e. bytes not already present in the store).
 *
 * @async
 * @param {Buffer} buffer           - File contents to chunk.
 * @param {ObjectStore} store       - Concrete FileObjectStore or SQLiteObjectStore.
 * @returns {Promise<{hashes:string[], newBytes:number}>}
 */

export async function writeChunks(buffer, store) {
  const hashes = [];
  let newBytes = 0;

  for (let offset = 0; offset < buffer.length; offset += CHUNK_SIZE) {
    const slice = buffer.subarray(offset, offset + CHUNK_SIZE);

    const full = Buffer.concat([Buffer.from(`chunk ${slice.length}\0`), slice]);
    const hash = sha256(full);

    const fresh = !(await store.exists(hash));
    if (fresh) {
      await store.writeRaw("chunk", slice);
      newBytes += slice.length;
    }
    hashes.push(hash);
  }

  return { hashes, newBytes };
}
