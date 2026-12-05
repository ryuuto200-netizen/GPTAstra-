"use strict";
(() => {
  const $=id=>document.getElementById(id), rink=$("rink"), panel=$("panel"), TAU=2*Math.PI;
  const {circ,line,ellipse,text,colors}=Art;
  const clamp=Ice.clamp, reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const portrait=matchMedia("(max-width:600px) and (orientation:portrait)");
  let s=null, level=1, cpuDelay=0, restDelay=0, drag=null, frame=0, last=0, debt=0;
  let trace=[], sparks=[], seconds=0, panelKind="", enabled=false,audio=null;
  const load=k=>{try{return localStorage.getItem("ringshift."+k);}catch{return null;}};
  const save=(k,v)=>{try{localStorage.setItem("ringshift."+k,v);}catch{}};
  enabled=load("sound")==="on";
  const remembered=Number(load("level")??1);level=Number.isInteger(remembered)?clamp(remembered,0,2):1;
  function unlock(){
    if(!enabled)return;
    try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{}
  }
  function tone(f,d=.09,type="sine",vol=.05,end=f*.59){
    if(!enabled||!audio||audio.state!=="running")return;
    const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+d);
  }
  function soundLabel(){$("sound").textContent=enabled?"音 ON":"音 OFF";$("sound").setAttribute("aria-label","効果音を"+(enabled?"オフ":"オン"));$("sound").setAttribute("aria-pressed",String(enabled));}
  $("sound").onclick=()=>{enabled=!enabled;save("sound",enabled?"on":"off");unlock();tone(490);soundLabel();};soundLabel();
  const player=i=>s.mode==="solo"?(i===0?"あなた":"CPU"):"プレイヤー"+(i+1);
  const human=()=>s&&(s.mode==="duo"||s.side===0);
  const ready=()=>s&&s.phase==="aim"&&human()&&!panel.open;
  const current=()=>Ice.stages[Math.min(s.round,2)];
  const cap=()=>s.round>=3?2:6;
  function show(kind,body){
    drag=null;panelKind=kind;$("panelBody").innerHTML=body;
    if(!panel.open)panel.showModal();
  }
  function close(){panel.close();panelKind="";last=0;}
  const actions=html=>'<div class="dialogActions">'+html+'</div>';
  const button=(id,label,style="primary")=>'<button id="'+id+'" class="'+style+'">'+label+'</button>';
  function rules(){
    if(panel.open)return;
    show("rules",'<div class="eyebrow">HOW TO PLAY</div><h2>遊び方</h2><ol><li>盤面を狙う方向にスワイプ。長く引くほど強く、離すとディスクを投げます。</li><li>止まったディスクの中心が入ったリングで得点。外から<b>1・2・3点</b>。壁を使った反射や、相手の押し出しも有効です。</li><li>各ラウンドは交互に3投ずつ。全員が投げ終えた位置で得点が決まります。3ラウンドの合計で勝負！</li></ol><p>ボタンでも投球できます。PCでは ← → で方向、↑ ↓ で強さ、スペースで投球。</p>'+actions(button("ok","わかった")));
    $("ok").onclick=close;
  }
  $("how").onclick=rules;
  function goHome(){
    if(panel.open)close();s=null;drag=null;cancelAnimationFrame(frame);frame=0;$("game").hidden=true;$("lobby").hidden=false;document.body.classList.remove("playing");Art.poster($("space"));$("solo").focus({preventScroll:true});
  }
  $("brand").onclick=e=>{e.preventDefault();if(!s)return;if(s.phase==="completed"){goHome();return;}
    show("leave",'<div class="eyebrow">MATCH MENU</div><h2>試合を中断しますか？</h2><p>ホームに戻ると、この試合のスコアはリセットされます。</p>'+actions(button("resume","試合に戻る")+button("exit","ホームに戻る","secondary")));
    $("resume").onclick=close;$("exit").onclick=goHome;
  };
  function soloSetup(){
    const labels=["ビギナー","スタンダード","エース"];
    show("setup",'<div class="eyebrow">SOLO MATCH</div><h2>CPUと対戦</h2><p>対戦相手の強さを選んでください。</p><div class="levels">'+labels.map((v,i)=>'<button aria-pressed="'+(i===level)+'">'+v+'</button>').join("")+'</div>'+actions(button("start","試合開始")+button("back","戻る","secondary")));
    [...panel.querySelectorAll(".levels button")].forEach((b,i)=>b.onclick=()=>{level=i;save("level",i);[...b.parentNode.children].forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));});
    $("start").onclick=()=>start("solo");$("back").onclick=close;
  }
  $("solo").onclick=soloSetup;$("duo").onclick=()=>start("duo");
  function start(mode){
    if(panel.open)close();unlock();
    s={mode,round:0,bank:[0,0],stones:[],played:0,side:0,phase:"aim",angle:0,power:55};
    $("lobby").hidden=true;$("game").hidden=false;document.body.classList.add("playing");
    $("name0").textContent=player(0);$("name1").textContent=player(1);
    nextRound();cancelAnimationFrame(frame);last=0;frame=requestAnimationFrame(loop);
  }
  function nextRound(){
    s.played=0;s.stones=[];s.side=s.round%2;s.phase="aim";s.angle=0;s.power=55;
    trace=[];sparks=[];drag=null;debt=0;cpuDelay=.75;$("fieldStatus").textContent="";
    update();rink.focus({preventScroll:true});
  }
  function update(){
    const stage=current(),score=Ice.tally(s.stones,stage);
    $("score0").textContent=s.bank[0]+score[0];$("score1").textContent=s.bank[1]+score[1];
    $("roundKicker").textContent=s.round<3?"ROUND":"OVERTIME";
    $("round").textContent=s.round<3?String(s.round+1).padStart(2,"0")+" / 03":"延長 "+(s.round-2);
    $("location").textContent=stage.name+"  /  "+stage.en;
    const n=Math.min(Math.floor(s.played/2)+1,cap()/2);
    $("turn").textContent=player(s.side)+"の投球　"+n+"/"+(cap()/2);
    $("instruction").textContent=s.phase==="rolling"?"ディスクが止まるまで待とう":human()?"狙う方向へスワイプして離す":"CPUがコースを選んでいます";
    $("power").value=s.power;$("powerText").textContent=Math.round(s.power)+"%";
    for(const id of ["left","right","fire","power"])$(id).disabled=s.phase!=="aim"||!human();
  }
  function shot(angle,power){
    const p=Ice.launch(s.stones,s.side,angle,power);
    trace=[{x:p.x,y:p.y}];s.phase="rolling";s.angle=angle;s.power=power;restDelay=.35;drag=null;debt=0;
    $("fieldStatus").textContent="";tone(310,.16,"triangle",.07,110);update();
  }
  function finishShot(){
    const latest=s.stones[s.stones.length-1],value=Ice.points(latest,current());
    if(value>0)tone([0,460,570,740][value],.18,"sine",.05,920);
    s.played++;trace=[];
    if(s.played===cap()){finishRound();return;}
    $("fieldStatus").textContent=player(s.side)+"のディスク　"+value+"点圏";
    s.side=1-s.side;s.phase="aim";s.angle=0;s.power=55;cpuDelay=.90;update();
  }
  function finishRound(){
    const score=Ice.tally(s.stones,current()),total=score.map((v,i)=>v+s.bank[i]);
    s.phase="completed";update();
    const finished=s.round>=2&&total[0]!==total[1],tie=s.round>=2&&!finished;
    const title=finished?player(total[0]>total[1]?0:1)+"の勝利！":tie?"同点、延長戦へ":"ラウンド "+(s.round+1)+" 終了";
    const detail=finished?"3ラウンド"+(s.round>2?"と延長戦":"")+"の合計得点":tie?"延長は1人1投。決着がつくまで続きます。":"今回の得点　"+player(0)+" ＋"+score[0]+"　"+player(1)+" ＋"+score[1];
    show("result",'<div class="eyebrow">'+(finished?"MATCH RESULT":"ROUND RESULT")+'</div><h2>'+title+'</h2><p>'+detail+'</p><div class="result"><strong>'+total[0]+'</strong><span>合計</span><strong>'+total[1]+'</strong></div>'+actions(button("advance",finished?"もう一度対戦":tie?"延長戦へ":"次のラウンドへ")+button("exit","ホームに戻る","secondary")));
    $("advance").onclick=()=>{if(finished){start(s.mode);return;}close();s.bank=total;s.round++;nextRound();};$("exit").onclick=goHome;
  }
  panel.addEventListener("cancel",e=>{e.preventDefault();if(panelKind!=="result")close();});
  function hit(x,y,speed){
    if(speed<42)return;tone(clamp(speed*1.5,135,800),.065,"triangle",Math.min(.055,speed/7000));
    if(!reduced.matches)for(let i=0;i<6;i++){const a=Math.random()*TAU,m=25+Math.random()*70;sparks.push({x,y,vx:Math.cos(a)*m,vy:Math.sin(a)*m,life:.22});}
  }
  function geometry(){
    const w=rink.clientWidth,h=rink.clientHeight,rot=!portrait.matches,k=Math.min(w/(rot?Ice.H:Ice.W),h/(rot?Ice.W:Ice.H));
    return {w,h,k,rot};
  }
  function worldPoint(e){
    const rect=rink.getBoundingClientRect(),{w,h,k,rot}=geometry(),x=(e.clientX-rect.left-w/2)/k,y=(e.clientY-rect.top-h/2)/k;
    return rot?{x:y+Ice.W/2,y:-x+Ice.H/2}:{x:x+Ice.W/2,y:y+Ice.H/2};
  }
  rink.onpointerdown=e=>{if(!ready()||drag||e.button!==0)return;unlock();rink.focus({preventScroll:true});rink.setPointerCapture(e.pointerId);drag={id:e.pointerId,start:worldPoint(e),moved:false};};
  function aim(e){
    const pt=worldPoint(e),dx=pt.x-drag.start.x,dy=pt.y-drag.start.y,len=Math.hypot(dx,dy);
    drag.moved=len>=13;if(!drag.moved)return;
    s.angle=Math.atan2(dx,-dy);s.power=clamp(Math.round(len/2.65),10,100);update();
  }
  rink.onpointermove=e=>{if(drag?.id===e.pointerId&&ready())aim(e);};
  rink.onpointerup=e=>{if(drag?.id!==e.pointerId||!ready())return;aim(e);const moved=drag.moved;drag=null;if(moved)shot(s.angle,s.power);};
  rink.onpointercancel=rink.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  function rotate(d){if(ready()){s.angle+=d;update();}}
  $("left").onclick=()=>rotate(-Math.PI/36);$("right").onclick=()=>rotate(Math.PI/36);
  $("fire").onclick=()=>{if(ready()){unlock();shot(s.angle,s.power);}};
  $("power").oninput=e=>{if(ready()){s.power=Number(e.target.value);update();}};
  document.addEventListener("keydown",e=>{
    if(!ready()||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==="INPUT")return;
    if(e.code==="Space"&&e.target.tagName==="BUTTON")return;
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code))return;
    e.preventDefault();if(e.code==="Space"){if(!e.repeat){unlock();shot(s.angle,s.power);}return;}
    if(e.code==="ArrowLeft")rotate(-Math.PI/90);if(e.code==="ArrowRight")rotate(Math.PI/90);
    if(e.code==="ArrowUp"||e.code==="ArrowDown"){s.power=clamp(s.power+(e.code==="ArrowUp"?2:-2),10,100);update();}
  });
  let boardCache=null;
  function boardImage(stage,rot,scale){
    const resolution=Math.min(3,Math.max(1,Math.ceil(scale*(devicePixelRatio||1))));
    if(boardCache?.stage===stage&&boardCache.rot===rot&&boardCache.resolution===resolution)return boardCache.canvas;
    const canvas=document.createElement("canvas");
    canvas.width=Ice.W*resolution;canvas.height=Ice.H*resolution;
    const c=canvas.getContext("2d");c.scale(resolution,resolution);
    const ground=c.createLinearGradient(0,0,480,820);ground.addColorStop(0,"#3d3042");ground.addColorStop(.55,"#30293d");ground.addColorStop(1,"#242435");
    c.fillStyle=ground;c.fillRect(20,20,440,780);
    const [tx,ty]=stage.target;
    c.save();c.beginPath();c.rect(22,22,436,776);c.clip();
    const rand=Art.seeded(198);for(let i=0;i<240;i++){const x=rand()*480,y=rand()*820,r=rand()*1.25;circ(c,x,y,r+.15,"#f5dac72d");}
    for(let i=0;i<9;i++)line(c,40+i*50,24,40+i*50,796,"#b0a1ab12");
    for(let y=45;y<800;y+=50)line(c,24,y,456,y,"#b0a1ab12");
    for(let i=0;i<3;i++){
      const rad=Ice.radii[2-i];circ(c,tx,ty,rad,["#625265","#976b6e","#df9978"][i]);ellipse(c,tx,ty,rad,rad);c.strokeStyle=["#b4999e","#e0b59e","#ffcf9b"][i];c.lineWidth=2;c.stroke();
      if(i===0){ellipse(c,tx,ty,rad-7,rad-7);c.setLineDash([2,6]);c.strokeStyle="#d5bcc386";c.stroke();c.setLineDash([]);}
    }
    for(let a=0;a<60;a++){const ang=a*TAU/60,r=151;line(c,tx+Math.cos(ang)*r,ty+Math.sin(ang)*r,tx+Math.cos(ang)*(r+(a%5===0?7:2)),ty+Math.sin(ang)*(r+(a%5===0?7:2)),"#d7c6bd82",1);}
    function label(str,x,y,size,ink){c.save();c.translate(x,y);if(rot)c.rotate(-Math.PI/2);text(c,str,0,0,size,ink);c.restore();}
    label("3",tx,ty+4,17,"#483643");label("2",tx+56,ty+4,13,"#f4d1b9");label("1",tx+108,ty+4,13,"#ebd0cc");
    c.setLineDash([5,8]);line(c,40,602,440,602,"#cfc6bf6e");c.setLineDash([]);
    for(const [x,y,r] of stage.rocks){
      circ(c,x+3,y+4,r+2,"#15122299");circ(c,x,y,r,"#887787");circ(c,x,y,r-3,"#443c50");
      ellipse(c,x,y,r-7,r-7);c.setLineDash([4,4]);c.strokeStyle="#e8b29d";c.lineWidth=2;c.stroke();c.setLineDash([]);
      line(c,x-5,y,x+5,y,"#efc1a4");line(c,x,y-5,x,y+5,"#efc1a4");
    }
    c.restore();
    for(const [off,ink,width] of [[24,"#ecb099",3],[19,"#715b70",2],[13,"#453a50",1]]){
      c.strokeStyle=ink;c.lineWidth=width;c.strokeRect(off,off,480-2*off,820-2*off);
    }
    for(let y=50;y<786;y+=17){for(const x of [14,466])line(c,x,y,x,y+5,"#ae8d916e",2);}
    boardCache={stage,rot,resolution,canvas};return canvas;
  }
  function paint(){
    const {c}=Art.ctxSize(rink),{w,h,k,rot}=geometry();if(!k)return;
    c.fillStyle="#161422";c.fillRect(0,0,w,h);
    c.save();c.translate(w/2,h/2);if(rot)c.rotate(Math.PI/2);c.scale(k,k);c.translate(-240,-410);
    const stage=current();
    c.drawImage(boardImage(stage,rot,k),0,0,Ice.W,Ice.H);
    c.save();c.beginPath();c.rect(22,22,436,776);c.clip();
    const origin=Ice.spawn(s.stones);
    if(s.phase==="aim"){
      const a=s.angle,ox=origin.x,oy=origin.y,speed=180+s.power*7;
      const len=48+Math.min(speed*speed/684,900)*.18;
      c.setLineDash([5,8]);line(c,ox,oy,ox+Math.sin(a)*len,oy-Math.cos(a)*len,colors[s.side],2);c.setLineDash([]);
      const pulse=reduced.matches?0:Math.sin(seconds*3.8)*3;
      ellipse(c,ox,oy,25+pulse,25+pulse);c.strokeStyle=colors[s.side];c.lineWidth=1.2;c.stroke();
    }
    if(trace.length>1&&!reduced.matches){
      for(let i=1;i<trace.length;i++){c.globalAlpha=i/trace.length*.45;line(c,trace[i-1].x,trace[i-1].y,trace[i].x,trace[i].y,colors[s.side],2+3*i/trace.length);}c.globalAlpha=1;
    }
    function stone(p){
      circ(c,p.x+2,p.y+4,17,"#110e1ba8");circ(c,p.x,p.y,17,"#161322");circ(c,p.x,p.y,15,colors[p.side]);circ(c,p.x,p.y,11,p.side?"#317d80":"#ac453c");circ(c,p.x,p.y,8,colors[p.side]);
      c.save();c.translate(p.x,p.y);if(rot)c.rotate(-Math.PI/2);
      if(p.side===0){c.beginPath();c.moveTo(0,-5);c.lineTo(5,4);c.lineTo(-5,4);c.closePath();c.fillStyle="#733e3b";c.fill();}
      else {c.fillStyle="#245e65";c.fillRect(-3.5,-3.5,7,7);}c.restore();
    }
    for(const p of s.stones)stone(p);
    if(s.phase==="aim")stone({...origin,side:s.side});
    for(const q of sparks){c.globalAlpha=clamp(q.life/.22,0,1);circ(c,q.x,q.y,2.3,"#ffe2ad");}c.globalAlpha=1;
    c.restore();
    c.restore();
  }
  function loop(now){
    if(!s)return;
    const elapsed=last?clamp((now-last)/1000,0,.25):0;last=now;
    if(!panel.open&&!document.hidden){
      seconds+=elapsed;
      if(s.phase==="aim"&&!human()){
        cpuDelay-=elapsed;if(cpuDelay<=0){const choice=Ice.cpu(s.stones,current(),level);shot(choice.angle,choice.power);}
      }else if(s.phase==="rolling"){
        debt+=elapsed;while(debt>=Ice.dt&&s.phase==="rolling"){
          const moving=Ice.step(s.stones,current(),hit);
          if(!moving){restDelay-=Ice.dt;if(restDelay<=0){finishShot();break;}}
          debt-=Ice.dt;
        }
        if(s.phase==="rolling"){const p=s.stones[s.stones.length-1];trace.push({x:p.x,y:p.y});if(trace.length>20)trace.shift();}
      }
      for(const q of sparks){q.life-=elapsed;q.x+=q.vx*elapsed;q.y+=q.vy*elapsed;}sparks=sparks.filter(q=>q.life>0);
    }
    paint();frame=requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange",()=>{last=0;drag=null;});
  let coverFrame;const repaint=()=>{cancelAnimationFrame(coverFrame);coverFrame=requestAnimationFrame(()=>{if(!s)Art.poster($("space"));});};
  new ResizeObserver(repaint).observe($("space"));repaint();
})();
