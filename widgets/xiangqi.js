/* 中国象棋 —— OnlyTab 小游戏组件 (v2.2.0)
 * 规则引擎：BSD-2-Clause 开源项目 lengyanyu258/xiangqi.js（vendor 于 core/xiangqi-engine.js），
 * 负责合法走子、将帅照面、蹩马腿、塞象眼、将军 / 将死 / 困毙判定。
 * 本文件负责界面、人机（按难度调搜索深度）、存档、悔棋、历史与最高分。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var XQ = window.Xiangqi;
  var W = 9, H = 10;
  // v2.2.0：用 SVG 精确绘制棋盘线、九宫米字、楚河汉界与星位；
  // 旧 CSS 伪元素用 45° 渐变在非正方形九宫上画对角线，导致米字错位、河界无合并。
  var XQ_CSS_ID = 'otXiangqiBoardCss';
  function injectXqCss() {
    if (document.getElementById(XQ_CSS_ID)) return;
    var st = document.createElement('style');
    st.id = XQ_CSS_ID;
    st.textContent = [
      '.ogX-board{background-image:none!important;}',
      // v1.3.28：棋子与字形垂直居中，与主站 style.css 保持一致
      '.ogX-cell{-webkit-appearance:none;appearance:none;margin:0;line-height:1;display:flex;align-items:center;justify-content:center;}',
      '.ogX-cell span{box-sizing:border-box;margin:auto;text-align:center;line-height:1;padding-top:.06em;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;}',
      '.ogX-board::before,.ogX-board::after{display:none!important;}',
      '.ogX-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;}',
      '.ogX-lines .xq-ln{stroke:rgba(103,68,30,.82);stroke-width:1.6;fill:none;}',
      '.ogX-lines .xq-txt{fill:rgba(103,68,30,.86);font-family:inherit;font-weight:700;}',
      '.ogX-lines .xq-side{font-size:26px;letter-spacing:.2em;}',
      '.ogX-lines .xq-river{font-size:52px;letter-spacing:.22em;}'
    ].join('\n');
    document.head.appendChild(st);
  }
  injectXqCss();
  function boardSvg() {
    var d = [], x, y;
    d.push('M50 50 H850 V950 H50 Z');               // 外框
    for (y = 50; y <= 950; y += 100) d.push('M50 ' + y + ' H850'); // 10 条横线
    for (x = 50; x <= 850; x += 100) {
      if (x === 50 || x === 850) d.push('M' + x + ' 50 V950');      // 两侧边线贯通
      else { d.push('M' + x + ' 50 V450'); d.push('M' + x + ' 550 V950'); } // 河界竖线断开（合并单元格）
    }
    // 两个九宫的米字（九宫斜线，横竖线已由网格构成）
    d.push('M350 50 L550 250 M550 50 L350 250');
    d.push('M350 750 L550 950 M550 750 L350 950');
    // 炮位 / 兵位星位折角
    [[1,2],[7,2],[1,7],[7,7],[0,3],[2,3],[4,3],[6,3],[8,3],[0,6],[2,6],[4,6],[6,6],[8,6]].forEach(function (pt) {
      var cx = pt[0] * 100 + 50, cy = pt[1] * 100 + 50;
      if (pt[0] > 0) { d.push('M' + (cx-16) + ' ' + (cy-6) + ' V' + (cy-16) + ' H' + (cx-6)); d.push('M' + (cx-16) + ' ' + (cy+6) + ' V' + (cy+16) + ' H' + (cx-6)); }
      if (pt[0] < 8) { d.push('M' + (cx+6) + ' ' + (cy-16) + ' H' + (cx+16) + ' V' + (cy-6)); d.push('M' + (cx+6) + ' ' + (cy+16) + ' H' + (cx+16) + ' V' + (cy+6)); }
    });
    return '<svg class="ogX-lines" viewBox="0 0 900 1000" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="xq-ln" d="' + d.join(' ') + '"/>' +
      '<text class="xq-txt xq-river" x="250" y="518" text-anchor="middle">楚河</text>' +
      '<text class="xq-txt xq-river" x="650" y="518" text-anchor="middle">汉界</text>' +
      '<text class="xq-txt xq-side" x="450" y="28" text-anchor="middle" fill="#1e293b">黑方</text>' +
      '<text class="xq-txt xq-side" x="450" y="990" text-anchor="middle" fill="#b91c1c">红方</text>' +
      '</svg>';
  }
  var GLYPH = { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵', k: '将', a: '士', b: '象', n: '马', r: '车', c: '炮', p: '卒' };
  var VAL = { k: 10000, a: 130, b: 130, n: 320, r: 600, c: 330, p: 70 };
  function sq(x, y) { return String.fromCharCode(97 + x) + (9 - y); }
  function xy(s) { return { x: s.charCodeAt(0) - 97, y: 9 - parseInt(s.slice(1), 10) }; }
  function idx(x, y) { return y * W + x; }
  function game(fen) { return new XQ(fen); }
  function evalBoard(q) {
    var b = q.board(), v = 0;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var p = b[y][x]; if (!p) continue;
      var val = VAL[p.type] || 0;
      v += (p.color === 'r' ? 1 : -1) * val;
    }
    return v;
  }
  function legal(q) { return q.moves({ verbose: true }) || []; }
  function pickMove(q, level) {
    var ms = legal(q);
    if (!ms.length) return null;
    var scored = ms.map(function (m) {
      var nq = game(q.fen()); nq.move(m);
      var score = evalBoard(nq);
      if (m.flags && m.flags.indexOf('c') > -1) score += 40;
      return { m: m, score: score };
    });
    if (level === 'hard') {
      scored.sort(function (a, b) { return b.score - a.score; });
      scored = scored.slice(0, 8);
      scored.forEach(function (c) {
        var nq = game(q.fen()); nq.move(c.m);
        var opp = legal(nq);
        if (opp.length) {
          var worst = Infinity;
          opp.slice(0, 8).forEach(function (om) {
            var oq = game(nq.fen()); oq.move(om);
            var v = evalBoard(oq); if (v < worst) worst = v;
          });
          if (worst !== Infinity) c.score = c.score * 0.6 + worst * 0.4;
        }
      });
    }
    var topN = level === 'hard' ? 2 : (level === 'normal' ? 5 : 12);
    var jitter = level === 'hard' ? 0.12 : (level === 'normal' ? 0.42 : 0.85);
    var pick = K.weightedTop(scored, topN, jitter);
    return pick && pick.m;
  }
  K.register('xiangqi', {
    name: '中国象棋', icon: '♟️', span: 5, rowSpan: 6, undoable: true,
    diffs: [{ v: 'easy', n: '简单', desc: '随机性较强，适合熟悉棋子走法' }, { v: 'normal', n: '普通', desc: '按子力评估走子' }, { v: 'hard', n: '困难', desc: '多想一步，会考虑你的反击' }],
    defaultDiff: 'normal', diffDesc: '切换难度会开始新的一局。',
    scoreLabel: function (n) { return n + ' 步'; }, lowerBetter: true,
    create: function () { return { fen: game().fen(), steps: 0, over: false, result: '', recorded: false, sel: -1, last: null, lastMe: null, lastCpu: null, hist: [] }; },
    view: function (id, s) {
      var q = game(s.fen), b = q.board();
      var legalSet = {};
      if (s.sel >= 0) legal(q).forEach(function (m) { if (m.from === sq(s.sel % W, Math.floor(s.sel / W))) legalSet[m.to] = 1; });
      var animOn = K.animOn ? K.animOn(s, 1000) : false;
      var anim = (animOn && s.anim) ? s.anim : null;
      var marks = {};
      [['lastMe', 'me'], ['lastCpu', 'cpu']].forEach(function (pair) {
        var m = s[pair[0]];
        if (!m || !m.from || !m.to) return;
        var f = xy(m.from), t = xy(m.to);
        marks[idx(f.x, f.y)] = ' last-from';
        marks[idx(t.x, t.y)] = ' last-to last-' + pair[1];
      });
      var cells = '';
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var i = idx(x, y), p = b[y][x], name = sq(x, y);
        var isDest = !!legalSet[name];
        var cls = 'ogX-cell' + (s.sel === i ? ' sel' : '') + (isDest ? ' dest' : '') + (isDest && p ? ' cap' : '') + (marks[i] || '');
        if (anim) {
          if (anim.to === name) cls += ' anim-land' + (anim.cap ? ' anim-cap' : '');
          if (anim.from === name) cls += ' anim-from';
        }
        var color = p && p.color === 'r' ? '#b91c1c' : '#111827';
        cells += '<button type="button" class="' + cls + '" data-oga="' + (s.sel === i ? 'cancel' : (p && p.color === 'r' ? 'pick' : 'dest')) + '" data-oga-val="' + i + '">' +
          '<span style="color:' + color + '">' + (p ? GLYPH[p.type] : '') + '</span></button>';
      }
      var tip = q.in_check() ? '将军！' : '';
      return '<div class="ogX"><div class="ogG-tip">你执红先 · ' + (s.over ? K.esc(s.result) : (tip || (s.sel >= 0 ? '选目标点' : '点红子')) ) + ' · ' + s.steps + ' 步</div>' +
        '<div class="ogX-board">' + boardSvg() + cells + '</div></div>';
    },
    act: function (id, act, val, kit) {
      var s = kit.load('xiangqi', id, null); if (!s || s.over) return;
      var i = parseInt(val, 10); if (isNaN(i)) return;
      if (act === 'cancel') { s.sel = -1; kit.save('xiangqi', id, s); return; }
      var q = game(s.fen), name = sq(i % W, Math.floor(i / W));
      if (act === 'pick') {
        var p = q.board()[Math.floor(i / W)][i % W];
        if (p && p.color === 'r') { s.sel = i; kit.save('xiangqi', id, s); }
        return;
      }
      if (act !== 'dest' || s.sel < 0) return;
      var from = sq(s.sel % W, Math.floor(s.sel / W));
      var ms = legal(q).filter(function (m) { return m.from === from && m.to === name; });
      if (!ms.length) return;
      s.hist = s.hist || []; s.hist.push(s.fen);
      if (s.hist.length > 80) s.hist.shift();
      var ct = xy(name), capByMe = !!(q.board()[ct.y] && q.board()[ct.y][ct.x]);
      q.move(ms[0]); s.fen = q.fen(); s.sel = -1; s.steps++;
      s.last = s.lastMe = { from: from, to: name, who: 'me' };
      s.anim = { at: Date.now(), from: from, to: name, cap: capByMe, who: 'me' };
      if (q.game_over()) {
        var result = q.in_checkmate() ? '🎉 你赢了！' : (q.in_stalemate() ? '和棋' : '和棋');
        kit.finish('xiangqi', id, s, result, s.steps, '难度 ' + s.diff, q.in_checkmate());
        return;
      }
      var m = pickMove(q, kit.getDiff('xiangqi', id, 'normal'));
      if (m) {
        var cp = xy(m.to), capByCpu = !!(q.board()[cp.y] && q.board()[cp.y][cp.x]);
        q.move(m); s.fen = q.fen(); s.steps++;
        s.last = s.lastCpu = { from: m.from, to: m.to, who: 'cpu' };
        s.anim = { at: Date.now(), from: m.from, to: m.to, cap: capByCpu, who: 'cpu' };
        if (q.game_over()) {
          var r2 = q.in_checkmate() ? '💻 电脑赢了' : '和棋';
          kit.finish('xiangqi', id, s, r2, s.steps, '难度 ' + s.diff, false);
          return;
        }
      }
      if (s.steps > 240) { kit.finish('xiangqi', id, s, '和棋（步数上限）', s.steps, '', false); return; }
      kit.save('xiangqi', id, s);
    },
    undo: function (id, kit) {
      var s = kit.load('xiangqi', id, null);
      if (!s || !s.hist || !s.hist.length) return;
      s.fen = s.hist.pop();
      s.steps = Math.max(0, s.steps - 2);
      s.sel = -1; s.last = s.lastMe = s.lastCpu = null; s.over = false; s.result = ''; s.recorded = false;
      s.anim = null;
      kit.save('xiangqi', id, s);
    }
  });
})();
