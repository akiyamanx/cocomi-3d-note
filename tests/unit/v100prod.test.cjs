// 単体テスト v1.0.0〜（本番。v1.1.0 で版の期待値を更新）: 本番の設定・PWA（manifest・アイコン・サービスワーカー）・お試し版と重ならないこと
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('本番の設定: v1.1.0・DB名 Cocomi3DNoteDB・お試しの印なし（URLがどうでも同じ）', () => {
  const vm = require('vm'); const ctx = { window: {}, location: { pathname: '/cocomi-3d-note-staging/' } }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('js/profile.js'), ctx);
  const P = ctx.C3DProfile;
  assert.strictEqual(P.version, 'v1.1.0'); assert.strictEqual(P.dbName, 'Cocomi3DNoteDB'); assert.strictEqual(P.staging, false);
  assert.strictEqual(P.appName, 'COCOMI3D設計ノート'); assert.strictEqual(P.shortName, 'COCOMI3D');
  assert.ok(Object.isFrozen(P));
});
test('お試しの帯・印が残っていない（画面・起動・CSS・タイトル）', () => {
  const html = read('index.html'), boot = read('js/boot.js'), css = read('css/app.css');
  assert.ok(!/stagingBanner|is-staging|stg-tag/.test(html + boot + css));
  assert.ok(!/お試し版です/.test(html + boot));
  assert.match(html, /<title>COCOMI3D設計ノート 台帳<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="COCOMI3D"/);
  assert.ok(!/-stg\b/.test(html), '版の印（?v=…-stg）がない');
  for (const f of ['js/app.js', 'js/syncview.js', 'js/boot.js', 'js/db.js']) assert.ok(!/_stg|staging/.test(read(f)), f + ' に _stg / staging が残っていない');
});
test('保存キーに _stg がつかない（お試し版のデータと混ざらない）', () => {
  const sv = read('js/syncview.js');
  for (const k of ['token', 'repo', 'auto', 'last', 'bases', 'tombs', 'applied', 'dirty', 'migrated', 'prebackup', 'copies']) assert.ok(sv.includes("'c3d.gh." + k + "'"), 'c3d.gh.' + k);
  assert.match(read('js/app.js'), /'c3d\.migbackup\.v3'/);
  assert.match(read('js/app.js'), /'c3d\.opening\.sound'/);
});
test('manifest: 本番の名前・start_url・scope・standalone・192/512アイコン', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.strictEqual(m.name, 'COCOMI3D設計ノート'); assert.strictEqual(m.short_name, 'COCOMI3D');
  assert.strictEqual(m.id, '/cocomi-3d-note/'); assert.strictEqual(m.start_url, '/cocomi-3d-note/'); assert.strictEqual(m.scope, '/cocomi-3d-note/');
  assert.strictEqual(m.display, 'standalone'); assert.strictEqual(m.lang, 'ja');
  assert.ok(!/お試し|staging/.test(JSON.stringify(m)));
  const sizes = m.icons.map((i) => i.sizes + ':' + i.purpose);
  for (const k of ['192x192:any', '512x512:any', '192x192:maskable', '512x512:maskable']) assert.ok(sizes.includes(k), k);
});
test('アイコン: 実ファイルが宣言どおりの大きさのPNG', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  for (const ic of m.icons.concat([{ src: 'icons/apple-touch-icon.png', sizes: '180x180' }])) {
    const b = fs.readFileSync(path.join(root, ic.src));
    assert.strictEqual(b.slice(1, 4).toString(), 'PNG', ic.src);
    const [w, h] = ic.sizes.split('x').map(Number);
    assert.strictEqual(b.readUInt32BE(16), w, ic.src + ' 幅'); assert.strictEqual(b.readUInt32BE(20), h, ic.src + ' 高さ');
  }
});
test('アイコンに「お試し」の帯がない（下のはしが橙ではない）', () => {
  const s = read('tools/make-icons.js');
  assert.ok(!/c2410c|staging|stg/.test(s));
});
test('サービスワーカー: c3dnote-v1.1.0・自分の c3dnote-v だけ消す・GitHub と Authorization は控えない', () => {
  const sw = read('sw.js');
  assert.match(sw, /const VERSION = 'v1\.1\.0'/); assert.match(sw, /const CACHE_NAME = 'c3dnote-' \+ VERSION;/);
  assert.match(sw, /function ownCache\(name\) \{ return name\.indexOf\('c3dnote-v'\) === 0; \}/);
  assert.ok(!/IS_STAGING|c3dnote-stg/.test(sw.replace(/\/\/.*$/gm, '')), 'コードに stg の分岐がない');
  assert.match(sw, /url\.origin !== self\.location\.origin\) return false/);
  assert.match(sw, /headers\.get\('Authorization'\)\) return false/);
  assert.match(sw, /url\.pathname\.indexOf\(SCOPE_URL\.pathname\) !== 0\) return false/);
  assert.ok(sw.includes("'./js/artview.js'") && sw.includes("'./icons/icon-512.png'") && sw.includes("'./manifest.webmanifest'"));
});
test('SW の控え（ASSETS）の実ファイルがぜんぶある', () => {
  const sw = read('sw.js'); const list = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const files = (list.match(/'\.\/[^']*'/g) || []).map((x) => x.slice(3, -1)).filter(Boolean);
  assert.ok(files.length > 25);
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), f);
});
test('index.html が読む script は、SW の控えにも入っている', () => {
  const html = read('index.html'), sw = read('sw.js');
  for (const m of html.matchAll(/<script src="([^"?]+)\?v=1\.1\.0"/g)) assert.ok(sw.includes("'./" + m[1] + "'"), m[1]);
});
test('合鍵・トークンらしい文字列がソースに入っていない', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name === 'node_modules' || e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(root)) {
    if (/\.(png|jpg|jpeg|ico|woff2?)$/.test(f)) continue;
    const t = fs.readFileSync(f, 'utf8').replace(/github_pat_TESTONLY_/g, '');
    assert.ok(!/github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(t), f);
  }
});
