// Vendored verbatim. Do not edit; wrap under src/ if signature normalization is needed.
import { createHmac, timingSafeEqual } from "node:crypto";

export function computeHmac(secret, payload) {
  return createHmac("sha256", String(secret)).update(String(payload)).digest("hex");
}

export function verifyHmac(secret, payload, signature) {
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/.test(signature)) {
    return false;
  }
  const expected = computeHmac(secret, payload);
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
}
