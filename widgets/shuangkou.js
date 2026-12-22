/* 双扣 —— OnlyTab 小游戏组件 (v2.0.0)
 * 规则参考 MIT 项目 guandan_lan / doudizhu 的牌型识别，使用共享 core/card-engine.js。
 * 这是一副牌的简化双扣：可点选多张牌，出牌 / 不要 / 提示，支持难度、历史与最高分。
 * 牌型：单张 / 对子 / 三张 / 三带二 / 顺子 / 连对 / 炸弹 / 同花顺 / 王炸。
 */
(function () {
  'use strict';
  var K = window.OTGameKit, C = window.OTCardEngine;
  if (!K || !C) return;
  var TYPE = 'shuangkou';
  var OPTS = { triple2: false, flush: true };
  function sizeOf(diff) { return diff === 'easy' ? 13 : (diff === 'hard' ? 20 : 17); }
  function lastCombo(s) { return s.last && s.last.length ? C.analyze(s.last, OPTS) : null; }
  function canPlay(s) { return C.candidates(s.hand, lastCombo(s), OPTS); }
  function aiPlay(s) {
    var cands = C.candidates(s.cpu, lastCombo(s), OPTS);
    if (!cands.length) {
      s.last = []; s.lastWho = 'cpu'; s.pass = true; s.turn = 'me';
      return;
    }
    var pick = C.aiPick(cands, s.diff, K);
    if (!pick) return;
    s.cpu = s.cpu.filter(function (c) { return pick.cards.indexOf(c) < 0; });
    s.last = pick.cards.slice(); s.lastWho = 'cpu'; s.pass = false; s.turn = 'me';
  }
  K.register(TYPE, {
    name: '双扣', icon: '🃏', span: 6, rowSpan: 5, maxScale: 1.25,
    diffs: [{ v: 'easy', n: '简单', desc: '手牌 13 张，电脑出牌更随意' }, { v: 'normal', n: '普通', desc: '手牌 17 张，电脑会评估牌型' }, { v: 'hard', n: '困难', desc: '手牌 20 张，电脑优先走大牌型' }],
    defaultDiff: 'normal', diffDesc: '切换难度会重新发牌。',
    scoreLabel: function (n) { return n + ' 轮'; }, lowerBetter: true,
    create: function (id, diff) {
      var d = C.deal(sizeOf(diff));
      return { hand: d.hand, cpu: d.cpu, last: [], lastWho: '', turn: 'me', steps: 0, over: false, result: '', recorded: false, sel: [], hint: [], pass: false };
    },
    view: function (id, s) {
      var lc = lastCombo(s);
      var backs = '';
      for (var bi = 0; bi < Math.min(s.cpu.length, 12); bi++) backs += '<span class="ogP-back"></span>';
      var playCards = s.last.length ? s.last.map(function (c) {
        return '<span class="ogP-card mini ' + (C.isRed(c) ? 'red' : 'black') + '">' + C.cardFace(c) + '</span>';
      }).join('') : '<span class="ogP-empty">等待出牌</span>';
      var who = s.lastWho === 'me' ? '你出' : (s.lastWho === 'cpu' ? '电脑出' : '台面');
      var h = '<div class="ogP"><div class="ogG-tip">你 vs 电脑 · ' + (s.over ? K.esc(s.result) : (s.turn === 'me' ? '轮到你出牌' : '电脑思考中…')) + ' · ' + s.steps + ' 轮</div>';
      h += '<div class="ogP-table">' +
        '<div class="ogP-oppo"><span>电脑 · ' + s.cpu.length + ' 张</span><div class="ogP-backs">' + backs + '</div></div>' +
        '<div class="ogP-play"><span class="ogP-play-label">' + who + (s.pass ? ' · 不要' : (lc ? ' · ' + K.esc(C.comboName(lc)) : '')) + '</span>' +
        '<div class="ogP-play-cards">' + playCards + '</div></div></div>';
      if (!s.over) {
        h += '<div class="ogP-hand">' + s.hand.map(function (c) {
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
        var cs = canPlay(s);
        if (!cs.length) { s.tip = '没有能压过的牌，点「不要」'; kit.save(TYPE, id, s); return; }
        s.hint = (s.hint + 1) % cs.length;
        s.sel = cs[s.hint].cards.slice();
        s.tip = '提示：' + C.comboName(cs[s.hint].combo);
        kit.save(TYPE, id, s); return;
      }
      if (act === 'pass') {
        if (s.lastWho === 'me' || !s.last.length) { s.tip = '你是本轮先手，不能不要'; kit.save(TYPE, id, s); return; }
        s.last = []; s.lastWho = 'cpu'; s.sel = []; s.tip = '你不要，电脑继续出牌';
        aiPlay(s);
        kit.save(TYPE, id, s); return;
      }
      if (act !== 'play') return;
      var chosen = s.hand.filter(function (x) { return s.sel.indexOf(x) > -1; });
      var cb = C.analyze(chosen, OPTS);
      if (!cb) { s.tip = '所选牌型不合法（可点「提示」）'; kit.save(TYPE, id, s); return; }
      if (!C.beats(cb, lastCombo(s))) { s.tip = '压不过台面的' + C.comboName(lastCombo(s)); kit.save(TYPE, id, s); return; }
      s.hand = s.hand.filter(function (x) { return s.sel.indexOf(x) < 0; });
      s.last = chosen; s.lastWho = 'me'; s.steps++; s.sel = []; s.hint = -1; s.tip = '你出了' + C.comboName(cb);
      if (!s.hand.length) { kit.finish(TYPE, id, s, '🎉 你赢了！', s.steps, '难度 ' + s.diff, true); return; }
      aiPlay(s);
      if (!s.cpu.length) { kit.finish(TYPE, id, s, '💻 电脑赢了', s.steps, '难度 ' + s.diff, false); return; }
      kit.save(TYPE, id, s);
    }
  });
})();
