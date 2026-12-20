/* 五子棋 —— OnlyTab 小游戏组件 (商城版) */
(function () {
  'use strict';
  var K = window.OTGameKit; if (!K) return;
  var N = 15, DIRS = [[1,0],[0,1],[1,1],[1,-1]];
  function board() { var b = []; for (var i=0;i<N*N;i++) b.push(0); return b; }
  function inb(x,y){ return x>=0&&y>=0&&x<N&&y<N; }
  // 评估某点落子后对 p 的分数（进攻+防守权重）
  function scoreAt(b, x, y, p) {
    var total = 0;
    DIRS.forEach(function (d) {
      var cnt=1, open=0, block=0;
      // 正方向
      for (var s=1;s<=4;s++){ var xx=x+d[0]*s, yy=y+d[1]*s; if(!inb(xx,yy)){block++;break;} if(b[yy*N+xx]===p)cnt++; else if(b[yy*N+xx]===0){if(s<=4)open++;}else{block++;break;} }
      // 反方向
      for (var s2=1;s2<=4;s2++){ var xx2=x-d[0]*s2, yy2=y-d[1]*s2; if(!inb(xx2,yy2)){block++;break;} if(b[yy2*N+xx2]===p)cnt++; else if(b[yy2*N+xx2]===0){if(s2<=4)open++;}else{block++;break;} }
      var v = 0;
      if (cnt>=5) v=1e7; else if(cnt===4) v=block===0?1e5:(block===1?8000:100);
      else if(cnt===3) v=block===0?5000:(block===1?600:40);
      else if(cnt===2) v=block===0?300:(block===1?60:10);
      else v=8;
      total += v;
    });
    return total;
  }
  function ai(b, level) {
    var cands = [];
    for (var y=0;y<N;y++) for (var x=0;x<N;x++) {
      if (b[y*N+x]) continue;
      var atk = scoreAt(b,x,y,2), def = scoreAt(b,x,y,1);
      var score = Math.max(atk, def*0.9);
      cands.push({ x:x, y:y, score:score });
    }
    cands.sort(function(a,b2){ return b2.score-a.score; });
    if (!cands.length) return null;
    var topN = level==='hard'?3:(level==='normal'?6:12);
    var jitter = level==='hard'?0.15:(level==='normal'?0.4:0.75);
    var pick = K.weightedTop(cands, topN, jitter);
    return pick;
  }
  function win(b, x, y, p) {
    DIRS.forEach(function (d) {
      var c=1;
      for(var s=1;s<=4;s++){var xx=x+d[0]*s,yy=y+d[1]*s;if(inb(xx,yy)&&b[yy*N+xx]===p)c++;else break;}
      for(var s2=1;s2<=4;s2++){var xx2=x-d[0]*s2,yy2=y-d[1]*s2;if(inb(xx2,yy2)&&b[yy2*N+xx2]===p)c++;else break;}
      if(c>=5) win._w=true;
    });
    return win._w;
  }
  K.register('gomoku', {
    name:'五子棋', icon:'⚫', span:5, rowSpan:5,
    diffs:[{v:'easy',n:'简单'},{v:'normal',n:'普通'},{v:'hard',n:'困难'}], defaultDiff:'normal',
    scoreLabel:function(n){ return n+' 手'; },
    create:function(){ return { board:board(), moves:0, over:false, result:'' }; },
    view:function(id,s){
      var cells='';
      for(var i=0;i<N*N;i++){ var v=s.board[i]; var piece=v===1?'●':(v===2?'○':''); var col=v===1?'#1f2a44':(v===2?'#e8eef7':'');
        cells+='<button type="button" class="ogG-cell" data-oga="put" data-oga-val="'+i+'" style="color:'+col+'" '+(v||s.over?'data-dis="1"':'')+'>'+piece+'</button>'; }
      var h='<div class="ogG"><div class="ogG-tip">你执 ● 黑先手 · '+(s.over?K.esc(s.result):'点击交叉点落子')+'</div>'+
        '<div class="ogG-board">'+cells+'</div></div>';
      return h;
    },
    act:function(id,act,val,kit){
      if(act!=='put'||val==null)return;
      win._w=false;
      var s=kit.load('gomoku',id,null); if(!s||s.over)return;
      var i=parseInt(val,10); if(isNaN(i)||s.board[i])return;
      s.board[i]=1; s.moves++;
      var x=i%N, y=Math.floor(i/N);
      if(win(s.board,x,y,1)){ s.over=true; s.result='🎉 你赢了！'; kit.record('gomoku',id,{score:s.moves,result:'胜利',diff:s.diff},true); kit.save('gomoku',id,s); return; }
      // 人机
      var diff=kit.getDiff('gomoku',id,'normal');
      var m=ai(s.board,diff);
      if(m){ s.board[m.y*N+m.x]=2; s.moves++;
        win._w=false;
        if(win(s.board,m.x,m.y,2)){ s.over=true; s.result='💻 电脑赢了'; kit.record('gomoku',id,{score:s.moves,result:'落败',diff:s.diff},true); }
      }
      if(!s.over && s.moves>=N*N){ s.over=true; s.result='平局'; kit.record('gomoku',id,{score:s.moves,result:'平局',diff:s.diff},true); }
      kit.save('gomoku',id,s);
    }
  });
})();
