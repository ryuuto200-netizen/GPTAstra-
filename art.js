"use strict";
const Art = (() => {
  const TAU=2*Math.PI;
  const colors=["#ff7956","#83dfda"];
  function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
  function ctxSize(canvas,max=2) {
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,max);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
    const c=canvas.getContext("2d");c.setTransform(d,0,0,d,0,0);return {c,w,h};
  }
  function ellipse(c,x,y,rx,ry,rotation=0,a=0,b=TAU){c.beginPath();c.ellipse(x,y,rx,ry,rotation,a,b);}
  function circ(c,x,y,r,fill){ellipse(c,x,y,r,r);c.fillStyle=fill;c.fill();}
  function line(c,x,y,tx,ty,ink,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.strokeStyle=ink;c.lineWidth=width;c.stroke();}
  function text(c,s,x,y,size,ink,align="center"){c.fillStyle=ink;c.font='bold '+size+'px ui-monospace,monospace';c.textAlign=align;c.fillText(s,x,y);}
  let planet;
  function surface(){
    if(planet)return planet;
    const n=600,rand=seeded(3407),map=new Float32Array(256*256);
    for(let i=0;i<map.length;i++)map[i]=rand();
    function noise(x,y){
      const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
      const get=(i,j)=>map[(i&255)+((j&255)<<8)];
      return (get(a,b)*(1-u)+get(a+1,b)*u)*(1-v)+(get(a,b+1)*(1-u)+get(a+1,b+1)*u)*v;
    }
    const s=document.createElement("canvas");s.width=s.height=n;const c=s.getContext("2d"),im=c.createImageData(n,n),pixels=im.data;
    const stops=[[18,17,32],[46,37,61],[84,57,76],[145,87,90],[207,135,109],[251,195,144],[255,222,168]];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const xx=(x+.5-n/2)/(n/2-2),yy=(y+.5-n/2)/(n/2-2),r=xx*xx+yy*yy;if(r>1)continue;
      const z=Math.sqrt(1-r),u=xx*3.8+z*.45,v=yy*4.9;
      const cloud=noise(u+46,v+29)*.45+noise(u*3.3+z*2,v*3.3)*.28+noise(u*8,v*8)*.15+noise(u*20,v*20)*.08;
      const bands=Math.sin(yy*39+xx*11+cloud*19+z*5)*.035;
      const lum=Math.max(0,Math.min(.999, .29+(-xx*.67-yy*.58+z*.34)*.45+(cloud-.45)*.89+bands+(rand()-.5)*.067));
      const k=lum*6,j=Math.floor(k),f=k-j,idx=(y*n+x)*4;
      for(let ch=0;ch<3;ch++)pixels[idx+ch]=stops[j][ch]*(1-f)+stops[j+1][ch]*f;
      pixels[idx+3]=Math.min(255,(1-Math.sqrt(r))*n*175);
    }
    c.putImageData(im,0,0);planet=s;return s;
  }
  function poster(canvas){
    const {c,w,h}=ctxSize(canvas);if(!w||!h)return;
    const mobile=w<600,rand=seeded(663),cx=w*(mobile?.75:.735),cy=h*(mobile?.64:.49),r=Math.min(w*(mobile?.29:.20),h*(mobile?.31:.435));
    const sky=c.createLinearGradient(0,0,w,h);sky.addColorStop(0,"#191827");sky.addColorStop(.56,"#272037");sky.addColorStop(1,"#201a2b");c.fillStyle=sky;c.fillRect(0,0,w,h);
    const halo=c.createRadialGradient(cx-r*.5,cy-r*.4,0,cx,cy,r*1.78);halo.addColorStop(0,"#b36c664d");halo.addColorStop(1,"#a4595a00");c.fillStyle=halo;c.fillRect(0,0,w,h);
    for(let i=0;i<w*h/580;i++){const x=rand()*w,y=rand()*h,sz=rand();circ(c,x,y,sz*1.05+.22,'rgba(239,220,205,'+(sz*.55+.12)+')');if(sz>.986){line(c,x-3,y,x+3,y,'#ffdec78a');line(c,x,y-3,x,y+3,'#ffdec78a');}}
    c.save();c.translate(cx,cy);c.rotate(-.31);
    for(let j=0;j<3;j++){ellipse(c,0,0,r*(2.04+j*.23),r*(.81+j*.14));c.strokeStyle=j===0?"#d1a29565":"#9577864d";c.setLineDash(j===1?[3,5]:[]);c.lineWidth=.8;c.stroke();}
    c.setLineDash([]);c.restore();
    function belts(front){
      c.save();c.translate(cx,cy);c.rotate(-.32);
      for(let i=0;i<=68;i++){const a=i/68;ellipse(c,0,0,r*(1.21+a*.61),r*(.21+a*.15),0,front?0:Math.PI,front?Math.PI:TAU);const gap=(i>26&&i<33)||(i>53&&i<57);c.strokeStyle=gap?'#2a22347a':i%7===0?'#f4cd9dc9':i%3===0?'#b87c7ddb':i%4===0?'#dba18aed':'#775669d6';c.lineWidth=r*.0065;c.stroke();}
      c.restore();
    }
    belts(false);c.drawImage(surface(),cx-r,cy-r,2*r,2*r);belts(true);
    const mx=cx-r*1.38,my=cy-r*.72;const moon=c.createRadialGradient(mx-r*.025,my-r*.036,0,mx,my,r*.096);moon.addColorStop(0,"#ffdaa2");moon.addColorStop(.52,"#c78b78");moon.addColorStop(1,"#493651");circ(c,mx,my,r*.095,moon);
    // A layered, engraved lunar horizon gives the orbital poster its foreground.
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w+3;x+=3){
        const t=x/w,base=h*(.89+.047*j+.018*Math.sin(t*13+j)-.11*Math.pow(t,3));
        const wave=(Math.sin(t*15+j*7)*.018+Math.sin(t*39+j*9)*.009+Math.cos(t*104+j*4)*.004)*h;
        c.lineTo(x,base+wave+rand()*1.3);
      }
      c.lineTo(w,h);c.closePath();c.fillStyle=["#53404e","#332a3e","#191724"][j];c.fill();c.lineWidth=.8;c.strokeStyle=["#c5958070","#96758260","#74667866"][j];c.stroke();
    }
  }
  return {colors,ctxSize,ellipse,circ,line,text,poster,seeded};
})();
