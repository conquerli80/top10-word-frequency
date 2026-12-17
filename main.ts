import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Top-10 word frequency: words are maximal [a-z]+ runs; order by count
// descending, then word ascending. Counting uses a custom open-addressing
// hash table over byte slices of the input buffer: the hash is computed
// while scanning and entries store (hash, start, length, count) in typed
// arrays, so no string is allocated per occurrence (only for the final
// top 10). This is several times faster and uses far less memory than a
// Map<string, number> keyed by a fresh string for every word.
function topTen(input: Buffer): string {
  const n = input.length;
  let cap = 1024;
  while (cap < 16384 && cap * 64 < n) cap <<= 1;
  let mask = cap - 1;
  let hashes = new Int32Array(cap);
  let starts = new Int32Array(cap);
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let size = 0;
  let growAt = ((cap * 7) / 10) | 0;

  let pos = 0;
  while (pos < n) {
    let byte = input[pos];
    while (pos < n && (byte < 97 || byte > 122)) {
      pos++;
      if (pos < n) byte = input[pos];
    }
    if (pos >= n) break;
    const start = pos;
    let h = 5381;
    while (pos < n) {
      byte = input[pos];
      if (byte < 97 || byte > 122) break;
      h = (((h << 5) - h) ^ byte) | 0;
      pos++;
    }
    const len = pos - start;
    // Avalanche finalizer so patterned vocabularies do not cluster.
    let hh = (h ^ len) | 0;
    hh ^= hh >>> 16;
    hh = Math.imul(hh, 2246822519);
    hh ^= hh >>> 13;
    if (hh === 0) hh = 1; // 0 marks an empty slot
    let idx = hh & mask;
    for (;;) {
      const eh = hashes[idx];
      if (eh === 0) {
        hashes[idx] = hh;
        starts[idx] = start;
        lens[idx] = len;
        counts[idx] = 1;
        if (++size >= growAt) {
          const oldH = hashes;
          const oldS = starts;
          const oldL = lens;
          const oldC = counts;
          const oldCap = cap;
          cap <<= 1;
          mask = cap - 1;
          growAt = ((cap * 7) / 10) | 0;
          hashes = new Int32Array(cap);
          starts = new Int32Array(cap);
          lens = new Int32Array(cap);
          counts = new Int32Array(cap);
          for (let i = 0; i < oldCap; i++) {
            const oh = oldH[i];
            if (oh === 0) continue;
            let j = oh & mask;
            while (hashes[j] !== 0) j = (j + 1) & mask;
            hashes[j] = oh;
            starts[j] = oldS[i];
            lens[j] = oldL[i];
            counts[j] = oldC[i];
          }
        }
        break;
      }
      if (eh === hh && lens[idx] === len) {
        const es = starts[idx];
        let same = true;
        for (let k = 0; k < len; k++) {
          if (input[es + k] !== input[start + k]) {
            same = false;
            break;
          }
        }
        if (same) {
          counts[idx]++;
          break;
        }
      }
      idx = (idx + 1) & mask;
    }
  }

  // Bounded top-10 selection over table slots; ties compare byte slices
  // lexicographically (shorter word first when it is a prefix).
  const cmpSlice = (s1: number, l1: number, s2: number, l2: number): number => {
    const m = l1 < l2 ? l1 : l2;
    for (let k = 0; k < m; k++) {
      const d = input[s1 + k] - input[s2 + k];
      if (d !== 0) return d;
    }
    return l1 - l2;
  };
  const best: number[] = [];
  for (let i = 0; i < cap; i++) {
    if (hashes[i] === 0) continue;
    const c = counts[i];
    if (best.length === 10) {
      const last = best[9];
      if (c < counts[last]) continue;
      if (c === counts[last] && cmpSlice(starts[i], lens[i], starts[last], lens[last]) > 0) continue;
    }
    let slot = best.length;
    while (slot > 0) {
      const b = best[slot - 1];
      if (c > counts[b] || (c === counts[b] && cmpSlice(starts[i], lens[i], starts[b], lens[b]) < 0)) slot--;
      else break;
    }
    best.splice(slot, 0, i);
    if (best.length > 10) best.length = 10;
  }
  if (best.length === 0) return '';
  return best.map((i) => input.toString('ascii', starts[i], starts[i] + lens[i]) + ' ' + counts[i]).join('\n') + '\n';
}

const inputDir = '/input';
const batch = existsSync(inputDir)
  ? readdirSync(inputDir).filter((name) => name.endsWith('.in')).sort()
  : [];
if (batch.length > 0) {
  mkdirSync('/output', { recursive: true });
  for (const name of batch) {
    const data = readFileSync(inputDir + '/' + name);
    writeFileSync('/output/' + name.replace(/\.in$/, '.out'), topTen(data));
  }
} else {
  process.stdout.write(topTen(readFileSync(0)));
}
