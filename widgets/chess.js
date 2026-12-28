/* 国际象棋 —— OnlyTab 小游戏组件 (v2.1.1)
 * 规则引擎：BSD-2-Clause 开源项目 jhlywa/chess.js 0.12.0（vendor 于 core/chess-0.12.0.js），
 * 完整支持合法走子、王车易位、吃过路兵、升变、将军 / 将死 / 逼和判定。
 * 本文件负责界面、人机（按难度调搜索深度）、存档、悔棋、历史与最高分。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  // v2.1.1：蓝点修复 —— 格子必须建立相对定位，伪元素落点圆点才不会相对整块面板居中放大
  try {
    if (!document.getElementById('otChessFixCss')) {
      var st = document.createElement('style'); st.id = 'otChessFixCss';
      st.textContent = '.ogCh-cell{position:relative!important;}.ogCh-cell span{position:relative;z-index:2;pointer-events:none;}.ogCh-cell.dest::after{z-index:1;pointer-events:none;width:26%;}';
      document.head.appendChild(st);
    }
  } catch (e) {}
  var CH = window.Chess;
  var GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  var VAL = { k: 10000, q: 900, r: 500, b: 330, n: 320, p: 100 };
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  function game(fen) { return new CH(fen || START); }
  function idx(x, y) { return y * 8 + x; }
  function xy(i) { return { x: i % 8, y: Math.floor(i / 8) }; }
  function evalBoard(c) {
    var b = c.board(), v = 0;
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      var p = b[y][x]; if (!p) continue;
      var val = VAL[p.type] || 0;
      if (p.type === 'p') val += (p.color === 'w' ? (7 - y) : y) * 8;
      if (p.type === 'n' || p.type === 'b') val += (4 - Math.abs(3.5 - x)) * 4 + (4 - Math.abs(3.5 - y)) * 4;
      v += (p.color === 'w' ? 1 : -1) * val;
    }
    return v;
  }
  function legal(c) { return c.moves({ verbose: true }) || []; }
  function doMove(c, m) {
    if (m.flags && m.flags.indexOf('p') > -1) return c.move({ from: m.from, to: m.to, promotion: 'q' });
    return c.move({ from: m.from, to: m.to });
  }
  function pickMove(c, level) {
    var ms = legal(c);
    if (!ms.length) return null;
    var scored = ms.map(function (m) {
      var n = game(c.fen()); doMove(n, m);
      var score = evalBoard(n);
      if (m.flags && m.flags.indexOf('c') > -1) score += 30;
      return { m: m, score: score };
    });
    if (level === 'hard') {
      scored.sort(function (a, b) { return b.score - a.score; });
      scored = scored.slice(0, 8);
      scored.forEach(function (c2) {
        var n = game(c.fen()); doMove(n, c2.m);
        var opp = legal(n);
        if (opp.length) {
          var worst = Infinity;
          opp.slice(0, 8).forEach(function (om) {
            var oq = game(n.fen()); doMove(oq, om);
            var v = evalBoard(oq); if (v < worst) worst = v;
          });
          if (worst !== Infinity) c2.score = c2.score * 0.6 + worst * 0.4;
        }
      });
    }
    var topN = level === 'hard' ? 2 : (level === 'normal' ? 5 : 12);
    var jitter = level === 'hard' ? 0.12 : (level === 'normal' ? 0.42 : 0.85);
    var pick = K.weightedTop(scored, topN, jitter);
    return pick && pick.m;
  }
  K.register('chess', {
    name: '国际象棋', icon: '♜', span: 5, rowSpan: 6, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '随机性较强，适合熟悉棋子走法' }, { v: 'normal', n: '普通', desc: '按子力与位置评估走子' }, { v: 'hard', n: '困难', desc: '多想一步，会考虑你的反击' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 步'; }, lowerBetter: true,
    create: function () { return { fen: START, steps: 0, over: false, result: '', recorded: false, sel: -1, last: null, lastMe: null, lastCpu: null, hist: [] }; },
    view: function (id, s) {
      var c = game(s.fen), b = c.board();
      function posOf(name) { return idx(name.charCodeAt(0) - 97, 8 - parseInt(String(name).slice(1), 10)); }
      var marks = {};
      [['lastMe', 'me'], ['lastCpu', 'cpu']].forEach(function (pair) {
        var m = s[pair[0]];
        if (!m || !m.from || !m.to) return;
        marks[posOf(m.from)] = ' last-from';
        marks[posOf(m.to)] = ' last-to last-' + pair[1];
      });
      var legalSet = {};
      if (s.sel >= 0) {
        var sx = s.sel % 8, sy = Math.floor(s.sel / 8);
        var fromName = String.fromCharCode(97 + sx) + (8 - sy);
        if (b[sy][sx]) legal(c).forEach(function (m) { if (m.from === fromName) legalSet[m.to] = 1; });
      }
      // v2.2.0：落子 / 吃子动效（仅在最近一步的动效窗口内播放）
      var animOn = K.animOn ? K.animOn(s, 1000) : false;
      var anim = (animOn && s.anim) ? s.anim : null;
      var cells = '';
      for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
        var i = idx(x, y), p = b[y][x];
        var name = String.fromCharCode(97 + x) + (8 - y);
        var isDest = !!legalSet[name];
        var cls = 'ogCh-cell' + ((x + y) % 2 === 1 ? ' dark' : '') + (s.sel === i ? ' sel' : '') + (isDest ? ' dest' : '') + (isDest && p ? ' cap' : '') + (marks[i] || '');
        if (anim) {
          if (anim.to === name) cls += ' anim-land' + (anim.cap ? ' anim-cap' : '');
          if (anim.from === name) cls += ' anim-from';
        }
        var color = p && p.color === 'w' ? '#f8fafc' : '#0f172a';
        var actCode = s.sel === i ? 'cancel' : (isDest ? 'dest' : (p && p.color === 'w' ? 'pick' : 'noop'));
        cells += '<button type="button" class="' + cls + '" data-oga="' + actCode + '" data-oga-val="' + i + '">' +
          '<span style="color:' + color + '">' + (p ? GLYPH[p.type] : '') + '</span></button>';
      }
      var tip = c.in_check() ? '将军！' : '';
      return '<div class="ogCh"><div class="ogG-tip">你执白先 · ' + (s.over ? K.esc(s.result) : (tip || (s.sel >= 0 ? '选目标格' : '点白子')) ) + ' · ' + s.steps + ' 步</div>' +
        '<div class="ogCh-board">' + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      var s = kit.load('chess', id, null); if (!s || s.over) return;
      var i = parseInt(val, 10); if (isNaN(i)) return;
      if (act === 'cancel') { s.sel = -1; kit.save('chess', id, s); return; }
      var c = game(s.fen), pos = xy(i), cell = c.board()[pos.y][pos.x];
      var name = String.fromCharCode(97 + pos.x) + (8 - pos.y);
      if (act === 'pick') {
        if (cell && cell.color === 'w') { s.sel = i; kit.save('chess', id, s); }
        return;
      }
      if (act !== 'dest' || s.sel < 0) return;
      var fromPos = xy(s.sel);
      var fromCell = c.board()[fromPos.y][fromPos.x];
      if (!fromCell) return;
      var fromName = String.fromCharCode(97 + fromPos.x) + (8 - fromPos.y);
      var ms = legal(c).filter(function (m) { return m.from === fromName && m.to === name; });
      if (!ms.length) return;
      s.hist = s.hist || []; s.hist.push(s.fen);
      if (s.hist.length > 80) s.hist.shift();
      var capByMe = !!cell;
      doMove(c, ms[0]); s.fen = c.fen(); s.sel = -1; s.steps++;
      s.last = s.lastMe = { from: fromName, to: name, who: 'me' };
      s.anim = { at: Date.now(), from: fromName, to: name, cap: capByMe, who: 'me' };
      if (c.game_over()) {
        var result = c.in_checkmate() ? '🎉 你赢了！' : (c.in_stalemate() ? '和棋（逼和）' : '和棋');
        kit.finish('chess', id, s, result, s.steps, '难度 ' + s.diff, c.in_checkmate());
        return;
      }
      var m = pickMove(c, kit.getDiff('chess', id, 'normal'));
      if (m) {
        var cty = 8 - parseInt(m.to.slice(1), 10), ctx2 = m.to.charCodeAt(0) - 97;
        var capByCpu = !!(c.board()[cty] && c.board()[cty][ctx2]);
        doMove(c, m); s.fen = c.fen(); s.steps++;
        s.last = s.lastCpu = { from: m.from, to: m.to, who: 'cpu' };
        s.anim = { at: Date.now(), from: m.from, to: m.to, cap: capByCpu, who: 'cpu' };
        if (c.game_over()) {
          var r2 = c.in_checkmate() ? '💻 电脑赢了' : (c.in_stalemate() ? '和棋（逼和）' : '和棋');
          kit.finish('chess', id, s, r2, s.steps, '难度 ' + s.diff, false);
          return;
        }
      }
      if (s.steps > 300) { kit.finish('chess', id, s, '和棋（步数上限）', s.steps, '', false); return; }
      kit.save('chess', id, s);
    },
    undo: function (id, kit) {
      var s = kit.load('chess', id, null);
      if (!s || !s.hist || !s.hist.length) return;
      s.fen = s.hist.pop();
      s.steps = Math.max(0, s.steps - 2);
      s.sel = -1; s.last = s.lastMe = s.lastCpu = null; s.over = false; s.result = ''; s.recorded = false;
      s.anim = null;
      kit.save('chess', id, s);
    }
  });
})();
