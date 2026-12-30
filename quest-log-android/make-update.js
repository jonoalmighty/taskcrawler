/* ==========================================================
   make-update.js: writes quest-log/update.json
   ----------------------------------------------------------
   The Android app reads update.json from the website to find out
   whether newer app files exist (live updates, see
   LiveUpdatePlugin.java). It lists every file in quest-log with its
   size and SHA-256 fingerprint, plus:
     build     : a fingerprint of ALL files. Any change = new build.
     version   : APP_VERSION from app.js (just for display).
     builtAt   : when these files were made. The app never switches to
                 files older than the ones built into it.
     minNative : the oldest Android app build these files need
                 (versionCode in android/app/build.gradle).
     apk       : where to download the newest Android app.

   Runs automatically before every Android build. Before uploading to
   Netlify, run it yourself: double-click PREPARE-NETLIFY-UPLOAD.bat
   in the taskcrawler folder.
   ========================================================== */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WEB = path.resolve(__dirname, '..', 'quest-log');
const OUT = path.join(WEB, 'update.json');
const GRADLE = path.join(__dirname, 'android', 'app', 'build.gradle');
const APK_URL = 'https://github.com/jonoalmighty/taskcrawler/releases/latest/download/TaskCrawler.apk';
const SKIP = new Set(['update.json', '.DS_Store', 'Thumbs.db', 'desktop.ini', '.idea', '.vscode']);

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function walk(dir, rel = '') {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (SKIP.has(name) || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    const r = rel ? `${rel}/${name}` : name;
    if (fs.statSync(full).isDirectory()) out.push(...walk(full, r));
    else {
      const data = fs.readFileSync(full);
      out.push({ path: r, size: data.length, sha256: sha256(data) });
    }
  }
  return out;
}

const files = walk(WEB);
const appJs = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
const version = (appJs.match(/const APP_VERSION = '([^']+)'/) || [])[1] || '0';
const minNative = Number((fs.readFileSync(GRADLE, 'utf8').match(/versionCode\s+(\d+)/) || [])[1] || 0);
const build = sha256(files.map((f) => `${f.path}:${f.sha256}`).join('\n')).slice(0, 16);

const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
let builtAt = Date.now();
try { const prev = JSON.parse(old); if (prev.build === build && prev.builtAt) builtAt = prev.builtAt; } catch (err) { /* first run */ }
const manifest = { version, build, builtAt, minNative, apk: APK_URL, files };
const json = JSON.stringify(manifest, null, 1) + '\n';
if (old !== json) fs.writeFileSync(OUT, json);
console.log(`update.json: v${version}, build ${build}, ${files.length} files, needs app build ${minNative}+`);
