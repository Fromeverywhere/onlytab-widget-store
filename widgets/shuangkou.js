/* 双扣 —— OnlyTab 小游戏组件 v3.0.0 (4人2队 / 两副牌 108 张)
 * 规则：4 人两组（你 + 对家 vs 下家 + 上家），两副牌各 27 张；轮流出牌，
 * 可过牌；其余三家都过则上一手玩家重新领出；先出完手牌的一队获胜。
 * 牌型参考 doudizhu / guandan_lan：单张/对子/三张/三带二(掼蛋)/顺子/连对/炸弹/同花顺/王炸。
 * 规则引擎：core/card-engine.js (v1.2.0)。 */
(function () {
  'use strict';
  var K = window.OTGameKit, C = window.OTCardEngine;
  if (!K || !C) return;

  var TYPE = 'shuangkou';
  var OPTS = { triple2: false, decks: 2 };
  var DECKS = 2, SEATS = 4;
  function lastCombo(s) { return s.last && s.last.length ? C.analyze(s.last, OPTS) : null; }
  function seatName(seat) { return seat === 0 ? '你' : (seat === 1 ? '下家' : (seat === 2 ? '对家' : '上家')); }
  function roleName(seat) { return seat === 0 ? '你' : (seat === 2 ? '队友' : (seat === 1 ? '下家' : '上家')); }
  function finishWin(s, seat, kit, id) {
    var ours = seat % 2 === 0;
    var msg = seat === 0 ? '🎉 你出完了，你队获胜！' : (seat === 2 ? '🎉 队友先出完，你队获胜！' : '💻 对方先出完，你队惜败');
    kit.finish(TYPE, id, s, msg, s.steps, '4人2队 · 难度 ' + s.diff, ours);
  }
  function runAI(s, seat, kit, id) {
    if (s.over) return;
    if (seat === 0) { s.turn = 0; return; }
    var last = lastCombo(s);
    var cands = C.candidates(s.hands[seat], last, OPTS);
    var play = null;
    if (last && (s.lastSeat % 2) === (seat % 2)) play = null; // 不压队友
    else if (cands.length) play = C.aiPick(cands, s.diff, K);
    if (!play) {
      s.passCount++;
      s.mark[seat] = '不要';
      s.animAt = Date.now(); s.animSeat = seat; s.animKind = 'pass';
      if (s.passCount >= 3) { s.last = []; s.lastSeat = -1; s.passCount = 0; s.mark = ['', '', '', '']; s.animAt = 0; }
      runAI(s, (seat + 1) % SEATS, kit, id);
      return;
    }
    s.hands[seat] = s.hands[seat].filter(function (c) { return play.cards.indexOf(c) < 0; });
    s.last = play.cards.slice();
    s.lastSeat = seat;
    s.passCount = 0;
    s.mark[seat] = '出了 ' + C.comboName(play.combo);
    s.animAt = Date.now(); s.animSeat = seat; s.animKind = 'play'; s.animCombo = C.comboName(play.combo);
    if (!s.hands[seat].length) { s.turn = seat; finishWin(s, seat, kit, id); return; }
    runAI(s, (seat + 1) % SEATS, kit, id);
  }
  function seatHTML(s, seat) {
    if (seat === 0) return '';
    var cnt = s.hands[seat].length;
    var backs = '';
    var bn = Math.min(cnt, 10);
    for (var i = 0; i < bn; i++) backs += '<span class="ogP-back mini"></span>';
    var cls = 'ogP-seat seat-' + seat + (seat === 2 ? ' ally' : '') + (s.turn === seat && !s.over ? ' turn' : '');
    var animCls = '';
    if (K.animOn && K.animOn(s, 1100) && s.animSeat === seat) animCls = s.animKind === 'pass' ? ' anim-pass' : ' anim-mark';
    return '<div class="' + cls + '">' +
      '<div class="ogP-seat-hd"><b>' + roleName(seat) + '</b><span>' + cnt + ' 张</span></div>' +
      '<div class="ogP-backs">' + backs + '</div>' +
      '<div class="ogP-mark' + animCls + '">' + K.esc(s.mark[seat] || '') + '</div></div>';
  }
  K.register(TYPE, {
    name: '双扣', icon: '🃏', span: 6, rowSpan: 5, maxScale: 1.25,
    diffs: [{ v: 'easy', n: '简单', desc: '电脑出牌更随意，偶尔漏跟' }, { v: 'normal', n: '普通', desc: '电脑会评估牌型大小' }, { v: 'hard', n: '困难', desc: '电脑尽量走长牌型、留炸弹' }],
    defaultDiff: 'normal', diffDesc: '切换难度会重新发牌。',
    scoreLabel: function (n) { return n + ' 轮'; }, lowerBetter: true,
    create: function (id, diff) {
      var hands = C.dealHands(DECKS, SEATS);
      return { hands: hands, turn: 0, last: [], lastSeat: -1, passCount: 0, sel: [], hint: -1, tip: '', mark: ['', '', '', ''], steps: 0, over: false, result: '', recorded: false, diff: diff };
    },
    view: function (id, s) {
      var lc = lastCombo(s);
      var playAnim = !!(K.animOn && K.animOn(s, 1100) && s.animKind === 'play');
      var playCards = s.last.length ? s.last.map(function (c) {
        return '<span class="ogP-card mini ' + (C.isRed(c) ? 'red' : 'black') + '">' + C.cardFace(c) + '</span>';
      }).join('') : '<span class="ogP-empty">等待出牌</span>';
      var who = s.lastSeat >= 0 ? (seatName(s.lastSeat) + ' 出') : '台面';
      var status = s.over ? K.esc(s.result) : (s.turn === 0 ? '轮到你出牌' : seatName(s.turn) + ' 思考中…');
      var h = '<div class="ogP"><div class="ogG-tip">4人牌桌 · 2 队（你 + 对家）· ' + status + ' · ' + s.steps + ' 轮</div>';
      h += '<div class="ogP-table">' +
        seatHTML(s, 2) +
        '<div class="ogP-mid">' + seatHTML(s, 3) +
          '<div class="ogP-play"><span class="ogP-play-label' + (playAnim ? ' anim-in' : '') + '">' + K.esc(who) + (lc ? ' · ' + K.esc(C.comboName(lc)) : '') + '</span>' +
          '<div class="ogP-play-cards' + (playAnim ? ' anim-in' : '') + '">' + playCards + '</div></div>' +
          seatHTML(s, 1) + '</div>' +
        '<div class="ogP-seat seat-0' + (s.turn === 0 && !s.over ? ' turn' : '') + '"><div class="ogP-seat-hd"><b>你</b><span>' + s.hands[0].length + ' 张</span></div></div>' +
        '</div>';
      if (!s.over) {
        h += '<div class="ogP-hand">' + s.hands[0].map(function (c) {
          var on = s.sel.indexOf(c) > -1;
          return '<button type="button" class="ogP-card ' + (C.isRed(c) ? 'red' : 'black') + (on ? ' on' : '') + '" data-oga="card" data-oga-val="' + c + '">' + C.cardFace(c) + '</button>';
        }).join('') + '</div>';
        h += '<div class="ogP-tip">' + K.esc(s.tip || '点选牌后出牌；跟牌必须压过台面，或点「不要」') + '</div>';
        h += '<div class="ogP-acts"><button type="button" data-oga="hint">💡 提示</button>' +
          '<button type="button" data-oga="pass">不要</button><button type="button" data-oga="play">出牌</button></div>';
      }
      if (s.over) h += '<div class="og2048-over">' + K.esc(s.result) + '</div>';
      return h + '</div>';
    },
    act: function (id, act, val, kit) {
      var s = kit.load(TYPE, id, null); if (!s || s.over) return;
      var c = parseInt(val, 10);
      if (act === 'card' && !isNaN(c)) {
        var at = s.sel.indexOf(c);
        if (at > -1) s.sel.splice(at, 1); else s.sel.push(c);
        s.tip = '';
        kit.save(TYPE, id, s); return;
      }
      if (act === 'hint') {
        var cs = C.candidates(s.hands[0], lastCombo(s), OPTS);
        if (!cs.length) { s.tip = '没有能压过的牌，点「不要」'; kit.save(TYPE, id, s); return; }
        s.hint = (s.hint + 1) % cs.length;
        s.sel = cs[s.hint].cards.slice();
        s.tip = '提示：' + C.comboName(cs[s.hint].combo);
        kit.save(TYPE, id, s); return;
      }
      if (act === 'pass') {
        if (!s.last.length || s.lastSeat === 0) { s.tip = '你是本轮先手，不能不要'; kit.save(TYPE, id, s); return; }
        s.mark[0] = '不要'; s.passCount++;
        s.animAt = Date.now(); s.animSeat = 0; s.animKind = 'pass';
        if (s.passCount >= 3) { s.last = []; s.lastSeat = -1; s.passCount = 0; s.mark = ['', '', '', '']; s.animAt = 0; }
        s.sel = []; s.tip = '你不要';
        runAI(s, 1, kit, id);
        if (!s.over) kit.save(TYPE, id, s);
        return;
      }
      if (act !== 'play') return;
      var chosen = s.hands[0].filter(function (x) { return s.sel.indexOf(x) > -1; });
      var cb = C.analyze(chosen, OPTS);
      if (!cb) { s.tip = '所选牌型不合法（可点「提示」）'; kit.save(TYPE, id, s); return; }
      if (!C.beats(cb, lastCombo(s))) { s.tip = '压不过台面的' + C.comboName(lastCombo(s)); kit.save(TYPE, id, s); return; }
      s.hands[0] = s.hands[0].filter(function (x) { return s.sel.indexOf(x) < 0; });
      s.last = chosen; s.lastSeat = 0; s.passCount = 0; s.steps++; s.sel = []; s.hint = -1;
      s.mark = ['出了 ' + C.comboName(cb), '', '', ''];
      s.animAt = Date.now(); s.animSeat = 0; s.animKind = 'play'; s.animCombo = C.comboName(cb);
      s.tip = '你出了' + C.comboName(cb);
      if (!s.hands[0].length) { s.turn = 0; finishWin(s, 0, kit, id); return; }
      runAI(s, 1, kit, id);
      if (!s.over) kit.save(TYPE, id, s);
    }
  });
})();
