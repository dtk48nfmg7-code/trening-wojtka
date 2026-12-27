// Kopiuje PWA z katalogu głównego repo do app-ios/www i dokleja native.js.
// Pliki PWA w katalogu głównym zostają nietknięte.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const www = join(here, '..', 'www');

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });

for (const f of ['index.html', 'exercises.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  cpSync(join(root, f), join(www, f));
}
// Tylko wizualizacje z repo. Klipy trenera nie trafiają do paczki (zob. README).
cpSync(join(root, 'v'), join(www, 'v'), { recursive: true });
cpSync(join(here, '..', 'native', 'native.js'), join(www, 'native.js'));

const indexPath = join(www, 'index.html');
const html = readFileSync(indexPath, 'utf8');
if (!html.includes('<head>')) throw new Error('index.html bez <head>');
writeFileSync(indexPath, html.replace('<head>', '<head>\n<script src="native.js"></script>'));
console.log('www gotowe:', www);
