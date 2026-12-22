/* =====================================================================
 * OTCardEngine —— OnlyTab 小游戏共享扑克规则引擎 (v1.2.0)
 * 参考 MIT 项目 doudizhu / guandan_lan 与开源掼蛋/双扣规则说明重写为
 * 轻量无依赖版本：支持 1~2 副牌（54 / 108 张）与 2~4 人牌桌。
 * 牌编码：0..53 = 一副牌（rank(2..14)*4 + suit(0..3)，52=小王，53=大王），
 *         54..107 = 第二副牌；rankOf/suitOf 自动取 c%54。
 * ===================================================================== */
(function () {
  'use strict';
  if (window.OTCardEngine) return;
  var C = {};
  var SUITS = ['♠', '♥', '♣', '♦'];
  var RANK_NAME = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '小王', 16: '大王' };
  var TYPE_NAME = { single: '单张', pair: '对子', triple: '三张', triple2: '三带二', straight: '顺子', pairStraight: '连对', bomb: '炸弹', flush: '同花顺', rocket: '王炸' };

  function base(c) { return c % 54; }
  C.rankOf = function (c) { var b = base(c); return b >= 52 ? (b === 52 ? 15 : 16) : Math.floor(b / 4) + 2; };
  C.suitOf = function (c) { var b = base(c); return b >= 52 ? -1 : b % 4; };
  C.rankName = function (r) { return RANK_NAME[r] || String(r); };
  C.label = function (c) { return C.suitOf(c) < 0 ? C.rankName(C.rankOf(c)) : SUITS[C.suitOf(c)] + C.rankName(C.rankOf(c)); };
  C.cardFace = function (c) {
    var rank = C.rankName(C.rankOf(c)), suit = C.suitOf(c) < 0 ? '★' : SUITS[C.suitOf(c)];
    if (base(c) === 52) { rank = '小'; suit = '☆'; }
    if (base(c) === 53) { rank = '大'; suit = '★'; }
    return '<i class="ogP-corner">' + rank + '<em>' + suit + '</em></i>' +
      '<b class="ogP-suit">' + suit + '</b>' +
      '<i class="ogP-corner low">' + rank + '<em>' + suit + '</em></i>';
  };
  C.isRed = function (c) { var b = base(c); return b === 53 || C.suitOf(b) === 1 || C.suitOf(b) === 3; };
  C.deck = function (decks) {
    var n = decks === 2 ? 2 : 1, d = [];
    for (var k = 0; k < n; k++) for (var c = 0; c < 54; c++) d.push(k * 54 + c);
    return d;
  };
  C.shuffle = function (a) {
    var arr = (a || C.deck(1)).slice();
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
    // 王炸：任意 ≥2 张且只含大小王（双副常见 4 张：2 小 2 大）
    if (keys.length === 2 && keys[0] === 15 && keys[1] === 16 && n >= 2) return { type: 'rocket', main: 16, len: n };
    if (n === 2 && ranks[0] === ranks[1]) return { type: 'pair', main: ranks[0], len: 2 };
    if (n === 3 && keys.length === 1) return { type: 'triple', main: ranks[0], len: 3 };
    if (n >= 4 && keys.length === 1) return { type: 'bomb', main: ranks[0], len: n };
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
    if (n >= 6 && n % 2 === 0 && keys.length === n / 2 && keys.every(function (r) { return g[r].length === 2; }) && consecutive(keys) && keys[keys.length - 1] <= 14) {
      return { type: 'pairStraight', main: keys[keys.length - 1], len: n };
    }
    return null;
  };
  // 牌型强度：普通牌型按大小；炸弹按张数；同花顺 > 5 张及以下炸弹；6+ 炸弹更高；王炸最大
  function power(cb) {
    if (!cb) return 0;
    if (cb.type === 'rocket') return 1000;
    if (cb.type === 'flush') return 55;
    if (cb.type === 'bomb') return cb.len >= 6 ? 50 + cb.len * 10 : (cb.len === 5 ? 50 : 40);
    return cb.type === 'triple2' || cb.type === 'triple' ? 2 : (cb.type === 'straight' || cb.type === 'pairStraight' ? 3 : 1);
  }
  C.beats = function (a, b) {
    if (!a) return false;
    if (!b) return true;
    var pa = power(a), pb = power(b);
    if (pa !== pb) return pa > pb;
    if (a.type === 'rocket') return false;
    if (a.type === 'bomb' || a.type === 'flush') return a.type === b.type && a.main > b.main;
    return a.type === b.type && a.len === b.len && a.main > b.main;
  };
  C.comboName = function (a) { return a ? (TYPE_NAME[a.type] || a.type) : '不出'; };
  // 从手牌枚举所有能压过 last 的组合
  C.candidates = function (hand, last, opts) {
    opts = opts || {};
    var res = [], g = groups(hand);
    var keys = Object.keys(g).map(Number).sort(function (a, b) { return a - b; });
    function add(cards, dedupe) {
      var cb = C.analyze(cards, opts);
      if (cb && C.beats(cb, last)) res.push({ cards: cards.slice(), combo: cb });
    }
    keys.forEach(function (r) {
      var k = g[r];
      add([k[0]]);
      if (k.length >= 2) add(k.slice(0, 2));
      if (k.length >= 3) add(k.slice(0, 3));
      for (var len = 4; len <= Math.min(k.length, 8); len++) add(k.slice(0, len));
    });
    if (opts.triple2 !== false) {
      keys.forEach(function (r) {
        if (g[r].length < 3) return;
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
    [0, 1, 2, 3].forEach(function (s) {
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
    // 去重（同牌集合只保留一个）
    var seen = {}, out = [];
    res.forEach(function (x) {
      var key = x.cards.slice().sort(function (a, b) { return a - b; }).join(',');
      if (seen[key]) return; seen[key] = 1; out.push(x);
    });
    return out;
  };
  // 电脑选牌：优先能多走牌的组合，不轻易浪费炸弹 / 王炸
  C.aiPick = function (cands, level, kit) {
    if (!cands || !cands.length) return null;
    var levelCfg = level === 'hard' ? { topN: 2, jitter: 0.12 } : (level === 'easy' ? { topN: 8, jitter: 0.85 } : { topN: 4, jitter: 0.42 });
    var scored = cands.map(function (c) {
      var cb = c.combo, score = cb.len * 10 + cb.main * 0.2;
      if (cb.type === 'bomb') score -= 34;
      if (cb.type === 'flush') score -= 30;
      if (cb.type === 'rocket') score -= 70;
      if (cb.type === 'triple2') score += 4;
      return { c: c, score: score };
    });
    var pick = kit && kit.weightedTop ? kit.weightedTop(scored, levelCfg.topN, levelCfg.jitter) : scored[0];
    return pick && pick.c;
  };
  // 发牌：decks 副牌，均分给 players 家（返回按点数排好序的手牌数组）
  C.dealHands = function (decks, players) {
    var d = C.shuffle(C.deck(decks || 1)), n = players || 2;
    var hands = [];
    for (var p = 0; p < n; p++) hands.push([]);
    for (var i = 0; i < d.length; i++) hands[i % n].push(d[i]);
    return hands.map(C.sort);
  };
  // 兼容旧接口：两人各发 n 张
  C.deal = function (n) {
    var d = C.shuffle();
    return { hand: C.sort(d.slice(0, n)), cpu: C.sort(d.slice(n, n * 2)) };
  };
  if (typeof window !== 'undefined') window.OTCardEngine = C;
})();
