/* 跳棋（中国跳棋）—— OnlyTab 小游戏组件 (v2.0.0)
 * 棋盘坐标与走法参考 MIT 项目 fishenal/chineseChecker（9×9 菱形映射、六向跳跃），
 * AI 改为按目标三角距离评估 + 一层对手回应，支持难度 / 悔棋 / 历史 / 最高分。
 * 规则：单步走到相邻空位，或跳过相邻棋子落到其后空位（可连跳）；先把 10 枚棋子
 * 全部送进对面三角者胜。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var W = 9, TOTAL = W * W;
  var P1 = [0, 1, 2, 3, 9, 10, 11, 18, 19, 27];
  var P2 = [53, 61, 62, 69, 70, 71, 77, 78, 79, 80];
  function init() {
    var b = [];
    for (var i = 0; i < TOTAL; i++) b.push(0);
    P1.forEach(function (i) { b[i] = 1; });
    P2.forEach(function (i) { b[i] = 2; });
    return b;
  }
  function neighbors(i) {
    var x = i % W, y = Math.floor(i / W), out = [];
    [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x + 1, y - 1], [x - 1, y + 1]].forEach(function (p) {
      if (p[0] >= 0 && p[0] < W && p[1] >= 0 && p[1] < W) out.push(p[1] * W + p[0]);
    });
    return out;
  }
  function jumpLand(cur, mid) {
    var dx = (mid % W) - (cur % W), dy = Math.floor(mid / W) - Math.floor(cur / W);
    var lx = (mid % W) + dx, ly = Math.floor(mid / W) + dy;
    if (lx < 0 || lx >= W || ly < 0 || ly >= W) return -1;
    return ly * W + lx;
  }
  function movesFor(b, from) {
    var simple = [], jumps = [], seen = {}, q = [from];
    seen[from] = 1;
    neighbors(from).forEach(function (n) { if (!b[n]) simple.push(n); });
    while (q.length) {
      var cur = q.shift();
      neighbors(cur).forEach(function (mid) {
        if (!b[mid]) return;
        var land = jumpLand(cur, mid);
        if (land >= 0 && !b[land] && !seen[land]) { seen[land] = 1; jumps.push(land); q.push(land); }
      });
    }
    return { simple: simple, jumps: jumps, all: simple.concat(jumps) };
  }
  function dist(i, targets) {
    var x = i % W, y = Math.floor(i / W), best = 99;
    targets.forEach(function (t) {
      var dx = Math.abs((t % W) - x), dy = Math.abs(Math.floor(t / W) - y);
      var d = (dx + dy + Math.abs(dx - dy)) / 2;
      if (d < best) best = d;
    });
    return best;
  }
  function evalBoard(b, p) {
    var dest = p === 1 ? P2 : P1, v = 0;
    for (var i = 0; i < TOTAL; i++) if (b[i] === p) v -= dist(i, dest) * 10;
    return v;
  }
  function won(b, p) {
    var dest = p === 1 ? P2 : P1;
    return dest.every(function (i) { return b[i] === p; });
  }
  function ai(b, level) {
    var p = 2, dest = P1, all = [];
    for (var i = 0; i < TOTAL; i++) {
      if (b[i] !== p) continue;
      var m = movesFor(b, i), old = dist(i, dest);
      m.all.forEach(function (to) {
        var nb = b.slice(); nb[i] = 0; nb[to] = p;
        var score = (old - dist(to, dest)) * 12 + (m.jumps.indexOf(to) > -1 ? 3 : 0) + evalBoard(nb, p) * 0.08;
        all.push({ from: i, to: to, board: nb, score: score });
      });
    }
    if (!all.length) return null;
    all.sort(function (a, c) { return c.score - a.score; });
    if (level === 'hard') {
      all.slice(0, 8).forEach(function (c) {
        var opp = 0;
        for (var k = 0; k < TOTAL; k++) {
          if (c.board[k] !== 1) continue;
          var om = movesFor(c.board, k), od = dist(k, P2);
          om.all.forEach(function (to) {
            var nb = c.board.slice(); nb[k] = 0; nb[to] = 1;
            var gain = od - dist(to, P2);
            if (gain > opp) opp = gain;
          });
        }
        c.score -= opp * 3;
      });
      all.sort(function (a, c) { return c.score - a.score; });
    }
    var topN = level === 'hard' ? 2 : (level === 'normal' ? 6 : 14);
    var jitter = level === 'hard' ? 0.12 : (level === 'normal' ? 0.42 : 0.85);
    return K.weightedTop(all, topN, jitter);
  }
  K.register('checkers', {
    name: '跳棋', icon: '🔴', span: 5, rowSpan: 5, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '随机性较强，适合熟悉规则' }, { v: 'normal', n: '普通', desc: '按目标距离评估推进' }, { v: 'hard', n: '困难', desc: '多想一步，会封堵你的路线' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 步'; }, lowerBetter: true,
    create: function () { return { board: init(), steps: 0, over: false, result: '', recorded: false, sel: -1, last: null, lastMe: null, lastCpu: null, hist: [] }; },
    view: function (id, s) {
      var legal = {};
      if (s.sel >= 0) movesFor(s.board, s.sel).all.forEach(function (i) { legal[i] = 1; });
      var cells = '';
      for (var i = 0; i < TOTAL; i++) {
        var v = s.board[i];
        var marks = '';
        [['lastMe', 'me'], ['lastCpu', 'cpu']].forEach(function (pair) {
          var m = s[pair[0]];
          if (!m) return;
          if (m.from === i) marks += ' last-from';
          if (m.to === i) marks += ' last-to last-' + pair[1];
        });
        var cls = 'ogC-cell' + (s.sel === i ? ' sel' : '') + (legal[i] ? (movesFor(s.board, s.sel).jumps.indexOf(i) > -1 ? ' jump' : ' mv') : '') + marks;
        cells += '<button type="button" class="' + cls + '" data-oga="' + (s.sel === i ? 'cancel' : (v === 1 ? 'pick' : 'dest')) + '" data-oga-val="' + i + '">' +
          (v ? '<span class="ogC-piece ' + (v === 1 ? 'p1' : 'p2') + '"></span>' : '') + '</button>';
      }
      return '<div class="ogC"><div class="ogG-tip">你执红 ● · ' + (s.over ? K.esc(s.result) : (s.sel >= 0 ? '选高亮空位落子' : '点自己的棋子')) + ' · ' + s.steps + ' 步</div>' +
        '<div class="ogC-board">' + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      var s = kit.load('checkers', id, null); if (!s || s.over) return;
      var i = parseInt(val, 10); if (isNaN(i)) return;
      if (act === 'cancel') { s.sel = -1; kit.save('checkers', id, s); return; }
      if (act === 'pick') { if (s.board[i] !== 1) return; s.sel = i; kit.save('checkers', id, s); return; }
      if (act !== 'dest' || s.sel < 0) return;
      if (movesFor(s.board, s.sel).all.indexOf(i) < 0) return;
      s.hist = s.hist || []; s.hist.push(s.board.slice());
      var from = s.sel;
      s.board[i] = 1; s.board[from] = 0; s.sel = -1; s.steps++;
      s.last = s.lastMe = { from: from, to: i, who: 'me' };
      if (won(s.board, 1)) { kit.finish('checkers', id, s, '🎉 你赢了！', s.steps, '难度 ' + s.diff, true); return; }
      var m = ai(s.board, kit.getDiff('checkers', id, 'normal'));
      if (m) {
        s.board[m.from] = 0; s.board[m.to] = 2; s.steps++;
        s.last = s.lastCpu = { from: m.from, to: m.to, who: 'cpu' };
        if (won(s.board, 2)) { kit.finish('checkers', id, s, '💻 电脑赢了', s.steps, '难度 ' + s.diff, false); return; }
      }
      kit.save('checkers', id, s);
    },
    undo: function (id, kit) {
      var s = kit.load('checkers', id, null);
      if (!s || !s.hist || !s.hist.length) return;
      s.board = s.hist.pop();
      s.steps = Math.max(0, s.steps - 2);
      s.sel = -1; s.last = s.lastMe = s.lastCpu = null; s.over = false; s.result = ''; s.recorded = false;
      kit.save('checkers', id, s);
    }
  });
})();
