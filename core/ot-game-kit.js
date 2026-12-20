/* =====================================================================
 * OTGameKit —— OnlyTab 小游戏共享运行库 (v1.0.0)
 * 由「OnlyTab 小组件商城」提供。所有小游戏组件共用本库：
 *   - localStorage 按组件实例 id 缓存对局（关网页再开继续）
 *   - 难度 / 历史记录 / 最高分 统一读写
 *   - 事件委托 + 局部重绘（无需改动 OnlyTab 主程序）
 *   - 合理随机的人机决策工具（不固定套路）
 * 加载顺序：本库必须在各游戏组件之前执行（商城安装时自动处理）。
 * ===================================================================== */
(function () {
  'use strict';
  if (window.OTGameKit) return;
  var K = {};
  var PFX = 'otgame_v1_';
  var REG = {};          // type -> impl
  var BOUND = false;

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
  // 合理随机：从候选中按 score 排序，取前 topN 再按权重随机（topN=1 即最优）。
  // jitter 越大越"野"，越小越"稳"。难度差异就靠调这两个参数。
  K.weightedTop = function (cands, topN, jitter) {
    if (!cands || !cands.length) return null;
    var arr = cands.slice().sort(function (a, b) { return b.score - a.score; });
    if (topN == null) topN = 3;
    if (jitter == null) jitter = 0.35;
    var pool = arr.slice(0, Math.max(1, Math.min(topN, arr.length)));
    var best = pool[0].score, worst = pool[pool.length - 1].score;
    var span = Math.max(1, best - worst);
    var weights = pool.map(function (c) {
      var rel = (c.score - worst) / span;          // 0..1
      return Math.max(0.02, (1 - jitter) + jitter * rel);
    });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = Math.random() * total, acc = 0;
    for (var i = 0; i < pool.length; i++) { acc += weights[i]; if (r <= acc) return pool[i]; }
    return pool[pool.length - 1];
  };

  // ---------- 存储 ----------
  // 存档按用户 + 游戏类型隔离：同一用户下每个小游戏共用一个档，跨页面/跨组件实例续玩。
  function scope() {
    try { return String(window.SCOPE_TAG || 'guest'); }
    catch (e) { return 'guest'; }
  }
  function key(type, id, suffix) { return PFX + scope() + '_' + type + (suffix ? '_' + suffix : ''); }
  K.load = function (type, id, def) {
    try { var s = localStorage.getItem(key(type, id)); return s ? JSON.parse(s) : def; }
    catch (e) { return def; }
  };
  K.save = function (type, id, val) {
    try { localStorage.setItem(key(type, id), JSON.stringify(val)); } catch (e) {}
  };
  K.getDiff = function (type, id, def) {
    try { return localStorage.getItem(key(type, id, 'diff')) || def; } catch (e) { return def; }
  };
  K.setDiff = function (type, id, d) { try { localStorage.setItem(key(type, id, 'diff'), d); } catch (e) {} };
  K.history = function (type, id) {
    var v = K.load(type, id, null), h = K._hist(type, id);
    return h;
  };
  K._hist = function (type, id) {
    try { var s = localStorage.getItem(key(type, id, 'hist')); return s ? JSON.parse(s) : []; } catch (e) { return []; }
  };
  K.best = function (type, id) {
    try { var v = localStorage.getItem(key(type, id, 'best')); return v == null ? null : JSON.parse(v); } catch (e) { return null; }
  };
  // 记一局：更新历史（最多 40 条）与最高分。rec = {score, result, diff, detail}
  K.record = function (type, id, rec, higherBetter) {
    rec = rec || {};
    rec.t = K.now();
    var h = K._hist(type, id);
    h.unshift(rec);
    if (h.length > 40) h.length = 40;
    try { localStorage.setItem(key(type, id, 'hist'), JSON.stringify(h)); } catch (e) {}
    var b = K.best(type, id);
    var better = b == null || (higherBetter === false ? Number(rec.score) < Number(b.score) : Number(rec.score) > Number(b.score));
    if (better) { try { localStorage.setItem(key(type, id, 'best'), JSON.stringify(rec)); } catch (e) {} }
    return b;
  };

  // ---------- 注册与对外渲染 ----------
  K.register = function (type, impl) {
    impl.type = type;
    if (!impl.diffs) impl.diffs = [{ v: 'normal', n: '普通' }];
    if (!impl.defaultDiff) impl.defaultDiff = impl.diffs[0].v;
    if (!impl.higherBetter) impl.higherBetter = true;
    REG[type] = impl;
    // 注册为 OnlyTab 自定义组件
    window.OnlyTabWidgets = window.OnlyTabWidgets || [];
    window.OnlyTabWidgets.push({
      type: type,
      name: impl.name || type,
      category: 'games',
      defaults: { span: impl.span || 5, rowSpan: impl.rowSpan || 4, style: {} },
      fields: [],
      render: function (w) {
        return '<div class="otgame otgame-' + type + '" data-og="' + type + '" data-ogid="' + K.esc(w.id) + '">' +
          K.chrome(type, w.id) +
          '<div class="og-stage"><div class="og-box"><div class="og-fit">' + K.stage(type, w.id) + '</div></div></div></div>';
      },
      // 不注册 onTap：左键点击交给全局事件委托，右键仍可编辑/删除
      onTap: function () {}
    });
  };
  K.impl = function (type) { return REG[type]; };

  K.chrome = function (type, id) {
    var im = REG[type]; if (!im) return '';
    var diff = K.getDiff(type, id, im.defaultDiff);
    var dn = '普通';
    (im.diffs || []).forEach(function (d) { if (d.v === diff) dn = d.n; });
    var b = K.best(type, id);
    var bh = b && b.score != null ? (im.scoreLabel ? im.scoreLabel(b.score) : b.score) : '—';
    return '<div class="og-bar">' +
      '<span class="og-title">' + (im.icon || '🎮') + ' ' + K.esc(im.name || type) + '</span>' +
      '<span class="og-meta">难度 ' + K.esc(dn) + ' · 最高 ' + K.esc(bh) + '</span>' +
      '<span class="og-acts">' +
      '<button type="button" data-oga="new" title="新游戏">↻ 新局</button>' +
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
  K.repaint = function (type, id) {
    var root = document.querySelector('.otgame[data-og="' + type + '"][data-ogid="' + id + '"]');
    if (!root) return;
    root.innerHTML = K.chrome(type, id) +
      '<div class="og-stage"><div class="og-box"><div class="og-fit">' + K.stage(type, id) + '</div></div></div>';
    scheduleFit();
  };
  K.repaintAll = function (type) {
    Array.prototype.forEach.call(document.querySelectorAll('.otgame[data-og="' + type + '"]'), function (root) {
      var id = root.getAttribute('data-ogid');
      root.innerHTML = K.chrome(type, id) +
        '<div class="og-stage"><div class="og-box"><div class="og-fit">' + K.stage(type, id) + '</div></div></div>';
    });
    scheduleFit();
  };

  // ---------- 自适应缩放：随组件面板 / 窗口尺寸等比缩放，尽可能完整显示 ----------
  // 做法：游戏按固定设计尺寸布局（.og-fit 宽高由内容决定），测量自然尺寸后按
  // min(可用宽/自然宽, 可用高/自然高) 计算缩放比例；缩到最小可读比例以下时锁定最小比例，
  // 超出部分交给 .og-stage 滚动（即"最小尺寸"保护），不会把内容压扁或截断。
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
    var type = root && root.getAttribute ? root.getAttribute('data-og') : '';
    var im = REG[type] || {};
    var minS = im.minScale || 0.58;
    var maxS = im.maxScale || 1.3;
    var s = Math.min(availW / natW, availH / natH);
    if (s > maxS) s = maxS;
    if (s < minS) s = minS;
    s = Math.floor(s * 1000) / 1000;
    fit.style.transform = 'scale(' + s + ')';
    box.style.width = Math.ceil(natW * s) + 'px';
    box.style.height = Math.ceil(natH * s) + 'px';
    stage.setAttribute('data-ogscale', String(s));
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
    fitRaf = window.requestAnimationFrame ? window.requestAnimationFrame(function () { fitRaf = 0; fitAll(); })
      : setTimeout(function () { fitRaf = 0; fitAll(); }, 30);
  }
  K.scheduleFit = scheduleFit;
  function bindFit() {
    if (fitBound) return; fitBound = true;
    // 尺寸变化（拖动缩放组件、窗口缩放、翻页显隐）→ 重新适配
    if (window.ResizeObserver) {
      fitObserved = new WeakSet();
      fitRO = new ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) fitStage(entries[i].target);
      });
    }
    // 组件节点插入 / 翻页缓存 DOM 挂回 → 发现新的 .og-stage 并适配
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

  // ---------- 事件委托 ----------
  function dialog(title, html) {
    if (window.otAlert) { window.otAlert(html, { title: title }); return; }
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = '<div style="background:#fff;color:#1a2340;border-radius:14px;padding:20px;max-width:520px;width:100%;max-height:80vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.4)">' +
      '<div style="font-weight:800;margin-bottom:12px">' + K.esc(title) + '</div><div>' + html + '</div>' +
      '<div style="text-align:right;margin-top:14px"><button type="button" data-og-close style="padding:7px 18px;border-radius:8px;border:1px solid #9db4d0;background:#eef4fb;color:#1a2340;cursor:pointer">关闭</button></div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-og-close')) document.body.removeChild(ov); });
    document.body.appendChild(ov);
  }
  K.openDialog = dialog;

  function handle(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-oga]') : null;
    if (!el) return;
    var root = el.closest('.otgame');
    if (!root) return;
    var type = root.getAttribute('data-og'), id = root.getAttribute('data-ogid');
    var im = REG[type]; if (!im) return;
    var act = el.getAttribute('data-oga');

    if (act === 'new') {
      var diff = K.getDiff(type, id, im.defaultDiff);
      var s = im.create(id, diff); s.diff = diff; K.save(type, id, s); K.repaint(type, id);
      return;
    }
    if (act === 'diff') {
      var cur = K.getDiff(type, id, im.defaultDiff);
      var html = '<div style="display:flex;flex-wrap:wrap;gap:8px">' + (im.diffs || []).map(function (d) {
        return '<button type="button" data-ogdiff="' + K.esc(d.v) + '" style="padding:8px 14px;border-radius:8px;cursor:pointer;border:1px solid ' +
          (d.v === cur ? '#2563eb;background:#2563eb;color:#fff' : '#9db4d0;background:#eef4fb;color:#1a2340') + '">' + K.esc(d.n) + '</button>';
      }).join('') + '</div>';
      var ov = dialog('选择难度', html);
      Array.prototype.forEach.call(document.querySelectorAll('[data-ogdiff]'), function (b) {
        b.onclick = function () {
          K.setDiff(type, id, b.getAttribute('data-ogdiff'));
          var d2 = K.getDiff(type, id, im.defaultDiff), s2 = im.create(id, d2); s2.diff = d2; K.save(type, id, s2);
          if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
          else if (window.otAlert) {}
          K.repaint(type, id);
        };
      });
      return;
    }
    if (act === 'hist') {
      var h = K._hist(type, id), b = K.best(type, id);
      var hh = '<div style="font-size:12.5px;line-height:1.7">';
      hh += '<div style="margin-bottom:8px"><b>最高记录：</b>' + (b && b.score != null ? K.esc(im.scoreLabel ? im.scoreLabel(b.score) : b.score) + '（' + K.esc(b.t || '') + '）' : '暂无') + '</div>';
      if (!h.length) hh += '<div style="opacity:.6">暂无历史对局</div>';
      else hh += h.slice(0, 30).map(function (r, i) {
        return '<div style="border-bottom:1px solid #e3ebf5;padding:5px 0;display:flex;justify-content:space-between;gap:10px">' +
          '<span>' + (i + 1) + '. ' + K.esc(r.result || '对局') + (r.detail ? ' <span style="opacity:.6">' + K.esc(r.detail) + '</span>' : '') + '</span>' +
          '<span style="white-space:nowrap"><b>' + K.esc(im.scoreLabel ? im.scoreLabel(r.score) : r.score) + '</b> <small style="opacity:.5">' + K.esc(r.t || '') + '</small></span></div>';
      }).join('');
      hh += '</div>';
      dialog('历史记录', hh);
      return;
    }
    // 游戏自定义动作
    var extra = el.getAttribute('data-oga-extra');
    var payload = extra != null ? extra : (el.getAttribute('data-oga-val') || '');
    try { im.act(id, act, payload, K); } catch (err) { console.error('[OTGame ' + type + ']', err); }
    K.repaint(type, id);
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
