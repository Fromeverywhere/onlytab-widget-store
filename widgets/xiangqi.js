/* 中国象棋 —— OnlyTab 小游戏组件 (商城版)
 * 9×10 棋盘，标准走子规则（将/士/象/马/车/炮/兵），人机用局面评估+加权随机。
 * 红方(1)玩家在下，黑方(2)电脑在上。吃掉对方将帅即胜。 */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var W=9,H=10;
  var VAL={K:10000,A:110,B:110,N:280,R:600,C:300,P:60};
  function init(){ var b=[]; for(var i=0;i<W*H;i++)b.push('');
    var back=['R','N','B','A','K','A','B','N','R'];
    for(var x=0;x<W;x++){ b[x]=back[x].toUpperCase(); b[(H-1)*W+x]=back[x].toLowerCase(); }
    b[2*W+1]='c'; b[2*W+7]='c'; b[(H-3)*W+1]='C'; b[(H-3)*W+7]='C';
    for(var p=0;p<5;p++){b[(3)*W+(2*p)]='p';b[(6)*W+(2*p)]='P';}
    return b; }
  function inb(x,y){return x>=0&&y>=0&&x<W&&y<H;}
  function side(pc){return !pc?'':(pc===pc.toUpperCase()?1:2);} // 1红(大写) 2黑(小写)
  function isK(pc){return pc&&pc.toUpperCase()==='K';}
  function palace(x,y,s){return x>=3&&x<=5&&(s===1?(y>=7&&y<=9):(y<=2));}
  function gen(b,x,y){
    var pc=b[y*W+x]; if(!pc)return []; var s=side(pc),t=pc.toUpperCase(),res=[];
    function add(nx,ny){ if(!inb(nx,ny))return; var q=b[ny*W+nx]; if(!q||side(q)!==s)res.push({x:nx,y:ny}); }
    if(t==='K'){
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){var nx=x+d[0],ny=y+d[1];if(palace(nx,ny,s))add(nx,ny);});
    } else if(t==='A'){
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(d){var nx=x+d[0],ny=y+d[1];if(palace(nx,ny,s))add(nx,ny);});
    } else if(t==='B'){
      [[2,2],[2,-2],[-2,2],[-2,-2]].forEach(function(d){var nx=x+d[0],ny=y+d[1],mx=x+d[0]/2,my=y+d[1]/2;
        if(inb(nx,ny)&&!b[my*W+mx]&&(s===1?ny>=5:ny<=4))add(nx,ny);});
    } else if(t==='N'){
      [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]].forEach(function(d){
        var nx=x+d[0],ny=y+d[1],hx=(Math.abs(d[0])===2)?(x+d[0]/2):x,hy=(Math.abs(d[1])===2)?(y+d[1]/2):y;
        if(inb(nx,ny)&&!b[hy*W+hx])add(nx,ny);});
    } else if(t==='R'){
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){for(var k=1;k<10;k++){var nx=x+d[0]*k,ny=y+d[1]*k;if(!inb(nx,ny))break;
        var q=b[ny*W+nx];if(!q){res.push({x:nx,y:ny});}else{if(side(q)!==s)res.push({x:nx,y:ny});break;}}});
    } else if(t==='C'){
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){var jump=false;for(var k=1;k<10;k++){var nx=x+d[0]*k,ny=y+d[1]*k;if(!inb(nx,ny))break;
        var q=b[ny*W+nx];if(!jump){if(!q)res.push({x:nx,y:ny});else jump=true;}else{if(q){if(side(q)!==s)res.push({x:nx,y:ny});break;}}}});
    } else if(t==='P'){
      var fwd=s===1?-1:1; add(x,y+fwd);
      var crossed=s===1?(y<=4):(y>=5); if(crossed){add(x+1,y);add(x-1,y);}
    }
    return res;
  }
  function evalb(b,s){var v=0;for(var i=0;i<b.length;i++){var pc=b[i];if(!pc)continue;var t=pc.toUpperCase();v+=(side(pc)===s?1:-1)*VAL[t];}return v;}
  function ai(b,level){
    var cands=[];
    for(var i=0;i<b.length;i++){if(side(b[i])!==2)continue;var x=i%W,y=Math.floor(i/W);
      gen(b,x,y).forEach(function(m){var nb=b.slice();var cap=nb[m.y*W+m.x];nb[m.y*W+m.x]=nb[y*W+x];nb[y*W+x]='';
        if(isK(cap))return; var sc=evalb(nb,2)+(cap?VAL[cap.toUpperCase()]*0.4:0);cands.push({i:i,m:m,score:sc});});}
    if(!cands.length)return null;
    var topN=level==='hard'?2:(level==='normal'?5:10),jit=level==='hard'?0.15:(level==='normal'?0.45:0.8);
    return K.weightedTop(cands,topN,jit);
  }
  function glyph(pc){var map={K:'帅',A:'仕',B:'相',N:'马',R:'车',C:'炮',P:'兵',k:'将',a:'士',b:'象',n:'马',r:'车',c:'炮',p:'卒'};return map[pc]||'';}
  K.register('xiangqi',{
    name:'中国象棋',icon:'♟️',span:5,rowSpan:6,
    diffs:[{v:'easy',n:'简单'},{v:'normal',n:'普通'},{v:'hard',n:'困难'}],defaultDiff:'normal',
    scoreLabel:function(n){return n+' 步';},
    create:function(){return {board:init(),steps:0,over:false,result:'',sel:-1};},
    view:function(id,s){
      var cells='';
      for(var y=0;y<H;y++)for(var x=0;x<W;x++){var i=y*W+x,pc=s.board[i];var isSel=s.sel===i;
        var col=side(pc)===1?'#b91c1c':(side(pc)===2?'#1e293b':'');
        cells+='<button type="button" class="ogX-cell'+(isSel?' sel':'')+'" data-oga="'+(isSel?'dest':'pick')+'" data-oga-val="'+i+'">'+
          '<span style="color:'+col+'">'+(pc?glyph(pc):'')+'</span></button>';}
      return '<div class="ogX"><div class="ogG-tip">你执红先 · '+(s.over?K.esc(s.result):(s.sel>=0?'选目标格':'点红子'))+'</div>'+
        '<div class="ogX-board">'+cells+'</div></div>';
    },
    act:function(id,act,val,kit){
      var s=kit.load('xiangqi',id,null);if(!s||s.over)return;var i=parseInt(val,10);if(isNaN(i))return;
      if(act==='pick'){if(side(s.board[i])!==1)return;s.sel=i;kit.save('xiangqi',id,s);return;}
      if(act==='dest'){
        if(s.sel<0)return;var sx=s.sel%W,sy=Math.floor(s.sel/W),tx=i%W,ty=Math.floor(i/W);
        var ok=gen(s.board,sx,sy).some(function(m){return m.x===tx&&m.y===ty;});if(!ok)return;
        var cap=s.board[i];s.board[i]=s.board[s.sel];s.board[s.sel]='';s.sel=-1;s.steps++;
        if(isK(cap)){s.over=true;s.result='🎉 你赢了！';kit.record('xiangqi',id,{score:s.steps,result:'胜利',diff:s.diff},true);kit.save('xiangqi',id,s);return;}
        var m=ai(s.board,kit.getDiff('xiangqi',id,'normal'));
        if(m){var cap2=s.board[m.m.y*W+m.m.x];s.board[m.m.y*W+m.m.x]=s.board[m.i];s.board[m.i]='';s.steps++;
          if(isK(cap2)){s.over=true;s.result='💻 电脑赢了';kit.record('xiangqi',id,{score:s.steps,result:'落败',diff:s.diff},true);}}
        if(!s.over&&s.steps>200){s.over=true;s.result='和棋';kit.record('xiangqi',id,{score:s.steps,result:'和棋',diff:s.diff},true);}
        kit.save('xiangqi',id,s);
      }
    }
  });
})();
