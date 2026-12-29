// Renders top-level frames of the last build by exact name, from any page.
// Usage: node preview.mjs [--scale 0.5] "2.6  Queue · Light" ...
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

process.chdir(path.dirname(new URL(import.meta.url).pathname));
const args = process.argv.slice(2);
let scale = '0.5';
const scaleAt = args.indexOf('--scale');
if (scaleAt >= 0) scale = args.splice(scaleAt, 2)[1];
if (!args.length) {
  console.error('Usage: mise run design-preview -- [--scale 0.5] "<frame name>" ...');
  process.exit(1);
}
if (!fs.existsSync('out/MacAntPod.fig')) {
  console.error('No build yet. Run `mise run design` first.');
  process.exit(1);
}

const find = `const want = ${JSON.stringify(args)}; const ids = {};
for (const p of figma.root.children) for (const n of p.children) if (want.includes(n.name)) ids[n.name] = n.id;
return ids`;
const reply = JSON.parse(execFileSync('openpencil', ['eval', 'out/MacAntPod.fig', '--json', '-c', find], { encoding: 'utf8' }));
const ids = reply.result ?? reply;
fs.mkdirSync('out/preview', { recursive: true });
for (const name of args) {
  if (!ids[name]) {
    console.error(`No frame named "${name}"`);
    process.exitCode = 1;
    continue;
  }
  const file = `out/preview/${name.replace(/[^\p{L}\p{N}]/gu, '_')}.png`;
  execFileSync('openpencil', ['export', 'out/MacAntPod.fig', '-f', 'png', '-s', scale, '--node', ids[name], '-o', file], { stdio: 'ignore' });
  console.log(`design/kit/${file}`);
}
