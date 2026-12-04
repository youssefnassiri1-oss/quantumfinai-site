(function(){
'use strict';
var c=document.createElement('canvas');c.id='qf-fx';c.setAttribute('aria-hidden','true');
c.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
document.body.insertBefore(c,document.body.firstChild);
var x=c.getContext('2d'),W=0,H=0,S=[],raf=0,last=0,still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var phone=Math.min(innerWidth,innerHeight)<700,N=phone?12:24,COL=['79,140,255','139,92,246','34,211,238'];
function size(){var d=1;W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;}
function mk(){var k=Math.random(),t=k<.4?'hex':k<.7?'ring':'dot';return{t:t,x:Math.random()*W,y:Math.random()*H,r:t==='dot'?1.5+Math.random()*2:10+Math.random()*(phone?16:26),a:Math.random()*6.28,va:(Math.random()-.5)*.004,vx:(Math.random()-.5)*.18,vy:-.05-Math.random()*.16,c:COL[Math.floor(Math.random()*3)],o:.14+Math.random()*.2};}
function hex(s){x.beginPath();for(var i=0;i<6;i++){var a=s.a+i*Math.PI/3;x[i?'lineTo':'moveTo'](s.x+Math.cos(a)*s.r,s.y+Math.sin(a)*s.r);}x.closePath();x.stroke();}
function draw(){
  x.clearRect(0,0,W,H);
  for(var i=0;i<S.length;i++){var s=S[i];
    x.strokeStyle='rgba('+s.c+','+s.o+')';x.fillStyle='rgba('+s.c+','+(s.o+.15)+')';x.lineWidth=1.2;
    if(s.t==='hex')hex(s);
    else if(s.t==='ring'){x.beginPath();x.arc(s.x,s.y,s.r,0,6.283);x.stroke();x.beginPath();x.arc(s.x+Math.cos(s.a*2)*s.r,s.y+Math.sin(s.a*2)*s.r,2,0,6.283);x.fill();}
    else{x.beginPath();x.arc(s.x,s.y,s.r,0,6.283);x.fill();}
    for(var j=i+1;j<S.length;j++){var q=S[j],dx=s.x-q.x,dy=s.y-q.y,d=dx*dx+dy*dy;if(d<(phone?9000:16000)){x.strokeStyle='rgba(79,140,255,'+(.10*(1-d/(phone?9000:16000)))+')';x.beginPath();x.moveTo(s.x,s.y);x.lineTo(q.x,q.y);x.stroke();}}
  }
}
function step(t){
  raf=requestAnimationFrame(step);
  if(t-last<(phone?50:33))return;last=t;
  for(var i=0;i<S.length;i++){var s=S[i];s.x+=s.vx;s.y+=s.vy;s.a+=s.va;if(s.y<-40){s.y=H+40;s.x=Math.random()*W;}if(s.x<-40)s.x=W+40;if(s.x>W+40)s.x=-40;}
  draw();
}
function start(){size();S=[];for(var i=0;i<N;i++)S.push(mk());draw();if(!still)raf=requestAnimationFrame(step);}
addEventListener('resize',function(){size();},{passive:true});
document.addEventListener('visibilitychange',function(){cancelAnimationFrame(raf);if(!document.hidden&&!still)raf=requestAnimationFrame(step);});
start();
})();
