/* 跳棋 —— OnlyTab 小游戏组件 (商城版)
 * 采用「跳吃」规则变体：单步斜走一格，或跳过相邻棋子落到空格，可连跳；
 * 先把全部棋子走到对方底线者胜。人机用评估+加权随机。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var N = 8;
  function initBoard(){
    var b=[]; for(var i=0;i<N*N;i++)b.push(0);
    // 玩家(1)在底部两行，电脑(2)在顶部两行
    for(var x=0;x<N;x++){
      b[(N-2)*N+x]=1; b[(N-1)*N+x]=1;
      b[x]=2; b[N+x]=2;
    }
    return b;
  }
  function inb(x,y){return x>=0&&y>=0&&x<N&&y<N;}
  function movesFor(b,x,y,p){
    var res=[];
    var dirs=[[1,0],[-1,0],[0,1],[0,-1]];
    // 单步
    dirs.forEach(function(d){var nx=x+d[0],ny=y+d[1];if(inb(nx,ny)&&!b[ny*N+nx])res.push({x:nx,y:ny,cap:false});});
    // 跳
    dirs.forEach(function(d){var mx=x+d[0],my=y+d[1],nx=x+2*d[0],ny=y+2*d[1];
      if(inb(nx,ny)&&b[my*N+mx]&&!b[ny*N+nx])res.push({x:nx,y:ny,cap:true});});
    return res;
  }
  function evaluate(b,p){
    var s=0;
    for(var i=0;i<b.length;i++){ if(b[i]===p){var y=Math.floor(i/N); s+=(p===1?y:(N-1-y)); } }
    return s;
  }
  function ai(b,level){
    var cands=[];
    for(var i=0;i<b.length;i++){ if(b[i]!==2)continue; var x=i%N,y=Math.floor(i/N);
      movesFor(b,x,y,2).forEach(function(m){ var nb=b.slice(); nb[y*N+x]=0; nb[m.y*N+m.x]=2;
        var sc=evaluate(nb,2)+(m.cap?3:0); cands.push({i:i,m:m,score:sc}); }); }
    if(!cands.length)return null;
    var topN=level==='hard'?2:(level==='normal'?5:10);
    var jitter=level==='hard'?0.12:(level==='normal'?0.4:0.8);
    return K.weightedTop(cands,topN,jitter);
  }
  function checkWin(b,p){
    var target = p===1?0:(N-1);
    for(var x=0;x<N;x++){ var idx=p===1?x:(target*N+x); if(b[idx]!==p)return false; }
    // 要求对方底线全为我方棋子
    return true;
  }
  K.register('checkers',{
    name:'跳棋',icon:'🔴',span:5,rowSpan:5,
    diffs:[{v:'easy',n:'简单'},{v:'normal',n:'普通'},{v:'hard',n:'困难'}],defaultDiff:'normal',
    scoreLabel:function(n){return n+' 步';},
    create:function(){return {board:initBoard(),steps:0,over:false,result:'',sel:-1};},
    view:function(id,s){
      var cells='';
      for(var i=0;i<N*N;i++){var v=s.board[i]; var bg=v===1?'#ef4444':(v===2?'#3b82f6':'rgba(127,158,199,.14)');
        var pk=v===1?'●':(v===2?'●':''); var pc=v===2?'#fff':'#fff';
        cells+='<button type="button" class="ogC-cell'+(s.sel===i?' sel':'')+'" data-oga="'+(s.sel===i?'dest':'pick')+'" data-oga-val="'+i+'">'+
          '<span class="ogC-piece" style="background:'+bg+';color:'+pc+'">'+pk+'</span></button>';}
      return '<div class="ogC"><div class="ogG-tip">你 ● 红方先 · '+(s.over?K.esc(s.result):'点棋子再点目标格（单步/跳吃）')+'</div>'+
        '<div class="ogC-board">'+cells+'</div></div>';
    },
    act:function(id,act,val,kit){
      var s=kit.load('checkers',id,null); if(!s||s.over)return; var i=parseInt(val,10); if(isNaN(i))return;
      if(act==='pick'){ if(s.board[i]!==1)return; s.sel=i; kit.save('checkers',id,s); return; }
      if(act==='dest'){
        if(s.sel<0)return; var sx=s.sel%N,sy=Math.floor(s.sel/N),tx=i%N,ty=Math.floor(i/N);
        var ok=movesFor(s.board,sx,sy,1).some(function(m){return m.x===tx&&m.y===ty;});
        if(!ok)return;
        s.board[s.sel]=0; s.board[i]=1; s.sel=-1; s.steps++;
        if(checkWin(s.board,1)){s.over=true;s.result='🎉 你赢了！';kit.record('checkers',id,{score:s.steps,result:'胜利',diff:s.diff},true);kit.save('checkers',id,s);return;}
        var m=ai(s.board,kit.getDiff('checkers',id,'normal'));
        if(m){s.board[m.i]=0;s.board[m.m.y*N+m.m.x]=2;s.steps++;
          if(checkWin(s.board,2)){s.over=true;s.result='💻 电脑赢了';kit.record('checkers',id,{score:s.steps,result:'落败',diff:s.diff},true);}}
        kit.save('checkers',id,s);
      }
    }
  });
})();
