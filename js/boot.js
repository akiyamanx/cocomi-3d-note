// COCOMI3D設計ノート - 起動時の処理（オープニング）。body の先頭で読み込む。
// v0.4.1: オープニングは「はじめの画面」→タップで音つき再生。音あり/なしは c3d.opening.sound に覚える。
'use strict';
(function () {
  var P = window.C3DProfile;
  function reveal() { document.body.classList.remove('opening-play'); }
  try {
    if (window.CocomiOpening && !/[?&]noopening=1/.test(location.search)) {
      document.body.classList.add('opening-play');
      var ctl = window.CocomiOpening.start({ onEnd: reveal, soundKey: 'c3d.opening.sound' });
      if (!ctl) reveal();
    }
  } catch (e) { reveal(); }
})();
