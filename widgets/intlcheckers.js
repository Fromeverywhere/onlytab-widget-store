/* 国际跳棋（International Draughts）—— OnlyTab 小游戏组件 (v1.0.0)
 * 标准 10×10（各 20 子，深色格落子），国际规则（FMJD 主流规则）：
 *  - 兵只可向前斜走一格，但可向前/向后斜跳吃子
 *  - 王棋（flying king）可沿斜线任意距离移动、隔一枚敌子跳吃并落在后方任意空格
 *  - 有吃必吃、且须吃最多子数；连跳由玩家逐步点击完成，AI 一次走完整条序列
 *  - 兵连跳途经底线时若还能继续跳则须继续以兵身份跳完，停子在底线时才升王
 * 规则内核内置于本组件（无需额外引擎 core）；样式自注入；存档/难度/悔棋/历史由 OTGameKit 提供。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var TYPE = 'intlcheckers';
  var N = 10;
  var DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  function inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }
  function sq(x, y) { return y * N + x; }
  function xy(s) { return { x: s % N, y: Math.floor(s / N) }; }
  function isDark(i) { var p = xy(i); return (p.x + p.y) % 2 === 1; }

  var CSS_ID = 'otICStyleV10';
  function injectCss() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement('style');
    st.id = CSS_ID;
    st.textContent = [
      '.ogIC{width:410px;display:flex;flex-direction:column;align-items:center;gap:6px;color:#e6edf7;font-family:inherit;}',
      '.ogIC-tip{font-size:12.5px;color:rgba(230,237,247,.9);line-height:1.35;text-align:center;min-height:17px;}',
      '.ogIC-tip b{color:#fbbf24;font-weight:700;}',
      '.ogIC-board-wrap{padding:8px;border-radius:12px;background:linear-gradient(145deg,#5b3b24,#3d2617);box-shadow:0 8px 24px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.18);}',
      '.ogIC-board{width:394px;height:394px;display:grid;grid-template-columns:repeat(10,1fr);grid-template-rows:repeat(10,1fr);position:relative;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px rgba(30,18,8,.6);}',
      '.ogIC-cell{position:relative;min-width:0;min-height:0;padding:0;border:0;margin:0;background:#edd6b1;cursor:pointer;display:flex;align-items:center;justify-content:center;}',
      '.ogIC-cell.dark{background:#b57d4c;}',
      '.ogIC-cell.dark:hover{background:#c08a5c;}',
      '.ogIC-cell.sel{z-index:1;box-shadow:inset 0 0 0 3px #f59e0b;background:#c99448;}',
      '.ogIC-cell.last-from{z-index:1;box-shadow:inset 0 0 0 3px rgba(245,158,11,.7);}',
      '.ogIC-cell.last-to{z-index:1;box-shadow:inset 0 0 0 3px #22d3ee, inset 0 0 12px rgba(34,211,238,.35);}',
      '.ogIC-cell.dest::after{content:"";position:absolute;z-index:1;width:24%;height:24%;border-radius:50%;background:rgba(37,99,235,.85);box-shadow:0 0 0 2px rgba(255,255,255,.7);pointer-events:none;}',
      '.ogIC-cell.dest.cap::after{width:88%;height:88%;background:transparent;border:3px solid rgba(220,38,38,.85);box-sizing:border-box;box-shadow:none;}',
      '.ogIC-pc{position:relative;z-index:2;width:80%;height:80%;border-radius:50%;pointer-events:none;display:flex;align-items:center;justify-content:center;box-sizing:border-box;}',
      '.ogIC-pc.w{background:radial-gradient(circle at 34% 28%,#ffffff 0%,#f4efe4 46%,#d6ccb8 82%,#b9ad96 100%);box-shadow:0 3px 5px rgba(25,14,4,.42),inset 0 0 0 3px #efe7d6,inset 0 -2px 3px rgba(90,70,40,.3),inset 0 2px 2px rgba(255,255,255,.95);border:1px solid #a89b83;color:#8a5a10;}',
      '.ogIC-pc.b{background:radial-gradient(circle at 34% 28%,#5a616e 0%,#2c323d 48%,#151a22 85%,#0b0e14 100%);box-shadow:0 3px 5px rgba(20,12,4,.5),inset 0 0 0 3px #3a4250,inset 0 -2px 4px rgba(0,0,0,.65),inset 0 2px 2px rgba(255,255,255,.22);border:1px solid #0f1319;color:#fbbf24;}',
      '.ogIC-pc.k::before{content:"♛";font-size:18px;line-height:1;text-shadow:0 1px 1px rgba(0,0,0,.25);}',
      'body.panel-light .ogIC{color:#1e293b;}',
      'body.panel-light .ogIC-tip{color:#334155;}'
    ].join('\n');
    document.head.appendChild(st);
  }
  injectCss();

  function initialBoard() {
    var b = new Array(100).fill(0);
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        if ((x + y) % 2 !== 1) continue;
        if (y <= 3) b[sq(x, y)] = -1;
        else if (y >= 6) b[sq(x, y)] = 1;
      }
    }
    return b;
  }

  // 兵（非王）从 (sx,sy) 出发的全部完整吃子序列（兵可向后跳吃）
  function manCaptureSeqs(b0, sx, sy, piece) {
    var results = [];
    function rec(cb, cx, cy, path, caps) {
      var extended = false;
      for (var d = 0; d < 4; d++) {
        var dx = DIRS[d][0], dy = DIRS[d][1];
        var mx = cx + dx, my = cy + dy, lx = cx + 2 * dx, ly = cy + 2 * dy;
        if (!inb(lx, ly)) continue;
        var mp = cb[sq(mx, my)];
        if (!mp || (mp > 0) === (piece > 0)) continue;
        if (cb[sq(lx, ly)] !== 0) continue;
        extended = true;
        cb[sq(mx, my)] = 0;
        path.push(sq(lx, ly)); caps.push(sq(mx, my));
        rec(cb, lx, ly, path, caps);
        path.pop(); caps.pop();
        cb[sq(mx, my)] = mp;
      }
      if (!extended) { if (caps.length) results.push({ path: path.slice(), caps: caps.slice() }); }
    }
    var cb = b0.slice(); cb[sq(sx, sy)] = 0;
    rec(cb, sx, sy, [sq(sx, sy)], []);
    return results;
  }

  // 王棋飞行吃子：沿斜线隔一枚敌子后落在任意连续空格
  function kingCaptureSeqs(b0, sx, sy, piece) {
    var results = [];
    function rec(cb, cx, cy, path, caps) {
      var extended = false;
      for (var d = 0; d < 4; d++) {
        var dx = DIRS[d][0], dy = DIRS[d][1];
        var x = cx + dx, y = cy + dy, es = -1, ev = 0;
        while (inb(x, y)) {
          var v = cb[sq(x, y)];
          if (v !== 0) {
            if (es === -1) {
              if ((v > 0) === (piece > 0)) break;
              es = sq(x, y); ev = v;
            } else break;
          } else if (es !== -1) {
            extended = true;
            cb[es] = 0;
            path.push(sq(x, y)); caps.push(es);
            rec(cb, x, y, path, caps);
            path.pop(); caps.pop();
            cb[es] = ev;
          }
          x += dx; y += dy;
        }
      }
      if (!extended) { if (caps.length) results.push({ path: path.slice(), caps: caps.slice() }); }
    }
    var cb = b0.slice(); cb[sq(sx, sy)] = 0;
    rec(cb, sx, sy, [sq(sx, sy)], []);
    return results;
  }

  function captureSeqsFor(b0, sx, sy, piece) {
    return Math.abs(piece) === 2 ? kingCaptureSeqs(b0, sx, sy, piece) : manCaptureSeqs(b0, sx, sy, piece);
  }

  // 全部合法着法（强制最大吃子数）
  function legalMoves(b, side) {
    var allCap = [];
    for (var i = 0; i < 100; i++) {
      var p = b[i];
      if (!p || (p > 0 ? 1 : -1) !== side) continue;
      var pos = xy(i);
      var seqs = captureSeqsFor(b, pos.x, pos.y, p);
      for (var k = 0; k < seqs.length; k++) if (seqs[k].caps && seqs[k].caps.length) allCap.push(seqs[k]);
    }
    if (allCap.length) {
      var maxCaps = 0;
      for (var m = 0; m < allCap.length; m++) if (allCap[m].caps.length > maxCaps) maxCaps = allCap[m].caps.length;
      return allCap.filter(function (mv) { return mv.caps.length === maxCaps; })
        .map(function (mv) { return { path: mv.path, caps: mv.caps }; });
    }
    var quiet = [];
    for (var j = 0; j < 100; j++) {
      var v = b[j];
      if (!v || (v > 0 ? 1 : -1) !== side) continue;
      var q = xy(j), king = Math.abs(v) === 2;
      for (var d = 0; d < 4; d++) {
        var dx = DIRS[d][0], dy = DIRS[d][1];
        if (!king) {
          var dirY = side === 1 ? -1 : 1;
          if (dy !== dirY) continue;
          var nx = q.x + dx, ny = q.y + dirY;
          if (inb(nx, ny) && b[sq(nx, ny)] === 0) quiet.push({ path: [j, sq(nx, ny)], caps: [] });
        } else {
          var xx = q.x + dx, yy = q.y + dy;
          while (inb(xx, yy) && b[sq(xx, yy)] === 0) {
            quiet.push({ path: [j, sq(xx, yy)], caps: [] });
            xx += dx; yy += dy;
          }
        }
      }
    }
    return quiet;
  }

  function applyMove(b, m) {
    var from = m.path[0], to = m.path[m.path.length - 1];
    var p = b[from];
    b[from] = 0;
    for (var i = 0; i < m.caps.length; i++) b[m.caps[i]] = 0;
    var absP = Math.abs(p), np = p, lastRow = Math.floor(to / N);
    if (absP === 1) {
      if (p === 1 && lastRow === 0) np = 2;
      if (p === -1 && lastRow === N - 1) np = -2;
    }
    b[to] = np;
    return p;
  }
  function bumpHalf(half, p, capsLen) {
    return (capsLen > 0 || Math.abs(p) === 1) ? 0 : (half || 0) + 1;
  }
  function countSide(b, side) {
    var c = 0;
    for (var i = 0; i < 100; i++) if (b[i] && (b[i] > 0 ? 1 : -1) === side) c++;
    return c;
  }

  function evalBoard(b) {
    var score = 0, wMen = 0, bMen = 0, wKings = 0, bKings = 0;
    for (var i = 0; i < 100; i++) {
      var p = b[i]; if (!p) continue;
      var pos = xy(i), center = (4.5 - Math.abs(pos.x - 4.5)) * 3;
      if (p === 1) { score -= (105 + (9 - pos.y) * 4 + center); wMen++; }
      else if (p === -1) { score += (105 + pos.y * 4 + center); bMen++; }
      else if (p === 2) { score -= (285 + center * 1.5); wKings++; }
      else { score += (285 + center * 1.5); bKings++; }
    }
    return score + ((bMen - wMen) + (bKings - wKings) * 2) * 12;
  }
  function ordered(moves) {
    return moves.slice().sort(function (a, b) { return b.caps.length - a.caps.length; });
  }
  function minimax(b, side, depth, alpha, beta, ctx) {
    if (depth <= 0 || Date.now() - ctx.t0 > ctx.timeMs) return evalBoard(b);
    var moves = legalMoves(b, side);
    if (!moves.length) return side === -1 ? -900000 - depth : 900000 + depth;
    var arr = ordered(moves);
    if (side === -1) {
      var best = -Infinity;
      for (var i = 0; i < arr.length; i++) {
        var nb = b.slice(); applyMove(nb, arr[i]);
        var val = minimax(nb, 1, depth - 1, alpha, beta, ctx);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha || Date.now() - ctx.t0 > ctx.timeMs) break;
      }
      return best;
    }
    var wb = Infinity;
    for (var j = 0; j < arr.length; j++) {
      var nb2 = b.slice(); applyMove(nb2, arr[j]);
      var val2 = minimax(nb2, -1, depth - 1, alpha, beta, ctx);
      if (val2 < wb) wb = val2;
      if (wb < beta) beta = wb;
      if (beta <= alpha || Date.now() - ctx.t0 > ctx.timeMs) break;
    }
    return wb;
  }
  function pickCpuMove(b, level) {
    var ms = legalMoves(b, -1);
    if (!ms.length) return null;
    if (level === 'easy') {
      var sc = ms.map(function (m) {
        var nb = b.slice(); applyMove(nb, m);
        return { m: m, score: evalBoard(nb) + m.caps.length * 40 };
      });
      return (K.weightedTop(sc, 6, 1.15) || {}).m || ms[0];
    }
    var depth = level === 'hard' ? 5 : 3;
    var ctx = { t0: Date.now(), timeMs: level === 'hard' ? 1200 : 500 };
    var out = ms.map(function (m) {
      var nb = b.slice(); applyMove(nb, m);
      return { m: m, score: minimax(nb, 1, depth - 1, -Infinity, Infinity, ctx) + m.caps.length * 30 };
    });
    if (level === 'normal') return (K.weightedTop(out, 3, 0.28) || {}).m || out[0].m;
    out.sort(function (a, b2) { return b2.score - a.score; });
    return out[0].m;
  }

  function snapOf(s) {
    return { b: s.board.join(''), half: s.half || 0, steps: s.steps || 0, lastMe: s.lastMe, lastCpu: s.lastCpu };
  }
  function restoreSnap(s, snap) {
    s.board = snap.b.split('').map(function (c) { return parseInt(c, 10) || 0; });
    s.half = snap.half; s.steps = snap.steps;
    s.lastMe = snap.lastMe; s.lastCpu = snap.lastCpu;
    s.sel = -1; s.path = []; s.cands = [];
    s.anim = null;
    s.over = false; s.result = ''; s.recorded = false;
  }
  function coordName(i) {
    return String.fromCharCode(97 + (i % 10)) + (N - Math.floor(i / N));
  }

  function stepJump(s, target, id, kit) {
    var nextCands = (s.cands || []).filter(function (m) {
      return m.path.length > s.path.length && m.path[s.path.length] === target;
    });
    if (!nextCands.length) return;
    var path = s.path.slice(); path.push(target);
    var allEnd = nextCands.every(function (m) { return m.path.length === path.length; });
    if (!allEnd) {
      s.path = path; s.cands = nextCands; s.sel = target;
      kit.save(TYPE, id, s);
      return;
    }
    s.hist = s.hist || [];
    s.hist.push(snapOf(s));
    if (s.hist.length > 50) s.hist.shift();
    var m = nextCands[0];
    var fullMove = { path: m.path.slice(), caps: m.caps.slice() };
    var movingP = applyMove(s.board, fullMove);
    s.last = { from: fullMove.path[0], to: fullMove.path[fullMove.path.length - 1] };
    s.lastMe = { from: s.last.from, to: s.last.to, who: 'me' };
    s.lastCpu = null;
    s.steps = (s.steps || 0) + 1;
    s.sel = -1; s.path = []; s.cands = [];
    s.anim = { at: Date.now(), from: fullMove.path[0], to: fullMove.path[fullMove.path.length - 1],
      caps: fullMove.caps.slice(), path: fullMove.path.slice(), who: 'me',
      jump: fullMove.caps.length > 0 || fullMove.path.length > 2 };
    s.half = bumpHalf(s.half, movingP, fullMove.caps.length);
    if (s.half >= 80) { kit.finish(TYPE, id, s, '和棋（40 回合未吃子或未走兵）', s.steps, '长局自然限着', false); return; }
    if (!countSide(s.board, -1) || !legalMoves(s.board, -1).length) {
      kit.finish(TYPE, id, s, '🎉 你赢了！', s.steps, '国际跳棋 · 击败电脑', true);
      return;
    }

    var cpu = pickCpuMove(s.board, s.diff || kit.getDiff(TYPE, id, 'normal'));
    if (cpu) {
      var cpuP = applyMove(s.board, cpu);
      s.last = { from: cpu.path[0], to: cpu.path[cpu.path.length - 1] };
      s.lastCpu = { from: s.last.from, to: s.last.to, who: 'cpu' };
      s.anim = { at: Date.now(), from: cpu.path[0], to: cpu.path[cpu.path.length - 1],
        caps: cpu.caps.slice(), path: cpu.path.slice(), who: 'cpu',
        jump: cpu.caps.length > 0 || cpu.path.length > 2 };
      s.half = bumpHalf(s.half, cpuP, cpu.caps.length);
      s.steps = (s.steps || 0) + 1;
    }
    if (!countSide(s.board, 1) || !legalMoves(s.board, 1).length) {
      kit.finish(TYPE, id, s, '💻 电脑赢了', s.steps, '国际跳棋 · 电脑获胜', false);
      return;
    }
    if (s.half >= 80) { kit.finish(TYPE, id, s, '和棋（40 回合未吃子或未走兵）', s.steps, '长局自然限着', false); return; }
    kit.save(TYPE, id, s);
  }

  K.register(TYPE, {
    name: '国际跳棋', icon: '🟠', span: 5, rowSpan: 6, undoable: true,
    minScale: 0.42, maxScale: 1.3,
    diffs: [
      { v: 'easy', n: '简单', desc: '随机性较强，偶尔会露出破绽，适合熟悉规则' },
      { v: 'normal', n: '普通', desc: '会主动吃子连跳、保护底线并做三层预判' },
      { v: 'hard', n: '困难', desc: '五层搜索 + alpha-beta 剪枝，擅长多步连跳战术' }
    ],
    defaultDiff: 'normal', diffDesc: '国际跳棋为 10×10 共 20 子；有吃必吃且须吃最多，王棋可沿斜线飞行。切换难度会开始新局。',
    scoreLabel: function (n) { return n + ' 步'; }, lowerBetter: true,
    create: function (id, diff) {
      return { board: initialBoard(), steps: 0, half: 0, over: false, result: '', recorded: false,
        sel: -1, path: [], cands: [], last: null, lastMe: null, lastCpu: null, hist: [], diff: diff || 'normal' };
    },
    view: function (id, s) {
      var nextSet = {};
      if (s.sel >= 0 && s.cands) {
        s.cands.forEach(function (m) {
          if (m.path.length > s.path.length) nextSet[m.path[s.path.length]] = 1;
        });
      }
      var lastTo = -1, lastFrom = -1;
      if (s.last && typeof s.last.from === 'number') { lastFrom = s.last.from; lastTo = s.last.to; }
      var anim = (K.animOn && K.animOn(s, 1100) && s.anim) ? s.anim : null;
      var cells = '';
      for (var i = 0; i < 100; i++) {
        var p = s.board[i], dark = isDark(i);
        var cls = 'ogIC-cell' + (dark ? ' dark' : '');
        if (s.sel === i) cls += ' sel';
        else if (i === lastTo) cls += ' last-to';
        else if (i === lastFrom) cls += ' last-from';
        if (nextSet[i]) cls += ' dest' + (p ? ' cap' : '');
        if (anim) {
          if (i === anim.to) cls += ' anim-land' + (anim.jump ? ' jump' : '');
          if (i === anim.from) cls += ' anim-from';
          if (anim.caps && anim.caps.indexOf(i) > -1) cls += ' anim-cap';
          if (anim.path && anim.path.indexOf(i) > -1 && i !== anim.from && i !== anim.to) cls += ' anim-via';
        }
        var pc = p ? '<span class="ogIC-pc ' + (p > 0 ? 'w' : 'b') + (Math.abs(p) === 2 ? ' k' : '') + '"></span>' : '';
        cells += '<button type="button" class="' + cls + '" data-oga="cell" data-oga-val="' + i + '" aria-label="' + coordName(i) + '">' + pc + '</button>';
      }
      var mustCap = false;
      if (!s.over) {
        var lm = legalMoves(s.board, 1);
        for (var k = 0; k < lm.length; k++) if (lm[k].caps.length) { mustCap = true; break; }
      }
      var tip = s.over ? K.esc(s.result)
        : (s.sel >= 0
          ? (s.path && s.path.length > 1 ? '连跳中：请继续点击高亮格完成连跳' : '已选中棋子，点击目标格落子')
          : (mustCap ? '<b>有子可吃，必须跳吃！</b> 点击白棋' : '你执白先行 · 点击白棋落子'));
      return '<div class="ogIC"><div class="ogIC-tip">' + tip + '</div>' +
        '<div class="ogIC-board-wrap"><div class="ogIC-board">' + cells + '</div></div></div>';
    },
    act: function (id, act, val, kit) {
      if (act !== 'cell') return;
      var s = kit.load(TYPE, id, null);
      if (!s || s.over) return;
      var i = parseInt(val, 10);
      if (isNaN(i) || i < 0 || i >= 100) return;
      var legal = legalMoves(s.board, 1);
      if (!legal.length) return;
      if (s.sel < 0 || !s.path || s.path.length <= 1) {
        var ownMoves = legal.filter(function (m) { return m.path[0] === i; });
        if (ownMoves.length) {
          s.sel = i; s.path = [i]; s.cands = ownMoves;
          kit.save(TYPE, id, s);
          return;
        }
        if (s.sel >= 0 && s.cands && s.cands.length) stepJump(s, i, id, kit);
        return;
      }
      stepJump(s, i, id, kit);
    },
    undo: function (id, kit) {
      var s = kit.load(TYPE, id, null);
      if (!s || !s.hist || !s.hist.length) return;
      restoreSnap(s, s.hist.pop());
      s.last = s.lastMe || null;
      kit.save(TYPE, id, s);
    }
  });
})();
