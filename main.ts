import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

type Entry = [string, number];

function topTen(input: Buffer): string {
  const tally = new Map<string, number>();
  let wordStart = -1;
  const flush = (end: number): void => {
    if (wordStart === -1) return;
    const word = input.toString('ascii', wordStart, end);
    tally.set(word, (tally.get(word) ?? 0) + 1);
    wordStart = -1;
  };
  for (let pos = 0; pos < input.length; pos++) {
    const byte = input[pos];
    const isLower = byte >= 97 && byte <= 122;
    if (isLower && wordStart === -1) wordStart = pos;
    if (!isLower) flush(pos);
  }
  flush(input.length);

  const best: Entry[] = [];
  const ranksBefore = (a: Entry, b: Entry): boolean =>
    a[1] > b[1] || (a[1] === b[1] && a[0] < b[0]);
  for (const entry of tally) {
    if (best.length === 10 && !ranksBefore(entry, best[9])) continue;
    let slot = best.length;
    while (slot > 0 && ranksBefore(entry, best[slot - 1])) slot--;
    best.splice(slot, 0, entry);
    if (best.length > 10) best.length = 10;
  }
  if (best.length === 0) return '';
  return best.map(([word, count]) => word + ' ' + count).join('\n') + '\n';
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
