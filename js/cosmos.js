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
const categories={planets:'行星',stars:'恆星',nebulae:'星雲',clusters:'星團',galaxies:'星系',structures:'宇宙結構','small-bodies':'小天體','dwarf-planets':'矮行星','dwarf-candidates':'矮行星候選',satellites:'天然衛星'};
const objects=[],byId=new Map();
try{
 const lists=await Promise.all(Object.keys(categories).map(async key=>{
  const res=await fetch('data/'+key+'.json?v=atlas7');
  if(!res.ok)throw Error(key);
  return (await res.json()).map(o=>({...o,key,localId:o.id,id:key==='satellites'&&['europa','hydra'].includes(o.id)?'sat-'+o.id:o.id}));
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
function planet([a,e,i,L,p,n],positionOnly=false){
 let E=(L-p)*D;
 for(let j=0;j<6;j++)E-=(E-e*sin(E)-(L-p)*D)/(1-e*cos(E));
 const w=(p-n)*D,b=23.439*D;n*=D;i*=D;
 function pos(t){
  const x=a*AU*(cos(t)-e),y=a*AU*sqrt(1-e*e)*sin(t);
  const u=x*cos(w)-y*sin(w),v=x*sin(w)+y*cos(w);
  const Y=u*sin(n)+v*cos(i)*cos(n),Z=v*sin(i);
  return [u*cos(n)-v*cos(i)*sin(n),Y*cos(b)-Z*sin(b),Y*sin(b)+Z*cos(b)]
 }
 return {pos:pos(E),orbit:positionOnly?null:Array.from({length:181},(_,j)=>pos(TAU*j/180))}
}
const stellar={D:'#ecf4ff',B:'#87bdff',A:'#c1dbff',F:'#ffefd2',G:'#ffbb68',K:'#ff9550',M:'#ff7351'};
const planetColors=['#b5acaa','#f8db9a','#5ca4ff','#eb825c','#efc397','#f0dbaf','#88e2ec','#608eff'];
const galaxySizes={'milky-way':1e5,m31:2e5,m33:6e4,lmc:32000,smc:18000,m51:82000,m87:150000,m104:78000};
// Schematic reference points, not measured centroids.
const structures={
 'local-group':[origin,1.1e7],virgo:[equatorial([187.7,12.39,5.4e7]),9e7],
 'great-attractor':[equatorial([243,-60,1.9e8]),5.5e8],
 'local-void':[[1e7,-2.8e7,3.4e7],1.55e8],laniakea:[origin,7.6e8],
 'sloan-wall':[[6.5e8,7e8,-1.5e8],3.5e9],'cosmic-web':[origin,1.8e10],observable:[origin,1.34e11]
};
// Ring centre distances and nominal widths (km). Quaoar widths vary by longitude.
// Sources: IAA-CSIC Two rings of Quaoar, Nature 550 (Haumea), ESO 1410 (Chariklo).
const ringData={quaoar:[[2520,0],[4057,0]],haumea:[[2287,70]],chariklo:[[391,7],[405,3]]};
let planetIndex=0;
for(const o of objects){
 o.pos=o.sky?equatorial(o.sky):origin;
 o.radius=(o.physical?.diameterKm||0)/2/KM;
 if(o.key==='planets'){
  o.initial=elements[planetIndex];Object.assign(o,planet(o.initial));o.color=planetColors[planetIndex++];
  o.view=o.radius*(o.id==='saturn'?9:5);
 }else if(o.key==='satellites'){
  o.parent=byId.get(o.physical.parentBody);
  o.color=o.modelColor||({io:'#ebba51',titan:'#e69948',moon:'#babbbc',triton:'#c4a199',phobos:'#a48774',charon:'#b4a295',ganymede:'#b6a290',callisto:'#766860'})[o.id]||'#ccdae1';
  o.view=o.radius?o.radius*5.5:o.orbitKm/KM*.08
 }else if(o.key==='structures'){
  [o.pos,o.view]=o.model?[equatorial(o.model.center),o.model.view]:structures[o.id];o.color='#ffda97'
 }else if(o.region){
  o.view=o.viewAU*AU;o.color=o.id==='asteroid-belt'?'#ffc17b':'#8fe5ff';
  o.pin=mul([.25,.84,.38],o.view*.34)
 }else if(o.elements){
  Object.assign(o,planet(o.elements));
  o.color=({pluto:'#ba8668',eris:'#cedcf3',haumea:'#e6e5d9',makemake:'#cd7856',arrokoth:'#ab5943',sedna:'#d06647',vesta:'#baada3',bennu:'#787979'})[o.id]||['#b09684','#968989','#a09b91','#b47d62'][Math.floor(o.elements[2])%4];
  if(o.id==='arrokoth')o.radius=17.85/KM;
  o.ringRadii=ringData[o.id];
  o.view=o.ringRadii?o.ringRadii.at(-1)[0]*2.65/KM:o.radius?o.radius*(['eros','ida','gaspra','sylvia','lutetia'].includes(o.id)?7.5:5.5):AU*.016
 }else if(o.key==='stars'){
  o.pole=[0,0,1];o.prime=0;o.spin=o===sun?25:1;o.color=stellar[o.spectralType?.[0]]||'#ffb05c';o.view=o===sun?3.25e-7:o.radius?o.radius*5:o.sky[2]*.56
 }else{
  o.view=o.spanLy*1.82||galaxySizes[o.id]*1.75||o.sky[2]*.19;
  o.color=o.key==='galaxies'?'#becaff':o.key==='clusters'?'#ffe2a1':'#ff95bd'
 }
}
// Split unresolved catalogue coordinates at a representative orbital separation.
// A common coordinate remains the barycentre. No epoch is implied.
for(const [a,b,c,au,fraction] of [
 ['alpha-centauri-a','alpha-centauri-b','proxima-centauri',23.4,.46],
 ['sirius','sirius-b',null,20,.33],['procyon','procyon-b',null,15,.29]
]){
 const A=byId.get(a),B=byId.get(b),C=byId.get(c),base=A.pos;
 const offset=mul(unit(cross(base,[0,0,1])),au*AU);
 A.pos=add(base,mul(offset,-fraction));B.pos=add(base,mul(offset,1-fraction));
 const system={A,B,C,base};
 for(const star of [A,B,C])if(star)star.system=system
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
 axisZ=cross(axisX,axisY);axisX=mul(axisX,-1); // Canvas y increases downwards.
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
function field(mid,width,lo,hi,blend='light'){
 const pts=[];
 layers.push({blend,mid,width,lo:log10(lo),hi:log10(hi),pts});
 return (p,color,r,a)=>pts.push([add(mid,p),sprite(color),r,a])
}
const volumes=createVolumes(objects,request);
let rendered=[];
function particles(){
 const fine=$('quality').value==='fine';
 for(const {mid,width,lo,hi,pts,blend} of layers){
  if((mode==='solar'&&width>2)||(mode==='web'&&width<1000)||(!fine&&blend==='dust'))continue;
  ctx.globalCompositeOperation=blend==='dust'?'source-over':'lighter';
  const density=clamp(S/800,.47,1);
  const aspect=selected?.normal&&selected.pos===mid?abs(dot(axisZ,selected.normal)):1;
  const opacity=blend==='dust'?(.085+.76*aspect):(.14+.86*smooth(aspect*3));
  const fade=rendered.find(item=>item.o.pos===mid)?.alpha||0;
  const a=(1-fade)*opacity*smooth((zoom-lo)/.68)*smooth((hi-zoom)/.75)*clamp(2.2*width/span,.15,1);
  if(!a||hypot(...mid.map((x,i)=>x-center[i]))>width+4.5*span)continue;
  for(let j=0;j<pts.length;j+=fine?1:3){
   const [p,img,r,alpha]=pts[j];
   const q=project(p);if(!q)continue;
   const [x,y,k,d]=q,size=r*clamp(k/scale,.6,2)*(.5+.5*density);
   if(x< -size||x>W+size||y< -size||y>H+size)continue;
   ctx.globalAlpha=clamp(a*alpha*(fine?1:1.67)*density*smooth(4+d)*smooth((1.7-d)*2));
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
// World-space stellar discs. Major arms start at opposite ends of the bar.
// The Milky Way's x-axis points toward the Sun projected into the Galactic plane.
for(const o of objects.filter(o=>o.key==='galaxies')){
 const id=o.id,r=(o.spanLy||galaxySizes[id])/2,isMW=o===mw;
 const normal=isMW?equatorial([192.86,27.128,1]):unit([noise(),noise(),.36+rand()]);
 const side=isMW?unit(cross(normal,cross(normal,o.pos))):unit(cross(normal,[0,0,1]));
 const up=cross(normal,side),dusty=['m104','c23','c77','m108','c83','m31'].includes(id);
 o.normal=normal;o.side=side;
 o.edge=unit(cross(normal,cross([0,0,1],normal)));
 if(isMW){
  // The reference is an artist's overhead view. Keep its disc in the
  // Galactic plane, rather than orienting it toward the Solar System.
  o.view=1.55e5;o.reference=normal;o.basis=[side,up,normal]
 }
 const at=(a,b,h)=>add(add(mul(side,r*a),mul(up,r*b)),mul(normal,r*h));
 const draw=field(o.pos,r*1.45,r*.05,r*36);
 const mist=field(o.pos,r*1.4,r*.13,r*16,'dust');
 const elliptical=o.physical.kind.includes('橢圓')||id==='m86',bar=isMW||o.physical.kind.includes('棒');
 const irregular=['lmc','smc'].includes(id),wide=isMW||['m51','m104','m31','c77'].includes(id);
 const arms=id==='m63'?9:['m101','m33','m99','c12'].includes(id)?3:2;
 const twist=isMW?3.86:id==='m51'?3.35:3.1+rand()*2.9;
 const angle=isMW?.47:.24+rand(),barEnd=bar?.293:.135;
 const number=isMW?26500:wide?9200:3200;
 for(let i=0;i<number;i++){
  let t=rand(),az=TAU*rand(),p,color='#ffd2a2',size=.8+rand()*2.4,alpha=.43+rand()*.47;
  const branch=rand();
  if(elliptical||branch<(id==='m104'?.43:.135)){
   const b=(elliptical?1:isMW?.32:.235)*t**1.43,[x,y,z]=sphere(b);
   p=at(x,y*(elliptical?.82:.74),z*(elliptical?.73:isMW?.69:.6));
   if(i%8===0)color='#fff3ce';else if(isMW)color='#ffae62'
  }else if(irregular){
   const a=i%5,clump=sin(a*5.7)*.45;
   p=at(noise()*.67+clump,noise()*.45+.14*cos(a*7),noise()*.19);
   color=i%6?'#91c8ff':'#ff8db5'
  }else if(bar&&branch<.325){
   const b=(2*t-1)*.325,h=noise()*(.091-.15*abs(b));
   p=at(cos(angle)*b-sin(angle)*h,sin(angle)*b+cos(angle)*h,noise()*.054);
   color=i%3?'#ffbb75':'#ffe6ad'
  }else if(id==='m51'&&i%7===1){
   p=add(at(.89,.38,.07),sphere(t**1.4*r*.221))
  }else if(id==='m82'&&i%3===1){
   p=at(noise()*.43,noise()*.29,(i%2?1:-1)*t);color='#ff5863'
  }else if(branch>.96){
   p=sphere((.17+t)*r);size=1.3;color='#fff0c7'
  }else if(branch>.765||id==='m104'||id==='m82'){
   const b=id==='m104'?.28+rand()*.7:sqrt(rand())*.96;
   p=at(b*cos(az),b*sin(az),noise()*.036);
   color=t>.4?'#899fcf':'#fed39e';alpha*=.63
  }else{
   const j=i%arms,minor=isMW&&i%5===0;
   let b=barEnd+(1-barEnd)*t;
   if(['m94','m95'].includes(id)&&i%3===1)b=.52+noise()*.043;
   const a=angle+j*TAU/arms+Math.log(b/barEnd)*twist+(minor?PI*.48:0)+sin(18*b+j)*.08;
   const w=(.051+.085*t)*noise(),h=noise()*.023+sin(2*a)*t**4*.042;
   p=at((b+w)*cos(a),(b+w)*sin(a),h);
   const knot=sin(47*b+j*7)+cos(73*b)+sin(129*b+j);
   alpha*=(minor?.55:.68+.21*knot)*(1-.58*t**4);
   color=i%12===0?'#fc84ac':i%5===0?'#f9ebd4':i%3?'#8eafff':'#bce4ff';
   if(i%9===0){size=8+rand()*21;alpha*=.21}
   if(i%3===0)mist(at((b+w*.65-.047)*cos(a),(b+w*.65-.047)*sin(a),h*.5),'#261420',3+rand()*9,.24)
  }
  if(i%43===0){size*=3;alpha*=.7}
  draw(p,color,size,isMW?alpha*(branch<.325?.34:.74):alpha)
 }
 if(isMW){
  const oldSeed=seed;
  for(let i=0;i<2350;i++){
   const [x,y,z]=sphere(.265*sqrt(rand()));
   draw(at(1.24*x,y,.65*z),'#ffb572',rand()*5+4,.091)
  }
  seed=oldSeed;
  for(let i=0;i<4900;i++){
   const a=rand()*TAU,b=rand()**.65;
   draw(at(b*cos(a),b*sin(a),noise()*.046),b<.37?'#ffd599':'#90aeed',8+rand()*18,.053*(1-b**3))
  }
  for(let i=0;i<980;i++){
   const a=(rand()-.5)*.78,b=.52+a*.13+noise()*.032;
   draw(at(b*cos(a),b*sin(a),noise()*.014),'#c0dbff',1.6+rand()*3,.19)
  }
 }
 if(dusty)for(let i=0;i<2600;i++){
  const a=TAU*rand(),b=(id==='m31'?(i%2?.51:.71):.69)+noise()*.24;
  mist(at(b*cos(a),b*sin(a),noise()*.032),'#1c0d13',5+rand()*9,.74)
 }
 if(id==='c77')for(let i=0;i<720;i++){
  const t=rand();draw(at(noise()*.046,noise()*.045,t*(i%2?1:-1)),'#80caff',rand()*4,.55)
 }
}
for(const o of objects.filter(o=>['clusters','nebulae'].includes(o.key))){
 const cloud=o.key==='nebulae',id=o.id,r=o.spanLy?o.spanLy/2:o.view*.2,draw=field(o.pos,2*r,r*.15,r*35);
 const loose=o.physical.kind.includes('疏散'),count=cloud?2300:loose?310:id==='c80'?6500:1950;
 const concentration=['m15','m30','m80','m75'].includes(id)?2.25:['m55','m71','m107'].includes(id)?.75:1.3;
 const dark=field(o.pos,2*r,r*.15,r*30,'dust');
 const phase=rand()*TAU;
 for(let i=0;i<count;i++){
  const a=rand()*TAU,t=rand();let p=sphere(t**(loose?.51:concentration)),color=i%4?'#b3dbff':'#ffe6ad';
  if(['c80','m19'].includes(id))p[2]*=.69;
  let size=rand()*(loose?7:4)+1,alpha=.81;
  if(cloud){
   size=rand()*20+5;alpha=.19;
   const b=.77+noise()*.14;
   color=i%4?'#ff6a96':'#88a6ff';
   if(['m57','helix','cat','c2','c15','c22'].includes(id)){
    const w=id==='cat'?.3+.16*(i%5)+noise()*.04:i%3?b:.51+.07*noise();
    p=[w*cos(a),w*sin(a)*(id==='cat'?.67:.93),noise()*.27+.13*cos(2*a)];
    color=id==='c22'?'#5aafff':w>.72?'#ff7857':'#4fe2e6'
   }else if(['butterfly','m27','m76'].includes(id)){
    const d=id==='butterfly'?.72:.49;
    p=[(i%2?1:-1)*t,d*b*t*sin(a),b*t*cos(a)*.62];color=t<.48?'#91f8fc':'#ff8555'
   }else if(id==='veil'||id==='c33'){
    p=[(id==='veil'?1:-1)*(.31*sin(t*5)+noise()*.033),t*2-1,.35*sin(t*8)+.09*(i%4)];color=i%2?'#ff6d57':'#6dfaff'
   }else if(id==='c11'){
    p=sphere(.76+noise()*.06);color=i%4?'#67d2fa':'#fe7b49'
   }else if(id==='m1'){
    p=sphere(.44+rand()*.48);p[2]*=.69;color=i%5?'#ff804d':'#7cdbff'
   }else{
    const angle=phase+TAU*(i%(id==='tarantula'?13:6))/(id==='tarantula'?13:6)+sin(t*6)*.32;
    p=[cos(angle)*t+noise()*.27,sin(angle)*t+noise()*.25,noise()*.52];
    if(id==='c4'||id==='m20'&&p[0]<-.1)color='#609cff';
    if(id==='carina')color=t>.58?'#ff9c49':'#66d2ee';
    if(id==='m42')color=t<.32?'#72e5ed':i%4?'#ff6d81':'#ab6dff';
    if(i%4===0){
     if(id==='m16')dark(mul([.27*(i%3-1)+noise()*.095,.2+t*.62,.16-t],r),'#16102c',17,.72);
     else if(id==='horsehead')dark(mul([.32*sin(t*7),noise()*.28,.88*t-.5],r),'#110a1b',28,.97);
     else if(id==='m20')dark(mul([t*cos(i%3*2.094),t*sin(i%3*2.094),noise()*.08],r),'#100921',12,.78)
    }
   }
  }
  draw(mul(p,r),color,size,alpha)
 }
}
for(const o of objects.filter(o=>o.model)){
 const r=o.view*.39,dot=field(o.pos,r*1.5,r*.2,r*22),form=o.model.form;
 for(let i=0;i<1050;i++){
  const t=rand()*2-1;
  let p=sphere(rand()**.8);
  if(form==='pair'){
   const small=i%3===0,scale=small?.31:.55;
   p=add(mul(p,scale),small?[.43,.25,.08]:[-.22,-.13,-.04]);
   if(i%8===0)p=[t*.48,.24*t+.07*noise(),noise()*.11]
  }
  if(form==='group'){
   const knot=i%7,phase=2.4*knot+o.model.center[0]*D;
   if(knot<4)p=add(mul(p,.19),[.49*cos(phase),.31*sin(phase),.32*cos(phase*2)])
  }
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
// Coronal streamers and prominence loops in the rotating solar frame.
// Project their 3-D control points every frame, then let the photosphere
// occult the far portions. No baked screen-space corona or diffraction spikes.
const corona=[];
for(let i=0;i<2700;i++){
 const a=rand()*TAU,b=Math.asin(2*rand()-1),loop=i%12===0;
 const n=[cos(a)*cos(b),sin(a)*cos(b),sin(b)],t=[-sin(a),cos(a),0];
 const height=.024+rand()**3*(loop?.19:.29)*(.38+.62*cos(5*a+b)**2);
 const bend=height*(loop?1.24:.48*sin(a*7+b*4)+noise()*.2);
 corona.push([mul(n,.976),add(mul(n,1+height*(loop?1.8:.6)),mul(t,bend*.24)),
  add(mul(n,loop?.986:1+height),mul(t,bend)),loop])
}
function starLight(o,x,y,r,color){
 const core=r,extent=core*1.95;
 ctx.save();ctx.globalCompositeOperation='lighter';
 const glow=ctx.createRadialGradient(x,y,core*.78,x,y,extent);
 glow.addColorStop(0,color+'de');glow.addColorStop(.18,color+'50');
 glow.addColorStop(.46,color+'16');glow.addColorStop(1,color+'00');
 disk(x,y,extent,glow);
 if(r>6){
  ctx.globalAlpha*=smooth((r-6)/19);
  const angle=TAU*(days/o.spin+o.prime);
  const U=unit(cross([0,1,0],o.pole)),V=cross(o.pole,U);
  const u=add(mul(U,cos(angle)),mul(V,sin(angle))),v=add(mul(V,cos(angle)),mul(U,-sin(angle)));
  const proj=axis=>[dot(axis,u),dot(axis,v),dot(axis,o.pole)];
  const X=proj(axisX),Y=proj(axisY),Z=proj(axisZ);
  ctx.translate(x,y);ctx.lineCap='round';
  const step=$('quality').value==='fine'?1:3;
  for(let i=0;i<corona.length;i+=step){
   const [a,b,c,loop]=corona[i];
   if(abs(dot(a,Z))>.69)continue;
   ctx.strokeStyle=color+(loop?'80':'14');ctx.lineWidth=r*(loop?.006:.012);
   ctx.beginPath();ctx.moveTo(r*dot(X,a),r*dot(Y,a));
   ctx.quadraticCurveTo(r*dot(X,b),r*dot(Y,b),r*dot(X,c),r*dot(Y,c));ctx.stroke()
  }
 }
 ctx.restore()
}
const physicalBody=o=>o.key==='stars'||o.orbit||o.parent;
// The tour changes only camera distance. Keep a rendered view per body while
// its orientation, lighting and material are fixed. Manual rotation always
// rebuilds the projection. Reduce by halves to avoid shimmering at high ratios.
const tourImages=new Map();
function paintBody(o,x,y,r){
 if(!physicalBody(o)){disk(x,y,r,o.color);disk(x,y,r*.5,'#ffffff');return}
 if(o.key==='stars')starLight(o,x,y,r,o===sun?'#ffab43':o.color);
 if(r<.65){disk(x,y,r,o.color);return}
 const fine=$('quality').value==='fine',lighting=penumbra(o);
 const render=(dst,u,v,radius)=>surfaceShader(dst,o,u,v,radius,[axisX,axisY,axisZ],days,fine,lighting);
 if(!touring){render(ctx,x,y,r);return}
 const dpr=min(2,devicePixelRatio||1);
 const extent=o.ringRadii?o.ringRadii.at(-1)[0]*2.1/o.physical.diameterKm:o.id==='saturn'||o.id==='uranus'?2.4:1.95;
 const h=r*extent,needed=2*h*dpr;
 const key=[yaw,pitch,days,fine,dpr].join('/');
 let view=tourImages.get(o);
 if(!view||view.key!==key||view.size<min(needed,1280)*.8){
  const size=min(1280,max(96,Math.ceil(needed/32)*32));
  const image=document.createElement('canvas');image.width=image.height=size;
  const dst=image.getContext('2d');dst.scale(dpr,dpr);
  const mid=size/(2*dpr);
  render(dst,mid,mid,mid/extent);
  view={key,size,image};tourImages.set(o,view);
  if(tourImages.size>4)tourImages.delete(tourImages.keys().next().value)
 }
 while(view.size>=needed*2&&view.size>16){
  const image=document.createElement('canvas');
  view.size=Math.ceil(view.size/2);image.width=image.height=view.size;
  image.getContext('2d').drawImage(view.image,0,0,view.size,view.size);view.image=image
 }
 ctx.drawImage(view.image,x-h,y-h,h*2,h*2)
}
function locator(o,x,y,r,alpha){
 const d=o===selected?6:4;
 ctx.save();ctx.globalAlpha*=alpha*(1-smooth((r-1)/3));
 ctx.lineWidth=1.25;ctx.strokeStyle=o===sun||o===selected?'#ffda89':o.color;
 ctx.beginPath();ctx.moveTo(x,y-d);ctx.lineTo(x+d,y);ctx.lineTo(x,y+d);
 ctx.lineTo(x-d,y);ctx.closePath();ctx.stroke();ctx.restore()
}
let selected=null,hits=[],bounds=[],points=[];
function placeLabel(o,x,y,r,alpha){
 const focused=o===selected||o===sun&&(zoom< -5.4||selected===mw);
 const size=focused?15:13;
 ctx.font=(focused?'600 ':'400 ')+size+'px system-ui';
 const w=ctx.measureText(o.name).width+14,h=size+12;
 const width=r*(o.ringRadii?o.ringRadii.at(-1)[0]*2/o.physical.diameterKm:
  ['saturn','uranus'].includes(o.id)?2.32:['atlas','pan','metis','adrastea','amalthea','eros','ida','gaspra','styx','kerberos'].includes(o.id)?1.65:1);
 const offset=width+10;
 const choices=[[x+offset,y-h/2],[x-w-offset,y-h/2],[x-w/2,y+offset],[x-w/2,y-h-offset],[x+8,y+18],[x-w-8,y-37]];
 for(const [l,t] of choices){
  if(l<6||l+w>W-6||t<8||t+h>H-8)continue;
  if(bounds.some(([a,b,c,d])=>l<c+3&&l+w>a-3&&t<d+1&&t+h>b-1))continue;
  if(points.some(([a,b,body,r])=>r>5&&a+r>l-4&&a-r<l+w+4&&b+r>t-4&&b-r<t+h+4))continue;
  if(points.some(([a,b,body,r,opacity])=>body!==o&&opacity>.28&&a>l-6&&a<l+w+6&&b>t-6&&b<t+h+6))continue;
  ctx.globalAlpha=max(.8,alpha);
  ctx.fillStyle=focused?'#161828c9':'#060a16cc';
  ctx.beginPath();ctx.roundRect(l,t,w,h,6);ctx.fill();
  ctx.fillStyle=focused?'#ffe1aa':'#e3ebff';ctx.textBaseline='middle';ctx.fillText(o.name,l+7,t+h/2);
  hits.push([l,t,w,h,o,true]);bounds.push([l,t,l+w,t+h]);break
 }
 ctx.globalAlpha=1
}
const fixed=['header','.readout','.tools','footer','aside','#context'].map(q=>document.querySelector(q));
// Preserve angular positions beyond the particle far plane for neighbours.
function projectBody(v){
 const delta=diff(v,center),depth=dot(axisZ,delta)/span;
 if(depth>=-4)return project(v);
 const k=scale/(1-depth*.48);
 return [cx+k*dot(axisX,delta),cy+k*dot(axisY,delta),k,depth]
}
function sunGuide(){
 const button=$('sunBearing');
 button.hidden=!(selected?.orbit||selected?.parent)||!!flight||span>hypot(...selected.pos)*1.2;
 if(button.hidden)return;
 const L=sunward(selected),u=dot(axisX,L),v=dot(axisY,L),toward=dot(axisZ,L);
 const axial=hypot(u,v)<.025;
 $('sunArrow').style.transform='rotate('+Math.atan2(v,u)+'rad)';
 $('sunArrow').textContent=axial?'☀':'➜';
 $('sunText').textContent=axial?(toward>0?'太陽在鏡頭後':'太陽在天體後'):'太陽';
 button.title='太陽距離約 '+lengthText(hypot(...selected.pos))+'，點按查看全景'
}
// Keep both centres in view during playback. Focal offsets decay as the
// observer zooms back down to a single object, or out to the heliocentric view.
let framing='';
function familyOf(o){return moons.filter(m=>m.parent===(o.parent||o))}
function stellarFrame(o){
 const {A,B,C,base}=o.system;
 const [a,b]=framing==='triple'?[C.pos,base]:[A.pos,B.pos];
 const delta=diff(b,a);
 return {width:2.1*hypot(...delta),target:mul(add(a,b),.5),direction:unit(cross(delta,[0,0,1]))}
}
function partner(){return framing.startsWith('with/')?byId.get(framing.slice(5)):null}
function frameNeighbour(o){
 finishFlight();stop();playing=false;pushView('#'+selected.id);
 if(!inMode(o)){mode='normal';syncMode()}
 framing='with/'+o.id;
 const sep=unit(diff(o.pos,selected.pos));
 const n=cross(sep,abs(sep[2])>.99?[0,1,0]:[0,0,1]);
 faceToward(unit(n));$('selection').hidden=true;
 const width=groupSpan(selected);
 fly(log10(width),focusPoint(selected,width))
}
function groupSpan(o){
 if(partner())return max(hypot(...diff(partner().pos,o.pos))*2.25,o.view,partner().view);

 if(o.system&&framing)return stellarFrame(o).width;
 if(framing==='sun')return hypot(...o.pos)*2.1;
 if(o.parent)return (o.orbitKm/KM+o.parent.radius)*2.25;
 const radii=familyOf(o).map(m=>m.orbitKm/KM);
 // Very distant irregular moons have their own parent-pair view.
 return 3.3*max(o.radius*3,...radii.filter(d=>d<o.radius*40||radii.length===1))
}
function focusPoint(o,width){
 let p=o.pos;
 const other=partner();
 if(other){
  const t=width/groupSpan(o);
  const amount=smooth((t-.34)/.66)*(1-smooth((t-1)/3));
  const midpoint=mul(add(o.pos,other.pos),.5);
  const base=mul(o.pos,1-smooth((log10(width)-log10(max(hypot(...o.pos)*1.6,o.view)))/.98));
  return add(base,mul(diff(midpoint,base),amount))
 }
 if(framing&&o!==sun){
  const amount=smooth((width/groupSpan(o)-.4)/.6);
  if(o.system)p=add(p,mul(diff(stellarFrame(o).target,p),amount));
  else if(framing==='sun')p=mul(p,1-.5*amount);
  else if(o.parent)p=add(p,mul(diff(o.parent.pos,p),.5*amount))
 }
 const fade=smooth((log10(width)-log10(max(hypot(...o.pos)*1.6,o.view)))/.98);
 return mul(p,1-fade)
}
function frameGroup(kind){
 const o=selected;if(!o)return;
 finishFlight();stop();playing=false;pushView('#'+o.id);
 framing=kind;
 if(o.system){
  if(kind==='binary'&&o===o.system.C){
   selected=o.system.A;floor=log10(selected.view*.55);layoutStops();
   history.replaceState(capture(),'','#'+selected.id)
  }
  faceToward(stellarFrame(selected).direction);
  $('selection').hidden=true;
  const {width,target}=stellarFrame(selected);
  fly(log10(width),target);return
 }
 if(kind==='sun'){
  const light=sunward(o);
  const up=[0,-.398,.917];
  faceToward(unit(add(up,mul(light,.36-dot(up,light)))))
 }else{
  const host=o.parent||o;
  const pole=host.id==='earth'?[0,-.398,.917]:host.pole;
  // A slightly oblique view separates moons without putting the host in darkness.
  faceToward(unit(add(mul(pole,dot(pole,sunward(host))<0?-1:1),mul(sunward(host),.64))))
  if(o.parent){
   const sep=unit(diff(o.pos,host.pos));
   const normal=unit(cross(sep,axisForPair(sep)));
   faceToward(unit(add(normal,mul(sep,.36))))
  }
 }
 const width=groupSpan(o);
 $('selection').hidden=true;
 fly(log10(width),focusPoint(o,width))
}
function axisForPair(sep){
 const light=sunward(selected),side=cross(light,sep);
 return hypot(...side)>.05?side:cross([0,0,1],sep)
}
$('sunBearing').onclick=()=>frameGroup('sun');
$('family').onclick=()=>frameGroup('family');
function markers(){
 sunGuide();
 hits=[];points=[];
 bounds=fixed.filter(n=>!n.hidden).map(n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom-(n.tagName==='HEADER'?20:0)]});
 for(const o of objects){
  if(!inMode(o))continue;
  // Keep neighboring objects visible even while a galaxy or nebula is selected.
  // Satellite visibility is determined by projected size and distance, not selection.
  const physical=physicalBody(o);
  const companion=!!selected?.system&&o.system===selected.system;
  const neighbour=physical&&(companion||o===sun||o.key==='stars'&&selected&&span<100||
   o.key==='planets'||selected&&(o===selected.parent||o.parent&&(o.parent===selected||o.parent===selected.parent)));
  const q=neighbour?projectBody(o.pos):project(o.pin||o.pos);if(!q)continue;
  const [x,y,k,d]=q;
  const margin=physical?max(5,k*(o.ringRadii?o.ringRadii.at(-1)[0]*1.05/KM:o.radius*2.4)):0;
  if(x< -margin||y< -margin||x>W+margin||y>H+margin)continue;
  const special=o.region||o.key==='structures';
  let a=(neighbour?1:smooth(4+d))*smooth(1.7-d);
  if(partner()&&(o===selected||o===partner()))a=smooth(1.7-d);
  else if(o===sun)a=(d< -3?1:a)*smooth((6-zoom)/1.3);
  else if(special)a*=smooth((zoom-log10(o.view)+.87)/.65)*smooth((log10(o.view)+1.1-zoom)/.8);
  else a*=smooth((log10(o.sky?.[2]||hypot(...o.pos))+2-zoom)/.88);
  // Individual objects stay selectable as the galaxy comes into view.
  if(selected===mw&&['clusters','nebulae'].includes(o.key))a*=1-.8*smooth((zoom-4.35)/.62);
  if(a<.02)continue;
  // The physical radius is independent of selection, marker size and hit area.
  const r=physical?o.radius*k:o===selected?6:special?4:3.5;
  let mark=0;
  if(physical&&$('markers').checked&&r<4){
   mark=1;
   if(o!==selected&&o!==partner()&&o!==sun&&o.key!=='stars'){
    const sep=o.parent?o.orbitKm/KM:hypot(...o.pos);
    mark=smooth((sep*k-7)/14)
   }
  }
  if(physical&&r<.15&&mark<.02)continue;
  if(r>S*4)continue;
  points.push([x,y,o,r,a,d,mark]);
 }
 // Painter order: farthest objects first; nearby silhouettes correctly occlude them.
 points.sort((a,b)=>a[5]-b[5]);
 // Omit labels and click targets hidden behind a closer opaque globe.
 const globes=points.filter(([, ,o,r,a])=>r>1&&a>.8&&physicalBody(o));
 points=points.filter(([x,y,o,r,,depth])=>!globes.some(([u,v,body,R,,z])=>
  body!==o&&R>r&&hypot(u-x,v-y)+r<R*.9&&z>depth));
 for(const [x,y,o,r,a,d,mark] of points){
  ctx.globalAlpha=a;
  if(!(partner()&&(o===selected||o===partner()))&&((o===mw&&selected===mw&&abs(zoom-log10(o.view))<.6)||rendered.some(v=>v.o===o&&v.alpha>.45))){
   hits.unshift([x-12,y-12,24,24,o]);continue
  }
  if(o.region||o.key==='structures'){
   ctx.strokeStyle=o.color;ctx.lineWidth=1.1;ctx.beginPath();ctx.arc(x,y,8,0,TAU);ctx.stroke();disk(x,y,2,o.color)
  }else if(r>.15)paintBody(o,x,y,r);
  if(mark){
   if(o.system&&o.system===selected?.system&&r<1){halo(x,y,12,o.color);disk(x,y,1.6,'#fcf6ef')}
   locator(o,x,y,r,mark)
  }
  if(!physicalBody(o)&&selected===o&&r<20){ctx.strokeStyle='#ffdea3';ctx.beginPath();ctx.arc(x,y,r+7,0,TAU);ctx.stroke()}

  const pad=max(12,r);hits.unshift([x-pad,y-pad,pad*2,pad*2,o]);
 }
 ctx.globalAlpha=1;
 if(!$('names').checked)return;
 function weight(o){return o===selected?-100:o===partner()?-98:o.system&&o.system===selected?.system?-95:o.key==='structures'?abs(zoom-log10(o.view)):o===sun?2:3+abs(zoom-log10(o.view))}
 points.sort((a,b)=>weight(a[2])-weight(b[2]));
 const seen=[],pair=selected?.system;
 // Multiple stars can be closer than one display pixel. Keep their shared
 // bearing, but give each member its own accessible label and hit target.
 const pairPts=pair&&[pair.A,pair.B].map(star=>points.find(p=>p[2]===star));
 let stacked=false;
 if(pairPts?.every(p=>p&&p[6])&&hypot(pairPts[0][0]-pairPts[1][0],pairPts[0][1]-pairPts[1][1])<15){
  const [x,y]=pairPts[0],w=88,h=34;
  const l=clamp(x-w/2,8,W-w-8);
  const t=y>H*.46+20&&y+2*h<H-112?y+14:y-14-2*h;
  if(t>70&&t+2*h<H-85){
   ctx.font='500 13px system-ui';ctx.textBaseline='middle';
   for(let j=0;j<2;j++){
    const o=pairPts[j][2],v=t+j*h;
    ctx.fillStyle='#0d172ae8';ctx.beginPath();ctx.roundRect(l,v,w,h-2,7);ctx.fill();
    ctx.fillStyle=o.color;disk(l+10,v+15,3,o.color);
    ctx.fillStyle='#ffefd3';ctx.fillText(o.name,l+18,v+15);
    hits.unshift([l,v,w,h,o,true])
   }
   bounds.push([l,t,l+w,t+2*h]);stacked=true
  }
 }
 for(const [x,y,o,r,a,d,mark] of points){
  if(stacked&&(o===pair.A||o===pair.B))continue;
  if(!(partner()&&(o===selected||o===partner()))&&((o===mw&&selected===mw&&abs(zoom-log10(o.view))<.6)||rendered.some(v=>v.o===o&&v.alpha>.45)))continue;

  if(a<.28||r<.15&&mark<.28||r>S*.48||(!(o.system&&o.system===selected?.system)&&seen.some(([u,v])=>hypot(u-x,v-y)<5)))continue;
  seen.push([x,y]);placeLabel(o,x,y,r,a)
 }
}
function scene(){
 backdrop();
 if($('orbits').checked&&mode!=='web'){
  for(const o of moons){
   if(o!==selected&&selected!==o.parent&&selected?.parent!==o.parent&&mode!=='solar')continue;
   const width=o.orbitKm/KM;
   if(span>width*30||span<width*.1||hypot(...diff(o.parent.pos,center))>width+2*span)continue;
   path(Array.from({length:91},(_,j)=>moonPosition(o,j*TAU/90)),o===selected?'#edcd957d':'#a2cafa52',1)
  }
  for(const o of objects.filter(o=>o.orbit&&(!o.elements||selected===o))){
   const rel=zoom-log10(hypot(...o.pos));
   ctx.globalAlpha=smooth((rel+1.3)/.9)*smooth((2-rel)/.65);
   if(ctx.globalAlpha>.01)path(o.orbit,'#9fbde289',1)
  }
  ctx.globalAlpha=1
 }
 const flowAlpha=smooth((zoom-7.7)/1.1)*smooth((9.7-zoom)/.8);
 if(flowAlpha&&mode!=='solar'){ctx.globalAlpha=flowAlpha;for(const line of streams)path(line,'#efba6547',.85);ctx.globalAlpha=1}
 rendered=mode==='solar'?[]:volumes.prepare(selected,project,span,$('quality').value==='fine',inMode);
 particles();
 for(const item of rendered)volumes.draw(ctx,item,[axisX,axisY,axisZ],S,pointers.size||touring||flight||goal!==zoom);
 if(zoom>10.4){
  ctx.globalAlpha=smooth((zoom-10.4)/.62);
  const r=4.65e10*scale/sqrt(1-(.48*4.65e10/span)**2);
  const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
  g.addColorStop(0,'#7bb5ff00');g.addColorStop(.85,'#6787ff14');g.addColorStop(1,'#9a93ff58');
  disk(cx,cy,r,g);ctx.strokeStyle='#c7daffac';ctx.lineWidth=1;ctx.stroke();ctx.globalAlpha=1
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
 const title=framing&&selected&&abs(zoom-log10(groupSpan(selected)))<.06?(partner()?selected.name+' × '+partner().name:framing==='binary'?'雙星同框':framing==='triple'?'南門二三星系統':framing==='sun'?selected.name+'與太陽':(selected.parent||selected).name+'衛星系統'):selected&&(abs(zoom-log10(selected.view))<.08||hypot(...selected.pos)>span*.48)?selected.name:stages.find(([size])=>span<=size)[1];
 if($('stage').textContent!==title)$('stage').textContent=title;
 $('ruler').textContent=lengthText(60/scale);
 range.setAttribute('aria-valuetext',title+'，短邊視野 '+lengthText(span));
 $('note').textContent=zoom>6.8?'大尺度結構示意 ↗':zoom>-.4?'位置與尺度說明 ↗':$('markers').checked?'等比例 · ◇ 定位 ↗':'天體按比例顯示 ↗';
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
 const dt=clamp((now-last)/1000,0,.06);last=now;
 if(playing&&!flight&&!touring){days+=dt*Number($('speed').value);advance()}
 contextButtons();
 if(mode==='sky'){$('sunBearing').hidden=true;drawPatterns();clearTimeout(saveTimer);saveTimer=setTimeout(save,220);return}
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
  if(t===1){center=c1;goal=zoom=to;flight=null;save()}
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
 if(!flight&&selected&&(partner()||hypot(...selected.pos)>0)){
  center=focusPoint(selected,10**zoom)
 }
 if(!flight&&(mode==='solar'&&zoom>log10(6)||mode==='web'&&zoom<4.25)){mode='normal';syncMode()}
 camera();updateUI();scene();
 if(!playing&&!flight&&!touring&&goal===zoom){clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
 if(playing||flight||touring||zoom!==goal)request()
}
function stop(){
 if(flight){goal=zoom;flight=null;selected=null;clearCard();floor=min(minimum,zoom);layoutStops()}
 if(touring){tourImages.clear();touring=false;$('tour').innerHTML='<span>▶</span> 自動遠行'}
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
 return {cosmos:1,framing,mode,days,eclipse,skyTarget,fov,az,alt,zoom,center:[...center],yaw,pitch,floor,id:selected?.id,card:!$('selection').hidden,
 expanded:$('reading').open,scroll:$('selection').scrollTop,depth:history.state?.depth||0,
 flags:options.map(k=>$(k).checked)}
}
let saveTimer;function save(){clearTimeout(saveTimer);history.replaceState(capture(),'')}
function pushView(hash){
 save();
 history.pushState({...capture(),depth:history.state.depth+1},'',location.pathname+location.search+hash);
 $('back').hidden=false
}
function restore(state){
 clearTimeout(saveTimer);
 flight=null;stop();framing=state.framing||"";selected=byId.get(state.id)||null;
 ({zoom,center,yaw,pitch,floor}=state);goal=zoom;
 options.forEach((k,i)=>$(k).checked=state.flags[i]??true);
 playing=false;
 if(state.mode){({mode,days,eclipse,skyTarget,az,alt,fov}=state);advance();syncMode()}
 if(mode==='sky'&&state.card){story(skyTarget)}
 else if(selected&&state.card){showCard(selected);$('reading').open=state.expanded;$('selection').scrollTop=state.scroll}
 else $('selection').hidden=true;
 $('back').hidden=!state.depth;layoutStops();request()
}
$('nearby').onclick=()=>{
 if(!selected)return;
 const target=selected;
 $('relatedTitle').textContent=target.name+'附近';
 const box=$('peers');box.replaceChildren();
 const close=objects.filter(o=>o!==target&&!o.region&&(target.key==='structures'?o.key==='structures'||o.key==='galaxies':o.key!=='structures')&&
  (isSolar(target)||!isSolar(o)||o===sun)).map(o=>[o,hypot(...diff(o.pos,target.pos))]).sort((a,b)=>a[1]-b[1]);
 for(const [o,d] of close.slice(0,12)){
  const b=document.createElement('button'),small=document.createElement('small');
  b.textContent=o.name;small.textContent=lengthText(d)+' ↗';b.append(small);
  b.onclick=()=>{$('neighbours').close();select(o)};
  const row=document.createElement('div');row.append(b);
  if(d>0){
   const together=document.createElement('button');together.textContent='同框';
   together.ariaLabel='與'+o.name+'同框';
   together.onclick=()=>{$('neighbours').close();frameNeighbour(o)};
   row.append(together)
  }
  box.append(row)
 }
 show('neighbours')
};
$('compare').onclick=async()=>{
 const o=selected;if(!o?.image?.src)return;
 const img=$('photo'),ref=o.image;
 $('photoName').textContent=o.name+' · 影像對照';
 img.removeAttribute('src');img.alt=ref.alt||o.name;
 $('credit').textContent=ref.credit||'';
 $('source').href=ref.catalogUrl||ref.src;
 $('photoInfo').textContent=o===mw?'我們位於銀河系內。這是俯視銀河系的藝術示意圖，模型依圖中的棒狀核心和旋臂取樣。':o.reference?'從這張影像取樣。旋轉後看見的厚度為推估，照片可能只呈現局部。':o.key==='stars'?'恆星外觀依光譜示意。參考影像可能呈現整個天區或藝術想像。':'參考圖與模型的視角、色彩及光照可能不同，未觀測區域採示意。';
 show('photos');
 try{
  if(!atlasIndex[o.id])throw Error();
  const image=await atlasPhoto(o.id);
  if(o===selected){image.id='photo';image.alt=img.alt;img.replaceWith(image)}
 }catch{img.src=ref.src}
};
function showCard(o){
 $('compare').hidden=!o.image?.src;
 $('more').textContent='閱讀圖鑑 ↗';$('selection').hidden=false;$('reading').open=false;$('selection').scrollTop=0;
 $('article').replaceChildren();
 for(const text of [...(o.details||[]),o.description.mythology].filter(Boolean)){
  const p=document.createElement('p');p.textContent=text;$('article').append(p)
 }
 $('reading').hidden=!$('article').childElementCount;
 $('classify').textContent=(o.physical.kind||categories[o.key])+(o.id==='arrokoth'?' · 長約 35.7 公里':o.radius?(['vega','altair'].includes(o.id)?' · 赤道直徑約 ':' · 直徑約 ')+o.physical.diameterKm.toLocaleString('zh-TW',{maximumSignificantDigits:6})+' 公里':o.key==='stars'?' · 僅標位置':'')+(o.sky?' · '+(o===mw?'銀心 ':'')+lengthText(o.sky[2]):'');
 $('name').textContent=o.name;$('intro').textContent=o.description.science;
 $('more').href=o.key+'.html?from=cosmos#'+o.localId
}
$('reading').ontoggle=()=>{if(!$('reading').open)$('selection').scrollTop=0;request()};
$('back').onclick=()=>{if(history.state?.depth)history.back()};
addEventListener('popstate',e=>{if(e.state?.cosmos)restore(e.state)});
addEventListener('pagehide',save);
$('more').addEventListener('click',()=>{finishFlight();save()});
function select(o,instant=false){
 stop();
 if(!instant)pushView('#'+o.id);
 playing=false;if(!inMode(o)){mode='normal';syncMode()}
 framing='';selected=o;orient(o);
 floor=o.radius&&o!==sun?log10(o.ringRadii?o.radius*3:o.view*.55):o===sun?minimum:o.pos===origin?minimum:log10(o.view)-.68;
 layoutStops();showCard(o);
 if(instant){center=o.pos;goal=zoom=log10(o.view);request()}else fly(log10(o.view),o.pos)
}
function clearCard(){
 $('selection').hidden=true;
 if(location.hash)history.replaceState(capture(),'',location.pathname+location.search)
 request()
}
function overview(size){
 stop();pushView("");clearCard();playing=false;
 if(mode==='sky'||mode==='solar'&&size>6||mode==='web'&&size<1e5){mode='normal';syncMode()}
 framing='';selected=null;floor=minimum;layoutStops();fly(log10(size),origin)
}
for(const [label,size,optional] of stops){
 const b=document.createElement('button');b.textContent=label;
 if(optional)b.className='optional';
 b.onclick=()=>overview(size);$('stops').append(b)
}
$('dismiss').onclick=clearCard;
$('home').onclick=()=>{overview(sun.view);yaw=-1.34;pitch=.81};
function zoomBy(delta){
 if(mode==='sky'){fov=clamp(fov*10**(delta*.47),6,165);request();return}
 stop();goal=clamp(goal+delta,floor,high);request()
}
$('plus').onclick=()=>zoomBy(-.34);$('minus').onclick=()=>zoomBy(.34);
range.oninput=()=>{stop();goal=zoom=lerp(floor,high,range.value/10000);request()};
$('tour').onclick=()=>{
 if(touring){stop();return}
 finishFlight();pushView('');clearCard();playing=false;mode='normal';syncMode();
 if(zoom>=high-.01){zoom=goal=log10(sun.view);center=origin;framing='';selected=null;floor=minimum;layoutStops()}
 last=performance.now();touring=true;$('tour').innerHTML='<span>Ⅱ</span> 暫停遠行';request()
};

function finishFlight(){
 if(flight){zoom=goal=flight.to;center=flight.c1;flight=null;save()}
 stop()
}
function show(id){finishFlight();playing=false;request();$(id).showModal()}
$('note').onclick=$('help').onclick=()=>show('guide');
$('layers').onclick=()=>show('options');
for(const dlg of document.querySelectorAll('dialog')){
 dlg.querySelector('button').onclick=()=>dlg.close();
 dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}}
}
const query=$('query');
const norm=s=>s.normalize('NFKC').replace(/\s+/g,'').toLowerCase().replace(/^ngc0+/,'ngc');
function results(){
 const q=norm(query.value),box=$('results');box.replaceChildren();
 if(mode==='sky'){
  for(const x of Object.values(patterns)){
   if(!norm(x.name+x.id).includes(q))continue;
   const b=document.createElement('button');b.textContent=x.name+' · '+x.id;
   b.onclick=()=>{$('finder').close();pickPattern(x.id)};box.append(b)
  }
  if(!box.childElementCount)box.textContent='查無星座，試試中文或縮寫。';
  box.scrollTop=0;return
 }
 const matches=o=>[o.id,o.name,o.englishName,o.designation,...(o.aliases||[])].some(s=>s&&norm(s)===q);
 for(const o of [sun,...objects.filter(o=>o!==sun)].sort((a,b)=>Number(matches(b))-Number(matches(a)))){
  if(!q&&!inMode(o))continue;
  if(![o.id,o.name,o.englishName,o.designation,categories[o.key],o.physical.kind,...(o.aliases||[])].some(s=>s&&norm(s).includes(q)))continue;
  const b=document.createElement('button'),text=document.createElement('span'),sub=document.createElement('small');
  text.textContent=o.name;sub.textContent=o.englishName+(/^M\d/.test(o.designation)?' · '+o.designation:'');
  b.append(text,sub);b.onclick=()=>{$('finder').close();select(o)};box.append(b)
 }
 if(!box.childElementCount)box.textContent='找不到這個名稱，試試編號或英文名。'
 box.scrollTop=0
}
$('search').onclick=()=>{query.value='';results();show('finder');query.focus()};
query.oninput=results;query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('results').querySelector('button')?.click()}};
const pointers=new Map();
let travel=0,pinch=0;
const gap=()=>{const [a,b]=pointers.values();return hypot(a[0]-b[0],a[1]-b[1])};
function hit(x,y){
 // Labels are explicit targets. Resolve overlapping touch padding by proximity.
 let best=null,distance=Infinity;
 for(const [l,t,w,h,o,label] of hits){
  if(x<l||x>l+w||y<t||y>t+h)continue;
  if(label)return o;
  const d=hypot(x-l-w/2,y-t-h/2);
  if(d<distance){best=o;distance=d}
 }
 return best
}
sky.onpointerdown=e=>{
 const paused=touring;stop();goal=zoom;sky.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(pointers.size===1)travel=paused?6:0;
 if(pointers.size===2){pinch=gap();travel=100}
};
sky.onpointermove=e=>{
 const p=pointers.get(e.pointerId);
 if(!p){sky.style.cursor=hit(e.clientX,e.clientY)?'pointer':'grab';return}
 const dx=e.clientX-p[0],dy=e.clientY-p[1];travel+=hypot(dx,dy);
 pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(pointers.size===2){
  const g=gap();if(g>2&&pinch>2){if(mode==='sky')fov=clamp(fov*pinch/g,6,165);else zoom=goal=clamp(zoom+log10(pinch/g),floor,high)}pinch=g
 }else if(mode==='sky'){
  az+=dx*fov*D/S;alt=clamp(alt+dy*fov*D/S,-PI/2,PI/2)
 }else if(pointers.size===1){yaw+=dx*.006;pitch=clamp(pitch+dy*.006,-1.565,1.565)}
 request()
};
sky.onpointerup=e=>{
 pointers.delete(e.pointerId);request();
 if(travel<6&&mode==='sky'){
  const h=skyHits.find(([x,y,r])=>hypot(x-e.clientX,y-e.clientY)<r);
  if(h)pickPattern(h[3]);else clearCard();return
 }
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
  if(mode==='sky'){
   az+=(e.key==='ArrowLeft'?1:e.key==='ArrowRight'?-1:0)*.12;
   alt=clamp(alt+(e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0)*.12,-PI/2,PI/2);request();return
  }
  yaw+=(e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0);
  pitch=clamp(pitch+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),-1.565,1.565);request()
 }
});
// Coordinate transforms and solar simulation. Each orbital family has its own epoch.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],diff=(a,b)=>a.map((v,i)=>v-b[i]);
const sunward=o=>unit(mul(o.pos,-1));
const spins={arrokoth:15.92/24,mercury:58.65,venus:-243.02,earth:.99727,mars:1.026,jupiter:.414,saturn:.444,uranus:-.718,neptune:.671,pluto:-6.387,ceres:.378,haumea:.163,makemake:.95,eris:15.79};
const poles={arrokoth:[317.5,-24.9],mercury:[281,61],venus:[273,67],earth:[0,90],mars:[318,53],jupiter:[268,64],saturn:[40.6,83.5],uranus:[257,-15],neptune:[299,43],pluto:[133,-6]};
const moons=objects.filter(o=>o.key==='satellites'),orbiters=objects.filter(o=>o.elements||o.key==='planets');
let days=0,playing=false,eclipse=false,mode='normal',skyTarget='Ori',fov=72,az=84*D,alt=0;
const surfaceShader=createSurfaces(()=>{tourImages.clear();request()});
for(const o of [...orbiters,...moons]){
 o.spin=spins[o.id]||(o.parent?o.physical.orbitalPeriodDays:0)||1;
 o.prime=o.id==='earth'?.63:.48;
 o.pole=equatorial([...(poles[o.id]||poles[o.physical.parentBody]||[270,66.56]),1])
}
function moonPosition(o,angle){
 const axis=o.id==='moon'?[0,-.398,.917]:o.parent.pole;
 const u=unit(cross(axis,[0,1,0])),v=cross(axis,u),inc=(o.orbitalTilt||0)*D;
 const side=add(mul(v,cos(inc)),mul(axis,sin(inc)));
 let direction=add(mul(u,cos(angle)),mul(side,sin(angle)));
 if(o.id==='moon'&&eclipse){
  const a=days*TAU/27.322,light=sunward(o.parent);
  direction=add(mul(light,cos(a)),mul(unit(cross(light,[0,0,1])),sin(a)))
 }
 return add(o.parent.pos,mul(direction,(o.id==='moon'&&eclipse?362000:o.orbitKm)/KM))
}
function advance(){
 for(const o of orbiters){
  const params=[...(o.elements||o.initial)];
  params[3]+=360*(days/(o.physical.orbitalPeriodDays||365.25*params[0]**1.5)%1);
  o.pos=planet(params,true).pos
 }
 for(const o of moons){
  const phase=o.phase*D+(o.physical.orbitalPeriodDays?TAU*(days/o.physical.orbitalPeriodDays%1):0);
  o.pos=moonPosition(o,phase)
 }
}
function penumbra(o){
 if(o.id!=='earth')return null;
 const light=sunward(o),m=byId.get('moon'),delta=diff(m.pos,o.pos),dist=dot(delta,light);
 if(dist<=0)return null;
 const offset=mul(delta,1/o.radius),spread=dist*sun.radius/hypot(...o.pos)/o.radius;
 return {offset,inner:max(0,m.radius/o.radius-spread),outer:m.radius/o.radius+spread}
}
function faceToward(n){
 yaw=Math.atan2(n[0],n[1]);pitch=Math.asin(clamp(n[2],-1,1))
}
function orient(o){
 if(o.reference&&o!==mw){faceToward(o.reference);return}
 if(o.system){
  const {A,B,base,C}=o.system;
  const n=unit(diff(o.pos,o===C?base:o===A?B.pos:A.pos));
  const right=unit(cross(n,[0,0,-1])),down=cross(right,n);
  faceToward(unit(add(n,add(mul(right,.119),mul(down,-.106)))));return
 }
 if(o.normal){
  const tilt=['m104','m82','c23','m108','c83'].includes(o.id)?.12:o.id==='m31'?.32:o.id==='c77'?.21:2.85;
  faceToward(unit(add(mul(o.normal,tilt),o.edge)))
 }
 if(o.orbit||o.parent){
  const light=sunward(o);
  if(o.id==='arrokoth'){
   const side=unit(cross(o.pole,light));
   faceToward(unit(add(mul(light,.82),mul(side,.62))));
   return
  }
  faceToward(unit(add(mul(light,.65),mul(unit(cross([0,0,1],light)),.76))))
 }
}
advance();
for(const o of orbiters){
 if(o.id==='earth')continue;
 const l=sunward(o),n=o.id==='arrokoth'?unit(cross(o.pole,l)):unit(add(mul(l,.65),mul(unit(cross([0,0,1],l)),.76)));
 const u=unit(cross([0,1,0],o.pole)),v=cross(o.pole,u);
 o.prime=Math.atan2(dot(n,v),dot(n,u))/TAU-(o.id==='jupiter'?-.092:o.id==='mimas'?-.22:['eros','ida','gaspra','haumea','arrokoth'].includes(o.id)?.23:.032)
}
const options=['names','markers','orbits','measure','lines','skyNames'];
const modeNames={normal:'一般探索',solar:'太陽系',web:'宇宙結構',sky:'星座觀測'};
const prefsKey='cosmos.v2.display';
function persist(){
 try{localStorage.setItem(prefsKey,JSON.stringify({mode,flags:options.map(k=>$(k).checked),quality:$('quality').value,skyTarget}))}catch{}
}
function syncMode(){
 document.body.dataset.mode=mode;
 $('modes').textContent=modeNames[mode];$('search').ariaLabel=mode==='sky'?'搜尋星座':'搜尋天體';
 document.querySelector('#search span').textContent=mode==='sky'?'搜尋星座':'搜尋天體';
 document.querySelector('#finder h2').textContent=mode==='sky'?'探索 88 星座':'探索天體';
 $('query').placeholder=mode==='sky'?'星座中文名、縮寫，如獵戶、Ori':'中文、英文或編號，如月球、M31';
 for(const btn of document.querySelectorAll('[data-mode]'))if(btn!==document.body)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
 for(const id of ['lines','skyNames'])$(id).closest('label').hidden=mode!=='sky';
 for(const id of ['names','markers','orbits'])$(id).closest('label').hidden=mode==='sky';
 persist()
}
function isSolar(o){return o===sun||o.parent||o.orbit||o.region}
function inMode(o){
 return mode==='normal'||(mode==='solar'&&isSolar(o))||(mode==='web'&&['galaxies','structures'].includes(o.key))
}
function switchMode(next){
 const wasSky=mode==='sky';
 if(next===mode)return;
 stop();playing=false;pushView('');mode=next;syncMode();
 $('selection').hidden=true;
 if(mode==='sky'){focusPattern(skyTarget);save();return}
 if(mode==='solar'&&(!selected||!isSolar(selected))&&(span>5||span<AU*.08)){
  selected=null;center=origin;floor=minimum;zoom=goal=log10(AU*10)
 }else if(mode==='web'&&span<1e5&&(!selected||!inMode(selected))){
  selected=null;center=origin;floor=minimum;zoom=goal=log10(7.6e8)
 }else if(selected&&!inMode(selected)){framing='';selected=null;floor=minimum;center=origin}
 if(wasSky&&selected&&inMode(selected))showCard(selected);
 layoutStops();save();request()
}
function contextButtons(){
 const pattern=mode==='sky',planetary=!pattern&&(mode==='solar'||selected?.parent||selected?.orbit||selected===sun||!selected&&span<=sun.view*4||playing),gal=!pattern&&selected?.normal;
 const family=$('family');
 family.hidden=!planetary||!selected||!familyOf(selected).length;
 if(!family.hidden)family.textContent=selected.parent?'母星同框':'衛星同框';
 $('clock').hidden=!planetary;$('clock').textContent=playing?'第 '+days.toFixed(2)+' 天':'時間與光照';
 $('pause').hidden=!playing;$('story').hidden=!pattern;if(pattern)$('story').textContent=patterns[skyTarget]?.story?'星座故事':'星座介紹';
 $('topView').hidden=$('edgeView').hidden=!gal;
 const deep=!pattern&&selected?.reference,system=!pattern&&selected?.system;
 $('observation').hidden=!deep||selected===mw;
 $('edgeView').hidden=!gal&&!deep;
 $('binary').hidden=!system;$('triple').hidden=!system?.C;
 $('context').hidden=!pattern&&!planetary&&!gal&&!system&&!deep;
 document.querySelector('.measure').hidden=!$('measure').checked
}
$('modes').onclick=()=>show('modeMenu');
for(const b of $('modeMenu').querySelectorAll('[data-mode]'))b.onclick=()=>{$('modeMenu').close();switchMode(b.dataset.mode)};
$('binary').onclick=()=>frameGroup('binary');
$('triple').onclick=()=>frameGroup('triple');
$('observation').onclick=()=>{finishFlight();stop();if(selected?.reference){faceToward(selected.reference);zoom=goal=log10(selected.view);request()}};
$('topView').onclick=()=>{finishFlight();if(selected?.normal){faceToward(selected.normal);request()}};
$('edgeView').onclick=()=>{finishFlight();if(selected?.reference&&!selected.normal){faceToward(selected.basis[0]);request()}else if(selected?.side){faceToward(unit(add(selected.edge,mul(selected.normal,.025))));request()}};
function timeLabel(){
 $('dayCount').textContent='模擬經過 '+days.toFixed(3)+' 天'+(eclipse?' · 日食示範':'');
 $('play').textContent=playing?'Ⅱ 暫停':'▶ 播放';
 for(const k of ['noon','dusk','midnight'])$(k).disabled=!(selected?.parent||selected?.orbit)
}
$('clock').onclick=()=>{show('timeMenu');playing=false;timeLabel();request()};
$('pause').onclick=()=>{playing=false;request()};
$('play').onclick=()=>{playing=!playing;$('timeMenu').close();last=performance.now();request()};
function setDay(d){days=d;advance();timeLabel();request()}
$('hour').onclick=()=>setDay(days+.25);$('day').onclick=()=>setDay(days+1);
$('resetTime').onclick=()=>{eclipse=false;setDay(0)};
for(const [id,dir] of [['noon',1],['dusk',0],['midnight',-1]])$(id).onclick=()=>{
 if(!selected)return;
 if(framing||abs(zoom-log10(selected.view))>1){
  pushView('#'+selected.id);framing='';center=selected.pos;zoom=goal=log10(selected.view)
 }
 const l=sunward(selected);faceToward(dir?mul(l,dir):unit(cross([0,0,1],l)));
 $('timeMenu').close();request()
};
function earthDemo(shadow){
 $('timeMenu').close();stop();pushView('#earth');eclipse=shadow;days=0;advance();
 framing='';selected=byId.get('earth');floor=log10(selected.view*.55);center=selected.pos;zoom=goal=log10(selected.view);
 $('speed').value=shadow?'0.005':'.0416666666667';
 if(shadow)faceToward(unit(add(sunward(selected),[0,0,.23])));else faceToward(unit(cross([0,0,1],sunward(selected))));
 layoutStops();showCard(selected);request()
}
$('eclipseDemo').onclick=()=>earthDemo(true);$('earthDemo').onclick=()=>earthDemo(false);
for(const k of [...options,'quality'])$(k).onchange=()=>{persist();save();request()};

// Stereographic celestial sphere, viewed from Earth. Constellations never enter the space scene.
const patterns={},catalogStars=[];
try{
 const data=await (await fetch('media/sky.json')).json();
 for(const [k,x] of Object.entries(data.atlas)){
  const paths=x.paths.map(line=>line.map(([a,b])=>equatorial([a,b,1]))),pts=paths.flat();
  const mid=unit(pts.reduce(add,origin)),extent=max(...pts.map(p=>Math.acos(clamp(dot(mid,p),-1,1))/D));
  patterns[k]={...x,id:k,paths,mid,extent}
 }
 for(const [a,b,m] of data.stars)catalogStars.push([equatorial([a,b,1]),m])
}catch{$('modeMenu').querySelector('[data-mode=sky]').disabled=true}
function focusPattern(k){
 const x=patterns[k];if(!x)return;
 skyTarget=k;az=Math.atan2(x.mid[1],x.mid[0]);alt=Math.asin(x.mid[2]);fov=clamp(3.1*x.extent,24,155);
 $('selection').hidden=true;persist();request()
}
function story(k){
 const x=patterns[k];if(!x)return;
 $('selection').hidden=false;$('selection').scrollTop=0;
 $('classify').textContent=k+' · 地球視角';$('name').textContent=x.name;
 $('reading').open=false;$('reading').hidden=true;
 $('intro').textContent=x.story||('沿著亮星辨認'+x.name+'。這組線條是天球上的投影，距離不同的恆星也會出現在同一方向。拖曳可比較相鄰星座。');
 $('more').href='constellations.html'+({And:'#andromeda',Her:'#hercules'}[k]||'');
 $('more').textContent='星座與神話 ↗'
}
$('story').onclick=()=>story(skyTarget);
let skyHits=[];
function drawPatterns(){
 hits=[];skyHits=[];ctx.fillStyle='#040915';ctx.fillRect(0,0,W,H);
 const front=[cos(az)*cos(alt),sin(az)*cos(alt),sin(alt)],right=[sin(az),-cos(az),0],down=cross(front,right);
 const focus=S*.25/Math.tan(fov*D/4);
 function projectStar(p){
  const div=1+dot(p,front);if(div<.21)return null;
  const k=2*focus/div;
  return [cx+dot(right,p)*k,cy+dot(down,p)*k]
 }
 halo(cx,cy,S*.59,'#18376a41');
 const target=patterns[skyTarget];if(!target)return;
 $('stage').textContent=target.name;$('ruler').textContent=(4*Math.atan(15/focus)/D).toFixed(1)+'°';
 $('note').textContent='地球視角 · 操作說明 ↗';
 for(const [p,m] of catalogStars){
  const q=projectStar(p);if(!q||q[0]<0||q[0]>W||q[1]<0||q[1]>H)continue;
  const r=max(.48,2.6-m*.4);
  if(m<2.2)halo(...q,r*5,'#adbfff88');disk(...q,r,'#e3eeff')
 }
 const labels=[];
 for(const x of [target,...Object.values(patterns).filter(q=>q!==target)]){
  const active=x===target,ink=active?'#ffdc9a':'#91b9ec';
  if($('lines').checked){
   ctx.strokeStyle=active?'#ffcf86c9':'#83adf33b';ctx.lineWidth=active?1.45:.9;
   for(const path of x.paths){
    const line=path.map(projectStar);let prev=false;
    ctx.beginPath();
    for(const q of line){if(!q){prev=false;continue}if(prev)ctx.lineTo(...q);else ctx.moveTo(...q);prev=true}ctx.stroke();
    for(const q of line)if(q){
     if(active)halo(...q,10,'#ffcf7988');disk(...q,active?2.5:1.15,ink);
     skyHits.push([q[0],q[1],14,x.id])
    }
   }
  }
  const m=projectStar(x.mid);if(!m||!$('skyNames').checked)continue;
  const [u,v]=m;const t=v+23;
  if(u<33||u>W-33||t<70||t>H-44||labels.some(([a,b])=>abs(a-u)<82&&abs(b-t)<26))continue;
  labels.push([u,t]);ctx.font=(active?'600 15':'13')+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#050d20c9';ctx.fillRect(u-37,t-12,74,24);ctx.fillStyle=ink;ctx.fillText(x.name,u,t);ctx.textAlign='left';
  skyHits.push([u,t,32,x.id])
 }
}
function pickPattern(k){
 if(k!==skyTarget){pushView('');focusPattern(k)}
 story(k);request()
}

try{
 const pref=JSON.parse(localStorage.getItem(prefsKey));
 if(pref){
  if(!location.hash&&Object.hasOwn(modeNames,pref.mode))mode=pref.mode;
  options.forEach((id,i)=>$(id).checked=pref.flags[i]??true);
  $('quality').value=pref.quality==='simple'?'simple':'fine';
  if(patterns[pref.skyTarget])skyTarget=pref.skyTarget
 }
}catch{}
if(mode==='sky'&&!patterns[skyTarget])mode='normal';
if(mode==='sky')focusPattern(skyTarget);
if(mode==='solar')zoom=goal=log10(10*AU);
if(mode==='web')zoom=goal=log10(7.6e8);
syncMode();
addEventListener('resize',resize);
$('status').hidden=true;
resize();
if(history.state?.cosmos)restore(history.state);
else if(byId.has(location.hash.slice(1)))select(byId.get(location.hash.slice(1)),true)
})();
