/* 五子棋 —— OnlyTab 小游戏组件 (v2.0.0)
 * 规则参考 MIT 项目 sen-ltd/gomoku-ai：15×15 自由规则，模式评分 + 候选点搜索，
 * 简单=贪心随机、普通=2 层搜索、困难=3 层搜索（带 alpha-beta 剪枝）。
 * 支持悔棋、落子记录、难度、历史与最高分。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var N = 15, DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }
  function board() { var b = []; for (var i = 0; i < N * N; i++) b.push(0); return b; }
  function scoreAt(b, x, y, p) {
    var total = 0;
    for (var d = 0; d < DIRS.length; d++) {
      var dx = DIRS[d][0], dy = DIRS[d][1], cnt = 1, ends = 0;
      [[dx, dy], [-dx, -dy]].forEach(function (dir) {
        for (var s = 1; s <= 4; s++) {
          var xx = x + dir[0] * s, yy = y + dir[1] * s;
          if (!inb(xx, yy)) { ends++; break; }
          if (b[yy * N + xx] === p) cnt++;
          else if (!b[yy * N + xx]) { ends++; break; }
          else { break; }
        }
      });
      var v = 9;
      if (cnt >= 5) v = 10000000;
      else if (cnt === 4) v = ends === 2 ? 100000 : (ends === 1 ? 8000 : 120);
      else if (cnt === 3) v = ends === 2 ? 6000 : (ends === 1 ? 620 : 45);
      else if (cnt === 2) v = ends === 2 ? 320 : (ends === 1 ? 65 : 12);
      total += v;
    }
    return total;
  }
  function evalBoard(b, p, q) {
    var v = 0;
    for (var i = 0; i < b.length; i++) {
      if (b[i] === p) v += scoreAt(b, i % N, Math.floor(i / N), p) * 0.1;
      else if (b[i] === q) v -= scoreAt(b, i % N, Math.floor(i / N), q) * 0.095;
    }
    return v;
  }
  function candidates(b, limit) {
    var near = [], any = false;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      if (b[y * N + x]) { any = true; continue; }
      var hit = false;
      for (var dy = -2; dy <= 2 && !hit; dy++) for (var dx = -2; dx <= 2; dx++) {
        var xx = x + dx, yy = y + dy;
        if (inb(xx, yy) && b[yy * N + xx]) { hit = true; break; }
      }
      if (hit) near.push({ x: x, y: y, i: y * N + x });
    }
    if (!any) return [{ x: 7, y: 7, i: 7 * N + 7 }];
    near.forEach(function (c) {
      c.score = Math.max(scoreAt(b, c.x, c.y, 2), scoreAt(b, c.x, c.y, 1) * 1.02) +
        (14 - Math.abs(c.x - 7) - Math.abs(c.y - 7)) * 2;
    });
    near.sort(function (a, b2) { return b2.score - a.score; });
    return limit ? near.slice(0, limit) : near;
  }
  function search(b, depth, alpha, beta, me, width) {
    var cands = candidates(b, width);
    var best = me === 2 ? -Infinity : Infinity;
    for (var k = 0; k < cands.length; k++) {
      var i = cands[k].i;
      b[i] = me;
      var sc = depth <= 1 ? evalBoard(b, 2, 1) : search(b, depth - 1, alpha, beta, me === 2 ? 1 : 2, width);
      b[i] = 0;
      if (me === 2) { if (sc > best) best = sc; if (best > alpha) alpha = best; }
      else { if (sc < best) best = sc; if (best < beta) beta = best; }
      if (beta <= alpha) break;
    }
    return best === Infinity || best === -Infinity ? evalBoard(b, 2, 1) : best;
  }
  function ai(b, level) {
    var width = level === 'hard' ? 8 : (level === 'normal' ? 6 : 10);
    var cands = candidates(b, width);
    if (!cands.length) return null;
    // 一步成五必须拦/赢
    for (var i = 0; i < cands.length; i++) {
      if (scoreAt(b, cands[i].x, cands[i].y, 2) >= 10000000) return cands[i];
    }
    var depth = level === 'hard' ? 3 : (level === 'normal' ? 2 : 1);
    cands.forEach(function (c) {
      b[c.i] = 2;
      var val = depth === 1 ? scoreAt(b, c.x, c.y, 2) : search(b, depth - 1, -Infinity, Infinity, 1, width);
      b[c.i] = 0;
      c.score = val;
    });
    var topN = level === 'hard' ? 2 : (level === 'normal' ? 4 : 10);
    var jitter = level === 'hard' ? 0.14 : (level === 'normal' ? 0.42 : 0.85);
    return K.weightedTop(cands, topN, jitter);
  }
  function win(b, x, y, p) {
    for (var d = 0; d < DIRS.length; d++) {
      var c = 1, dx = DIRS[d][0], dy = DIRS[d][1];
      [[dx, dy], [-dx, -dy]].forEach(function (dir) {
        for (var s = 1; s <= 4; s++) {
          var xx = x + dir[0] * s, yy = y + dir[1] * s;
          if (inb(xx, yy) && b[yy * N + xx] === p) c++; else break;
        }
      });
      if (c >= 5) return true;
    }
    return false;
  }
  K.register('gomoku', {
    name: '五子棋', icon: '⚫', span: 5, rowSpan: 5, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '贪心随机落子，适合练手' }, { v: 'normal', n: '普通', desc: '2 层搜索，会进攻也会防守' }, { v: 'hard', n: '困难', desc: '3 层搜索 + 剪枝，尽量堵住你的连五' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 手'; }, lowerBetter: true,
    create: function () { return { board: board(), moves: 0, over: false, result: '', recorded: false, last: -1, lastB: -1, lastW: -1, hist: [] }; },
    view: function (id, s) {
      var cells = '';
      for (var i = 0; i < N * N; i++) {
        var v = s.board[i];
        var piece = v === 1 ? '●' : (v === 2 ? '○' : '');
        var col = v === 1 ? '#1f2a44' : (v === 2 ? '#e8eef7' : '');
        var cls = 'ogG-cell' + (s.last === i ? ' last' : '') + (s.lastB === i ? ' last-b' : '') + (s.lastW === i ? ' last-w' : '') + (v || s.over ? ' used' : '');
        cells += '<button type="button" class="' + cls + '" data-oga="put" data-oga-val="' + i + '" style="color:' + col + '">' +
          (v ? '<span class="ogG-piece ' + (v === 1 ? 'p1' : 'p2') + '">' + piece + '</span>' : '') + '</button>';
      }
      var tail = s.hist && s.hist.length ? ' · 最近 ' + s.hist.slice(-6).map(function (j) { return String.fromCharCode(65 + j % N) + (Math.floor(j / N) + 1); }).join(' ') : '';
      return '<div class="ogG"><div class="ogG-tip">你执 ● 黑先 · ' + (s.over ? K.esc(s.result) : '点交叉点落子') + tail + '</div>' +
        '<div class="ogG-board">' + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      if (act !== 'put' || val == null) return;
      var s = kit.load('gomoku', id, null); if (!s || s.over) return;
      var i = parseInt(val, 10);
      if (isNaN(i) || i < 0 || i >= N * N || s.board[i]) return;
      s.board[i] = 1; s.moves++; s.last = i; s.lastB = i; s.hist = s.hist || []; s.hist.push(i);
      var x = i % N, y = Math.floor(i / N);
      if (win(s.board, x, y, 1)) { kit.finish('gomoku', id, s, '🎉 你赢了！', s.moves, '难度 ' + s.diff, true); return; }
      var m = ai(s.board, kit.getDiff('gomoku', id, 'normal'));
      if (m) {
        s.board[m.i] = 2; s.moves++; s.last = m.i; s.lastW = m.i; s.hist.push(m.i);
        if (win(s.board, m.x, m.y, 2)) { kit.finish('gomoku', id, s, '💻 电脑赢了', s.moves, '难度 ' + s.diff, false); return; }
      }
      if (s.moves >= N * N) { kit.finish('gomoku', id, s, '平局', s.moves, '棋盘已满', false); return; }
      kit.save('gomoku', id, s);
    },
    undo: function (id, kit) {
      var s = kit.load('gomoku', id, null);
      if (!s || !s.hist || !s.hist.length) return;
      var times = s.hist.length >= 2 ? 2 : 1;
      for (var k = 0; k < times; k++) {
        var i = s.hist.pop();
        if (i != null) { s.board[i] = 0; s.moves = Math.max(0, s.moves - 1); }
      }
      s.lastB = -1; s.lastW = -1;
      s.hist.forEach(function (j, k) { if (k % 2 === 0) s.lastB = j; else s.lastW = j; });
      s.last = s.hist.length ? s.hist[s.hist.length - 1] : -1;
      s.over = false; s.result = ''; s.recorded = false;
      kit.save('gomoku', id, s);
    }
  });
})();
