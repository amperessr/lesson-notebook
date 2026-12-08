// 把網頁版的檔案複製到 www/,給 Android 版(Capacitor)打包用。
// 網頁版本身仍然直接從專案根目錄上線,不需要這一步。

import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'www');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const dir of ['css', 'js']) {
  await cp(path.join(root, dir), path.join(out, dir), { recursive: true });
}
await mkdir(path.join(out, 'icons'), { recursive: true });
await cp(path.join(root, 'icons', 'icon-192.png'), path.join(out, 'icons', 'icon-192.png'));

// App 版不需要「安裝到主畫面」與離線快取(檔案本來就在手機裡),把相關標記拿掉
let html = await readFile(path.join(root, 'index.html'), 'utf8');
html = html
  .replace(/^\s*<link rel="manifest"[^>]*>\r?\n/m, '')
  .replace(/^\s*<link rel="apple-touch-icon"[^>]*>\r?\n/m, '')
  .replace(/^\s*<meta name="(?:mobile-web-app-capable|apple-mobile-web-app-[a-z-]+)"[^>]*>\r?\n/gm, '');
await writeFile(path.join(out, 'index.html'), html);

console.log('www/ 已更新');
