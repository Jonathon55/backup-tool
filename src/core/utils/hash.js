import crypto from "crypto";

/** One‑liner helper used everywhere. Will get tests in Step 1. */
export function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}
