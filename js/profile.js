// COCOMI3D設計ノート - アプリの設定（本番）。
// 本番(/cocomi-3d-note/)は、お試し版(/cocomi-3d-note-staging/)と同じオリジンにある別のアプリ。
// DB名・保存キー・キャッシュ名は、お試し版と重ならない固定の名前にしてある（データは完全に別）。
'use strict';
(function (root) {
  var VERSION = 'v1.0.0';
  root.C3DProfile = Object.freeze({
    staging: false,
    version: VERSION,
    dbName: 'Cocomi3DNoteDB',
    appName: 'COCOMI3D設計ノート',
    shortName: 'COCOMI3D'
  });
})(typeof window !== 'undefined' ? window : this);
