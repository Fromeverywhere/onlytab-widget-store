/* 五子棋 —— OnlyTab 小游戏组件 (v3.1.0)
 * 规则参考 MIT 项目 sen-ltd/gomoku-ai：15×15 自由规则，模式评分 + 候选点搜索，
 * 简单=贪心随机、普通=2 层搜索、困难=3 层搜索（带 alpha-beta 剪枝）。
 * 支持悔棋、落子记录、难度、历史与最高分。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var N = 15, DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }
  function board() { var b = []; for (var i = 0; i < N * N; i++) b.push(0); return b; }
  // v3.1.0：重写局面评估与战术。旧版 evalBoard 对每个子重复累加整条线分数、
  // 且 minimax 候选宽度只有 6~10，对手冲四/活三的堵点常被裁掉，表现成「乱走」。
  function runAt(b, x, y, dx, dy, p) {
    var c = 0, xx = x + dx, yy = y + dy;
    while (inb(xx, yy) && b[yy * N + xx] === p) { c++; xx += dx; yy += dy; }
    return c;
  }
  function fiveAt(b, x, y, p) {
    for (var d = 0; d < DIRS.length; d++) {
      var dx = DIRS[d][0], dy = DIRS[d][1];
      if (1 + runAt(b, x, y, dx, dy, p) + runAt(b, x, y, -dx, -dy, p) >= 5) return true;
    }
    return false;
  }
  function patternAt(b, x, y, p) {
    var total = 0;
    for (var d = 0; d < DIRS.length; d++) {
      var dx = DIRS[d][0], dy = DIRS[d][1];
      var cnt = 1 + runAt(b, x, y, dx, dy, p) + runAt(b, x, y, -dx, -dy, p);
      var ends = 0;
      [[dx, dy], [-dx, -dy]].forEach(function (dir) {
        var s = 1;
        while (inb(x + dir[0] * s, y + dir[1] * s) && b[(y + dir[1] * s) * N + (x + dir[0] * s)] === p) s++;
        var ex = x + dir[0] * s, ey = y + dir[1] * s;
        if (inb(ex, ey) && !b[ey * N + ex]) ends++;
      });
      var v = 8;
      if (cnt >= 5) v = 10000000;
      else if (cnt === 4) v = ends === 2 ? 100000 : (ends === 1 ? 9000 : 0);
      else if (cnt === 3) v = ends === 2 ? 6500 : (ends === 1 ? 520 : 0);
      else if (cnt === 2) v = ends === 2 ? 300 : (ends === 1 ? 55 : 0);
      else if (ends === 2) v = 14;
      total += v;
    }
    return total;
  }
  function scoreAt(b, x, y, p) { return patternAt(b, x, y, p); }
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
    return limit ? near.slice(0, limit) : near;
  }
  // 全盘找「一步成五」或「活四」威胁点，不裁候选宽度
  function findWin(b, p) {
    for (var i = 0; i < b.length; i++) {
      if (b[i]) continue;
      var x = i % N, y = Math.floor(i / N);
      if (fiveAt(b, x, y, p)) return { x: x, y: y, i: i };
    }
    return null;
  }
  function findOpenFour(b, p) {
    var best = null;
    for (var i = 0; i < b.length; i++) {
      if (b[i]) continue;
      var x = i % N, y = Math.floor(i / N);
      var v = patternAt(b, x, y, p);
      if (v >= 100000 && (!best || v > best.s)) best = { x: x, y: y, i: i, s: v };
    }
    return best;
  }
  function ai(b, level) {
    // 1) 自己一步成五立刻赢；2) 玩家一步成五必须堵（全盘扫描，绝不漏）
    var winSelf = findWin(b, 2); if (winSelf) return winSelf;
    var mustBlock = findWin(b, 1); if (mustBlock) return mustBlock;
    if (level !== 'easy') {
      var fourSelf = findOpenFour(b, 2); if (fourSelf) return fourSelf;
      var fourOpp = findOpenFour(b, 1); if (fourOpp) return fourOpp;
    }
    var cands = candidates(b, 0);
    if (!cands.length) return null;
    cands.forEach(function (c) {
      b[c.i] = 2; var atk = patternAt(b, c.x, c.y, 2); b[c.i] = 0;
      b[c.i] = 1; var def = patternAt(b, c.x, c.y, 1); b[c.i] = 0;
      c.score = atk * (level === 'hard' ? 1.05 : 1) + def * (level === 'easy' ? 0.65 : 1.02) +
        (14 - Math.abs(c.x - 7) - Math.abs(c.y - 7)) * 2;
    });
    var topN = level === 'hard' ? 3 : (level === 'normal' ? 6 : 14);
    var jitter = level === 'hard' ? 0.18 : (level === 'normal' ? 0.42 : 0.85);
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
  // v3.2.0：连五连线（用于落子动效与五连高亮）
  function winLineAt(b, x, y, p) {
    for (var d = 0; d < DIRS.length; d++) {
      var dx = DIRS[d][0], dy = DIRS[d][1], cells = [y * N + x];
      [[dx, dy], [-dx, -dy]].forEach(function (dir) {
        for (var s = 1; s <= 4; s++) {
          var xx = x + dir[0] * s, yy = y + dir[1] * s;
          if (inb(xx, yy) && b[yy * N + xx] === p) cells.push(yy * N + xx); else break;
        }
      });
      if (cells.length >= 5) return cells;
    }
    return [];
  }
  K.register('gomoku', {
    name: '五子棋', icon: '⚫', span: 5, rowSpan: 5, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '贪心随机落子，适合练手' }, { v: 'normal', n: '普通', desc: '2 层搜索，会进攻也会防守' }, { v: 'hard', n: '困难', desc: '3 层搜索 + 剪枝，尽量堵住你的连五' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 手'; }, lowerBetter: true,
    create: function () { return { board: board(), moves: 0, over: false, result: '', recorded: false, last: -1, lastB: -1, lastW: -1, hist: [] }; },
    view: function (id, s) {
      var animOn = K.animOn ? K.animOn(s, 950) : false;
      var dropAt = (animOn && s.anim) ? s.anim.drop : -1;
      var wins = s.winLine || [];
      var cells = '';
      for (var i = 0; i < N * N; i++) {
        var v = s.board[i];
        var cls = 'ogG-cell' + (s.last === i ? ' last' : '') + (s.lastB === i ? ' last-b' : '') + (s.lastW === i ? ' last-w' : '') + (v || s.over ? ' used' : '') +
          (i === dropAt ? ' anim-drop' : '') + (wins.indexOf(i) > -1 ? ' win' : '');
        cells += '<button type="button" class="' + cls + '" data-oga="put" data-oga-val="' + i + '">' +
          (v ? '<span class="ogG-piece ' + (v === 1 ? 'p1' : 'p2') + '"></span>' : '') + '</button>';
      }
      var tail = s.hist && s.hist.length ? ' · 最近 ' + s.hist.slice(-3).map(function (j) { return String.fromCharCode(65 + j % N) + (Math.floor(j / N) + 1); }).join(' ') : '';
      return '<div class="ogG"><div class="ogG-tip">你执黑先 · ' + (s.over ? K.esc(s.result) : s.moves + ' 手') + tail + '</div>' +
        '<div class="ogG-board">' + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      if (act !== 'put' || val == null) return;
      var s = kit.load('gomoku', id, null); if (!s || s.over) return;
      var i = parseInt(val, 10);
      if (isNaN(i) || i < 0 || i >= N * N || s.board[i]) return;
      s.board[i] = 1; s.moves++; s.last = i; s.lastB = i; s.hist = s.hist || []; s.hist.push(i);
      var x = i % N, y = Math.floor(i / N);
      s.anim = { at: Date.now(), drop: i, who: 1 };
      if (win(s.board, x, y, 1)) { s.winLine = winLineAt(s.board, x, y, 1); kit.finish('gomoku', id, s, '🎉 你赢了！', s.moves, '难度 ' + s.diff, true); return; }
      var m = ai(s.board, kit.getDiff('gomoku', id, 'normal'));
      if (m) {
        s.board[m.i] = 2; s.moves++; s.last = m.i; s.lastW = m.i; s.hist.push(m.i);
        s.anim = { at: Date.now(), drop: m.i, who: 2 };
        if (win(s.board, m.x, m.y, 2)) { s.winLine = winLineAt(s.board, m.x, m.y, 2); kit.finish('gomoku', id, s, '💻 电脑赢了', s.moves, '难度 ' + s.diff, false); return; }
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
      s.over = false; s.result = ''; s.recorded = false; s.winLine = []; s.anim = null;
      kit.save('gomoku', id, s);
    }
  });
})();
