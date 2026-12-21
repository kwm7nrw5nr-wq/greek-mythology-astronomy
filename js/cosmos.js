/* All world positions are in light-years. Camera distances are logarithmic.
   The projected scale is the shorter side of the focal plane, in light-years. */
(async () => {
'use strict';
const $=id=>document.getElementById(id), sky=$('sky'), ctx=sky.getContext('2d');
const {PI,sin,cos,log10,hypot,abs,min,max,sqrt}=Math, TAU=2*PI,D=PI/180;
const KM=9.46073e12, AU=149597870.7/KM, origin=[0,0,0];
const clamp=(x,a=0,b=1)=>max(a,min(x,b)), lerp=(a,b,t)=>a+(b-a)*t;
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function unit(v){return mul(v,1/hypot(...v))}
function equatorial([ra,dec,d]){return mul([cos(dec*D)*cos(ra*D),cos(dec*D)*sin(ra*D),sin(dec*D)],d)}
let seed=736281;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const noise=()=>rand()+rand()+rand()-1.5;
function sphere(r){const a=TAU*rand(),h=2*rand()-1,w=sqrt(1-h*h);return [r*w*cos(a),r*w*sin(a),r*h]}
const categories={planets:'行星',stars:'恆星',nebulae:'星雲',clusters:'星團',galaxies:'星系',structures:'宇宙結構','small-bodies':'小天體','dwarf-planets':'矮行星','dwarf-candidates':'矮行星候選'};
const objects=[],byId=new Map();
try{
 const lists=await Promise.all(Object.keys(categories).map(async key=>{
  const res=await fetch('data/'+key+'.json');
  if(!res.ok)throw Error(key);
  return (await res.json()).map(o=>({...o,key}));
 }));
 for(const o of lists.flat()){objects.push(o);byId.set(o.id,o)}
}catch(e){$('status').textContent='星圖資料載入失敗，請重新整理頁面。';return}
const sun=byId.get('sun'),mw=byId.get('milky-way');
// JPL approximate elements, J2000 epoch: a, e, i, L, longitude of perihelion and node.
const elements=[
 [.387099,.205636,7.005,252.25,77.458,48.331],[.723336,.006777,3.395,181.979,131.602,76.68],
 [1.000003,.016711,0,100.465,102.938,0],[1.52371,.093394,1.85,-4.553,-23.944,49.56],
 [5.202887,.048386,1.304,34.396,14.728,100.474],[9.536676,.053862,2.486,49.954,92.599,113.662],
 [19.18916,.047257,.773,313.238,170.954,74.017],[30.06992,.00859,1.77,-55.12,44.965,131.784]
];
function planet([a,e,i,L,p,n]){
 let E=(L-p)*D;
 for(let j=0;j<6;j++)E-=(E-e*sin(E)-(L-p)*D)/(1-e*cos(E));
 const w=(p-n)*D,b=23.439*D;n*=D;i*=D;
 function pos(t){
  const x=a*AU*(cos(t)-e),y=a*AU*sqrt(1-e*e)*sin(t);
  const u=x*cos(w)-y*sin(w),v=x*sin(w)+y*cos(w);
  const Y=u*sin(n)+v*cos(i)*cos(n),Z=v*sin(i);
  return [u*cos(n)-v*cos(i)*sin(n),Y*cos(b)-Z*sin(b),Y*sin(b)+Z*cos(b)]
 }
 return {pos:pos(E),orbit:Array.from({length:181},(_,j)=>pos(TAU*j/180))}
}
const stellar={B:'#87bdff',A:'#c1dbff',F:'#ffefd2',G:'#ffbb68',K:'#ff9550',M:'#ff7351'};
const planetColors=['#b5acaa','#f8db9a','#5ca4ff','#eb825c','#efc397','#f0dbaf','#88e2ec','#608eff'];
const galaxySizes={'milky-way':1e5,m31:2e5,m33:6e4,lmc:32000,smc:18000,m51:82000,m87:150000,m104:78000};
// Schematic reference points, not measured centroids.
const structures={
 'local-group':[origin,1.1e7],virgo:[equatorial([187.7,12.39,5.4e7]),9e7],
 'great-attractor':[equatorial([243,-60,1.9e8]),5.5e8],
 'local-void':[[1e7,-2.8e7,3.4e7],1.55e8],laniakea:[origin,7.6e8],
 'sloan-wall':[[6.5e8,7e8,-1.5e8],3.5e9],'cosmic-web':[origin,1.8e10],observable:[origin,1.34e11]
};
let planetIndex=0;
for(const o of objects){
 o.pos=o.sky?equatorial(o.sky):origin;
 o.radius=(o.physical?.diameterKm||0)/2/KM;
 if(o.key==='planets'){
  Object.assign(o,planet(elements[planetIndex]));o.color=planetColors[planetIndex++];
  o.view=o.radius*(o.id==='saturn'?9:5);
 }else if(o.key==='structures'){
  [o.pos,o.view]=o.model?[equatorial(o.model.center),o.model.view]:structures[o.id];o.color='#ffda97'
 }else if(o.region){
  o.view=o.viewAU*AU;o.color=o.id==='asteroid-belt'?'#ffc17b':'#8fe5ff';
  o.pin=mul([.25,.84,.38],o.view*.34)
 }else if(o.elements){
  Object.assign(o,planet(o.elements));
  o.color=({pluto:'#ba8668',eris:'#cedcf3',haumea:'#e6e5d9',makemake:'#cd7856',arrokoth:'#ab5943',sedna:'#d06647',vesta:'#baada3',bennu:'#787979'})[o.id]||['#b09684','#968989','#a09b91','#b47d62'][Math.floor(o.elements[2])%4];
  o.view=o.radius?o.radius*6:AU*.016
 }else if(o.key==='stars'){
  o.color=stellar[o.spectralType?.[0]]||'#ffb05c';o.view=o===sun?3.25e-7:o.sky[2]*.56
 }else{
  o.view=o.spanLy*1.82||galaxySizes[o.id]*1.75||o.sky[2]*.19;
  o.color=o.key==='galaxies'?'#becaff':o.key==='clusters'?'#ffe2a1':'#ff95bd'
 }
}
const high=log10(structures.observable[1]);
let zoom=log10(sun.view),goal=zoom,center=origin,yaw=-1.34,pitch=.81;
const stops=[
 ['太陽',sun.view],['行星軌道',4.1*AU,true],['太陽系',92*AU],['歐特雲',4.3,true],
 ['鄰近恆星',57],['星雲與星團',6500,true],['銀河系',2e5],['本星系群',1.1e7,true],
 ['超星系團',7.6e8,true],['宇宙網',1.8e10,true],['可觀測宇宙',structures.observable[1]]
];
let W,H,S,cx,cy,span,scale,axisX,axisY,axisZ;
function camera(){
 span=10**zoom;scale=S/span;
 axisX=[cos(yaw),-sin(yaw),0];axisY=[sin(yaw)*sin(pitch),cos(yaw)*sin(pitch),-cos(pitch)];
 axisZ=cross(axisX,axisY);
}
function project(v){
 const x=v[0]-center[0],y=v[1]-center[1],z=v[2]-center[2];
 const depth=(axisZ[0]*x+axisZ[1]*y+axisZ[2]*z)/span;
 if(depth>1.7||depth< -4)return null;
 const k=scale/(1-depth*.48);
 return [cx+k*(axisX[0]*x+axisX[1]*y),cy+k*(axisY[0]*x+axisY[1]*y+axisY[2]*z),k,depth]
}
function resize(){
 const dpr=min(2,window.devicePixelRatio||1);
 W=sky.clientWidth;H=sky.clientHeight;S=min(W,H);layoutStops();cx=W/2;cy=H*.46;
 sky.width=Math.round(W*dpr);sky.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);request()
}
function disk(x,y,r,paint){
 ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=paint;ctx.fill()
}
function halo(x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');disk(x,y,r,g)
}
function path(points,color,weight=1){
 let prev=false;ctx.beginPath();
 for(const p of points){
  const pt=project(p);
  if(!pt){prev=false;continue}
  if(prev)ctx.lineTo(pt[0],pt[1]);else ctx.moveTo(pt[0],pt[1]);prev=true
 }
 ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()
}
const background=Array.from({length:2200},()=>[...sphere(1),rand()**5,rand()]);
function backdrop(){
 ctx.fillStyle='#030611';ctx.fillRect(0,0,W,H);
 const fade=1-smooth((zoom-7)/3)*.79;
 halo(W*.18,H*.75,W*.51,'#1e305143');halo(W*.81,H*.21,W*.44,'#22244442');
 for(const [x,y,z,r,t] of background){
  let d=x*axisZ[0]+y*axisZ[1]+z*axisZ[2];
  if(d>0)continue;
  let u=cx+(x*axisX[0]+y*axisX[1])*W*.74,v=cy+(x*axisY[0]+y*axisY[1]+z*axisY[2])*H*.74;
  const size=.58+r*1.32;
  ctx.globalAlpha=fade*(t*.55+.32);ctx.fillStyle=t>.85?'#ffe2cb':'#c8dbff';ctx.fillRect(u,v,size,size);
  if(r>.88)halo(u+1,v+1,6,'#98bdff69')
 }
 ctx.globalAlpha=1
}
// Cached sprites for rendering luminous particles with additive blending.
const sprites=new Map();
function sprite(color){
 if(sprites.has(color))return sprites.get(color);
 const c=document.createElement('canvas');c.width=c.height=48;
 const g=c.getContext('2d'),grad=g.createRadialGradient(24,24,0,24,24,24);
 for(const [t,a] of [[0,'ff'],[.14,'c5'],[.4,'41'],[1,'00']])grad.addColorStop(t,color+a);
 g.fillStyle=grad;g.fillRect(0,0,48,48);sprites.set(color,c);return c
}
const layers=[];
function field(mid,width,lo,hi){
 const pts=[];
 layers.push({mid,width,lo:log10(lo),hi:log10(hi),pts});
 return (p,color,r,a)=>pts.push([add(mid,p),sprite(color),r,a])
}
function particles(){
 ctx.globalCompositeOperation='lighter';
 for(const {mid,width,lo,hi,pts} of layers){
  const density=clamp(S/800,.47,1);
  const a=smooth((zoom-lo)/.68)*smooth((hi-zoom)/.75)*clamp(2.2*width/span,.15,1);
  if(!a||hypot(...mid.map((x,i)=>x-center[i]))>width+4.5*span)continue;
  for(const [p,img,r,alpha] of pts){
   const q=project(p);if(!q)continue;
   const [x,y,k,d]=q,size=r*clamp(k/scale,.6,2)*(.5+.5*density);
   if(x< -size||x>W+size||y< -size||y>H+size)continue;
   ctx.globalAlpha=clamp(a*alpha*density*smooth(4+d)*smooth((1.7-d)*2));
   ctx.drawImage(img,x-size,y-size,2*size,2*size)
  }
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
}
// The belt and Oort cloud show distributions, not individual known orbits.
// Belts follow the ecliptic. Hills cloud is a hypothetical thick torus.
for(const [r1,r2,n,thick,color] of [[2.1,3.4,3200,.13,'#ffc47a'],[30,50,4450,.18,'#62d9ff'],[2000,20000,5600,.64,'#ba9aff']]){
 const dot=field(origin,r2*AU,r1*AU*.41,r2*AU*16);
 for(let i=0;i<n;i++){
  const t=rand()*TAU,r=lerp(r1,r2,rand()**(r1>100?1.65:1))*AU,h=noise()*r*thick;
  dot([r*cos(t),r*sin(t)*.917-h*.398,r*sin(t)*.398+h*.917],color,1.6+rand()*2.4,.45+rand()*.52)
 }
}
const oort=field(origin,1.6,.13,25);
for(let i=0;i<7900;i++)oort(sphere(.316+1.265*rand()**1.45),'#80caff',1.8+rand()*2.6,.51+rand()*.48);
for(const o of objects.filter(o=>o.key==='galaxies')){
 const id=o.id,r=(o.spanLy||galaxySizes[id])/2,draw=field(o.pos,r*1.5,r*.08,r*38);
 const ellipse=o.physical.kind.includes('橢圓')||id==='m87',bar=o.physical.kind.includes('棒');
 const normal=o===mw?equatorial([192.86,27.128,1]):['m104','m82'].includes(id)?unit([.68,-.02,-.74]):['m51','m74','m101','m83'].includes(id)?unit([.6,.2,.8]):sphere(1);
 const u=unit(cross(normal,[0,0,1])),v=cross(normal,u);
 const at=(a,b,h)=>add(add(mul(u,r*a),mul(v,r*b)),mul(normal,r*h));
 if(id==='m104')o.rim=Array.from({length:121},(_,i)=>add(o.pos,at(.86*cos(TAU*i/120),.86*sin(TAU*i/120),0)));
 const arms=['m51','m74','m81','m100','m31'].includes(id)?2:id==='m63'?10:4;
 const turns=rand()*3+4;
 for(let i=0;i<(o===mw?12500:3200);i++){
  const bulge=ellipse||i%(id==='m104'?2:6)===0,t=rand()**1.18;
  let p,color='#ffcf96';
  if(bulge)p=sphere(t*r*(ellipse?1:id==='m104'?.62:.23));
  else if(id==='m51'&&i%7===0)p=add(at(.87,.46,.04),sphere(t*r*.22));
  else if(id==='m82'&&i%3===0){p=at(noise()*.4,noise()*.28,(i%2?1:-1)*t);color='#ff6171'}
  else if(bar&&i%4===1)p=at(noise()*.32,noise()*.064,noise()*.04);
  else{
   const az=t*turns+(i%arms)*TAU/arms+noise()*.37;
   const b=id==='m104'?.83+noise()*.13:(['m94','m95'].includes(id)&&i%3===1?.49:t)+noise()*.063;
   p=at(cos(az)*b,sin(az)*b*(id==='m82'?.41:1),noise()*(id.endsWith('mc')?.45:.062));
   color=i%13===0?'#fd74a7':t<.23?'#ffce94':'#98beff'
  }
  draw(p,color,rand()<.043?8+rand()*11:1.4+rand()*2,rand()*.47+.49)
 }
}
for(const o of objects.filter(o=>['clusters','nebulae'].includes(o.key))){
 const cloud=o.key==='nebulae',r=o.spanLy?o.spanLy/2:o.view*.16,draw=field(o.pos,2*r,r*.24,r*35);
 const loose=o.physical.kind.includes('疏散'),id=o.id;
 const concentration=['m15','m30','m80'].includes(id)?2.4:['m55','m71'].includes(id)?.67:1.34;
 for(let i=0;i<(cloud?1550:loose?230:1350);i++){
  const a=rand()*TAU,t=rand(),b=.72+noise()*.18;
  let p=sphere(t**(loose?.54:concentration)),color=i%4?'#b3dbff':'#ffe6ad';
  if(id==='m19')p[2]*=.6;
  if(cloud){
   color=i%4?'#ff6a96':'#88a6ff';
   if(['m57','helix','cat'].includes(id)){
    const w=id==='cat'?.4+.18*(i%4)+noise()*.038:b;
    p=[w*cos(a),w*sin(a),noise()*.25];color=w>.71?'#ff7956':'#50dae8'
   }else if(['butterfly','m27','m76'].includes(id)){
    p=[(i%2?1:-1)*t,b*t*sin(a),b*t*cos(a)*.62];color=t<.48?'#91f8fc':'#ff8555'
   }else if(id==='veil'){
    p=[.31*sin(t*5)+noise()*.033,t*2-1,.35*sin(t*8)+.09*(i%4)];color=i%2?'#ff6d57':'#6dfaff'
   }else{
    const angle=TAU*(i%(id==='tarantula'?13:6))/(id==='tarantula'?13:6)+sin(t*6)*.23;
    p=[cos(angle)*t+noise()*.27,sin(angle)*t+noise()*.25,noise()*.52];
    if(id==='m20'&&p[0]<-.1)color='#609cff';
    if(id==='carina')color=t>.58?'#ff9c49':'#66d2ee'
   }
  }
  draw(mul(p,r),color,cloud?rand()*24+3:rand()*(loose?7:4)+1,cloud?.22:.8)
 }
}
for(const o of objects.filter(o=>o.model)){
 const r=o.view*.39,dot=field(o.pos,r*1.5,r*.2,r*22),form=o.model.form;
 for(let i=0;i<1050;i++){
  const t=rand()*2-1;
  let p=sphere(rand()**.8);
  if(form==='pair')p=add(mul(p,.48),i%2?[.25,.35,.08]:[-.25,-.35,-.08]);
  if(form==='void')p=sphere(.8+rand()*.22);
  if(form==='wall')p=[noise()*.29+.15*sin(6*t),t,.28*sin(3*t)+noise()*.14];
  dot(mul(p,r),i%4?'#bad5ff':'#ffb465',rand()*4+1,.4+rand()*.6)
 }
}
// Galaxy groups, streams and filaments. These samples convey morphology only.
for(const [id,count,r] of [['local-group',80,4e6],['virgo',1300,8e6],['great-attractor',650,3e7]]){
 const dot=field(byId.get(id).pos,r,r*.5,r*50);
 for(let i=0;i<count;i++)dot(sphere(r*rand()),i%3?'#ccdafe':'#ffcd8d',rand()*4+1,rand()*.7+.3)
}
const streams=[],flow=field(origin,3e8,6e7,5e9);
for(let j=0;j<110;j++){
 const end=byId.get('great-attractor').pos,edge=sphere(2.6e8*sqrt(rand())),bend=sphere(1.75e8),line=[];
 for(let i=0;i<=50;i++){
  const t=i/50;
  const p=edge.map((x,k)=>lerp(x,end[k],t)+bend[k]*sin(PI*t)*.52);
  line.push(p);flow(add(p,sphere(rand()*1.1e7)),'#ffc26e',2,.46)
 }
 streams.push(line)
}
const wall=field(byId.get('sloan-wall').pos,8e8,2e8,1.12e10);
for(let i=0;i<2300;i++){const t=rand()-.5;wall([1.37e9*t,1e8*(noise()+sin(11*t)),noise()*1.3e8],'#f2c7ff',1+rand()*2.5,.68)}
for(const radius of [1.5e8,1.55e9,1.24e10,4.65e10]){
 const nodes=Array.from({length:320},()=>sphere(radius*rand()**(1/3)));
 const dot=field(origin,radius,radius*.032,radius*7.6);
 const dist=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
 for(const p of nodes){
  const near=nodes.slice().sort((a,b)=>dist(p,a)-dist(p,b)).slice(1,5);
  for(const q of near){
   const bend=sphere(.034*radius);
   for(let i=0;i<11;i++){
    const t=rand(),pt=p.map((x,k)=>lerp(x,q[k],t)+bend[k]*sin(t*PI)+noise()*radius*.016);
    if(hypot(...pt)>4.65e10)continue;
    dot(pt,i%5?'#8ebdff':'#f4b4e3',rand()*1.9+1.1,rand()*.37+.28)
   }
  }
  dot(p,'#db95ff',14,.59)
 }
}
// Cache a granulated photosphere with limb darkening, spots and a filamentary corona.
function photosphere(){
 const c=document.createElement('canvas');c.width=c.height=1400;
 const g=c.getContext('2d');g.translate(700,700);
 for(let i=0;i<5600;i++){
  const a=rand()*TAU,r=365+rand()**3*(112+94*sin(7*a)**2);
  g.strokeStyle=i%2?'#ff812811':'#ffad4911';g.lineWidth=1+rand()*3;
  g.beginPath();g.moveTo(cos(a)*340,sin(a)*340);g.quadraticCurveTo(cos(a)*390,sin(a)*390,cos(a+.055*noise())*r,sin(a+.055*noise())*r);g.stroke()
 }
 const img=g.createImageData(724,724);
 const buf=img.data,L=512,grid=Float32Array.from({length:L*L},rand);
 function value(u,v){
  const x=Math.floor(u),y=Math.floor(v),i=(x&511),j=(y&511)*L,m=(x+1)&511,n=((y+1)&511)*L;
  const a=smooth(u-x),b=smooth(v-y);
  return lerp(lerp(grid[i+j],grid[m+j],a),lerp(grid[i+n],grid[m+n],a),b)
 }
 for(let y=0;y<724;y++)for(let x=0;x<724;x++){
  const h=1-((x-362)**2+(y-362)**2)/360**2;if(h<0)continue;
  let u=x+17*value(x/46,y/46),v=y+17*value(y/38,x/38),f=0;
  for(let n=1;n<=64;n*=2)f+=(value(u/n,v/n)-.5)*.42;
  const lum=.37+.57*sqrt(h)+.4*f;
  const i=(y*724+x)*4;
  buf[i]=218+lum*66;buf[i+1]=23+lum*155;buf[i+2]=3+lum**3*54;buf[i+3]=255
 }
 const face=document.createElement('canvas');face.width=face.height=724;face.getContext('2d').putImageData(img,0,0);
 g.drawImage(face,-362,-362);
 for(let i=0;i<15;i++){
  const x=470*noise(),y=300*noise();
  if(hypot(x,y)>320)continue;
  for(let j=0;j<8;j++){
   g.fillStyle='#8b381f80';g.beginPath();g.ellipse(x+14*noise(),y+8*noise(),rand()*4,rand()*2.5,.6,0,TAU);g.fill()
  }
 }
 return c
}
const face=photosphere();
function paintBody(o,x,y,r){
 const color=o.color;
 if(o===sun){
  halo(x,y,r*2.45+15,'#ff67126b');halo(x,y,r*1.32+7,'#ffad298c');
  const size=r*700/360;
  ctx.drawImage(face,x-size,y-size,size*2,size*2);
  if(r<14)halo(x,y,r*1.4,'#ffffedff')
 }else if(o.elements&&r>7){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.27);
  const id=o.id;
  if(['haumea','chariklo','quaoar'].includes(id)){
   ctx.strokeStyle='#dfd8cd99';ctx.lineWidth=.036*r;ctx.beginPath();ctx.ellipse(0,0,r*1.77,r*.31,0,0,TAU);ctx.stroke()
  }
  ctx.scale(1,id==='haumea'?.58:['eros','ida','gaspra','arrokoth'].includes(id)?.51:1);
  ctx.beginPath();
  for(let i=0;i<120;i++){
   const a=i*TAU/120,b=r*(o.key!=='small-bodies'?1:id==='arrokoth'?1-.63*sin(a)**10:1+.085*sin(a*3+o.elements[0])+.047*sin(a*7));
   ctx.lineTo(b*cos(a),b*sin(a))
  }
  ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.clip();
  for(let i=1;i<260;i++){
   const h=sin(373*i+o.elements[0])*r,k=cos(i*62)*r;
   disk(h,k,r*(.006+.081*sin(9*i)**8),i%2?'#54352945':'#fff3d528')
  }
  if(id==='pluto'){
   ctx.fillStyle='#ffe7bd';ctx.beginPath();ctx.moveTo(0,r*.66);ctx.bezierCurveTo(-r,-r*.19,-.4*r,-.45*r,0,-.13*r);ctx.bezierCurveTo(.68*r,-.56*r,.76*r,.2*r,0,.66*r);ctx.fill()
  }
  if(id==='ceres')for(let i=1;i<8;i++)disk(r*(-.26+.054*sin(i)),r*.11*cos(i),.026*r,'#ffeeda');
  const g=ctx.createRadialGradient(-.45*r,-.49*r,0,-.37*r,-.4*r,1.36*r);
  g.addColorStop(0,'#fff6db66');g.addColorStop(.51,'#1a112012');g.addColorStop(1,'#030415fb');disk(0,0,r*1.35,g);
  ctx.restore()
 }else if(o.key==='planets'){
  const saturn=o.id==='saturn';
  const rings=(start)=>{for(let i=0;i<26;i++){
   ctx.strokeStyle=i===16||i===17?'#00000055':'#dfc9a8ab';ctx.lineWidth=r*.037;
   ctx.beginPath();ctx.ellipse(x,y,r*(1.28+i*.036),r*(.38+i*.011),-.3,start,start+PI);ctx.stroke()
  }};
  if(saturn&&r>6)rings(PI);
  disk(x,y,r,color);
  if(r>9){
   ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.clip();
   if(['saturn','jupiter','earth'].includes(o.id)){
    ctx.translate(x,y);ctx.rotate(-.12);
    if(o.id==='earth'){
     for(let j=0;j<90;j++){
      const a=sin(j*45),b=sin(j*5);
      ctx.fillStyle=j%3?'#77b689':'#f7fcff6b';ctx.beginPath();
      ctx.ellipse(a*r*.81,(sin(a*6)*.4+b*.45)*r,r*(.11+.06*b),r*.05,a,0,TAU);ctx.fill()
     }
    }else for(let j=-15;j<15;j++){
     ctx.fillStyle=j%4===0?'#90492568':'#fff2da50';ctx.fillRect(-r,r*j/15,2*r,r*(.02+.023*cos(j*5)))
    }
   }
   ctx.restore()
  }
  const g=ctx.createRadialGradient(x-r*.38,y-r*.38,0,x-r*.23,y-r*.26,1.29*r);
  g.addColorStop(0,'#ffffff65');g.addColorStop(.45,'#08102211');g.addColorStop(.77,'#02071a98');g.addColorStop(1,'#020413f7');disk(x,y,r,g);
  if(saturn&&r>6)rings(0)
 }else{
  halo(x,y,5*r,color+'69');disk(x,y,r,color);disk(x,y,r*.5,'#ffffff')
 }
}
let selected=null,hits=[],bounds=[],points=[];
function placeLabel(o,x,y,r,alpha,priority){
 const focused=o===selected||o===sun&&zoom< -5.4;
 const size=focused?15:13;
 ctx.font=(focused?'600 ':'400 ')+size+'px system-ui';
 const w=ctx.measureText(o.name).width+14,h=size+12;
 const shift=min(r+9,100),offset=focused&&r>35?r+12:shift;
 const choices=[[x+offset,y-h/2],[x-w-offset,y-h/2],[x-w/2,y+offset],[x-w/2,y-h-offset],[x+8,y+18],[x-w-8,y-37]];
 for(const [l,t] of choices){
  if(l<6||l+w>W-6||t<8||t+h>H-8)continue;
  if(bounds.some(([a,b,c,d])=>l<c+3&&l+w>a-3&&t<d+1&&t+h>b-1))continue;
  if(!priority&&points.some(([a,b])=>a>l-3&&a<l+w+3&&b>t-3&&b<t+h+3))continue;
  ctx.globalAlpha=max(.8,alpha);
  ctx.fillStyle=focused?'#161828c9':'#060a16cc';
  ctx.beginPath();ctx.roundRect(l,t,w,h,6);ctx.fill();
  ctx.fillStyle=focused?'#ffe1aa':'#e3ebff';ctx.textBaseline='middle';ctx.fillText(o.name,l+7,t+h/2);
  hits.push([l,t,w,h,o]);bounds.push([l,t,l+w,t+h]);break
 }
 ctx.globalAlpha=1
}
const fixed=['header','.readout','.tools','footer','aside'].map(q=>document.querySelector(q));
function markers(){
 hits=[];points=[];
 bounds=fixed.filter(n=>!n.hidden).map(n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom-(n.tagName==='HEADER'?20:0)]});
 for(const o of objects){
  const q=project(o.pin||o.pos);if(!q)continue;
  const [x,y,k,d]=q;
  if(x<0||y<0||x>W||y>H)continue;
  const special=o.region||o.key==='structures';
  let a=smooth(4+d)*smooth(1.7-d);
  if(o===sun)a*=smooth((6-zoom)/1.3);
  else if(special)a*=smooth((zoom-log10(o.view)+.87)/.65)*smooth((log10(o.view)+1.1-zoom)/.8);
  else a*=smooth((log10(o.sky?.[2]||hypot(...o.pos))+2-zoom)/.88);
  if(a<.02)continue;
  const exact=o.radius*k;
  const physical=o===sun||o.elements||o.key==='planets';
  const illustration=o.elements&&!o.radius&&o===selected&&$('markers').checked;
  const r=max(illustration?S*.145*smooth((log10(o.view)-zoom+.6)/.6):exact,physical&&!$('markers').checked?0:o===sun?6:o===selected?6:special?4:3.5);
  if(r>S*4)continue;
  points.push([x,y,o,r,a,d]);
 }
 points.sort((a,b)=>a[5]-b[5]);
 for(const [x,y,o,r,a] of points){
  ctx.globalAlpha=a;
  if(o.region||o.key==='structures'){
   ctx.strokeStyle=o.color;ctx.lineWidth=1.1;ctx.beginPath();ctx.arc(x,y,8,0,TAU);ctx.stroke();disk(x,y,2,o.color)
  }else if(r>.15)paintBody(o,x,y,r);
  if(selected===o&&r<20){ctx.strokeStyle='#ffdea3';ctx.beginPath();ctx.arc(x,y,r+7,0,TAU);ctx.stroke()}
  const pad=max(12,r);hits.unshift([x-pad,y-pad,pad*2,pad*2,o]);
 }
 ctx.globalAlpha=1;
 if(!$('names').checked)return;
 function weight(o){return o===selected?-100:o.key==='structures'?abs(zoom-log10(o.view)):o===sun?2:3+abs(zoom-log10(o.view))}
 points.sort((a,b)=>weight(a[2])-weight(b[2]));
 const seen=[];
 for(const [x,y,o,r,a] of points){
  if(a<.28||r>S*.48||seen.some(([u,v])=>hypot(u-x,v-y)<5))continue;
  seen.push([x,y]);placeLabel(o,x,y,r,a,o===selected)
 }
}
function scene(){
 backdrop();
 if($('orbits').checked){
  for(const o of objects.filter(o=>o.orbit&&(!o.elements||selected===o))){
   const rel=zoom-log10(hypot(...o.pos));
   ctx.globalAlpha=smooth((rel+1.3)/.9)*smooth((2-rel)/.65);
   if(ctx.globalAlpha>.01)path(o.orbit,'#9fbde289',1)
  }
  ctx.globalAlpha=1
 }
 const flowAlpha=smooth((zoom-7.7)/1.1)*smooth((9.7-zoom)/.8);
 if(flowAlpha){ctx.globalAlpha=flowAlpha;for(const line of streams)path(line,'#efba6547',.85);ctx.globalAlpha=1}
 particles();
 if(zoom>10.4){
  ctx.globalAlpha=smooth((zoom-10.4)/.62);
  const r=4.65e10*scale/sqrt(1-(.48*4.65e10/span)**2);
  const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
  g.addColorStop(0,'#7bb5ff00');g.addColorStop(.85,'#6787ff14');g.addColorStop(1,'#9a93ff58');
  disk(cx,cy,r,g);ctx.strokeStyle='#c7daffac';ctx.lineWidth=1;ctx.stroke();ctx.globalAlpha=1
 }
 const sombrero=byId.get('m104');
 if(hypot(...sombrero.pos.map((x,i)=>x-center[i]))<span&&abs(zoom-log10(sombrero.view))<.65){
  ctx.globalAlpha=.86*smooth((.65-abs(zoom-log10(sombrero.view)))/.25);
  for(let i=0;i<120;i++){
   const q=project(sombrero.rim[i]);
   if(q&&q[3]>0)path(sombrero.rim.slice(i,i+2),'#201210',max(1,1900*scale))
  }
  ctx.globalAlpha=1
 }
 markers()
}
function lengthText(ly){
 const [factor,unit]=ly<.01*AU?[KM,'公里']:ly<.06?[1/AU,'AU']:ly<1e4?[1,'光年']:ly<1e8?[.0001,'萬光年']:[1e-8,'億光年'];
 return (ly*factor).toLocaleString('zh-TW',{maximumSignificantDigits:3})+' '+unit
}
const stages=[[.18*AU,'太陽'],[4*AU,'內太陽系'],[18*AU,'小行星帶'],[65*AU,'外行星'],[300*AU,'古柏帶'],[4000*AU,'太陽系外圍'],[1.2,'內歐特雲'],[5.5,'外歐特雲'],[300,'鄰近恆星'],[3e4,'星雲與星團'],[1.3e6,'銀河系'],[2e7,'本星系群'],[2e8,'星系團'],[1.3e9,'超星系團'],[3.6e10,'宇宙網'],[Infinity,'可觀測宇宙']];
const range=$('zoom'),minimum=log10(1.04e-7);
let floor=minimum;
function layoutStops(){
 const buttons=Array.from($('stops').children);
 const track=$('stops').getBoundingClientRect().width;
 const occupied=[];
 // Retain the ends of the scale, then fit as many intermediate labels as possible.
 for(const i of [0,10,6,2,4,8,1,5,7,3,9]){
  const b=buttons[i],x=(log10(stops[i][1])-floor)/(high-floor);
  b.style.display='flex';b.style.left=clamp(x)*100+'%';
  const w=b.offsetWidth,left=x*track-(i===0?0:i===10?w:w/2);
  if(x<-.001||left< -1||left+w>track+1||occupied.some(([a,z])=>left<z+12&&left+w>a-12)){
   b.style.display='none';continue
  }
  occupied.push([left,left+w])
 }
}
function updateUI(){
 const v=(zoom-floor)/(high-floor);
 range.value=clamp(v)*10000;range.style.setProperty('--progress',clamp(v)*100+'%');
 const title=selected&&(abs(zoom-log10(selected.view))<.08||hypot(...selected.pos)>span*.48)?selected.name:stages.find(([size])=>span<=size)[1];
 if($('stage').textContent!==title)$('stage').textContent=title;
 $('ruler').textContent=lengthText(60/scale);
 range.setAttribute('aria-valuetext',title+'，短邊視野 '+lengthText(span));
 $('note').textContent=zoom>6.8?'大尺度結構示意 ↗':zoom>-.4?'位置與尺度說明 ↗':$('markers').checked?'微小天體已放大 ↗':'天體按比例顯示 ↗';
 const best=stops.reduce((a,b)=>abs(zoom-log10(a[1]))<abs(zoom-log10(b[1]))?a:b);
 stops.forEach((s,i)=>{
  const btn=$('stops').children[i];

  btn.classList.toggle('active',best===s);
 })
}
let running=false,last=0,touring=false,flight=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function request(){if(!running){running=true;requestAnimationFrame(frame)}}
function frame(now){
 running=false;
 const dt=min(.06,(now-last)/1000);last=now;
 if(flight){
  const {from,to,start,duration,c0,c1,peak,dist}=flight;
  const t=clamp((now-start)/duration);
  if(peak!==null){
   zoom=t<.45?lerp(from,peak,smooth(t/.45)):lerp(peak,to,smooth((t-.55)/.45));
   center=c0.map((x,i)=>lerp(x,c1[i],smooth((t-.42)/.16)))
  }else{
   zoom=lerp(from,to,smooth(t));
   // Keep the focus in view during a flight spanning many orders of magnitude.
   const change=abs(to-from);
   const fraction=change<.25||dist===0?smooth(t):Math.expm1(Math.LN10*(zoom-from))/Math.expm1(Math.LN10*(to-from));
   center=c0.map((x,i)=>lerp(x,c1[i],fraction))
  }
  if(t===1){center=c1;goal=zoom=to;flight=null}
 }else if(touring){
  goal=zoom=min(high,zoom+dt*.265);
  if(zoom===high)stop()
 }else if(zoom!==goal){
  zoom=lerp(zoom,goal,reduce?1:1-Math.exp(-dt*13));if(abs(zoom-goal)<.0003)zoom=goal
 }
 if(!flight&&!selected&&center!==origin){
  if(zoom>=log10(hypot(...center)+1e-15)){
   center=mul(center,Math.exp(-dt*9));
   if(hypot(...center)<10**zoom*.00001)center=origin;
   else request()
  }
 }
 if(!flight&&selected&&hypot(...selected.pos)>0){
  const f=smooth((zoom-log10(max(hypot(...selected.pos)*1.6,selected.view)))/.98);
  center=mul(selected.pos,1-f)
 }
 camera();updateUI();scene();
 if(!flight&&!touring&&goal===zoom){clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
 if(flight||touring||zoom!==goal)request()
}
function stop(){
 if(flight){goal=zoom;flight=null;selected=null;clearCard();floor=min(minimum,zoom);layoutStops()}
 if(touring){touring=false;$('tour').innerHTML='<span>▶</span> 自動遠行'}
}
function fly(to,c1){
 const dist=hypot(...c1.map((x,i)=>x-center[i]));
 const top=log10(dist*2.6);
 const peak=top>max(zoom,to)+.1?min(top,high):null;
 const duration=reduce?1:clamp(550+abs(to-zoom)*110+(peak?900:0),550,2700);
 flight={from:zoom,to,start:performance.now(),duration,c0:center,c1,peak,dist};
 request()
}
// Each map navigation keeps the camera and the previous browser entry together.
function capture(){
 return {cosmos:1,zoom,center:[...center],yaw,pitch,floor,id:selected?.id,card:!$('selection').hidden,
 expanded:$('reading').open,scroll:$('selection').scrollTop,depth:history.state?.depth||0,
 flags:['names','markers','orbits'].map(k=>$(k).checked)}
}
let saveTimer;function save(){clearTimeout(saveTimer);history.replaceState(capture(),'')}
function pushView(hash){
 save();
 history.pushState({...capture(),depth:history.state.depth+1},'',location.pathname+location.search+hash);
 $('back').hidden=false
}
function restore(state){
 clearTimeout(saveTimer);
 flight=null;stop();selected=byId.get(state.id)||null;
 ({zoom,center,yaw,pitch,floor}=state);goal=zoom;
 ['names','markers','orbits'].forEach((k,i)=>$(k).checked=state.flags[i]);
 if(selected&&state.card){showCard(selected);$('reading').open=state.expanded;$('selection').scrollTop=state.scroll}
 else $('selection').hidden=true;
 $('back').hidden=!state.depth;layoutStops();request()
}
function showCard(o){
 $('selection').hidden=false;$('reading').open=false;$('selection').scrollTop=0;
 $('article').replaceChildren();
 for(const text of [...(o.details||[]),o.description.mythology].filter(Boolean)){
  const p=document.createElement('p');p.textContent=text;$('article').append(p)
 }
 $('reading').hidden=!$('article').childElementCount;
 $('classify').textContent=(o.physical.kind||categories[o.key])+(o.elements&&!o.radius?' · 外形示意，無比例':'')+(o.sky?' · '+(o===mw?'銀心 ':'')+lengthText(o.sky[2]):'');
 $('name').textContent=o.name;$('intro').textContent=o.description.science;
 $('more').href=o.key+'.html?from=cosmos#'+o.id
}
$('reading').ontoggle=()=>{if(!$('reading').open)$('selection').scrollTop=0;request()};
$('back').onclick=()=>{if(history.state?.depth)history.back()};
addEventListener('popstate',e=>{if(e.state?.cosmos)restore(e.state)});
addEventListener('pagehide',save);
$('more').addEventListener('click',save);
function select(o,instant=false){
 stop();
 if(!instant)pushView('#'+o.id);
 selected=o;
 floor=o.key==='planets'?log10(o.view*.55):o===sun?minimum:o.pos===origin?minimum:log10(o.view)-.68;
 layoutStops();showCard(o);
 if(instant){center=o.pos;goal=zoom=log10(o.view);request()}else fly(log10(o.view),o.pos)
}
function clearCard(){
 $('selection').hidden=true;
 if(location.hash)history.replaceState(capture(),'',location.pathname+location.search)
 request()
}
function overview(size){
 stop();pushView("");clearCard();selected=null;floor=minimum;layoutStops();fly(log10(size),origin)
}
for(const [label,size,optional] of stops){
 const b=document.createElement('button');b.textContent=label;
 if(optional)b.className='optional';
 b.onclick=()=>overview(size);$('stops').append(b)
}
$('dismiss').onclick=clearCard;
$('home').onclick=()=>{overview(sun.view);yaw=-1.34;pitch=.81};
function zoomBy(delta){
 stop();goal=clamp(goal+delta,floor,high);request()
}
$('plus').onclick=()=>zoomBy(-.34);$('minus').onclick=()=>zoomBy(.34);
range.oninput=()=>{stop();goal=zoom=lerp(floor,high,range.value/10000);request()};
$('tour').onclick=()=>{
 if(touring){stop();return}
 stop();pushView('');clearCard();
 if(zoom>=high-.01){zoom=goal=log10(sun.view);center=origin;selected=null;floor=minimum;layoutStops()}
 touring=true;$('tour').innerHTML='<span>Ⅱ</span> 暫停遠行';request()
};
for(const id of ['names','markers','orbits'])$(id).onchange=request;
function show(id){stop();$(id).showModal()}
$('note').onclick=$('help').onclick=()=>show('guide');
$('layers').onclick=()=>show('options');
for(const dlg of document.querySelectorAll('dialog')){
 dlg.querySelector('button').onclick=()=>dlg.close();
 dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}}
}
const query=$('query');
const norm=s=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
function results(){
 const q=norm(query.value),box=$('results');box.replaceChildren();
 const matches=o=>[o.name,o.englishName,o.designation,...(o.aliases||[])].some(s=>s&&norm(s)===q);
 for(const o of [sun,...objects.filter(o=>o!==sun)].sort((a,b)=>Number(matches(b))-Number(matches(a)))){
  if(![o.name,o.englishName,o.designation,categories[o.key],o.physical.kind,...(o.aliases||[])].some(s=>s&&norm(s).includes(q)))continue;
  const b=document.createElement('button'),text=document.createElement('span'),sub=document.createElement('small');
  text.textContent=o.name;sub.textContent=o.englishName+(o.designation?.startsWith('M')?' · '+o.designation:'');
  b.append(text,sub);b.onclick=()=>{$('finder').close();select(o)};box.append(b)
 }
 if(!box.childElementCount)box.textContent='找不到這個名稱，試試編號或英文名。'
 box.scrollTop=0
}
$('search').onclick=()=>{query.value='';results();show('finder');query.focus()};
query.oninput=results;query.onkeydown=e=>{if(e.key==='Enter')$('results').querySelector('button')?.click()};
const pointers=new Map();
let travel=0,pinch=0;
const gap=()=>{const [a,b]=pointers.values();return hypot(a[0]-b[0],a[1]-b[1])};
function hit(x,y){return hits.find(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h)?.[4]}
sky.onpointerdown=e=>{
 stop();goal=zoom;sky.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(pointers.size===1)travel=0;
 if(pointers.size===2){pinch=gap();travel=100}
};
sky.onpointermove=e=>{
 const p=pointers.get(e.pointerId);
 if(!p){sky.style.cursor=hit(e.clientX,e.clientY)?'pointer':'grab';return}
 const dx=e.clientX-p[0],dy=e.clientY-p[1];travel+=hypot(dx,dy);
 pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(pointers.size===2){
  const g=gap();if(g>2&&pinch>2)zoom=goal=clamp(zoom+log10(pinch/g),floor,high);pinch=g
 }else if(pointers.size===1){yaw+=dx*.006;pitch=clamp(pitch+dy*.006,-1.565,1.565)}
 request()
};
sky.onpointerup=e=>{
 pointers.delete(e.pointerId);
 if(travel<6){const o=hit(e.clientX,e.clientY);if(o)select(o);else clearCard()}
};
sky.onlostpointercapture=sky.onpointercancel=e=>pointers.delete(e.pointerId);
sky.addEventListener('wheel',e=>{e.preventDefault();zoomBy(clamp(e.deltaY*(e.ctrlKey?.012:e.deltaMode?.036:.00165),-.5,.5))},{passive:false});
addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.target===range||e.metaKey||e.ctrlKey)return;
 if(['-','+','='].includes(e.key))zoomBy(e.key==='-'?.23:-.23);
 else if(e.key==='Escape')clearCard();
 else if(e.key.startsWith('Arrow')){
  stop();e.preventDefault();
  yaw+=(e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0);
  pitch=clamp(pitch+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),-1.565,1.565);request()
 }
});
addEventListener('resize',resize);
$('status').hidden=true;
resize();
if(history.state?.cosmos)restore(history.state);
else if(byId.has(location.hash.slice(1)))select(byId.get(location.hash.slice(1)),true)
})();
