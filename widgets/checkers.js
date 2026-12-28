/* 中国跳棋（六角星 121 孔）—— OnlyTab 小游戏组件 v3.0.0
 * 规则按主流跳棋：六角星棋盘 121 个孔位，2 人对角开局（你执红在上方三角，电脑执蓝在下方三角），
 * 每回合走相邻空位一步，或连续跳过相邻棋子（可连跳、可中途停）落到空位；
 * 先把己方 10 枚棋子全部送进对面三角者获胜。支持三档 AI / 悔棋 / 历史 / 最高分。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var COUNTS = [1, 2, 3, 4, 13, 12, 11, 10, 9, 10, 11, 12, 13, 4, 3, 2, 1];
  var NROW = COUNTS.length;
  var CELLS = [], IDX = {}, ADJ = [], JUMPS = [];
  var i, r, k, x;
  for (r = 0; r < NROW; r++) {
    var n = COUNTS[r], x0 = -(n - 1);
    for (k = 0; k < n; k++) {
      x = x0 + 2 * k;
      IDX[r + ':' + x] = CELLS.length;
      CELLS.push({ r: r, x: x });
    }
  }
  var TOTAL = CELLS.length; // 121
  function at(rr, xx) { var v = IDX[rr + ':' + xx]; return v == null ? -1 : v; }
  for (i = 0; i < TOTAL; i++) {
    var c = CELLS[i], nb = [];
    [[c.r, c.x - 2], [c.r, c.x + 2], [c.r - 1, c.x - 1], [c.r - 1, c.x + 1], [c.r + 1, c.x - 1], [c.r + 1, c.x + 1]].forEach(function (p) {
      var j = at(p[0], p[1]); if (j > -1) nb.push(j);
    });
    ADJ.push(nb);
    var jl = [];
    nb.forEach(function (j) {
      var a = CELLS[i], b = CELLS[j];
      var L = at(2 * b.r - a.r, 2 * b.x - a.x);
      jl.push(L);
    });
    JUMPS.push(jl); // JUMPS[i][k] 对应 ADJ[i][k] 方向的落点（-1 无）
  }
  var P1_HOME = [], P2_HOME = [];
  for (i = 0; i < TOTAL; i++) { if (CELLS[i].r <= 3) P1_HOME.push(i); else if (CELLS[i].r >= 13) P2_HOME.push(i); }
  // 图最短距离：distTo[0] = 到上方三角最近距离，distTo[1] = 到下方三角最近距离
  function bfs(sources) {
    var d = new Array(TOTAL); for (var q = 0; q < TOTAL; q++) d[q] = 99;
    var queue = sources.slice();
    sources.forEach(function (s) { d[s] = 0; });
    while (queue.length) {
      var cur = queue.shift();
      ADJ[cur].forEach(function (nb) { if (d[nb] > d[cur] + 1) { d[nb] = d[cur] + 1; queue.push(nb); } });
    }
    return d;
  }
  var DIST_TOP = bfs(P1_HOME), DIST_BOT = bfs(P2_HOME);
  function targetDist(p) { return p === 1 ? DIST_BOT : DIST_TOP; }
  function init() {
    var b = new Array(TOTAL); for (var q = 0; q < TOTAL; q++) b[q] = 0;
    P1_HOME.forEach(function (q) { b[q] = 1; });
    P2_HOME.forEach(function (q) { b[q] = 2; });
    return b;
  }
  // 一步可达：相邻空位（simple）+ 连续跳跃可达（jumps，允许中途停）
  function movesFor(b, from) {
    var simple = [], jumps = [], seen = {}, q = [from];
    seen[from] = 1;
    ADJ[from].forEach(function (n) { if (!b[n]) simple.push(n); });
    while (q.length) {
      var cur = q.shift();
      for (var d = 0; d < ADJ[cur].length; d++) {
        var mid = ADJ[cur][d];
        if (!b[mid]) continue;
        var land = JUMPS[cur][d];
        if (land > -1 && !b[land] && !seen[land]) { seen[land] = 1; jumps.push(land); q.push(land); }
      }
    }
    return { simple: simple, jumps: jumps, all: simple.concat(jumps) };
  }
  function won(b, p) {
    var dest = p === 1 ? P2_HOME : P1_HOME;
    return dest.every(function (q) { return b[q] === p; });
  }
  function sumDist(b, p) {
    var d = targetDist(p), v = 0;
    for (var q = 0; q < TOTAL; q++) if (b[q] === p) v += d[q];
    return v;
  }
  function ai(b, level) {
    var p = 2, all = [], base = sumDist(b, 2);
    for (var q = 0; q < TOTAL; q++) {
      if (b[q] !== p) continue;
      var m = movesFor(b, q);
      m.all.forEach(function (to) {
        var nb = b.slice(); nb[q] = 0; nb[to] = p;
        var gain = base - sumDist(nb, 2);
        var score = gain * 12 + (m.jumps.indexOf(to) > -1 ? 2.5 : 0);
        all.push({ from: q, to: to, score: score, board: nb });
      });
    }
    if (!all.length) return null;
    all.sort(function (a, c) { return c.score - a.score; });
    if (level === 'hard') {
      all.slice(0, 6).forEach(function (cand) {
        var oppBest = 0, oppBase = sumDist(cand.board, 1);
        for (var t = 0; t < TOTAL; t++) {
          if (cand.board[t] !== 1) continue;
          var om = movesFor(cand.board, t);
          om.all.forEach(function (to) {
            var nb = cand.board.slice(); nb[t] = 0; nb[to] = 1;
            var g = oppBase - sumDist(nb, 1);
            if (g > oppBest) oppBest = g;
          });
        }
        cand.score -= oppBest * 3.2;
      });
      all.sort(function (a, c) { return c.score - a.score; });
    }
    var topN = level === 'hard' ? 2 : (level === 'normal' ? 6 : 14);
    var jitter = level === 'hard' ? 0.12 : (level === 'normal' ? 0.42 : 0.85);
    var pick = K.weightedTop(all, topN, jitter);
    return pick;
  }
  // 六角星底板（在 26 × 29.7126 的半格坐标系里生成 12 顶点星形多边形）
  var STAR = (function () {
    var cx = 13, cy = 1 + 8 * 1.73205, R = cy - 0.12, ri = R / Math.sqrt(3), pts = [];
    for (var a = 0; a < 12; a++) {
      var ang = (-90 + a * 30) * Math.PI / 180, rad = (a % 2 === 0) ? R : ri;
      var px = cx + rad * Math.cos(ang), py = cy + rad * Math.sin(ang);
      pts.push((px / 26 * 100).toFixed(2) + '% ' + (py / 29.7126 * 100).toFixed(2) + '%');
    }
    return 'polygon(' + pts.join(',') + ')';
  })();

  K.register('checkers', {
    name: '跳棋', icon: '🔴', span: 5, rowSpan: 6, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '随机性较强，适合熟悉规则' }, { v: 'normal', n: '普通', desc: '按目标三角距离推进' }, { v: 'hard', n: '困难', desc: '多想一步，会留意你的连跳' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 步'; }, lowerBetter: true,
    create: function () { return { board: init(), steps: 0, over: false, result: '', recorded: false, sel: -1, last: null, lastMe: null, lastCpu: null, hist: [] }; },
    view: function (id, s) {
      var selM = s.sel >= 0 ? movesFor(s.board, s.sel) : null;
      var legal = {};
      if (selM) selM.all.forEach(function (q) { legal[q] = selM.jumps.indexOf(q) > -1 ? 'jump' : 'mv'; });
      var anim = (K.animOn && K.animOn(s, 1000) && s.anim) ? s.anim : null;
      var cells = '', style;
      for (var q = 0; q < TOTAL; q++) {
        var cc = CELLS[q], v = s.board[q];
        var left = ((cc.x + 13) / 26 * 100).toFixed(2), top = ((1 + cc.r * 1.73205) / 29.7126 * 100).toFixed(2);
        var marks = '';
        [['lastMe', 'me'], ['lastCpu', 'cpu']].forEach(function (pair) {
          var m = s[pair[0]]; if (!m) return;
          if (m.from === q) marks += ' last-from';
          if (m.to === q) marks += ' last-to last-' + pair[1];
        });
        var cls = 'ogC-cell' + (s.sel === q ? ' sel' : '') + (legal[q] ? ' ' + legal[q] : '') + marks;
        if (anim) {
          if (anim.to === q) cls += ' anim-land' + (anim.jump ? ' jump' : '');
          if (anim.from === q) cls += ' anim-from';
        }
        var act = s.sel === q ? 'cancel' : (v === 1 ? 'pick' : 'dest');
        cells += '<button type="button" class="' + cls + '" style="left:' + left + '%;top:' + top + '%" data-oga="' + act + '" data-oga-val="' + q + '">' +
          (v ? '<span class="ogC-piece ' + (v === 1 ? 'p1' : 'p2') + '"></span>' : '') + '</button>';
      }
      var tip = s.over ? K.esc(s.result) : (s.sel >= 0 ? '点高亮空位落子（可连跳）' : '点上方红子走一步或连跳');
      return '<div class="ogC"><div class="ogG-tip">你执红 · ' + tip + ' · ' + s.steps + ' 步</div>' +
        '<div class="ogC-board"><div class="ogC-star" style="clip-path:' + STAR + '"></div>' + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      var s = kit.load('checkers', id, null); if (!s || s.over) return;
      var q = parseInt(val, 10); if (isNaN(q) || q < 0 || q >= TOTAL) return;
      if (act === 'cancel') { s.sel = -1; kit.save('checkers', id, s); return; }
      if (act === 'pick') { if (s.board[q] !== 1) return; s.sel = q; kit.save('checkers', id, s); return; }
      if (act !== 'dest' || s.sel < 0) return;
      if (movesFor(s.board, s.sel).all.indexOf(q) < 0) return;
      s.hist = s.hist || []; s.hist.push(s.board.slice());
      if (s.hist.length > 60) s.hist.shift();
      var from = s.sel;
      var wasJump = movesFor(s.board, from).jumps.indexOf(q) > -1;
      s.board[q] = 1; s.board[from] = 0; s.sel = -1; s.steps++;
      s.last = s.lastMe = { from: from, to: q, who: 'me' };
      s.anim = { at: Date.now(), from: from, to: q, jump: wasJump, who: 'me' };
      if (won(s.board, 1)) { kit.finish('checkers', id, s, '🎉 你赢了！', s.steps, '难度 ' + s.diff, true); return; }
      var m = ai(s.board, kit.getDiff('checkers', id, 'normal'));
      if (m) {
        var cpuJump = movesFor(s.board, m.from).jumps.indexOf(m.to) > -1;
        s.board[m.from] = 0; s.board[m.to] = 2; s.steps++;
        s.last = s.lastCpu = { from: m.from, to: m.to, who: 'cpu' };
        s.anim = { at: Date.now(), from: m.from, to: m.to, jump: cpuJump, who: 'cpu' };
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
      s.anim = null;
      kit.save('checkers', id, s);
    }
  });
})();
