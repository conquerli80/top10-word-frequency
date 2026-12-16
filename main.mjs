import fs from 'fs';

function solve(buf) {
  const counts = new Map();
  let start = -1;
  for (let i = 0; i <= buf.length; i++) {
    const c = i < buf.length ? buf[i] : 32;
    if (c >= 97 && c <= 122) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const w = buf.toString('ascii', start, i);
      counts.set(w, (counts.get(w) || 0) + 1);
      start = -1;
    }
  }
  // bounded top-10 selection: avoids sorting every distinct word
  const top = [];
  for (const e of counts) {
    if (top.length === 10) {
      const last = top[9];
      if (e[1] < last[1] || (e[1] === last[1] && e[0] > last[0])) continue;
      top.pop();
    }
    let i = top.length;
    while (i > 0 && (top[i - 1][1] < e[1] || (top[i - 1][1] === e[1] && top[i - 1][0] > e[0]))) i--;
    top.splice(i, 0, e);
  }
  return top.map(([w, c]) => `${w} ${c}`).join('\n') + (top.length ? '\n' : '');
}

if (fs.existsSync('/input')) {
  const files = fs.readdirSync('/input').filter(f => f.endsWith('.in')).sort();
  if (files.length) {
    fs.mkdirSync('/output', { recursive: true });
    for (const f of files) {
      fs.writeFileSync('/output/' + f.slice(0, -3) + '.out', solve(fs.readFileSync('/input/' + f)));
    }
    process.exit(0);
  }
}
process.stdout.write(solve(fs.readFileSync(0)));
