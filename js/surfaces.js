// Shared body-fixed materials and meshes for WebGL and software rasterization. The view basis and vectors toward the Sun use the map's equatorial frame.
function createSurfaces(refresh){
 const {sin,cos,sqrt,abs,PI,floor,min,max,atan2,asin,hypot}=Math,tau=2*PI;
 const maps=new Map(),loading=new Set(),surface=document.createElement('canvas'),g=surface.getContext('2d');
 const sat=(v)=>max(0,min(1,v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const norm=a=>a.map(n=>n/(hypot(...a)||1)),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 let gpu;
 function remember(key,value){
  maps.delete(key);maps.set(key,value);
  if(maps.size>20)maps.delete([...maps.keys()].find(k=>!['day','night','moon'].includes(k)));
  return value
 }
 function load(name){
  if(loading.has(name))return;
  loading.add(name);
  const img=new Image();img.onload=()=>{
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const b=c.getContext('2d');b.drawImage(img,0,0);
   remember(name,{w:c.width,h:c.height,p:b.getImageData(0,0,c.width,c.height).data});refresh()
  };img.src='media/'+name+'.webp'
 }
 // Decode only the active map. Metadata borders fall outside the UV domain.
 const failed=new Set();
 function mapped(id){
  const key='map/'+id;
  if(typeof atlasIndex==='undefined'||!atlasIndex[key]||loading.has(key)||failed.has(key))return;
  loading.add(key);
  atlasPhoto(key).then(img=>{
   const c=document.createElement('canvas'),w=c.width=img.width,h=c.height=w/2;
   const g=c.getContext('2d'),[l,t,r,b]=({dione:[.05,.072,.973,.883],iapetus:[.042,.067,.964,.898],enceladus:[.024,.044,.98,.94]})[id]||[0,0,1,1];
   g.drawImage(img,l*img.width,t*img.height,(r-l)*img.width,(b-t)*img.height,0,0,w,h);
   const pixels=g.getImageData(0,0,w,h).data;
   // Io's global mosaic is a simple cylindrical equal-area projection.
   if(id==='io'){
    const src=pixels.slice();
    for(let j=0;j<h;j++){
     const y=floor((.5-.5*cos(PI*(j+.5)/h))*h)*w*4;
     pixels.set(src.subarray(y,y+w*4),j*w*4)
    }
   }
   const base=maps.get(id);
   if(base&&['triton','pluto','charon'].includes(id)){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const a=4*(j*w+i),b=4*(floor(j*base.h/h)*base.w+floor(i*base.w/w));
     const cover=sat((max(pixels[a],pixels[a+1],pixels[a+2])-12)/43);
     for(let z=0;z<3;z++){
      const tint=id==='pluto'?[1.08,.95,.84][z]:1;
      pixels[a+z]=pixels[a+z]*cover*tint+base.p[b+z]*(1-cover)
     }
    }
   }
   remember(key,{w,h,p:pixels});refresh()
  }).catch(()=>failed.add(key)).finally(()=>loading.delete(key))
 }
 function material(o,preview){
  const id=o.id;
  const isStar=o.key==='stars';
  if(id==='earth'){load('day');load('night')}
  if(id==='moon')load('moon');
  if(maps.has('map/'+id))return maps.get('map/'+id);
  if(!preview)mapped(id);
  const key=preview?id+'-preview':id;
  if(maps.has(id))return maps.get(id);
  if(maps.has(key))return maps.get(key);
  // Body-fixed longitude and latitude textures. No lighting is baked into the material.
  const w=preview?128:768,h=w/2,c=document.createElement('canvas');c.width=w;c.height=h;
  const b=c.getContext('2d'),buf=b.createImageData(w,h),p=buf.data;
  let seed=Array.from(id).reduce((s,k)=>(s*31+k.charCodeAt(0))>>>0,7);
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const tone=({iapetus:'#ac9d87',callisto:'#756b62',ganymede:'#b4a084',titania:'#b8aaa4',oberon:'#918079',ariel:'#c5c2bd',umbriel:'#696967',
   amalthea:'#a45a3a',thebe:'#925e47',vesta:'#a3988d',bennu:'#656468',eros:'#ad9c89',lutetia:'#938f88',ida:'#88807b',mathilde:'#6d625d',hygiea:'#767578',juno:'#a08876',gaspra:'#aa9181',pallas:'#928e85',psyche:'#a89784',arrokoth:'#b5674a',chiron:'#b6a393',varuna:'#ad7155',chariklo:'#79716b',
   gonggong:'#ae7564',quaoar:'#bc8666',orcus:'#beb9ad',mani:'#b6aea9',salacia:'#998e83',kerberos:'#9e9486',nix:'#bdaca4','sat-hydra':'#d8d8cf'})[id]||o.color;
  const base=parseInt(tone.slice(1),16),R=base>>16,G=base>>8&255,B=base&255;
  const giant=['jupiter','saturn','neptune','uranus','venus','titan'].includes(id);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=tau*i/w,y=PI*(j/h-.5),k=(j*w+i)*4;
   const latitude=cos(y);
   const f=latitude*(sin(9*x+sin(19*y)+2*sin(6*x+11*y))*.35+sin(6*y+4*cos(x*3))*.42+sin(27*x+9*sin(y*8))*.13)+(random()-.5)*.21;
   let v=.94+f*.27,r=R,a=G,l=B;
   if(isStar){
    const giant=/I/.test(o.spectralType),cells=giant?6:o.spectralType.startsWith('D')?68:37;
    const u=latitude*cos(x)*cells,beltY=latitude*sin(x)*cells,z=sin(y)*cells;
    const filaments=sin(u+1.5*sin(3*beltY+z))+cos(z+beltY+.85*sin(2*u-beltY));
    v=1.05+f*(giant?.21:.1)+filaments*.061+(random()-.5)*.19;
    const grain=sin(3*u+2*cos(beltY*2))+cos(4*z+sin(beltY*2));
    v+=.037*grain;
    if(o.spectralType[0]==='M'){a+=10;l+=4;v-=.34*sat((filaments+f-1.35)*1.9)}
    if(o.spectralType[0]==='D')v=.95+.09*(v-1)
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
  if(preview)return remember(key,{w,h,p});
  b.putImageData(buf,0,0);
  if(id==='sun'){
   // Active regions are attached to solar longitude and rotate with the photosphere.
   for(let i=0;i<17;i++){
    const x=36+random()*(w-72),y=h*(.5+(i%2?1:-1)*(.04+.13*random()));
    for(let j=0;j<8;j++){
     const a=x+random()*21-11,d=y+random()*11-5,r=1+random()**3*4;
     oval(a,d,1.6*r,r,'#b4492880');oval(a,d,r,r*.68,'#551a08a8')
    }
   }
  }
  if(id==='umbriel'){
   oval(360,184,16,14,'#e3dbcb');oval(360,184,12,10,'#514956')
  }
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
  if(id==='ariel'||id==='sat-europa'||id==='enceladus'||id==='ganymede'){
   b.strokeStyle=id==='sat-europa'?'#782d1d99':'#34577677';
   for(let n=0;n<170;n++){
    let x=random()*w,y=random()*h;b.lineWidth=random()*1.6;
    b.beginPath();b.moveTo(x,y);b.quadraticCurveTo(x+random()*137-65,y+random()*112-56,x+random()*195-93,y+random()*182-91);b.stroke()
   }
  }
  if(id==='callisto'||id==='ganymede'||id==='miranda'||id==='titania'){
   for(let i=0;i<145;i++){
    const x=random()*w,y=random()*h,r=1+random()**5*7;
    oval(x,y,r,r*.92,'#fef3da57');oval(x,y,r*.4,r*.41,'#fff1dc87')
   }
   if(id==='callisto')for(let n=1;n<=9;n++){
    b.strokeStyle='#dfcbb659';b.lineWidth=1.3;b.beginPath();b.ellipse(384,185,8*n,6*n,0,0,tau);b.stroke()
   }
  }
  if(id==='miranda')for(let n=0;n<14;n++){
   b.strokeStyle=n%2?'#d6d6db':'#5a5656';b.beginPath();b.moveTo(292+n*4,263);b.lineTo(385+n*2,177);b.lineTo(462,241-n*3);b.stroke()
  }
  if(id==='io')for(let i=0;i<110;i++)oval(random()*w,random()*h,random()*6+1,random()*5+1,i%3?'#772a1cb0':'#301513');
  if(id==='pluto'){
   b.fillStyle='#eeddc8';b.beginPath();b.moveTo(390,263);b.bezierCurveTo(255,168,374,139,390,192);b.bezierCurveTo(439,133,523,180,390,263);b.fill()
  }
  if(id==='mimas'||id==='ceres'){oval(394,192,35,32,'#eee7ce');oval(394,192,31,29,'#6f6963');oval(395,190,6,5,'#fff9dc')}
  // Blend longitude into a single value at each pole to avoid radial streaks.
  const pixels=b.getImageData(0,0,w,h).data;
  for(let j=0;j<20;j++)for(const row of [j,h-1-j])for(let channel=0;channel<3;channel++){
   const start=row*w*4+channel;
   let average=0;
   for(let i=start;i<start+4*w;i+=4)average+=pixels[i]/w;
   for(let i=start;i<start+4*w;i+=4)pixels[i]=average+(pixels[i]-average)*j/20
  }
  return remember(key,{w,h,p:pixels})
 }
 // Body-fixed meshes. The scale of each axis is relative to the display radius.
 // Arrokoth uses two unequal lobes. Other irregular surfaces are illustrative.
 const profiles={
  juno:[1.27,.97,.80,.062],hygiea:[1.02,1,.98,.012],psyche:[1.26,1.04,.80,.065],lutetia:[1.30,1,.77,.087],
  kalliope:[1.25,1.02,.81,.06],euphrosyne:[1.05,.98,.97,.028],europa:[1.19,1,.82,.042],sylvia:[1.39,.92,.79,.058],
  icarus:[1.09,.99,.94,.048],chiron:[1.14,.96,.92,.042],
  metis:[1.36,.95,.73,.095],adrastea:[1.25,1,.79,.083],
  vega:[1,1,2.418/2.726,0],altair:[1,1,1.565/2.008,0],
  pan:[1.03,.94,.75,.043],atlas:[1.04,1,.63,.025],
  amalthea:[1.47,.89,.78,.086],thebe:[1.18,.99,.84,.078],
  haumea:[1.36,1.03,.61,0],eros:[1.58,.61,.53,.077],ida:[1.54,.76,.56,.12],
  phobos:[1.18,.98,.82,.068],deimos:[1.2,.93,.82,.065],hyperion:[1.28,.99,.76,.115],
  proteus:[1.04,1,.95,.048],miranda:[1,.99,.97,.018],phoebe:[1.06,1,.96,.045],
  styx:[1.4,.79,.64,.08],nix:[1.22,.84,.78,.08],kerberos:[1.42,.77,.72,.08],'sat-hydra':[1.3,.94,.7,.09],
  hiiaka:[1.07,1,.87,.035],namaka:[1.1,.96,.86,.047],bennu:[1,1,.91,.035],
  vesta:[1.09,1.04,.89,.034],varuna:[1.29,.87,.78,.02],gaspra:[1.44,.87,.72,.086],
  mathilde:[1.19,.96,.88,.129],chariklo:[1.08,.98,.86,.025],pallas:[1.05,1.02,.92,.025],
  ceres:[1.024,1.024,.955,.005],jupiter:[1.022,1.022,.955,0],saturn:[1.035,1.035,.933,0],
  uranus:[1.008,1.008,.985,0],neptune:[1.006,1.006,.989,0]
 };
 const meshes=new Map();
 function buildShape(o,fine,round=false){
  const id=o.id,contact=id==='arrokoth',profile=profiles[id]||(o.key==='small-bodies'?[1.13,.98,.87,.069]:null);
  if(!profile&&!contact&&!round)return null;
  const key=(round?'sphere':id)+fine;
  if(meshes.has(key))return meshes.get(key);
  const bands=fine?46:24,n=2*bands,verts=[],faces=[];
  const lobes=contact?[[-7.45,10.65,9.95,4.7],[9.85,7.9,6.9,4.9]]:[[0,...(profile||[1,1,1,0])]];
  const seed=Array.from(id).reduce((s,c)=>s+c.charCodeAt(0),0);
  for(let part=0;part<lobes.length;part++){
   const [offset,A,B,C,rough=.022]=lobes[part],scale=contact?1/17.85:1,base=verts.length;
   for(let j=0;j<=bands;j++)for(let i=0;i<n;i++){
    const lon=i*tau/n-PI,lat=(j/bands-.5)*PI,u=cos(lat)*cos(lon),v=cos(lat)*sin(lon),w=sin(lat);
    let f=1+rough*(.56*sin(4*u+seed+v*3)+.42*cos(5*v+3*w+seed)+.29*sin(11*w+u*6)+.18*cos(17*v-9*u));
    if(id==='pan'||id==='atlas'){
     const width=id==='pan'?.15:.27;
     f+=(id==='pan'?.24:.32)*Math.exp(-abs(w)/width)
    }
    if(id==='vesta')f+=.055*Math.exp(-26*(w+.8)**2)-.09*Math.exp(-25*(w+1)**2);
    if(id==='lutetia'||id==='psyche')f-=.1*Math.exp(-14*((u-.54)**2+(v-.82)**2+w*w));
    if(id==='bennu')f+=.082*Math.exp(-abs(w)*9);
    if(id==='phobos'||id==='mathilde')f-=.14*Math.exp(-18*((u-.89)**2+(v+.42)**2+w*w));
    if(id==='eros'||id==='ida')f-=.21*Math.exp(-14*u*u);
    const bend=id==='eros'?.26*(2*u*u-1):id==='ida'?.18*sin(u*4):0;
    verts.push({p:[(offset+A*u*f)*scale,(B*v*f+bend)*scale,C*w*f*scale],normal:[0,0,0],part,
     s:i/n,t:1-j/bands});
    if(j){
     const a=base+(j-1)*n+i,b=base+(j-1)*n+(i+1)%n;
     if(j>1)faces.push([a,b,a+n]);
     if(j<bands)faces.push([b,b+n,a+n])
    }
   }
  }
  for(const face of faces){
   const [a,b,c]=face.map(i=>verts[i].p),N=cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i]));
   for(const i of face)for(let k=0;k<3;k++)verts[i].normal[k]+=N[k]
  }
  for(const v of verts)v.normal=norm(v.normal);
  // Bound all rotations, including projecting ridges and the tips of long bodies.
  const extent=verts.reduce((r,v)=>max(r,Math.hypot(...v.p)),1)*1.025;
  const mesh={verts,faces,lobes,contact,extent};meshes.set(key,mesh);
  if(meshes.size>12)meshes.delete(meshes.keys().next().value);
  return mesh
 }
 function solid(mesh,map,size,p,U,V,pole,angle,cam,light,id){
  const ca=cos(angle*tau),sa=sin(angle*tau);
  const u=U.map((x,i)=>x*ca+V[i]*sa),v=V.map((x,i)=>x*ca-U[i]*sa);
  const A=cam(u),B=cam(v),C=cam(pole),L=[dot(light,u),dot(light,v),dot(light,pole)];
  const depth=new Float32Array(size*size).fill(-Infinity);
  const {verts,faces,contact,lobes}=mesh;
  for(const pt of verts){
   const [x,y,z]=pt.p,h=size/(2*mesh.extent);
   pt.x=size/2+h*(A[0]*x+B[0]*y+C[0]*z);
   pt.y=size/2+h*(A[1]*x+B[1]*y+C[1]*z);
   pt.z=A[2]*x+B[2]*y+C[2]*z;
   let mu=max(0,dot(pt.normal,L));
   if(contact&&mu>0){
    const [off,a,b,c]=lobes[1-pt.part],q=[(17.85*x-off)/a,17.85*y/b,17.85*z/c],l=[L[0]/a,L[1]/b,L[2]/c];
    const t=-dot(q,l)/dot(l,l);
    if(t>0&&dot(q,q)-t*t*dot(l,l)<1)mu*=.025
   }
   if(id==='saturn'&&z*L[2]<0){
    const d=-z/L[2],rad=hypot(x+d*L[0],y+d*L[1]);
    if(rad>1.25&&rad<2.29&&abs(rad-1.96)>.04)mu*=.17
   }
   pt.light=id==='vega'||id==='altair'?.57+.57*sqrt(max(0,cam(pt.normal)[2])):.085+sqrt(mu)*(contact?1.25:1.02);
   if(contact&&abs(x-.15)<.054)pt.light*=1.47
  }
  for(const [i,j,k] of faces){
   const a=verts[i],b=verts[j],c=verts[k];
   const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,D=dx*ey-dy*ex;
   if(D>=-1e-7)continue;
   const x0=max(0,floor(min(a.x,b.x,c.x))),x1=min(size-1,max(a.x,b.x,c.x));
   const y0=max(0,floor(min(a.y,b.y,c.y))),y1=min(size-1,max(a.y,b.y,c.y));
   const seam=max(a.s,b.s,c.s)-min(a.s,b.s,c.s)>.5;
   const sa=seam&&!a.s?1:a.s,sb=seam&&!b.s?1:b.s,sc=seam&&!c.s?1:c.s;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const u=x+.5-a.x,v=y+.5-a.y,t=(u*ey-v*ex)/D,w=(dx*v-dy*u)/D,q=1-t-w;
    if(min(t,w,q)<-1e-6)continue;
    const h=y*size+x,z=q*a.z+t*b.z+w*c.z;
    if(z<=depth[h])continue;
    depth[h]=z;
    const m=4*(min(map.h-1,floor(map.h*sat(q*a.t+t*b.t+w*c.t)))*map.w+min(map.w-1,floor(map.w*sat(q*sa+t*sb+w*sc))));
    const br=q*a.light+t*b.light+w*c.light;
    p[4*h]=map.p[m]*br;p[4*h+1]=map.p[m+1]*br;p[4*h+2]=map.p[m+2]*br+6;p[4*h+3]=255
   }
  }
 }
 function draw(ctx,o,x,y,r,basis,days,fine,shadow){
  const id=o.id,[X,Y,Z]=basis,light=norm(o.pos.map(v=>-v)),pole=o.pole;
  const U=norm(cross([0,1,0],pole)),V=cross(pole,U);
  const cam=v=>[dot(X,v),dot(Y,v),dot(Z,v)];
  const [lx,ly,lz]=cam(light),[ax,ay,az]=cam(pole),[ux,uy,uz]=cam(U),[vx,vy,vz]=cam(V);
  const tex=material(o,r<25),map=(id==='earth'?maps.get('day'):id==='moon'?maps.get('moon'):null)||tex;
  const mesh=buildShape(o,fine);
  const night=id==='earth'&&maps.get('night'),size=min(fine?560:192,max(36,Math.ceil((mesh?2*mesh.extent:2)*r*(fine?1.25:.82))));
  const atmos=id==='earth'||id==='titan'||id==='venus';
  const angle=(days/(o.spin||1)+o.prime)%1;
  const rings=id==='saturn'||id==='uranus'||id==='haumea'||id==='chariklo'||id==='quaoar';
  const shade=shadow&&cam(shadow.offset),ldot=dot(light,pole);
  function ring(front){
   const tilt=atan2(ax,-ay),vertical=abs(az);
   ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
   const start=(az>0)===front?0:PI;
   if(o.ringRadii){
    ctx.strokeStyle='#e3d7b5c2';
    for(const [distance,width] of o.ringRadii){
     const radius=r*distance*2/o.physical.diameterKm;
     ctx.lineWidth=width?r*width*2/o.physical.diameterKm:min(.7,r*.025);
     ctx.beginPath();ctx.ellipse(0,0,radius,vertical*radius,0,start,start+PI);ctx.stroke()
    }
    ctx.restore();return
   }
   for(let i=0;i<68;i++){
    const b=1.21+i*.016;
    if(id==='saturn'?(i>45&&i<49||i===60):!(i===34||i===39||id==='uranus'&&i%9===0))continue;
    ctx.strokeStyle=i<18?'#bba58565':i%5===1?'#938470c2':i<47?'#ead3a9dc':'#b8a585ca';
    ctx.lineWidth=r*.017;ctx.beginPath();ctx.ellipse(0,0,r*b,max(.03,vertical*r*b),0,start,start+PI);ctx.stroke()
   }ctx.restore()
  }
  if(rings)ring(false);
  if(fine&&r>=1&&typeof createBodyGL==='function'){
   try{
    if(gpu===undefined)gpu=createBodyGL(refresh);
    if(gpu){
     const ca=cos(tau*angle),sa=sin(tau*angle);
     const axes=[U.map((a,i)=>a*ca+V[i]*sa),V.map((a,i)=>a*ca-U[i]*sa),pole];
     const local=v=>axes.map(axis=>dot(axis,v));
     const eclipse=shadow&&{...shadow,offset:local(shadow.offset)};
     const extent=mesh?.extent||1.01;
     if(gpu(ctx,o,x,y,r,mesh||buildShape(o,true,true),map,night,axes.map(cam),local(light),eclipse,atmos,extent)){
      if(rings)ring(true);
      return
     }
    }
   }catch(error){console.warn('使用軟體繪圖',error);gpu=null}
  }
  if(surface.width!==size){surface.width=surface.height=size}
  const out=g.createImageData(size,size),p=out.data;
  if(mesh)solid(mesh,map,size,p,U,V,pole,angle,cam,light,id);
  else for(let j=0;j<size;j++)for(let i=0;i<size;i++){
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
  const half=mesh?mesh.extent*r:r;
  ctx.drawImage(surface,-half,-half,2*half,2*half);ctx.restore();
  if(rings)ring(true)
 }
 return draw
}
