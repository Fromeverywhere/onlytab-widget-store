/* 2048 —— OnlyTab 小游戏组件 (v2.0.0)
 * 规则参考 MIT 项目 gabrielecirulli/2048：90% 出 2 / 10% 出 4，一次移动每块只合并一次。
 * 支持 4×4 / 5×5、键盘方向键与手机滑动、达到目标分可继续玩、历史/最高分/难度。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  function sizeOf(diff) { return diff === '5x5' ? 5 : 4; }
  function targetOf(diff) { return diff === '5x5' ? 4096 : 2048; }
  function empty(n) { var b = []; for (var i = 0; i < n * n; i++) b.push(0); return b; }
  function spawn(b) {
    var free = [];
    for (var i = 0; i < b.length; i++) if (!b[i]) free.push(i);
    if (!free.length) return false;
    b[K.pick(free)] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }
  function slide(vals) {
    var a = vals.filter(function (v) { return v > 0; }), out = [], gained = 0;
    for (var i = 0; i < a.length; i++) {
      if (i + 1 < a.length && a[i] === a[i + 1]) {
        var v = a[i] * 2; out.push(v); gained += v; i++;
      } else out.push(a[i]);
    }
    while (out.length < vals.length) out.push(0);
    return { vals: out, gained: gained };
  }
  function move(b, n, dir) {
    var gained = 0, moved = false;
    for (var x = 0; x < n; x++) {
      var idx = [], vals = [];
      for (var y = 0; y < n; y++) {
        if (dir === 'left') idx.push(y * n + x);
        else if (dir === 'right') idx.push(y * n + (n - 1 - x));
        else if (dir === 'up') idx.push(x * n + y);
        else idx.push((n - 1 - x) * n + y);
      }
      idx.forEach(function (i) { vals.push(b[i]); });
      var r = slide(vals); gained += r.gained;
      idx.forEach(function (i, k) { if (b[i] !== r.vals[k]) moved = true; b[i] = r.vals[k]; });
    }
    if (moved) spawn(b);
    return { moved: moved, gained: gained };
  }
  function over(b) {
    for (var i = 0; i < b.length; i++) if (!b[i]) return false;
    var n = Math.sqrt(b.length);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var v = b[y * n + x];
      if (x + 1 < n && v === b[y * n + x + 1]) return false;
      if (y + 1 < n && v === b[(y + 1) * n + x]) return false;
    }
    return true;
  }
  function color(v) {
    var m = { 0: 'rgba(127,158,199,.12)', 2: '#eee4da', 4: '#ede0c8', 8: '#f2b179', 16: '#f59563', 32: '#f67c5f', 64: '#f65e3b', 128: '#edcf72', 256: '#edcc61', 512: '#edc850', 1024: '#edc53f', 2048: '#edc22e', 4096: '#3c3a32' };
    return m[v] || '#3c3a32';
  }
  K.register('game2048', {
    name: '2048', icon: '🔢', span: 4, rowSpan: 4, maxScale: 1.35,
    diffs: [{ v: '4x4', n: '经典 4×4', desc: '目标 2048' }, { v: '5x5', n: '挑战 5×5', desc: '目标 4096，空间更大' }],
    defaultDiff: '4x4', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 分'; },
    create: function (id, diff) {
      var n = sizeOf(diff), b = empty(n); spawn(b); spawn(b);
      return { board: b, score: 0, diff: diff, over: false, won: false, keepPlaying: false, recorded: false };
    },
    view: function (id, s) {
      var n = sizeOf(s.diff);
      var cells = s.board.map(function (v) {
        return '<div class="og2048-cell" style="background:' + color(v) + ';color:' + (v >= 8 ? '#fff' : '#5a4a38') + '">' + (v || '') + '</div>';
      }).join('');
      var h = '<div class="og2048"><div class="og2048-score">得分 <b>' + s.score + '</b> · 目标 ' + targetOf(s.diff) + '</div>' +
        '<div class="og2048-grid" style="grid-template-columns:repeat(' + n + ',1fr)">' + cells + '</div>';
      if (s.won && !s.keepPlaying) h += '<div class="og2048-over">🎉 达成 ' + targetOf(s.diff) + '！<button type="button" data-oga="continue">继续玩</button></div>';
      else if (s.over) h += '<div class="og2048-over">无路可走 · 点「↻ 新局」再来</div>';
      h += '<div class="og2048-pad">' +
        '<button type="button" data-oga="mv" data-oga-val="left">←</button>' +
        '<button type="button" data-oga="mv" data-oga-val="up">↑</button>' +
        '<button type="button" data-oga="mv" data-oga-val="down">↓</button>' +
        '<button type="button" data-oga="mv" data-oga-val="right">→</button>' +
        '</div><div class="og2048-hint">方向键 / 滑动 / 点箭头移动 · 相同数字合并</div></div>';
      return h;
    },
    act: function (id, act, val, kit) {
      var s = kit.load('game2048', id, null); if (!s || s.over) return;
      if (act === 'continue') { s.keepPlaying = true; kit.save('game2048', id, s); return; }
      if (act !== 'mv' || val == null) return;
      var n = sizeOf(s.diff), r = move(s.board, n, val);
      if (!r.moved) return;
      s.score += r.gained;
      var reached = s.board.indexOf(targetOf(s.diff)) > -1;
      if (reached && !s.won && !s.keepPlaying) {
        s.won = true;
        kit.save('game2048', id, s);
        return;
      }
      if (over(s.board)) kit.finish('game2048', id, s, '结束', s.score, '最高 ' + Math.max.apply(null, s.board) + ' 方块', reached);
      else kit.save('game2048', id, s);
    }
  });
  // 键盘方向键（组件在视口内时，对全部 2048 实例生效）
  document.addEventListener('keydown', function (e) {
    var roots = document.querySelectorAll('.otgame-game2048');
    if (!roots.length) return;
    var hit = false;
    for (var i = 0; i < roots.length; i++) {
      var r = roots[i].getBoundingClientRect();
      if (r.bottom >= 0 && r.top <= innerHeight) { hit = true; break; }
    }
    if (!hit) return;
    var dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (!dir) return;
    e.preventDefault();
    var el = roots[0].querySelector('[data-oga-val="' + dir + '"]');
    if (el) el.click();
  });
  // 手机滑动
  var touch = null;
  document.addEventListener('touchstart', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.og2048-grid') : null;
    if (t) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!touch || !e.changedTouches || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    var root = document.querySelector('.otgame-game2048');
    var btn = root && root.querySelector('[data-oga-val="' + dir + '"]');
    if (btn) btn.click();
  }, { passive: true });
})();
