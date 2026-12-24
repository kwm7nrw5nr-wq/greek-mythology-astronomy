// CPU sphere shader. The view basis and vectors toward the Sun use the map's equatorial frame.
function createSurfaces(refresh){
 const {sin,cos,sqrt,abs,PI,floor,min,max,atan2,asin,hypot}=Math,tau=2*PI;
 const maps=new Map(),loading=new Set(),surface=document.createElement('canvas'),g=surface.getContext('2d');
 const sat=(v)=>max(0,min(1,v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const norm=a=>a.map(n=>n/(hypot(...a)||1)),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 function load(name){
  if(loading.has(name))return;
  loading.add(name);
  const img=new Image();img.onload=()=>{
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const b=c.getContext('2d');b.drawImage(img,0,0);
   maps.set(name,{w:c.width,h:c.height,p:b.getImageData(0,0,c.width,c.height).data});refresh()
  };img.src='media/'+name+'.webp'
 }
 function material(o){
  const id=o.id;
  const isStar=o.key==='stars';
  if(id==='earth'){load('day');load('night')}
  if(id==='moon')load('moon');
  if(maps.has(id))return maps.get(id);
  // Body-fixed longitude and latitude textures. No lighting is baked into the material.
  const w=768,h=384,c=document.createElement('canvas');c.width=w;c.height=h;
  const b=c.getContext('2d'),buf=b.createImageData(w,h),p=buf.data;
  let seed=Array.from(id).reduce((s,k)=>(s*31+k.charCodeAt(0))>>>0,7);
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const base=parseInt(o.color.slice(1),16),R=base>>16,G=base>>8&255,B=base&255;
  const giant=['jupiter','saturn','neptune','uranus','venus','titan'].includes(id);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=tau*i/w,y=PI*(j/h-.5),k=(j*w+i)*4;
   const f=sin(9*x+sin(19*y)+2*sin(6*x+11*y))*.35+sin(6*y+4*cos(x*3))*.42+sin(27*x+9*sin(y*8))*.13+(random()-.5)*.21;
   let v=.94+f*.27,r=R,a=G,l=B;
   if(isStar){
    const giant=o.spectralType.includes('I'),cells=giant?5:34;
    const filaments=sin(cells*x+.7*sin(3*cells*y))+cos(cells*y+.65*sin(cells*x));
    v=1.05+f*(giant?.21:.1)+filaments*.061+(random()-.5)*.19;
    if(o.spectralType[0]==='M'){a+=23;l+=8}
   }else if(giant){
    const z=y+.011*sin(8*x+y*20)+.009*f,band=.58*sin(26*z)+.32*cos(56*z)+.24*sin(111*z+f)+.12*sin(232*z+f);
    v=1+band*(id==='jupiter'?.14:id==='saturn'?.09:.043)+.048*f;
    if(id==='jupiter'){
     const belt=Math.exp(-((abs(z)-.23)**2)/.008)+.55*Math.exp(-((abs(z)-.55)**2)/.012);
     r=233-36*belt;a=212-85*belt;l=179-96*belt;v*=1-.21*abs(y)
    }else if(id==='venus'){v=.91+.07*sin(38*y+7*sin(x+y*y)+f)+.08*f}
   }else if(id==='mars'){
    const dark=sat((f-.13)*2);r=218-101*dark;a=124-54*dark;l=79-22*dark;
    if(abs(y)>1.31+.07*f)r=a=l=243
   }else if(id==='io'){r=235;a=190+f*52;l=74+f*75}
   else if(id==='sat-europa'){r=224;a=200;l=170;v=.95+.1*f}
   else if(id==='iapetus')v*=.59+.37*sin(x+.4*f);
   else if(id==='pluto'){r=197;a=154;l=118;v*=1-.37*Math.exp(-((y+f*.17)**2)*18)}
   else if(id==='earth'){r=26;a=79;l=144}
   p[k]=r*v;p[k+1]=a*v;p[k+2]=l*v;p[k+3]=255
  }
  b.putImageData(buf,0,0);
  function oval(x,y,rx,ry,fill,angle=0){
   b.fillStyle=fill;b.beginPath();b.ellipse(x,y,rx,ry,angle,0,tau);b.fill()
  }
  if(!isStar&&!giant&&!['sat-europa','earth','pluto','io'].includes(id)){
   for(let n=0;n<1550;n++){
    const x=random()*w,y=random()*h,r=1+random()**8*8;
    oval(x,y,r,r*.9,'#fff2cd45');oval(x,y,r*.81,r*.76,'#281d1b55')
   }
  }
  if(id==='jupiter'||id==='neptune'){
   for(let j=0;j<15;j++)oval(396+sin(j)*1.3,235,37-j*2.2,16-j*.94,id==='neptune'?'#17397876':j<2?'#f6dcafce':j%3?'#af431865':'#ff915b80',-.12);
   for(let i=0;i<170;i++){
    const a=i*.14,r=1-i/175;oval(396+30*r*cos(a),235+12*r*sin(a),2.4,1.1,'#ffcb8832',a)
   }
   for(let n=0;n<30;n++)oval(random()*w,250+random()*18,random()*7+2,random()*3+1,'#fff4d499')
  }
  if(id==='sat-europa'||id==='enceladus'||id==='ganymede'){
   b.strokeStyle=id==='sat-europa'?'#782d1d99':'#34577677';
   for(let n=0;n<170;n++){
    let x=random()*w,y=random()*h;b.lineWidth=random()*1.6;
    b.beginPath();b.moveTo(x,y);b.quadraticCurveTo(x+random()*137-65,y+random()*112-56,x+random()*195-93,y+random()*182-91);b.stroke()
   }
  }
  if(id==='io')for(let i=0;i<110;i++)oval(random()*w,random()*h,random()*6+1,random()*5+1,i%3?'#772a1cb0':'#301513');
  if(id==='pluto'){
   b.fillStyle='#eeddc8';b.beginPath();b.moveTo(390,263);b.bezierCurveTo(255,168,374,139,390,192);b.bezierCurveTo(439,133,523,180,390,263);b.fill()
  }
  if(id==='mimas'||id==='ceres'){oval(394,192,35,32,'#eee7ce');oval(394,192,31,29,'#6f6963');oval(395,190,6,5,'#fff9dc')}
  const result={w,h,p:b.getImageData(0,0,w,h).data};maps.set(id,result);return result
 }
 function draw(ctx,o,x,y,r,basis,days,fine,shadow){
  const id=o.id,[X,Y,Z]=basis,light=norm(o.pos.map(v=>-v)),pole=o.pole;
  const U=norm(cross([0,1,0],pole)),V=cross(pole,U);
  const cam=v=>[dot(X,v),dot(Y,v),dot(Z,v)];
  const [lx,ly,lz]=cam(light),[ax,ay,az]=cam(pole),[ux,uy,uz]=cam(U),[vx,vy,vz]=cam(V);
  const tex=material(o),map=(id==='earth'?maps.get('day'):id==='moon'?maps.get('moon'):null)||tex;
  const night=id==='earth'&&maps.get('night'),size=min(fine?560:192,max(36,Math.ceil(2*r*(fine?1.25:.82))));
  if(surface.width!==size){surface.width=surface.height=size}
  const out=g.createImageData(size,size),p=out.data,atmos=id==='earth'||id==='titan'||id==='venus';
  const angle=(days/(o.spin||1)+o.prime)%1;
  const rings=id==='saturn'||id==='uranus'||id==='haumea'||id==='chariklo'||id==='quaoar';
  const shade=shadow&&cam(shadow.offset),ldot=dot(light,pole);
  function ring(front){
   const tilt=atan2(ax,-ay),vertical=abs(az);
   ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
   const start=(az<0)===front?0:PI;
   for(let i=0;i<68;i++){
    const b=1.21+i*.016;
    if(id==='saturn'?(i>45&&i<49||i===60):!(i===34||i===39||id==='uranus'&&i%9===0))continue;
    ctx.strokeStyle=i<18?'#bba58565':i%5===1?'#938470c2':i<47?'#ead3a9dc':'#b8a585ca';
    ctx.lineWidth=max(.42,r*.017);ctx.beginPath();ctx.ellipse(0,0,r*b,max(.03,vertical*r*b),0,start,start+PI);ctx.stroke()
   }ctx.restore()
  }
  if(rings)ring(false);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const a=(2*i+1)/size-1,b=(2*j+1)/size-1,rr=a*a+b*b;
   if(rr>1)continue;
   const c=sqrt(1-rr),h=ax*a+ay*b+az*c;
   const lon=atan2(vx*a+vy*b+vz*c,ux*a+uy*b+uz*c)/tau+.5-angle;
   const s=lon-floor(lon),t=sat(.5-asin(max(-1,min(1,h)))/PI);
   const m=(min(map.h-1,floor(t*map.h))*map.w+floor(s*map.w))*4;
   const k=(j*size+i)*4,mu=lx*a+ly*b+lz*c;
   let lit=o.key==='stars'?.54+.49*c:sqrt(max(0,mu)),glow=0;
   if(id==='saturn'&&h*ldot<0){
    const q=-h/ldot,d=sqrt(1+2*q*mu+q*q);
    if(d>1.25&&d<2.29&&abs(d-1.96)>.04)lit*=.36
   }
   if(shade&&mu>0){
    const A=shade[0]-a,B=shade[1]-b,C=shade[2]-c,d=A*lx+B*ly+C*lz;
    const impact=sqrt(max(0,A*A+B*B+C*C-d*d));
    lit*=1-.99*sat((shadow.outer-impact)/(shadow.outer-shadow.inner))
   }
   if(night&&mu<.04){
    const n=(min(night.h-1,floor(t*night.h))*night.w+floor(s*night.w))*4;
    glow=sat((night.p[n]-29)/132)*sat((.04-mu)*9)
   }
   const blue=id==='earth'&&map.p[m+2]>map.p[m]&&map.p[m+1]<60?1:0;
   const air=atmos?(1-c)**2*sat((mu+.15)*4):0,ambient=fine?.047:.12,br=ambient+(id==='earth'?1.38:1.02)*lit;
   p[k]=map.p[m]*br+blue*lit*9+255*glow+42*air;
   p[k+1]=map.p[m+1]*br+blue*lit*43+172*glow+105*air;
   p[k+2]=map.p[m+2]*br+blue*lit*82+71*glow+172*air+7*(1-lit);
   p[k+3]=255*sat((1-rr)*size*.45)
  }
  g.putImageData(out,0,0);
  ctx.save();ctx.translate(x,y);
  if(id==='haumea')ctx.scale(1,.61);
  if(['eros','ida','arrokoth','phobos','deimos','hyperion'].includes(o.localId))ctx.scale(1,.69);
  if(o.key==='small-bodies'||['phobos','deimos','hyperion'].includes(o.localId)){
   ctx.beginPath();
   for(let i=0;i<120;i++){
    const a=i*tau/120,b=r*(id==='arrokoth'?1-.62*sin(a)**10:.93+.052*sin(3*a+angle*tau)+.018*cos(7*a));
    ctx.lineTo(b*cos(a),b*sin(a))
   }ctx.closePath();ctx.clip()
  }
  ctx.drawImage(surface,-r,-r,2*r,2*r);ctx.restore();
  if(rings)ring(true)
 }
 return draw
}
