'use strict';

// Orthographic product view. X and Z span the plates, Y is height.
// Each slab is convex and the layers never intersect, so we can draw back to front.
function mountStack(host){
 const canvas=host.querySelector('canvas'), button=host.querySelector('button');
 const ctx=canvas.getContext('2d'), hint=host.querySelector('.stack-mode');
 if(!ctx){host.hidden=true;return}
 const {PI,cos,sin,abs,min,max,sqrt,pow}=Math;
 const clamp=(v,lo,hi)=>max(lo,min(hi,v));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const resting=.61;
 let angle=resting,tilt=.43,openness=0,expanded=false,frame=0,drag=null;
 let c,s,pitch,lift,spread;
 const metal=['#494b4d','#a2a4a8','#e9e9e8','#bdbec1','#85868a','#d5d6d9','#57585e'];
 const graphite=['#18191b','#424347','#242529','#151619','#343538','#1d1e22','#0a0a0a'];
 const ruby=['#810701','#ff362c','#cc0903','#ff5044','#c10702','#fe2e21','#6f0500'];

 function gradient(x0,y0,x1,y1,colors){
  const g=ctx.createLinearGradient(x0,y0,x1,y1);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g
 }
 function disc(x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fillStyle=color;ctx.fill()
 }
 function line(points,color,width=1){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(const point of points.slice(1))ctx.lineTo(...point);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 function halo(x,y,rx,ry,color){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,color);glow.addColorStop(1,'#0000');
  disc(0,0,1,glow);ctx.restore()
 }
 function flat(y,paint){
  ctx.save();ctx.transform(c,s*pitch,-s,c*pitch,0,-y*lift);paint();ctx.restore()
 }
 function face(size,r,fill,edge,thickness=1){
  ctx.beginPath();ctx.roundRect(-size,-size,size*2,size*2,r);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(edge){ctx.strokeStyle=edge;ctx.lineWidth=thickness;ctx.stroke()}
 }
 // The front silhouette consists of a tangent on each side and the visible
 // arcs between them. Shade the arc normals with a fixed studio light.
 function slab(y,size,height,r,material,cap,edge){
  const half=size-r,top=-y*lift,bottom=top+height*lift;
  const rim=[];
  function point(x,z,nx,nz){
   rim.push({x:c*x-s*z,d:(s*x+c*z)*pitch,normal:c*nx-s*nz})
  }
  for(let corner=0;corner<4;corner++){
   const start=corner*PI/2,mid=start+PI/4;
   const x=half*Math.sign(cos(mid)),z=half*Math.sign(sin(mid));
   for(let i=0;i<=30;i++){
    const a=start+i*PI/60,nx=cos(a),nz=sin(a);
    if(s*nx+c*nz>=-1e-7)point(x+r*nx,z+r*nz,nx,nz)
   }
   for(const side of [-1,1]){
    const nx=c*side,nz=-s*side;
    if(x*nx>=-1e-8&&z*nz>=-1e-8)point(x+r*nx,z+r*nz,nx,nz)
   }
  }
  rim.sort((a,b)=>a.x-b.x);
  const left=rim[0].x,right=rim.at(-1).x;
  const shade=ctx.createLinearGradient(left,0,right,0);
  for(const v of rim){
   const n=v.normal,f=(v.x-left)/(right-left);
   const spec=pow(max(0,1-abs(n+.34)),17)+.8*pow(max(0,1-abs(n-.88)),23);
   const lum=clamp(108-56*n+140*spec+45*f+30*cos(f*8),15,254);
   let color='rgb('+lum+','+(lum+1)+','+(lum+5)+')';
   if(material===graphite)color='rgb('+lum*.22+','+lum*.225+','+lum*.25+')';
   if(material===ruby)color='rgb('+(128+lum*.64)+','+(lum*.14)+','+(lum*.09)+')';
   shade.addColorStop(clamp(f,0,1),color)
  }
  ctx.beginPath();
  for(const v of rim)ctx.lineTo(v.x,top+v.d-.25);
  for(let i=rim.length-1;i>=0;i--)ctx.lineTo(rim[i].x,bottom+rim[i].d);
  ctx.closePath();ctx.fillStyle=shade;ctx.fill();
  ctx.save();ctx.clip();
  const film=ctx.createLinearGradient(0,top,0,bottom+right*pitch);
  film.addColorStop(0,'#ffffff4a');film.addColorStop(.66,'#0000');film.addColorStop(1,'#0006');
  ctx.fillStyle=film;ctx.fillRect(left,top-2*right,2*right,4*right);ctx.restore();
  line(rim.map(v=>[v.x,bottom+v.d-.6]),material===ruby?'#ff6259':'#0009',1.4);
  line(rim.map(v=>[v.x,bottom+v.d-1.8]),'#ffffff30',.6);
  flat(y,()=>{
   const fill=cap||gradient(-size*c,size*s,size*c,-size*s,material);
   face(size,r,fill,edge||'#ffffff97',1.3)
  })
 }
 // Side details stay on their physical face as the stack turns.
 function walls(y,size,paint){
  for(let i=0;i<4;i++){
   const a=angle+i*PI/2,n=cos(a);
   if(n<=.02)continue;
   ctx.save();ctx.transform(n,sin(a)*pitch,0,lift,-size*sin(a),size*n*pitch-y*lift);
   paint(i);ctx.restore()
  }
 }
 function fasteners(dark){
  for(const x of [-85,85])for(const z of [-85,85]){
   disc(x,z+.8,4.4,'#ffffff9c');disc(x,z,4.3,'#171719');
   disc(x,z,3.4,gradient(x-2,z-2,x+2,z+3,dark?graphite:metal));
   line([[x-1.6,z+1.6],[x+1.6,z-1.6]],'#16171a',1.3)
  }
 }
 function base(y){
  slab(y-11,102,5,22,graphite);
  slab(y+9,110,21,26,graphite,'#2c2d31','#797a7f');
  walls(y+9,110,i=>{
   for(let k=-79;k<=(i%2?77:37);k+=5){
    ctx.beginPath();ctx.roundRect(k,4,2.65,12,1.3);ctx.fillStyle='#080809';ctx.fill();
    ctx.strokeStyle='#ffffff26';ctx.lineWidth=.65;ctx.stroke()
   }
   if(i%2===0){
    ctx.fillStyle='#111';ctx.fillRect(49,6,28,7);
    for(let k=52;k<76;k+=4)disc(k,9.6,1.15,k===72?'#ff392e':'#f3f4f5')
   }
  });
  slab(y+12,109,3,25,metal,'#252529');
  flat(y+12,()=>{
   face(100,18,'#111215','#55565a');
   for(let i=-72;i<75;i+=9){
    line([[i,98],[i,80],[i*.8,66],[i*.8,-66],[i,-80],[i,-98]],'#55565a',1.3);
    disc(i,93,1.8,'#88898b')
   }
   face(76,15,'#28292a','#747578');fasteners(true);
   halo(0,15,135,115,'#fb1909c9')
  })
 }
 function core(){
  halo(0,9,172,95,'#ff180f55');
  slab(-5,99,6,21,ruby,'#ff3122','#ff9789');
  slab(7,103,13,23,ruby,'#f02d21','#ff9d8f');
  walls(7,103,()=>{
   ctx.fillStyle='#ff6b5566';ctx.fillRect(-78,2,156,1);
   for(let i=-75;i<=75;i+=3){
    ctx.fillStyle=i%2?'#ff776633':'#ffa89a66';ctx.fillRect(i,3,1,7)
   }
  });
  flat(7,()=>{
   face(99,19,'#d0160c','#ff8f80',1.5);face(93,15,'#a90900','#ff7059',1.5);
   for(let i=-72;i<=72;i+=6)for(const sign of [-1,1]){
    line([[i,sign*91],[i,sign*80],[i*.76,sign*62]],'#ff6450',1.2);
    disc(i,sign*85,1.2,'#ffc1ac')
   }
   face(64,14,'#ff5a43','#ffab92',2);
   halo(0,0,110,110,'#ffddb5')
  })
 }
 function lid(y){
  slab(y-7,102,5,22,graphite,'#151518');
  slab(y+9,110,16,26,metal,'#c9cacc');
  walls(y+9,110,i=>{
   if(i%2===0){
    ctx.fillStyle='#111216';ctx.beginPath();ctx.roundRect(-23,4,46,8,4);ctx.fill();
    for(let k=-18;k<=18;k+=4.5)disc(k,8,1.22,k>12?'#fe4235':'#dedfe1')
   }else{
    for(let k=-68;k<68;k+=3.5){
     ctx.fillStyle='#11111185';ctx.fillRect(k,4,.8,k%7===0?8:5)
    }
   }
  });
  flat(y+9,()=>{
   const g=gradient(-100*c-50*s,100*s-50*c,100*c+50*s,-100*s+50*c,
    ['#999b9f','#fbfbfb','#dedfe0','#b8babe','#f6f6f7']);
   face(109,25,g,'#ffffffdb',1.7);
   face(104,21,null,'#505156',1.1);face(102,20,null,'#f6f6f6',1.3);
   for(let i=-92;i<=92;i+=5)for(let j=-92;j<=92;j+=5){
    const dist=i*i+j*j;
    if(dist<4800||max(abs(i),abs(j))>78&&min(abs(i),abs(j))>74)continue;
    disc(i,j,1.05,'#383a3e')
   }
   fasteners(false);
   disc(0,0,68,'#737579');disc(0,0,66.8,gradient(-42,-50,43,48,metal));
   disc(0,0,62,'#09090a');disc(0,0,60,gradient(-55,-45,52,53,graphite));
   for(let i=0;i<60;i++){
    const a=i*PI/30;disc(54*cos(a),54*sin(a),i%5===0 ? 1.35 : .62,'#bcbec1')
   }
   // Three linked stations etched into the dial.
   ctx.lineCap='round';ctx.lineJoin='round';
   line([[-32,12],[-32,4],[-4,-20],[6,-20],[32,5],[32,13]],'#e1e2e3',4.5);
   for(const [x,z] of [[-32,14],[32,14],[0,-19]]){
    disc(x,z,12,'#101113');disc(x,z,10,x===0?'#ff3a29':'#f9f9f9');
    if(x!==0)disc(x,z,5,'#1c1d1e')
   }
  })
 }
 function render(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=min(3,max(2,window.devicePixelRatio||1));
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
  c=cos(angle);s=sin(angle);pitch=sin(tilt);lift=cos(tilt);
  spread=48+openness*32;
  const half=84*(abs(c)+abs(s))+26;
  const scale=min(W/(315+125*openness),H/(2*(146*pitch+(spread+18)*lift)+12));
  const center=W*(.5-.135*openness);
  ctx.setTransform(scale,0,0,scale,center,H*.49);
  halo(0,spread*lift+half*pitch+8,162,17,'#000d');
  base(-spread);core();lid(spread);
  if(openness>.05){
   ctx.save();ctx.globalAlpha=openness;
   const margin=min(half*.8,101);
   const end=(W*.78-center)/scale;
   for(const [level,text] of [[1,'Request'],[0,'Tools'],[-1,'Result']]){
    const y=-level*spread*lift;
    line([[margin,y],[end-8,y]],'#eeeff2b8',1);
    disc(margin,y,4,'#111');disc(margin,y,2.2,level===0?'#ff3729':'#fff');
    ctx.font='500 '+clamp(13*dpr/scale,14,20)+'px Arial, sans-serif';ctx.textBaseline='middle';
    ctx.fillStyle='#fff';ctx.fillText(text,end,y,(W*.975-center)/scale-end)
   }
   ctx.restore()
  }
 }

 function transition(targetAngle,targetTilt,targetOpen,ms){
  cancelAnimationFrame(frame);
  const start=performance.now(),a=angle,b=tilt,k=openness;
  function tick(time){
   if(!host.isConnected)return;
   const t=reduced.matches?1:clamp((time-start)/ms,0,1);
   const f=1-pow(1-t,3);
   angle=a+(targetAngle-a)*f;tilt=b+(targetTilt-b)*f;openness=k+(targetOpen-k)*f;
   render();
   if(t<1)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 function toggle(){
  expanded=!expanded;
  button.setAttribute('aria-pressed',String(expanded));
  hint.textContent=expanded?'Close layers':'See layers';
  transition(angle,expanded ? .33 : .43,Number(expanded),420)
 }
 button.addEventListener('click',e=>{
  if(e.detail!==0&&drag?.moved){e.preventDefault();return}
  toggle()
 });
 canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  cancelAnimationFrame(frame);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:angle,t:tilt,moved:false};
  canvas.setPointerCapture(e.pointerId)
 });
 canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId||!canvas.hasPointerCapture(e.pointerId))return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;angle=drag.a+dx*PI*1.6/canvas.clientWidth;
  tilt=clamp(drag.t+dy*.004,.25,.66);
  cancelAnimationFrame(frame);frame=requestAnimationFrame(render)
 });
 function end(e){
  if(drag?.id!==e.pointerId)return;
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  drag.id=null;
  if(openness!==Number(expanded))transition(angle,tilt,Number(expanded),220)
 }
 canvas.addEventListener('pointerup',end);
 canvas.addEventListener('pointercancel',end);
 button.addEventListener('pointerdown',e=>{if(e.target!==canvas)drag=null});
 button.addEventListener('keydown',e=>{
  const delta={ArrowLeft:-1,ArrowRight:1}[e.key];
  if(delta){e.preventDefault();transition(angle+delta*PI/6,tilt,Number(expanded),180)}
  if(e.key==='Home'){e.preventDefault();transition(resting,.43,Number(expanded),280)}
 });
 const observer=new ResizeObserver(render);
 observer.observe(canvas);
 if(!reduced.matches&&host.dataset.animate==='yes'){
  angle=resting-.5;render();transition(resting,tilt,0,900)
 }else render();
 return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
}
