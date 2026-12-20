/* 国际象棋 —— OnlyTab 小游戏组件 (商城版)
 * 8×8 棋盘，标准走子规则（含吃过路兵略、升变），局面评估+加权随机人机。
 * 白方(1)玩家在下，黑方(2)电脑在上。吃掉王即胜。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var N=8, VAL={K:10000,Q:900,R:500,B:330,N:320,P:100};
  function init(){var b=[];for(var i=0;i<64;i++)b.push('');
    var back=['R','N','B','Q','K','B','N','R'];
    for(var x=0;x<N;x++){b[x]=back[x].toLowerCase();b[(N-1)*N+x]=back[x];b[N+x]='p';b[(N-2)*N+x]='P';}
    return b;}
  function inb(x,y){return x>=0&&y>=0&&x<N&&y<N;}
  function side(pc){return !pc?'':(pc===pc.toUpperCase()?1:2);}
  function isK(pc){return pc&&pc.toUpperCase()==='K';}
  function gen(b,x,y){
    var pc=b[y*N+x];if(!pc)return [];var s=side(pc),t=pc.toUpperCase(),res=[];
    function add(nx,ny){if(!inb(nx,ny))return;var q=b[ny*N+nx];if(!q||side(q)!==s)res.push({x:nx,y:ny});}
    if(t==='K'){[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(d){add(x+d[0],y+d[1]);});}
    else if(t==='N'){[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]].forEach(function(d){add(x+d[0],y+d[1]);});}
    else if(t==='P'){
      var f=s===1?-1:1, start=s===1?N-2:1;
      if(inb(x,y+f)&&!b[(y+f)*N+x]){add(x,y+f);if(y===start&&!b[(y+2*f)*N+x])add(x,y+2*f);}
      [-1,1].forEach(function(dx){var nx=x+dx,ny=y+f;if(inb(nx,ny)&&b[ny*N+nx]&&side(b[ny*N+nx])!==s)add(nx,ny);});
    } else {
      var dirs=[];
      if(t==='B')dirs=[[1,1],[1,-1],[-1,1],[-1,-1]];
      if(t==='R')dirs=[[1,0],[-1,0],[0,1],[0,-1]];
      if(t==='Q')dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      dirs.forEach(function(d){for(var k=1;k<8;k++){var nx=x+d[0]*k,ny=y+d[1]*k;if(!inb(nx,ny))break;var q=b[ny*N+nx];
        if(!q)res.push({x:nx,y:ny});else{if(side(q)!==s)res.push({x:nx,y:ny});break;}}});
    }
    return res;
  }
  function evalb(b,s){var v=0;for(var i=0;i<b.length;i++){var pc=b[i];if(!pc)continue;v+=(side(pc)===s?1:-1)*VAL[pc.toUpperCase()];}return v;}
  function promote(pc){ // 升后
    if(pc&&pc.toUpperCase()==='P'){var y=0;return pc===pc.toUpperCase()?'Q':'q';}return pc;
  }
  function ai(b,level){
    var cands=[];
    for(var i=0;i<b.length;i++){if(side(b[i])!==2)continue;var x=i%N,y=Math.floor(i/N);
      gen(b,x,y).forEach(function(m){var nb=b.slice();var cap=nb[m.y*N+m.x];var mv=nb[y*N+x];nb[m.y*N+m.x]=promote(mv);nb[y*N+x]='';
        if(isK(cap))return;var sc=evalb(nb,2)+(cap?VAL[cap.toUpperCase()]*0.4:0);cands.push({i:i,m:m,score:sc});});}
    if(!cands.length)return null;
    var topN=level==='hard'?2:(level==='normal'?4:9),jit=level==='hard'?0.12:(level==='normal'?0.4:0.8);
    return K.weightedTop(cands,topN,jit);
  }
  function glyph(pc){var m={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};return m[pc]||'';}
  K.register('chess',{
    name:'国际象棋',icon:'♜',span:5,rowSpan:6,
    diffs:[{v:'easy',n:'简单'},{v:'normal',n:'普通'},{v:'hard',n:'困难'}],defaultDiff:'normal',
    scoreLabel:function(n){return n+' 步';},
    create:function(){return {board:init(),steps:0,over:false,result:'',sel:-1};},
    view:function(id,s){
      var cells='';
      for(var y=0;y<N;y++)for(var x=0;x<N;x++){var i=y*N+x,pc=s.board[i],dark=(x+y)%2===1;
        cells+='<button type="button" class="ogCh-cell '+((dark)?'dark':'')+(s.sel===i?' sel':'')+'" data-oga="'+(s.sel===i?'dest':'pick')+'" data-oga-val="'+i+'">'+
          '<span style="color:'+(side(pc)===1?'#f8fafc':'#0f172a')+'">'+glyph(pc)+'</span></button>';}
      return '<div class="ogCh"><div class="ogG-tip">你执白先 · '+(s.over?K.esc(s.result):(s.sel>=0?'选目标格':'点白子'))+'</div>'+
        '<div class="ogCh-board">'+cells+'</div></div>';
    },
    act:function(id,act,val,kit){
      var s=kit.load('chess',id,null);if(!s||s.over)return;var i=parseInt(val,10);if(isNaN(i))return;
      if(act==='pick'){if(side(s.board[i])!==1)return;s.sel=i;kit.save('chess',id,s);return;}
      if(act==='dest'){
        if(s.sel<0)return;var sx=s.sel%N,sy=Math.floor(s.sel/N),tx=i%N,ty=Math.floor(i/N);
        var ok=gen(s.board,sx,sy).some(function(m){return m.x===tx&&m.y===ty;});if(!ok)return;
        var cap=s.board[i];s.board[i]=promote(s.board[s.sel]);s.board[s.sel]='';s.sel=-1;s.steps++;
        if(isK(cap)){s.over=true;s.result='🎉 你赢了！';kit.record('chess',id,{score:s.steps,result:'胜利',diff:s.diff},true);kit.save('chess',id,s);return;}
        var m=ai(s.board,kit.getDiff('chess',id,'normal'));
        if(m){var cap2=s.board[m.m.y*N+m.m.x];s.board[m.m.y*N+m.m.x]=promote(s.board[m.i]);s.board[m.i]='';s.steps++;
          if(isK(cap2)){s.over=true;s.result='💻 电脑赢了';kit.record('chess',id,{score:s.steps,result:'落败',diff:s.diff},true);}}
        if(!s.over&&s.steps>300){s.over=true;s.result='和棋';kit.record('chess',id,{score:s.steps,result:'和棋',diff:s.diff},true);}
        kit.save('chess',id,s);
      }
    }
  });
})();
