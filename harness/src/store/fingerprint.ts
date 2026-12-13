/** A 64-bit SimHash of the text's word 3-shingles, as 16 hex digits. Near texts get near Fingerprints. */
export function simhash(text: string): string {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const shingles = words.length < 3 ? [words.join(" ")] : words.slice(2).map((_, i) => words.slice(i, i + 3).join(" "));
  const v = new Array<number>(64).fill(0);
  for (const s of shingles) {
    const h = BigInt.asUintN(64, Bun.hash(s) as bigint);
    for (let i = 0; i < 64; i++) v[i]! += (h >> BigInt(i)) & 1n ? 1 : -1;
  }
  let out = 0n;
  for (let i = 0; i < 64; i++) if (v[i]! > 0) out |= 1n << BigInt(i);
  return out.toString(16).padStart(16, "0");
}

/** Bits that differ between two Fingerprints. */
export function hamming(a: string, b: string): number {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let n = 0;
  for (; x; x &= x - 1n) n++;
  return n;
}

/** A salted SHA-256 of an identifying value (a path, a branch name), cut to 16 hex digits. */
export function hashId(salt: string, value: string): string {
  return new Bun.CryptoHasher("sha256").update(salt).update("\0").update(value).digest("hex").slice(0, 16);
}

/** A content hash of a whole file, to detect a rewrite. */
export const contentHash = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex");
