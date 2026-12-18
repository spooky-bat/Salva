import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const changelogPath = resolve(root, 'CHANGELOG.md');
const pkgPath = resolve(root, 'package.json');

const changelog = readFileSync(changelogPath, 'utf8');
const match = changelog.match(/^Aktualna wersja:\s*(\d+\.\d+\.\d+)\s*$/m);
if (!match) {
  console.error('[salva] Brak linii "Aktualna wersja: X.Y.Z" w CHANGELOG.md');
  process.exit(1);
}
const version = match[1];
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
if (pkg.version !== version) {
  pkg.version = version;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log(`[salva] Zsynchronizowano package.json -> ${version}`);
} else {
  console.log(`[salva] Wersja ${version} już zsynchronizowana`);
}
