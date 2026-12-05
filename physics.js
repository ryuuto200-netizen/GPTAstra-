"use strict";
const Ice = (() => {
  const W = 480, H = 820, R = 16, dt = 1 / 120;
  const stages = [
    {name:"静かの海", en:"MARE TRANQUILLITATIS", target:[240,247], rocks:[]},
    {name:"双子の門", en:"GEMINI GATE", target:[240,232], rocks:[[124,423,29],[356,423,29]]},
    {name:"月の回廊", en:"LUNAR PASSAGE", target:[240,257], rocks:[[240,448,38],[86,286,21],[394,286,21]]}
  ];
  const radii = [39,84,143];
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  function spawn(stones) {
    for (const y of [676,720,624,568]) {
      for (const x of [240,196,284,152,328,108,372,64,416]) {
        if (stones.every(p=>Math.hypot(x-p.x,y-p.y)>2*R+2)) return {x,y};
      }
    }
    return {x:240,y:676};
  }
  function launch(stones,side,angle,power) {
    const start = spawn(stones), speed=180+power*7;
    const p={...start,vx:Math.sin(angle)*speed,vy:-Math.cos(angle)*speed,side};
    stones.push(p); return p;
  }
  function points(p,stage) {
    const d=Math.hypot(p.x-stage.target[0],p.y-stage.target[1]);
    return d<=radii[0]?3:d<=radii[1]?2:d<=radii[2]?1:0;
  }
  function tally(stones,stage) {
    const score=[0,0]; for(const p of stones) score[p.side]+=points(p,stage);
    return score;
  }
  function step(stones,stage,onHit) {
    for(const p of stones) {
      const speed=Math.hypot(p.vx,p.vy);
      if(speed>0) {
        const factor=Math.max(0,1-342*dt/speed);
        p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=factor;p.vy*=factor;
      }
      if(p.x<24+R||p.x>W-24-R) {
        const sign=p.x<W/2?1:-1;p.x=clamp(p.x,24+R,W-24-R);
        if(p.vx*sign<0){if(onHit)onHit(p.x,p.y,Math.abs(p.vx));p.vx*=-.87;}
      }
      if(p.y<24+R||p.y>H-24-R) {
        const sign=p.y<H/2?1:-1;p.y=clamp(p.y,24+R,H-24-R);
        if(p.vy*sign<0){if(onHit)onHit(p.x,p.y,Math.abs(p.vy));p.vy*=-.87;}
      }
      for(const [x,y,r] of stage.rocks) {
        const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy); if(d>=r+R)continue;
        const nx=d?dx/d:1,ny=d?dy/d:0;
        p.x=x+nx*(r+R);p.y=y+ny*(r+R);
        const dot=p.vx*nx+p.vy*ny;
        if(dot<0){p.vx-=1.86*dot*nx;p.vy-=1.86*dot*ny;if(onHit)onHit(p.x,p.y,-dot);}
      }
    }
    for(let i=0;i<stones.length;i++) for(let j=i+1;j<stones.length;j++) {
      const a=stones[i],b=stones[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(d>=2*R)continue;
      const nx=d?dx/d:1,ny=d?dy/d:0,half=(2*R-d)/2;
      a.x-=nx*half;a.y-=ny*half;b.x+=nx*half;b.y+=ny*half;
      const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(closing<=0) continue;
      const impulse=closing*.94;
      a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
      if(onHit)onHit((a.x+b.x)/2,(a.y+b.y)/2,closing);
    }
    return stones.some(p=>Math.hypot(p.vx,p.vy)>0.1);
  }
  function cpu(stones,stage,level) {
    const origin=spawn(stones),[cx,cy]=stage.target;
    const base=Math.atan2(cx-origin.x,origin.y-cy);
    const power=clamp((Math.sqrt(684*Math.hypot(cx-origin.x,cy-origin.y))-180)/7,10,100);
    const attempts=[18,55,105][level]; let best=-Infinity,choice={angle:base,power};
    for(let i=0;i<attempts;i++){
      const angle=i===0?base:base+(Math.random()-.5)*(i%3===0?2.8:1.05);
      const strength=i===0?power:clamp(power+(Math.random()-.42)*(i%3===0?79:33),10,100);
      const sim=stones.map(p=>({...p}));launch(sim,1,angle,strength);
      for(let t=0;t<540&&step(sim,stage);t++){}
      const score=tally(sim,stage);
      let quality=(score[1]-score[0])*2.5;
      for(const p of sim){
        const dist=Math.hypot(p.x-cx,p.y-cy);
        quality+=(p.side===1?1:-1)*Math.max(0,1-dist/200)*.65;
      }
      quality+=Math.random()*[1.1,.4,.08][level];
      if(quality>best){best=quality;choice={angle,power:strength};}
    }
    const jitter=[.21,.07,.015][level];
    return {angle:choice.angle+(Math.random()-.5)*jitter,power:clamp(choice.power+(Math.random()-.5)*jitter*80,10,100)};
  }
  return {W,H,R,dt,stages,radii,clamp,spawn,launch,points,tally,step,cpu};
})();
