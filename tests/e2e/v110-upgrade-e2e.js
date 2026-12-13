// e2e v1.1.0（本番）: 本番の保存場所 Cocomi3DNoteDB を v1（notes / photos だけ）で用意しておき、v1.1.0 で開くと
//  DB が v2 になって modelBlobs が足され、ノート・写真（本体の Blob も）・試作の写真・寸法が1件も欠けないことを確かめる。
// 使い方: NODE_PATH=<puppeteer-core がある node_modules> BASE=http://127.0.0.1:18931/cocomi-3d-note/ node tests/e2e/v110-upgrade-e2e.js
'use strict';
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE || 'http://127.0.0.1:18931/cocomi-3d-note/';
let fails = 0;
function ok(cond, msg) { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOTES = [0, 1, 2].map((i) => ({
  id: 'note_up' + i, schema: 'cocomi3d-note', schema_version: 4, name: '前からあるノート' + i,
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-0' + (i + 2) + 'T00:00:00.000Z', dimSeq: 1,
  photos: [{ id: 'photo_up' + i, label: 'front', caption: '', mime: 'image/png', width: 4, height: 4, addedAt: '2026-12-01T00:00:00.000Z',
    dims: [{ id: 'dim_up' + i, no: 1, x1: 0, y1: 0, x2: 3, y2: 0, value: 12.5 + i, kind: 'outer', priority: 'must', tool: 'caliper', memo: 'メモ' + i }] }],
  answers: {}, prints: [{ id: 'print_up' + i, no: 1, at: '2026-12-03T00:00:00.000Z', result: 'ok', memo: '', photos: [{ id: 'photo_pr' + i, mime: 'image/png', width: 4, height: 4, addedAt: '2026-12-03T00:00:00.000Z' }] }],
  revisions: []
}));

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: 'new', args: ['--no-sandbox', '--lang=ja-JP'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('dialog', (d) => d.accept());
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  // アプリの画面を開かずに、同じ場所（オリジン）で v1 の保存場所を作る
  await page.goto(BASE + 'manifest.webmanifest', { waitUntil: 'load' });
  const made = await page.evaluate(async (notes) => {
    await new Promise((res) => { const d = indexedDB.deleteDatabase('Cocomi3DNoteDB'); d.onsuccess = d.onerror = d.onblocked = () => res(); });
    const db = await new Promise((res, rej) => { const r = indexedDB.open('Cocomi3DNoteDB', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('notes', { keyPath: 'id' }); r.result.createObjectStore('photos', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAo/QMBzA5MlQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
    await new Promise((res, rej) => { const t = db.transaction(['notes', 'photos'], 'readwrite');
      for (const n of notes) { t.objectStore('notes').put(n); t.objectStore('photos').put({ id: n.photos[0].id, blob: new Blob([png], { type: 'image/png' }) }); t.objectStore('photos').put({ id: n.prints[0].photos[0].id, blob: new Blob([png, new Uint8Array([1, 2, 3])], { type: 'image/png' }) }); }
      t.oncomplete = res; t.onerror = () => rej(t.error); });
    const v = db.version, stores = Array.from(db.objectStoreNames); db.close(); return { v, stores, size: png.length };
  }, NOTES);
  ok(made.v === 1 && made.stores.join(',') === 'notes,photos', '準備: v1 の保存場所（notes / photos だけ）を作った');

  // ここからアプリの画面（準備用の manifest の画面で出る favicon の 404 は数えない）
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
  await page.goto(BASE + '?noopening=1', { waitUntil: 'networkidle0' });
  await sleep(800);
  const st = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('Cocomi3DNoteDB'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = (s) => new Promise((res) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); });
    const notes = await all('notes'), photos = await all('photos'), mb = await all('modelBlobs');
    const out = { version: db.version, stores: Array.from(db.objectStoreNames).sort(), notes, photos: photos.map((p) => ({ id: p.id, size: p.blob && p.blob.size, type: p.blob && p.blob.type })), mb: mb.length };
    db.close(); return out;
  });
  ok(st.version === 2, '開いたあと DB は v2: ' + st.version);
  ok(st.stores.join(',') === 'modelBlobs,notes,photos', 'modelBlobs が足され、notes / photos もそのまま: ' + st.stores.join(','));
  ok(st.mb === 0, 'modelBlobs は空で始まる');
  ok(st.notes.length === 3, 'ノートは3件とも残った: ' + st.notes.length);
  for (const n of NOTES) {
    const g = st.notes.find((x) => x.id === n.id);
    ok(!!g && g.name === n.name, n.id + ' の名前が同じ');
    ok(!!g && g.photos[0].dims[0].value === n.photos[0].dims[0].value && g.photos[0].dims[0].memo === n.photos[0].dims[0].memo, n.id + ' の寸法（値・メモ）が同じ');
    ok(!!g && g.prints[0].photos[0].id === n.prints[0].photos[0].id, n.id + ' の試作の写真の記録が残る');
    const p1 = st.photos.find((p) => p.id === n.photos[0].id), p2 = st.photos.find((p) => p.id === n.prints[0].photos[0].id);
    ok(!!p1 && p1.size === made.size && p1.type === 'image/png', n.id + ' の参照写真の本体（Blob）が残る');
    ok(!!p2 && p2.size === made.size + 3, n.id + ' の試作写真の本体（Blob）が残る');
  }
  ok(st.photos.length === 6, '写真の本体は6枚とも残った: ' + st.photos.length);
  const listText = await page.evaluate(() => document.body.innerText);
  ok(NOTES.every((n) => listText.includes(n.name)), 'いちらんに3件とも出る');
  ok((await page.$eval('#verText', (e) => e.textContent)).includes('v1.1.0'), '画面の版が v1.1.0');
  ok(!(await page.$('#stagingBanner')), 'お試しの帯がない');
  // 3D の欄を開いても、前からある写真が見える
  await page.goto(BASE + '?noopening=1#note/note_up1/model3d', { waitUntil: 'networkidle0' });
  await sleep(800);
  ok(await page.$eval('#panelModel3d', (e) => !e.hidden).catch(() => false), '前からあるノートで「🧊 3D・完成」の欄が開く');
  ok(errors.length === 0, 'エラーなし（console / page / HTTP 4xx）: ' + errors.join(' | '));
  await browser.close();
  console.log(fails ? fails + ' 件 FAIL' : 'ぜんぶ ok');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
