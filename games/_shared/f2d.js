/* GamingHub 2D helper: sounds, drawing shortcuts, popups, particles, save slot. Shared by the funny 2D games. */
(function(){
var AC=null;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==="suspended")AC.resume();return AC;}
function tone(f0,f1,d,type,v,delay){var a=ac();if(!a)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime+(delay||0);o.type=type||"sine";o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(v||.18,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.02);}
function noise(d,f,v){var a=ac();if(!a)return;var n=Math.floor(a.sampleRate*d),b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);for(var i=0;i<n;i++)x[i]=(Math.random()*2-1)*(1-i/n);var s=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();fl.type="lowpass";fl.frequency.value=f;g.gain.value=v||.3;s.buffer=b;s.connect(fl);fl.connect(g);g.connect(a.destination);s.start();}
var SFX={
 boing:function(){tone(180,620,.22,"sine",.25);tone(360,1100,.18,"triangle",.1)},thud:function(){noise(.18,500,.5);tone(120,50,.15,"sine",.3)},
 coin:function(){tone(880,1320,.09,"square",.08);tone(1320,1760,.12,"square",.07,.07)},pop:function(){noise(.08,5000,.4);tone(900,300,.06,"square",.08)},
 whoosh:function(){noise(.3,2500,.3)},click:function(){tone(700,900,.05,"square",.06)},squeak:function(){tone(1200,1900,.09,"square",.09);tone(1900,1100,.12,"square",.07,.08)},
 yay:function(){tone(523,523,.1,"triangle",.14);tone(659,659,.1,"triangle",.14,.1);tone(784,784,.18,"triangle",.16,.2)},
 sad:function(){tone(400,300,.25,"triangle",.14);tone(300,200,.35,"triangle",.14,.22)},bark:function(){tone(420,200,.12,"sawtooth",.14);tone(380,180,.12,"sawtooth",.1,.14)},
 splash:function(){noise(.25,3000,.3)},honk:function(){tone(330,330,.22,"square",.1);tone(262,262,.22,"square",.1)},slip:function(){tone(900,200,.4,"sine",.15)},
 ding:function(){tone(1568,1568,.35,"sine",.12);tone(2093,2093,.4,"sine",.08,.05)},moo:function(){tone(150,110,.5,"sawtooth",.12)},
 win:function(){[523,659,784,1047].forEach(function(f,i){tone(f,f,.16,"triangle",.14,i*.1)})}};
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
if(window.RS)RS.wrap(SFX,{boing:"boing",thud:"thud",coin:"coin",pop:"pop",whoosh:"whoosh",click:"click",squeak:"squeak",yay:"yay",sad:"fail",bark:"bark",splash:"splash",honk:{n:"grunt",r:.8},ding:"ok",moo:{n:"moo",r:.55},win:"win",slip:"slide_down"});
var INK="#0d2147";
function line(c,w){c.lineWidth=w||3.5;c.strokeStyle=INK;c.lineJoin="round";c.lineCap="round";c.stroke();}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function rnd(a,b){return a+Math.random()*(b-a);}
/* canvas that fills the screen; V = virtual-size info, apply with ctx.setTransform */
function stage(cv,minW,H0){
  var o={ctx:cv.getContext("2d"),K:1,VW:1,VH:1,W:0,H:0,dpr:1};
  function r(){o.dpr=Math.min(devicePixelRatio||1,2);o.W=innerWidth;o.H=innerHeight;cv.width=o.W*o.dpr;cv.height=o.H*o.dpr;o.K=Math.min(o.H/H0,o.W/minW);o.VW=o.W/o.K;o.VH=o.H/o.K;}
  addEventListener("resize",r);r();
  o.begin=function(){o.ctx.setTransform(o.dpr*o.K,0,0,o.dpr*o.K,0,0);};return o;}
/* particles + floating texts (screen-space virtual coords) */
function FX(){var parts=[],pops=[];
 return{parts:parts,pops:pops,
  burst:function(x,y,n,col,sp,type,g){for(var i=0;i<n;i++){var a=Math.random()*6.283,s=sp*(.3+Math.random());parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-sp*.3,life:.5+Math.random()*.5,max:1,col:col,size:4+Math.random()*7,type:type||"dot",rot:Math.random()*6,g:g==null?600:g});}},
  pop:function(txt,x,y,col){pops.push({txt:txt,x:x,y:y,life:1,col:col||"#fff"});},
  step:function(dt){for(var i=parts.length-1;i>=0;i--){var p=parts[i];p.life-=dt;if(p.life<=0){parts.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.g*dt;p.rot+=dt*4;}for(i=pops.length-1;i>=0;i--){pops[i].life-=dt*.9;pops[i].y-=55*dt;if(pops[i].life<=0)pops.splice(i,1);}},
  draw:function(c,tx,ty){for(var i=0;i<parts.length;i++){var p=parts[i],a=Math.max(0,p.life/p.max);c.globalAlpha=Math.min(1,a*1.4);var x=tx(p.x),y=ty(p.y);
    if(p.type==="smoke"){c.fillStyle=p.col;c.beginPath();c.arc(x,y,p.size*(1.8-a),0,6.3);c.fill();}
    else if(p.type==="star"){c.fillStyle=p.col;c.save();c.translate(x,y);c.rotate(p.rot);c.beginPath();for(var k=0;k<5;k++){c.lineTo(Math.cos(k*1.2566)*p.size,Math.sin(k*1.2566)*p.size);c.lineTo(Math.cos(k*1.2566+.628)*p.size*.4,Math.sin(k*1.2566+.628)*p.size*.4);}c.fill();c.restore();}
    else if(p.type==="paper"){c.fillStyle=p.col;c.save();c.translate(x,y);c.rotate(p.rot);c.fillRect(-p.size,-p.size*.5,p.size*2,p.size);c.restore();}
    else{c.fillStyle=p.col;c.beginPath();c.arc(x,y,p.size*.6,0,6.3);c.fill();}}
   c.globalAlpha=1;c.textAlign="center";c.lineJoin="round";
   for(i=0;i<pops.length;i++){var q=pops[i];c.globalAlpha=Math.min(1,q.life*2);c.font="1000 26px Nunito,sans-serif";c.strokeStyle=INK;c.lineWidth=7;c.strokeText(q.txt,tx(q.x),ty(q.y));c.fillStyle=q.col;c.fillText(q.txt,tx(q.x),ty(q.y));}
   c.globalAlpha=1;}};}
function bubble(c,txt,x,y,VW,alpha){c.font="900 15px Nunito,sans-serif";c.textAlign="center";var w=c.measureText(txt).width+26;x=Math.max(w/2+8,Math.min(VW-w/2-8,x));c.globalAlpha=alpha==null?1:alpha;c.fillStyle="#fff";rr(c,x-w/2,y-34,w,32,14);c.fill();line(c,3);c.beginPath();c.moveTo(x-8,y-3);c.lineTo(x-2,y+8);c.lineTo(x+6,y-3);c.fill();c.fillStyle=INK;c.fillText(txt,x,y-13);c.globalAlpha=1;}
/* ONE save slot: {coins,best,up:[...],extra:{}} */
function Save(def,cb){var S=def;GH.load(function(d){if(d&&typeof d==="object"){for(var k in d)S[k]=d[k];}cb(S);});return S;}
window.F={ac:ac,tone:tone,noise:noise,SFX:SFX,rr:rr,INK:INK,line:line,pick:pick,rnd:rnd,stage:stage,FX:FX,bubble:bubble,Save:Save};
})();
