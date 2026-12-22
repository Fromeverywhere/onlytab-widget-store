/* =====================================================================
 * OTCardEngine —— OnlyTab 小游戏共享扑克规则引擎 (v1.0.0)
 * 参考 MIT 项目 doudizhu / guandan_lan 与开源掼蛋规则说明，按 OnlyTab
 * 小组件场景重写为轻量无依赖版本（单副 54 张牌，简化掼蛋/双扣）。
 * 牌编码：0..51 = rank(2..14)*4 + suit(0..3)；52=小王，53=大王。
 * ===================================================================== */
(function () {
  'use strict';
  if (window.OTCardEngine) return;
  var C = {};
  var SUITS = ['♠', '♥', '♣', '♦'];
  var RANK_NAME = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '小王', 16: '大王' };
  var TYPE_NAME = { single: '单张', pair: '对子', triple: '三张', triple2: '三带二', straight: '顺子', pairStraight: '连对', bomb: '炸弹', flush: '同花顺', rocket: '王炸' };
  var TYPE_POWER = { single: 1, pair: 1, triple: 2, triple2: 2, straight: 3, pairStraight: 3, bomb: 5, flush: 6, rocket: 7 };

  C.rankOf = function (c) { return c >= 52 ? (c === 52 ? 15 : 16) : Math.floor(c / 4) + 2; };
  C.suitOf = function (c) { return c >= 52 ? -1 : c % 4; };
  C.rankName = function (r) { return RANK_NAME[r] || String(r); };
  C.label = function (c) { return C.suitOf(c) < 0 ? C.rankName(C.rankOf(c)) : SUITS[C.suitOf(c)] + C.rankName(C.rankOf(c)); };
  // 斗地主式牌面结构（只生成内容，外层由组件决定 button/span）；大小王用「大/小 + 星标」显示
  C.cardFace = function (c) {
    var rank = C.rankName(C.rankOf(c)), suit = C.suitOf(c) < 0 ? '★' : SUITS[C.suitOf(c)];
    if (c === 52) { rank = '小'; suit = '☆'; }
    if (c === 53) { rank = '大'; suit = '★'; }
    var red = c === 53 || C.suitOf(c) === 1 || C.suitOf(c) === 3;
    return '<i class="ogP-corner">' + rank + '<em>' + suit + '</em></i>' +
      '<b class="ogP-suit">' + suit + '</b>' +
      '<i class="ogP-corner low">' + rank + '<em>' + suit + '</em></i>';
  };
  C.isRed = function (c) { return c === 53 || C.suitOf(c) === 1 || C.suitOf(c) === 3; };
  C.deck = function () {
    var d = [];
    for (var r = 2; r <= 14; r++) for (var s = 0; s < 4; s++) d.push((r - 2) * 4 + s);
    d.push(52, 53);
    return d;
  };
  C.shuffle = function (a) {
    var arr = (a || C.deck()).slice();
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  };
  C.sort = function (a) { return a.slice().sort(function (x, y) { return C.rankOf(x) - C.rankOf(y) || x - y; }); };
  function groups(hand) {
    var g = {};
    hand.forEach(function (c) { var r = C.rankOf(c); (g[r] = g[r] || []).push(c); });
    return g;
  }
  function consecutive(rs) {
    for (var i = 1; i < rs.length; i++) if (rs[i] !== rs[i - 1] + 1) return false;
    return true;
  }
  // 识别牌型：{type, main, len, name}
  C.analyze = function (cards, opts) {
    opts = opts || {};
    if (!cards || !cards.length) return null;
    var n = cards.length;
    var ranks = cards.map(C.rankOf).sort(function (a, b) { return a - b; });
    var g = groups(cards);
    var keys = Object.keys(g).map(Number).sort(function (a, b) { return a - b; });
    if (n === 1) return { type: 'single', main: ranks[0], len: 1 };
    if (n === 2 && ranks[0] === 15 && ranks[1] === 16) return { type: 'rocket', main: 16, len: 2 };
    if (n === 2 && ranks[0] === ranks[1]) return { type: 'pair', main: ranks[0], len: 2 };
    if (n === 3 && keys.length === 1) return { type: 'triple', main: ranks[0], len: 3 };
    if (n === 4 && keys.length === 1) return { type: 'bomb', main: ranks[0], len: 4 };
    if (n === 5 && opts.triple2 !== false) {
      var tri = keys.filter(function (r) { return g[r].length === 3; });
      var pair = keys.filter(function (r) { return g[r].length === 2; });
      if (tri.length === 1 && pair.length === 1) return { type: 'triple2', main: tri[0], len: 5 };
    }
    if (n >= 5 && keys.length === n && ranks[n - 1] <= 14 && consecutive(ranks)) {
      var suit = C.suitOf(cards[0]);
      if (suit >= 0 && cards.every(function (c) { return C.suitOf(c) === suit; })) return { type: 'flush', main: ranks[n - 1], len: n };
      return { type: 'straight', main: ranks[n - 1], len: n };
    }
    if (n >= 6 && n % 2 === 0 && keys.length === n / 2 && keys.every(function (r) { return g[r].length === 2; }) && consecutive(keys)) {
      return { type: 'pairStraight', main: keys[keys.length - 1], len: n };
    }
    return null;
  };
  C.beats = function (a, b) {
    if (!a) return false;
    if (!b) return true;
    var pa = TYPE_POWER[a.type] || 1, pb = TYPE_POWER[b.type] || 1;
    if (pa !== pb) return pa > pb;
    return a.type === b.type && a.len === b.len && a.main > b.main;
  };
  C.comboName = function (a) { return a ? (TYPE_NAME[a.type] || a.type) : '不出'; };
  // 从手牌枚举所有能压过 last 的组合
  C.candidates = function (hand, last, opts) {
    opts = opts || {};
    var res = [], g = groups(hand);
    var keys = Object.keys(g).map(Number).sort(function (a, b) { return a - b; });
    function add(cards) {
      var cb = C.analyze(cards, opts);
      if (cb && C.beats(cb, last)) res.push({ cards: cards.slice(), combo: cb });
    }
    keys.forEach(function (r) {
      var k = g[r];
      add([k[0]]);
      if (k.length >= 2) add(k.slice(0, 2));
      if (k.length >= 3) add(k.slice(0, 3));
      if (k.length >= 4) add(k.slice(0, 4));
    });
    if (opts.triple2 !== false) {
      keys.forEach(function (r) {
        if (g[r].length !== 3) return;
        keys.forEach(function (p) {
          if (p !== r && g[p].length >= 2) add(g[r].slice(0, 3).concat(g[p].slice(0, 2)));
        });
      });
    }
    keys.forEach(function (st) {
      for (var len = 5; len <= 12; len++) {
        var seq = [], ok = true;
        for (var k = 0; k < len; k++) { var r = st + k; if (r > 14 || !g[r]) { ok = false; break; } seq.push(g[r][0]); }
        if (!ok) break;
        add(seq);
      }
    });
    keys.forEach(function (st) {
      for (var pairs = 3; pairs <= 10; pairs++) {
        var seq = [], ok = true;
        for (var k = 0; k < pairs; k++) { var r = st + k; if (r > 14 || !g[r] || g[r].length < 2) { ok = false; break; } seq.push(g[r][0], g[r][1]); }
        if (!ok) break;
        add(seq);
      }
    });
    ['♠', '♥', '♣', '♦'].forEach(function (_, s) {
      var bySuit = hand.filter(function (c) { return C.suitOf(c) === s; });
      var rs = [];
      bySuit.forEach(function (c) { var r = C.rankOf(c); if (r <= 14 && rs.indexOf(r) < 0) rs.push(r); });
      rs.sort(function (a, b) { return a - b; });
      rs.forEach(function (st) {
        for (var len = 5; len <= 12; len++) {
          var seq = [], ok = true;
          for (var k = 0; k < len; k++) {
            var r = st + k, c = bySuit.filter(function (x) { return C.rankOf(x) === r; })[0];
            if (!c) { ok = false; break; }
            seq.push(c);
          }
          if (!ok) break;
          add(seq);
        }
      });
    });
    if (g[15] && g[16]) add([g[15][0], g[16][0]]);
    return res;
  };
  // 电脑选牌：越能一次走掉越多张越好，炸弹/王炸留在关键时刻
  C.aiPick = function (cands, level, kit) {
    if (!cands || !cands.length) return null;
    var levelCfg = level === 'hard' ? { topN: 2, jitter: 0.15 } : (level === 'easy' ? { topN: 8, jitter: 0.85 } : { topN: 4, jitter: 0.45 });
    var scored = cands.map(function (c) {
      var cb = c.combo;
      var score = cb.len * 6 + cb.main;
      if (cb.type === 'bomb') score += 26;
      if (cb.type === 'rocket') score += 40;
      if (cb.type === 'flush') score += 20;
      return { c: c, score: score };
    });
    var pick = kit && kit.weightedTop ? kit.weightedTop(scored, levelCfg.topN, levelCfg.jitter) : scored[0];
    return pick && pick.c;
  };
  C.deal = function (n) {
    var d = C.shuffle();
    return { hand: C.sort(d.slice(0, n)), cpu: C.sort(d.slice(n, n * 2)) };
  };
  if (typeof window !== 'undefined') window.OTCardEngine = C;
})();
