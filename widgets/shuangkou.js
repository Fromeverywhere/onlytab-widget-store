/* 双扣 —— OnlyTab 小游戏组件 (商城版)（由掼蛋引擎派生）
 * 简化可玩版：玩家 vs 电脑轮流出牌，比较牌型大小，先出完手牌者胜。
 * 牌型：单张/对子/三张/顺子(≥5)/炸弹(四张)。电脑合理随机、不固定套路。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var SUITS=['♠','♥','♣','♦'];
  function rankName(r){return {11:'J',12:'Q',13:'K',14:'A'}[r]||(''+r);}
  function suitOf(c){return c%4;}
  function rankOf(c){return Math.floor(c/4)+2;} // 2..14
  function deck(){var d=[];for(var r=2;r<=14;r++)for(var s=0;s<4;s++)d.push((r-2)*4+s);return d;}
  function shuffle(a){return K.shuffle(a);}
  function cardStr(c){return SUITS[suitOf(c)]+rankName(rankOf(c));}
  // 识别牌型：返回 {type, main, len} 或 null
  function combo(cards){
    if(!cards||!cards.length)return null;
    var rs=cards.map(rankOf).sort(function(a,b){return a-b;});
    var n=rs.length;
    if(n===1)return {type:'single',main:rs[0],len:1};
    if(n===2&&rs[0]===rs[1])return {type:'pair',main:rs[0],len:2};
    if(n===3&&rs[0]===rs[1]&&rs[1]===rs[2])return {type:'triple',main:rs[0],len:3};
    if(n===4&&rs[0]===rs[1]&&rs[1]===rs[2]&&rs[2]===rs[3])return {type:'bomb',main:rs[0],len:4};
    var seq=true;for(var i=1;i<n;i++)if(rs[i]!==rs[i-1]+1)seq=false;
    if(seq&&n>=5&&rs[n-1]<=14)return {type:'seq',main:rs[n-1],len:n};
    return null;
  }
  function beats(a,b){
    if(!a)return false;if(!b)return true;
    if(a.type==='bomb'&&b.type!=='bomb')return true;
    if(a.type!=='bomb'&&b.type==='bomb')return false;
    return a.type===b.type&&a.len===b.len&&a.main>b.main;
  }
  // 从手牌里找能压过 last 的出牌组合（候选）
  function candidates(hand,last){
    var res=[];var byRank={};
    hand.forEach(function(c){var r=rankOf(c);(byRank[r]=byRank[r]||[]).push(c);});
    var ranks=Object.keys(byRank).map(Number).sort(function(a,b){return a-b;});
    // 单张/对/三/炸
    ranks.forEach(function(r){var g=byRank[r];
      [['single',1],['pair',2],['triple',3],['bomb',4]].forEach(function(p){
        if(g.length>=p[1]){var cb=combo(g.slice(0,p[1]));if(cb&&(!last||beats(cb,last)))res.push({cards:g.slice(0,p[1]),combo:cb});}
      });});
    // 顺子（找连续 rank 各取一张）
    for(var st=0;st<ranks.length;st++){
      for(var len=5;len<=12;len++){
        var seq=[],ok=true;for(var k=0;k<len;k++){var rr=ranks[st]+k;if(!byRank[rr]){ok=false;break;}seq.push(byRank[rr][0]);}
        if(ok){var cb2=combo(seq);if(cb2&&(!last||beats(cb2,last)))res.push({cards:seq,combo:cb2});}
        else break;
      }
    }
    return res;
  }
  function stateCreate(id,diff){
    var d=shuffle(deck());var n=diff==='hard'?20:17;
    return {hand:d.slice(0,n).sort(),cpu:d.slice(n,n+n).sort(),last:[],lastWho:'',turn:'me',steps:0,over:false,result:'',pass:false};
  }
  function aiPlay(s){
    var cands=candidates(s.cpu,s.last&&combo(s.last));
    if(!cands.length){s.last=[];s.lastWho='cpu';s.turn='me';s.pass=true;return;}
    var pick=K.weightedTop(cands.map(function(c,i){return {i:i,score:c.combo.len*10+c.combo.main+(c.combo.type==='bomb'?50:0)};}),4,0.5);
    var chosen=cands[pick.i];
    s.cpu=s.cpu.filter(function(c){return chosen.cards.indexOf(c)<0;});
    s.last=chosen.cards;s.lastWho='cpu';s.pass=false;s.turn='me';
  }
  K.register('shuangkou',{
    name:'双扣',icon:'🃏',span:6,rowSpan:5,
    diffs:[{v:'easy',n:'简单'},{v:'normal',n:'普通'},{v:'hard',n:'困难'}],defaultDiff:'normal',
    scoreLabel:function(n){return n+' 轮';},
    create:function(id,diff){return stateCreate(id,diff);},
    view:function(id,s){
      var h='<div class="ogP"><div class="ogG-tip">你 vs 电脑 · '+(s.over?K.esc(s.result):(s.turn==='me'?'轮到你出牌':'电脑思考中…'))+'</div>';
      h+='<div class="ogP-zone"><span>电脑 '+s.cpu.length+' 张</span><span>'+(s.last.length?'台面：<b>'+s.last.map(cardStr).join(' ')+'</b>':'台面：—')+'</span></div>';
      if(!s.over&&s.turn==='me'){
        var cands=candidates(s.hand,s.last&&combo(s.last));
        h+='<div class="ogP-hand">'+s.hand.map(function(c){return '<span class="ogP-card">'+cardStr(c)+'</span>';}).join('')+'</div>';
        h+='<div class="ogP-tip">'+(cands.length?'点「出牌」打一套，或点「不要」':'没有能压的牌，点「不要」')+'</div>';
        h+='<div class="ogP-acts"><button type="button" data-oga="play">出牌</button><button type="button" data-oga="pass">不要</button></div>';
      }
      if(s.over)h+='<div class="og2048-over">'+K.esc(s.result)+'</div>';
      return h+'</div>';
    },
    act:function(id,act,val,kit){
      var s=kit.load('shuangkou',id,null);if(!s||s.over)return;
      if(act==='play'){
        var lastC=s.last&&combo(s.last);
        var cands=candidates(s.hand,lastC);
        if(!cands.length)return;
        // 玩家出最小可压制的一套（可多点不同策略，这里取最小）
        cands.sort(function(a,b){return a.combo.main-b.combo.main;});
        var pick=cands[0];
        s.hand=s.hand.filter(function(c){return pick.cards.indexOf(c)<0;});
        s.last=pick.cards;s.lastWho='me';s.steps++;
        if(!s.hand.length){s.over=true;s.result='🎉 你赢了！';kit.record('shuangkou',id,{score:s.steps,result:'胜利',diff:s.diff},true);kit.save('shuangkou',id,s);return;}
        aiPlay(s);
        if(!s.cpu.length){s.over=true;s.result='💻 电脑赢了';kit.record('shuangkou',id,{score:s.steps,result:'落败',diff:s.diff},true);}
      } else if(act==='pass'){
        if(s.lastWho==='me')return; // 不能连过自己
        s.last=[];s.lastWho='';aiPlay(s);
      }
      kit.save('shuangkou',id,s);
    }
  });
})();
