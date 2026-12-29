/* =====================================================================
 * OTGameKit —— OnlyTab 小游戏共享运行库 (v2.3.0)
 * 由「OnlyTab 小组件商城」提供。所有小游戏组件共用本库：
 *   - localStorage 按用户 + 游戏类型缓存对局（关网页再开继续）
 *   - 难度 / 历史记录 / 最高分：原生可点击弹窗（不再把 HTML 当文本显示）
 *   - 事件委托 + 局部重绘 + 面板自适应缩放（无需改动 OnlyTab 主程序）
 *   - 合理随机的人机决策工具（不固定套路、不写死棋谱）
 * 加载顺序：本库必须在各游戏组件之前执行（商城安装时自动处理）。
 * ===================================================================== */
(function () {
  'use strict';
  if (window.OTGameKit && window.OTGameKit.version === '2.3.0') return;
  var K = { version: '2.4.0' };
  var PFX = 'otgame_v1_';
  var REG = {};
  var BOUND = false;

  // v2.3.0：小游戏统一动效（落子 / 吃子 / 跳子 / 出牌 / 2048 滑动合并 / 键盘模式开关）
  function injectAnimCss() {
    try {
      if (!document.head || document.getElementById('otGameAnimCss')) return;
      var ast = document.createElement('style');
      ast.id = 'otGameAnimCss';
      ast.textContent = [
        '@keyframes ogLand{0%{transform:scale(1.5) translateY(-14%);filter:brightness(1.6)}60%{transform:scale(.92)}100%{transform:scale(1)}}',
        '@keyframes ogHop{0%{transform:translateY(-30%) scale(1.22)}55%{transform:translateY(-8%) scale(1.06)}100%{transform:translateY(0) scale(1)}}',
        '@keyframes ogDropIn{0%{transform:translateY(-64%) scale(1.35);opacity:.25}65%{transform:translateY(6%) scale(.94);opacity:1}100%{transform:none;opacity:1}}',
        '@keyframes ogRingOut{0%{box-shadow:inset 0 0 0 3px rgba(251,191,36,.95),inset 0 0 16px rgba(251,191,36,.55)}100%{box-shadow:inset 0 0 0 0 rgba(251,191,36,0)}}',
        '@keyframes ogCapBurst{0%{opacity:0;transform:translate(-50%,-50%) scale(.35)}25%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(2.1)}}',
        '@keyframes ogWinPulse{0%{box-shadow:0 0 0 2px #f59e0b,0 0 8px rgba(245,158,11,.8)}100%{box-shadow:0 0 0 3px #ef4444,0 0 18px rgba(239,68,68,.95)}}',
        '@keyframes ogTileIn{0%{transform:scale(.35);opacity:0}70%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}',
        '@keyframes ogTileMerge{0%{transform:scale(1)}45%{transform:scale(1.22);filter:brightness(1.18)}100%{transform:scale(1)}}',
        '@keyframes ogSlideL{0%{transform:translateX(26px);opacity:.45}100%{transform:none;opacity:1}}',
        '@keyframes ogSlideR{0%{transform:translateX(-26px);opacity:.45}100%{transform:none;opacity:1}}',
        '@keyframes ogSlideU{0%{transform:translateY(26px);opacity:.45}100%{transform:none;opacity:1}}',
        '@keyframes ogSlideD{0%{transform:translateY(-26px);opacity:.45}100%{transform:none;opacity:1}}',
        '@keyframes ogCardPlay{0%{transform:translateY(34px) scale(.7) rotate(-8deg);opacity:0}60%{transform:translateY(-5px) scale(1.06) rotate(2deg);opacity:1}100%{transform:none;opacity:1}}',
        '@keyframes ogLabelPop{0%{transform:scale(.7);opacity:0}55%{transform:scale(1.15);opacity:1}100%{transform:none;opacity:1}}',
        /* v1.3.26：选中牌只弹金框，不覆盖 transform（否则会吃掉向上突出的位移） */
        '@keyframes ogCardSel{0%{box-shadow:0 0 0 0 rgba(251,191,36,.2)}60%{box-shadow:0 0 0 4px rgba(251,191,36,.95)}100%{box-shadow:0 0 0 2px #fbbf24,0 7px 14px rgba(0,0,0,.45)}}',
        '@keyframes ogGainFloat{0%{opacity:0;transform:translateY(6px) scale(.7)}25%{opacity:1;transform:translateY(-4px) scale(1.12)}100%{opacity:0;transform:translateY(-22px) scale(.95)}}',
        '@keyframes ogKbdPulse{0%,100%{box-shadow:0 0 0 0 rgba(96,165,250,.0)}50%{box-shadow:0 0 0 4px rgba(96,165,250,.35)}}',
        /* 棋类：落子 / 吃子 / 跳子 / 来源格脉动 */
        '.ogCh-cell.anim-land span,.ogX-cell.anim-land span,.ogIC-cell.anim-land .ogIC-pc,.ogC-cell.anim-land .ogC-piece{animation:ogLand .4s cubic-bezier(.2,1.2,.4,1)}',
        '.ogIC-cell.anim-land.jump .ogIC-pc,.ogC-cell.anim-land.jump .ogC-piece{animation:ogHop .5s cubic-bezier(.25,.9,.35,1)}',
        '.ogG-cell.anim-drop .ogG-piece{animation:ogDropIn .42s cubic-bezier(.2,1.1,.35,1)}',
        '.ogG-cell.win .ogG-piece{animation:ogWinPulse .7s ease-in-out infinite alternate;z-index:3}',
        '.ogCh-cell.anim-from,.ogX-cell.anim-from,.ogIC-cell.anim-from,.ogC-cell.anim-from{animation:ogRingOut .72s ease-out}',
        '.ogCh-cell.anim-cap::before,.ogX-cell.anim-cap::before,.ogIC-cell.anim-cap::before,.ogC-cell.anim-cap::before{content:"";position:absolute;left:50%;top:50%;width:82%;aspect-ratio:1;border-radius:50%;border:3px solid #ef4444;box-shadow:0 0 12px rgba(239,68,68,.85);pointer-events:none;z-index:3;animation:ogCapBurst .55s ease-out forwards}',
        '.ogIC-cell.anim-via::before,.ogC-cell.anim-via::before{content:"";position:absolute;left:50%;top:50%;width:56%;aspect-ratio:1;border-radius:50%;border:2px dashed #fbbf24;pointer-events:none;z-index:1;animation:ogCapBurst .6s ease-out forwards}',
        /* 吃子落点提示：红色靶环，与普通移动蓝点区分 */
        '.ogCh-cell.dest.cap::after{width:78%;height:78%;background:transparent;border:3px solid #dc2626;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.55),0 0 8px rgba(220,38,38,.6)!important;box-sizing:border-box}',
        '.ogX-cell.dest.cap::after{width:80%;height:80%;background:transparent;border:3px solid #dc2626;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.6),0 0 8px rgba(220,38,38,.55)}',
        /* 2048：滑动合并、得分浮字、键盘模式开关 */
        '.og2048-top{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;}',
        '.og2048-kbd{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;opacity:.85;cursor:pointer;user-select:none;white-space:nowrap;}',
        '.og2048-kbd input{position:absolute;opacity:0;width:0;height:0;pointer-events:none;}',
        '.og2048-switch{position:relative;display:inline-block;width:30px;height:16px;border-radius:999px;background:rgba(127,158,199,.4);transition:background .18s;flex:0 0 auto;}',
        '.og2048-switch::after{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .18s;}',
        '.og2048-kbd input:checked+.og2048-switch{background:#2563eb;}',
        '.og2048-kbd input:checked+.og2048-switch::after{transform:translateX(14px);}',
        '.og2048.kbd-on .og2048-kbd{opacity:1;color:#2563eb;font-weight:700;}',
        'body.panel-light .og2048.kbd-on .og2048-kbd{color:#1d4ed8;}',
        '.og2048-cell.d-0{animation:ogTileIn .26s cubic-bezier(.2,.9,.3,1);}',
        '.og2048-cell.d-left{animation-name:ogSlideL;animation-duration:.24s;animation-timing-function:cubic-bezier(.2,.9,.3,1);}',
        '.og2048-cell.d-right{animation-name:ogSlideR;animation-duration:.24s;animation-timing-function:cubic-bezier(.2,.9,.3,1);}',
        '.og2048-cell.d-up{animation-name:ogSlideU;animation-duration:.24s;animation-timing-function:cubic-bezier(.2,.9,.3,1);}',
        '.og2048-cell.d-down{animation-name:ogSlideD;animation-duration:.24s;animation-timing-function:cubic-bezier(.2,.9,.3,1);}',
        '.og2048-cell.tile-merge{animation:ogTileMerge .34s cubic-bezier(.2,1.2,.4,1);z-index:1;}',
        '.og2048-grid{position:relative;}',
        '.og2048-gain{position:absolute;right:6px;top:22px;font-size:13px;font-weight:800;color:#fbbf24;text-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:none;animation:ogGainFloat .8s ease-out forwards;}',
        /* 牌类：出牌 / 不要 / 桌标弹入 */
        '.ogP-play-cards.anim-in .ogP-card{animation:ogCardPlay .42s cubic-bezier(.2,1.2,.4,1) both;}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(2){animation-delay:.045s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(3){animation-delay:.09s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(4){animation-delay:.135s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(5){animation-delay:.18s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(6){animation-delay:.225s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(7){animation-delay:.27s}',
        '.ogP-play-cards.anim-in .ogP-card:nth-child(n+8){animation-delay:.315s}',
        '.ogP-play-label.anim-in{animation:ogLabelPop .42s ease both;color:#fbbf24;opacity:1;font-weight:700;}',
        '.ogP-mark.anim-mark{animation:ogLabelPop .4s ease both;color:#fde68a;}',
        '.ogP-mark.anim-pass{animation:ogLabelPop .4s ease both;color:#93c5fd;}',
        '.ogP-card.on{animation:ogCardSel .18s ease both;}'
      ].join('\n');
      document.head.appendChild(ast);
    } catch (e) {}
  }
  injectAnimCss();
  if (!document.head) { try { document.addEventListener('DOMContentLoaded', injectAnimCss); } catch (e) {} }
  // 最近一次操作是否仍在动效窗口内
  K.animOn = function (s, ms) {
    var t = s && (s.animAt || (s.anim && s.anim.at));
    return !!(t && (Date.now() - t) < (ms || 1000));
  };

  // ---------- 通用工具 ----------
  K.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  K.rnd = function (n) { return Math.floor(Math.random() * n); };
  K.pick = function (arr) { return arr.length ? arr[K.rnd(arr.length)] : null; };
  K.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = K.rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  K.now = function () {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };
  // 从候选中按 score 排序，取前 topN 再按权重随机（topN=1 即最优）。
  K.weightedTop = function (cands, topN, jitter) {
    if (!cands || !cands.length) return null;
    var arr = cands.slice().sort(function (a, b) { return b.score - a.score; });
    if (topN == null) topN = 3;
    if (jitter == null) jitter = 0.35;
    var pool = arr.slice(0, Math.max(1, Math.min(topN, arr.length)));
    var best = pool[0].score, worst = pool[pool.length - 1].score;
    var span = Math.max(1, best - worst);
    var weights = pool.map(function (c) {
      var rel = (c.score - worst) / span;
      return Math.max(0.02, (1 - jitter) + jitter * rel);
    });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = Math.random() * total, acc = 0;
    for (var i = 0; i < pool.length; i++) { acc += weights[i]; if (r <= acc) return pool[i]; }
    return pool[pool.length - 1];
  };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  K.el = el;

  // ---------- 存储：同一用户 + 游戏类型共用一档 ----------
  function scope() {
    try { return String(window.SCOPE_TAG || 'guest'); } catch (e) { return 'guest'; }
  }
  function key(type, id, suffix) { return PFX + scope() + '_' + type + (suffix ? '_' + suffix : ''); }
  K.load = function (type, id, def) {
    try { var s = localStorage.getItem(key(type, id)); return s ? JSON.parse(s) : def; } catch (e) { return def; }
  };
  K.save = function (type, id, val) {
    try { localStorage.setItem(key(type, id), JSON.stringify(val)); } catch (e) {}
  };
  K.getDiff = function (type, id, def) {
    try { return localStorage.getItem(key(type, id, 'diff')) || def; } catch (e) { return def; }
  };
  K.setDiff = function (type, id, d) { try { localStorage.setItem(key(type, id, 'diff'), d); } catch (e) {} };
  K._hist = function (type, id) {
    try { var s = localStorage.getItem(key(type, id, 'hist')); return s ? JSON.parse(s) : []; } catch (e) { return []; }
  };
  K.best = function (type, id) {
    try { var v = localStorage.getItem(key(type, id, 'best')); return v == null || v === 'null' ? null : JSON.parse(v); } catch (e) { return null; }
  };
  // rec = {score, result, detail, diff, win}
  K.record = function (type, id, rec, opts) {
    opts = opts || {};
    if (typeof opts === 'boolean') opts = { higherBetter: opts };
    rec = rec || {};
    rec.t = K.now();
    rec.score = Number(rec.score) || 0;
    rec.win = !!rec.win;
    var h = K._hist(type, id);
    h.unshift(rec);
    if (h.length > 40) h.length = 40;
    try { localStorage.setItem(key(type, id, 'hist'), JSON.stringify(h)); } catch (e) {}
    var b = K.best(type, id);
    var better = false;
    if (rec.win) {
      if (!b || !b.win) better = true;
      else {
        var lower = !!opts.lowerBetter;
        better = lower ? rec.score < b.score : rec.score > b.score;
      }
    }
    if (better) { try { localStorage.setItem(key(type, id, 'best'), JSON.stringify(rec)); } catch (e) {} }
    return b;
  };
  K.clearHistory = function (type, id) {
    try { localStorage.removeItem(key(type, id, 'hist')); localStorage.removeItem(key(type, id, 'best')); } catch (e) {}
  };
  K.scoreOf = function (type, r) {
    var im = REG[type];
    if (!r) return '—';
    return im && im.scoreLabel ? im.scoreLabel(r.score) : String(r.score);
  };
  // 一局结束：统一写结果 + 记录
  K.finish = function (type, id, s, result, score, detail, win) {
    if (!s || s.over) return;
    s.over = true;
    s.result = result;
    s.recorded = true;
    K.record(type, id, { score: score, result: result, detail: detail || '', diff: s.diff, win: !!win },
      { lowerBetter: !!(REG[type] && REG[type].lowerBetter) });
    K.save(type, id, s);
  };
  // 中途「新局」：未结束且下了若干步，记一条「放弃」，避免历史丢失
  K.abandon = function (type, id, s) {
    if (!s || s.over || s.recorded) return;
    var progress = Number(s.score) || Number(s.steps) || Number(s.moves) || 0;
    if (!progress) return;
    K.record(type, id, { score: progress, result: '放弃', detail: '', diff: s.diff, win: false },
      { lowerBetter: !!(REG[type] && REG[type].lowerBetter) });
    s.recorded = true;
  };

  // ---------- 注册与对外渲染 ----------
  K.register = function (type, impl) {
    impl.type = type;
    if (!impl.diffs) impl.diffs = [{ v: 'normal', n: '普通' }];
    if (!impl.defaultDiff) impl.defaultDiff = impl.diffs[0].v;
    REG[type] = impl;
    window.OnlyTabWidgets = window.OnlyTabWidgets || [];
    window.OnlyTabWidgets.push({
      type: type,
      name: impl.name || type,
      category: 'games',
      defaults: { span: impl.span || 5, rowSpan: impl.rowSpan || 5, style: {} },
      fields: [],
      render: function (w) {
        return '<div class="otgame otgame-' + type + '" data-og="' + type + '" data-ogid="' + K.esc(w.id) + '">' +
          K.chrome(type, w.id) +
          '<div class="og-stage"><div class="og-box"><div class="og-fit">' + K.stage(type, w.id) + '</div></div></div></div>';
      },
      onTap: function () {}
    });
  };
  K.impl = function (type) { return REG[type]; };

  K.chrome = function (type, id) {
    var im = REG[type]; if (!im) return '';
    var diff = K.getDiff(type, id, im.defaultDiff);
    var dn = im.diffs[0].n;
    (im.diffs || []).forEach(function (d) { if (d.v === diff) dn = d.n; });
    var b = K.best(type, id);
    var bh = b && b.win ? K.scoreOf(type, b) : '—';
    return '<div class="og-bar">' +
      '<span class="og-title">' + (im.icon || '🎮') + ' ' + K.esc(im.name || type) + '</span>' +
      '<span class="og-meta">难度 ' + K.esc(dn) + ' · 最高 ' + K.esc(bh) + '</span>' +
      '<span class="og-acts">' +
      '<button type="button" data-oga="new" title="新游戏">↻ 新局</button>' +
      (im.undoable ? '<button type="button" data-oga="undo" title="悔一步">↶ 悔棋</button>' : '') +
      '<button type="button" data-oga="diff" title="切换难度">⚙ 难度</button>' +
      '<button type="button" data-oga="hist" title="历史记录">📜 记录</button>' +
      '</span></div>';
  };
  K.stage = function (type, id) {
    var im = REG[type]; if (!im) return '';
    var diff = K.getDiff(type, id, im.defaultDiff);
    var s = K.load(type, id, null);
    if (!s || s.diff !== diff) { s = im.create(id, diff); s.diff = diff; K.save(type, id, s); }
    try { return im.view(id, s); }
    catch (e) { return '<div class="og-err">渲染出错：' + K.esc(e && e.message || e) + '</div>'; }
  };
  // 重绘单个面板：保留滚动位置，并在同一帧内同步完成 scale 计算，避免「先原始尺寸闪一帧再缩放」造成棋盘跳动
  function paintRoot(root, type, id) {
    var oldStage = root.querySelector('.og-stage');
    var sl = oldStage ? oldStage.scrollLeft : 0, st = oldStage ? oldStage.scrollTop : 0;
    root.innerHTML = K.chrome(type, id) +
      '<div class="og-stage"><div class="og-box"><div class="og-fit">' + K.stage(type, id) + '</div></div></div>';
    var ns = root.querySelector('.og-stage');
    if (ns) {
      ns.scrollLeft = sl; ns.scrollTop = st;
      fitStage(ns);
    }
  }
  K.repaint = function (type, id) {
    var roots = document.querySelectorAll('.otgame[data-og="' + type + '"][data-ogid="' + id + '"]');
    for (var i = 0; i < roots.length; i++) paintRoot(roots[i], type, id);
    scheduleFit();
  };
  K.repaintAll = function (type) {
    var roots = document.querySelectorAll('.otgame[data-og="' + type + '"]');
    for (var i = 0; i < roots.length; i++) paintRoot(roots[i], type, roots[i].getAttribute('data-ogid'));
    scheduleFit();
  };

  // ---------- 自适应缩放 ----------
  var fitRaf = 0, fitRO = null, fitObserved = null, fitBound = false;
  function fitStage(stage) {
    if (!stage || !stage.isConnected) return;
    var box = stage.querySelector('.og-box');
    var fit = box && box.querySelector('.og-fit');
    if (!box || !fit) return;
    var natW = fit.offsetWidth, natH = fit.offsetHeight;
    if (!natW || !natH) return;
    var availW = stage.clientWidth, availH = stage.clientHeight;
    if (!availW || !availH) return;
    var root = stage.parentNode;
    var im = REG[root && root.getAttribute ? root.getAttribute('data-og') : ''] || {};
    var minS = im.minScale || 0.58, maxS = im.maxScale || 1.3;
    var s = Math.min(availW / natW, availH / natH);
    if (s > maxS) s = maxS;
    if (s < minS) s = minS;
    s = Math.floor(s * 1000) / 1000;
    var tf = 'scale(' + s + ')', bw = Math.ceil(natW * s) + 'px', bh = Math.ceil(natH * s) + 'px';
    var fits = Math.ceil(natW * s) <= availW + 1 && Math.ceil(natH * s) <= availH + 1;
    var mg = fits ? 'auto' : '0px';
    if (fit.style.transform !== tf) fit.style.transform = tf;
    if (box.style.width !== bw) box.style.width = bw;
    if (box.style.height !== bh) box.style.height = bh;
    if (box.style.margin !== mg) box.style.margin = mg;
    if (stage.getAttribute('data-ogscale') !== String(s)) stage.setAttribute('data-ogscale', String(s));
  }
  K.fitStage = fitStage;
  function fitAll() {
    var stages = document.querySelectorAll('.otgame .og-stage');
    for (var i = 0; i < stages.length; i++) {
      var st = stages[i];
      if (fitRO && fitObserved && !fitObserved.has(st)) {
        try { fitObserved.add(st); fitRO.observe(st); } catch (e) {}
      }
      fitStage(st);
    }
  }
  K.fitAll = fitAll;
  function scheduleFit() {
    if (fitRaf) return;
    fitRaf = window.requestAnimationFrame ? window.requestAnimationFrame(function () { fitRaf = 0; fitAll(); }) :
      setTimeout(function () { fitRaf = 0; fitAll(); }, 30);
  }
  K.scheduleFit = scheduleFit;
  function bindFit() {
    if (fitBound) return; fitBound = true;
    if (window.ResizeObserver) {
      fitObserved = new WeakSet();
      fitRO = new ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) fitStage(entries[i].target);
      });
    }
    if (window.MutationObserver && document.body) {
      try {
        new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            var added = muts[i].addedNodes;
            for (var j = 0; j < added.length; j++) {
              var n = added[j];
              if (n && n.nodeType === 1 && ((n.classList && n.classList.contains('og-stage')) || (n.querySelector && n.querySelector('.og-stage')))) {
                scheduleFit(); return;
              }
            }
          }
        }).observe(document.body, { childList: true, subtree: true });
      } catch (e) {}
    }
    window.addEventListener('resize', scheduleFit, false);
    scheduleFit();
  }
  K.bindFit = bindFit;

  // ---------- 真·弹窗：DOM 构造，难度/历史按钮可点击 ----------
  var CSS_ID = 'otGameDialogCss';
  function injectCss() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement('style');
    st.id = CSS_ID;
    st.textContent = [
      '.og-dlg-mask{position:fixed;inset:0;z-index:2147483000;background:rgba(5,10,22,.62);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;}',
      '.og-dlg{width:min(520px,100%);max-height:min(80vh,640px);overflow:auto;background:#18253c;color:#eaf1ff;border:1px solid rgba(255,255,255,.15);border-radius:18px;box-shadow:0 26px 80px rgba(0,0,0,.55);padding:20px 22px 16px;font-family:inherit;}',
      'body.panel-light .og-dlg{background:#fff;color:#1e293b;border-color:rgba(15,23,42,.12);box-shadow:0 26px 80px rgba(15,23,42,.24);}',
      '.og-dlg-hd{font-size:16px;font-weight:800;margin-bottom:12px;display:flex;align-items:center;gap:8px;}',
      '.og-dlg-bd{font-size:13px;line-height:1.6;max-height:56vh;overflow:auto;}',
      '.og-dlg-ft{display:flex;justify-content:flex-end;gap:10px;margin-top:16px;}',
      '.og-dlg button{font-family:inherit;font-size:13px;cursor:pointer;border-radius:10px;padding:8px 14px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:inherit;}',
      'body.panel-light .og-dlg button{border-color:#cbd5e1;background:#f8fafc;}',
      '.og-dlg button:hover{filter:brightness(1.2);}',
      '.og-dlg-choices{display:flex;flex-wrap:wrap;gap:8px;}',
      '.og-dlg-choice.on{border-color:#60a5fa;background:#2563eb;color:#fff;}',
      '.og-dlg-note{color:rgba(234,241,255,.9);margin-top:12px;font-size:12px;}',
      'body.panel-light .og-dlg-note{color:#475569;}',
      '.og-dlg-best{padding:10px 12px;border-radius:10px;background:rgba(96,165,250,.12);margin-bottom:12px;}',
      '.og-dlg-row{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.09);}',
      'body.panel-light .og-dlg-row{border-bottom-color:rgba(15,23,42,.08);}',
      '.og-dlg-row b{color:#7dd3fc;}',
      'body.panel-light .og-dlg-row b{color:#2563eb;}',
      '.og-dlg-row small{color:rgba(234,241,255,.82);white-space:nowrap;}',
      'body.panel-light .og-dlg-row small{color:#64748b;}',
      '.og-dlg-empty{color:rgba(234,241,255,.86);padding:14px 0;}',
      'body.panel-light .og-dlg-empty{color:#475569;}',
      '.og-dlg-clear{margin-right:auto;border-color:rgba(239,68,68,.5)!important;color:#fca5a5!important;}',
      'body.panel-light .og-dlg-clear{color:#dc2626!important;border-color:rgba(220,38,38,.45)!important;}',
      'body.panel-light .og-dlg .og-dlg-choice.on{background:#2563eb!important;color:#fff!important;border-color:#2563eb!important;}'    ].join('\n');
    document.head.appendChild(st);
  }
  function dialog(title, build) {
    injectCss();
    var mask = el('div', 'og-dlg-mask');
    var box = el('div', 'og-dlg');
    box.setAttribute('role', 'dialog');
    box.appendChild(el('div', 'og-dlg-hd', '✦ ' + title));
    var body = el('div', 'og-dlg-bd');
    box.appendChild(body);
    var foot = el('div', 'og-dlg-ft');
    box.appendChild(foot);
    mask.appendChild(box);
    var handle = { mask: mask, body: body, close: function () { if (mask.parentNode) mask.parentNode.removeChild(mask); } };
    if (build) build(body, handle);
    var close = el('button', '', '关闭');
    close.type = 'button';
    close.onclick = handle.close;
    foot.appendChild(close);
    mask.addEventListener('click', function (e) { if (e.target === mask) handle.close(); });
    document.body.appendChild(mask);
    return handle;
  }
  K.openDialog = dialog;

  // ---------- 事件委托 ----------
  function handle(e) {
    var elm = e.target && e.target.closest ? e.target.closest('[data-oga]') : null;
    if (!elm) return;
    var root = elm.closest('.otgame');
    if (!root) return;
    var type = root.getAttribute('data-og'), id = root.getAttribute('data-ogid');
    var im = REG[type]; if (!im) return;
    var act = elm.getAttribute('data-oga');

    if (act === 'new') {
      var diff = K.getDiff(type, id, im.defaultDiff);
      var old = K.load(type, id, null);
      K.abandon(type, id, old);
      var s = im.create(id, diff); s.diff = diff; K.save(type, id, s);
      K.repaintAll(type);
      return;
    }
    if (act === 'diff') {
      var cur = K.getDiff(type, id, im.defaultDiff);
      dialog('选择难度', function (body, dlg) {
        var wrap = el('div', 'og-dlg-choices');
        (im.diffs || []).forEach(function (d) {
          var b = el('button', 'og-dlg-choice' + (d.v === cur ? ' on' : ''), d.n);
          b.type = 'button';
          b.setAttribute('data-ogdiff', d.v);
          b.onclick = function () {
            K.setDiff(type, id, d.v);
            var s = im.create(id, d.v); s.diff = d.v; K.save(type, id, s);
            dlg.close(); K.repaintAll(type);
          };
          wrap.appendChild(b);
        });
        body.appendChild(wrap);
        if (im.diffDesc) body.appendChild(el('div', 'og-dlg-note', im.diffDesc));
      });
      return;
    }
    if (act === 'hist') {
      dialog('历史记录', function (body, dlg) {
        var best = K.best(type, id);
        body.appendChild(el('div', 'og-dlg-best', '最高记录：' + (best && best.win ? K.scoreOf(type, best) + '（' + best.result + ' · ' + (best.t || '') + '）' : '暂无胜局')));
        var h = K._hist(type, id);
        if (!h.length) body.appendChild(el('div', 'og-dlg-empty', '暂无历史对局，玩一局后会自动记录。'));
        else h.slice(0, 30).forEach(function (r, i) {
          var row = el('div', 'og-dlg-row');
          var left = el('span', '', (i + 1) + '. ' + (r.result || '对局') + (r.detail ? ' · ' + r.detail : ''));
          var right = el('span', '');
          right.appendChild(el('b', '', K.scoreOf(type, r)));
          right.appendChild(el('small', '', ' ' + (r.t || '')));
          row.appendChild(left); row.appendChild(right); body.appendChild(row);
        });
        var clr = el('button', 'og-dlg-clear', '清空记录');
        clr.type = 'button';
        var armed = false;
        clr.onclick = function () {
          if (!armed) { armed = true; clr.textContent = '再点一次确认清空'; return; }
          K.clearHistory(type, id); dlg.close(); K.repaintAll(type);
        };
        body.appendChild(clr);
      });
      return;
    }
    if (act === 'undo') {
      if (typeof im.undo === 'function') {
        try { im.undo(id, K); } catch (err) { console.error('[OTGame undo]', err); }
        K.repaintAll(type);
      }
      return;
    }
    var extra = elm.getAttribute('data-oga-extra');
    var payload = extra != null ? extra : (elm.getAttribute('data-oga-val') || '');
    try { im.act(id, act, payload, K); } catch (err) { console.error('[OTGame ' + type + ']', err); }
    K.repaintAll(type);
  }
  function bind() {
    if (BOUND) return; BOUND = true;
    document.addEventListener('click', handle, false);
    bindFit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  K.bind = bind;

  window.OTGameKit = K;
})();
