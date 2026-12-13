// 単体テスト v1.1.0（本番）: 3D・完成イメージ・できた現物・写真の GitHub 保存を本番に入れたときの、本番だけの約束
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('SW の控えに 3D 一式（three の同梱ファイル・新しい JS）が入り、キャッシュは c3dnote-v1.1.0', () => {
  const sw = read('sw.js');
  for (const f of ['./js/model3d.js', './js/model3dview.js', './js/viewer3d.js', './vendor/three/three-viewer.min.js']) assert.ok(sw.includes("'" + f + "'"), f);
  assert.match(sw, /const VERSION = 'v1\.1\.0'/);
  assert.ok(fs.existsSync(path.join(root, 'vendor/three/LICENSE')));
});
test('画面: 新しい JS を正しい順で読み、版の印は ?v=1.1.0 だけ', () => {
  const html = read('index.html');
  const order = ['js/model3d.js', 'js/model.js', 'js/syncview.js', 'js/model3dview.js', 'js/app.js'].map((f) => html.indexOf('<script src="' + f + '?v=1.1.0"'));
  assert.ok(order.every((i) => i > 0), order.join(','));
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1] < order[i], '順番 ' + i);
  assert.ok(!/\?v=(?!1\.1\.0|3\.10\.2)/.test(html), '古い版の印が残っていない');
  assert.match(html, /id="tab-model3d"/); assert.match(html, /id="panelModel3d"/);
  assert.ok(!/stagingBanner/.test(html));
});
test('保存場所: 本番の Cocomi3DNoteDB を v2 に上げ、notes / photos は作り直さず modelBlobs だけ足す', () => {
  const db = read('js/db.js');
  assert.match(db, /var DB_VERSION = 2;/);
  assert.match(db, /indexedDB\.open\(root\.C3DProfile\.dbName, DB_VERSION\)/);
  assert.ok(!/deleteObjectStore|deleteDatabase/.test(db), '今ある保存場所を消す処理がない');
  for (const s of ['notes', 'photos', 'modelBlobs']) assert.ok(db.includes("if (!db.objectStoreNames.contains('" + s + "')) db.createObjectStore('" + s + "'"), s);
});
test('新しいファイルにも お試し の名前（_stg / staging / -stg）が入っていない', () => {
  for (const f of ['js/model3d.js', 'js/model3dview.js', 'js/viewer3d.js', 'js/db.js', 'js/syncview.js', 'js/app.js', 'js/ghsync.js', 'js/ledger.js']) assert.ok(!/_stg|staging|-stg\b/.test(read(f)), f);
  for (const f of ['tests/e2e/v7-e2e.js', 'tests/e2e/v71-e2e.js', 'tests/e2e/v110-upgrade-e2e.js']) assert.ok(!/cocomi-3d-note-staging|Cocomi3DNoteDB_stg|-stg/.test(read(f)), f);
});
