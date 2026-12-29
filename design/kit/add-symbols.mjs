// Adds SF Symbols to icons.js as vector outlines, so the kit can use them.
// Usage: node add-symbols.mjs <symbol name> ...
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.chdir(path.dirname(new URL(import.meta.url).pathname));
const names = process.argv.slice(2);
if (!names.length) {
  console.error('Usage: mise run design-symbols -- <symbol name> ...');
  process.exit(1);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symbols-'));
// Compiled, because `swift sym2svg.swift` runs without an app context and returns the outlines at a smaller size.
fs.mkdirSync('out', { recursive: true });
execFileSync('swiftc', ['-O', '-o', 'out/sym2svg', 'sym2svg.swift'], { stdio: 'inherit' });
try {
  execFileSync('out/sym2svg', [dir, '16', ...names], { stdio: 'inherit' });
} catch {
  process.exitCode = 1;
}

const source = fs.readFileSync('icons.js', 'utf8');
const icons = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1));
for (const name of names) {
  const file = path.join(dir, `${name}.svg`);
  if (!fs.existsSync(file)) {
    process.exitCode = 1;
    continue;
  }
  // The outlines come out at 2×; halving the declared size keeps the full-resolution path data.
  let sized = 0;
  icons[name] = fs
    .readFileSync(file, 'utf8')
    .replace(/(width|height)="([\d.]+)"/g, (match, key, value) => (sized++ < 2 ? `${key}="${(value / 2).toFixed(2)}"` : match));
  console.log(`Added ${name}. Check it in a build: layered symbols can't be drawn as one outline.`);
}
fs.writeFileSync('icons.js', `const ICONS = ${JSON.stringify(icons)};\n`);
