// Infer a family of 3-D samples consistent with one reference view.
// The line-of-sight distribution is illustrative, not tomographic data.
function createVolumes(objects,refresh){
 const {abs,cos,sin,hypot,sqrt,max,min,floor}=Math;
 const unit=v=>v.map(x=>x/hypot(...v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sat=x=>min(1,max(0,x)),smooth=x=>(x=sat(x),x*x*(3-2*x));
 const list=objects.filter(o=>atlasIndex[o.id]&&['nebulae','clusters','galaxies'].includes(o.key));
 const cache=new Map(),failed=new Set(),pending=new Set();
 for(const o of list){
  const n=unit(o.pos.map(v=>-v)),[a,b,c]=n,h=hypot(a,b);
  o.reference=n;o.basis=[[-b/h,a/h,0],[c*a/h,c*b/h,-h],n];
  // Widths of wide-field survey crops include the surrounding sky.
  const fov=Number(new URL(o.image.src,location.href).searchParams.get('fov'));
  if(fov)o.view=2*o.sky[2]*Math.tan(fov*Math.PI/360)*1.28;
  else o.view/=1.39
 }
 function build(o,img,fine){
  const size=fine?480:244,k=min(1,size/max(img.width,img.height));
  const c=document.createElement('canvas'),w=c.width=Math.round(img.width*k),h=c.height=Math.round(img.height*k);
  const context=c.getContext('2d');context.drawImage(img,0,0,w,h);
  const pixels=context.getImageData(0,0,w,h).data,N=max(w,h);
  const galaxy=o.key==='galaxies',cluster=o.key==='clusters',horse=o.id==='horsehead';
  const round=cluster||/橢圓/.test(o.physical.kind),shell=/行星狀|超新星/.test(o.physical.kind)||o.id==='c11';
  let seed=3917;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const luma=i=>(pixels[i]+2*pixels[i+1]+pixels[i+2])*.25;
  // Principal axes of the light distribution bound the apparent disc tilt.
  let xx=0,xy=0,yy=0;
  if(galaxy)for(let i=0;i<w*h;i+=2){
   const u=(i%w-w*.5)/N,v=(floor(i/w)-h*.5)/N;
   const b=sat((luma(i*4)-20)/100)**2*sat(1-4*(u*u+v*v));
   xx+=u*u*b;xy+=u*v*b;yy+=v*v*b
  }
  const angle=.5*Math.atan2(2*xy,xx-yy),cs=cos(angle),sn=sin(angle);
  const diff=hypot(xx-yy,2*xy),ratio=sqrt(max(.01,(xx+yy-diff)/(xx+yy+diff+.001)));
  const slope=galaxy&&!round&&o.id!=='milky-way'?min(4.6,sqrt(1-ratio**2)/ratio):0;
  const [X,Y,Z]=o.basis,vec=(x,y,z)=>unit(X.map((a,i)=>a*x+Y[i]*y+Z[i]*z));
  if(galaxy&&o.id!=='milky-way'){o.normal=vec(sn*slope,-cs*slope,1);o.edge=vec(cs,sn,0)}
  const xyz=new Float32Array(w*h*4),rgb=new Uint8Array(w*h*3);
  let count=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=4*(i+j*w),l=luma(p),u=(i+.5-w/2)/N,v=(j+.5-h/2)/N;
   const rad=hypot(u,v),edge=min((.5-abs(u)*N/w),(.5-abs(v)*N/h));
   const radius=hypot(u*N/w,v*N/h);
   const window=smooth(edge/.16)*smooth((.535-radius)/.21);
   const intensity=sat((l-6)/65);
   const alpha=window*(horse?1:smooth((l-5)/24));
   if(alpha<.009)continue;
   const scatter=random()+random()+random()-1.5;
   const turbulence=.032*sin(13*u+5*v+2*sin(11*v))+.018*cos(22*v+5*u);
   let z;
   if(cluster)z=scatter*(.20+rad*.3);
   else if(round)z=scatter*sqrt(max(.003,.24-rad*rad))*.62;
   else if(galaxy){
    const minor=v*cs-u*sn;
    z=.41*Math.tanh(minor*slope/.41)+scatter*(.034+.105*Math.exp(-rad*rad*90))
   }else if(horse){
    // The absorbing pillar is in front of the emitting hydrogen.
    z=.13-.24*smooth((l-48)/90)+turbulence+.092*scatter
   }else if(shell){
    const depth=sqrt(max(0,.15-rad*rad))*(random()>.5?1:-1);
    z=depth*.68+scatter*.066+turbulence*.5
   }else{
    z=turbulence+(intensity-.5)*.126+scatter*(.17+intensity*.095);
    if(o.id==='m16')z+=.12*(1-intensity);
    if(o.id==='butterfly')z+=u*.41
   }
   // Undo the perspective of the initial observation before rotating it.
   const perspective=1-.48*z*.79;
   xyz[count*4]=u*perspective;xyz[count*4+1]=v*perspective;xyz[count*4+2]=z;xyz[count*4+3]=alpha;
   rgb[count*3]=pixels[p];rgb[count*3+1]=pixels[p+1];rgb[count*3+2]=pixels[p+2];count++
  }
  return {xyz,rgb,count,N,c,context}
 }
 function acquire(o,fine){
  const key=o.id+(fine?'H':'L');
  if(cache.has(key)){const model=cache.get(key);cache.delete(key);cache.set(key,model);return model}
  if(!pending.has(key)&&!failed.has(key)&&pending.size<3){
   pending.add(key);
   atlasPhoto(o.id).then(img=>{
    cache.set(key,build(o,img,fine));
    if(cache.size>4)cache.delete(cache.keys().next().value)
   }).catch(()=>failed.add(key)).finally(()=>{pending.delete(key);refresh()})
  }
 }
 // Project individual samples with perspective. Accumulated radiance and
 // opacity use a four-pixel footprint, avoiding holes between adjacent rays.
 function draw(ctx,item,axes,S,quick){
  const {o,model:m,q,alpha}=item,[x,y,k]=q,{xyz,rgb,count,N,c,context}=m;
  const width=o.view*.79*k,sz=min(N,quick?258:Math.ceil(max(108,width*1.38)));
  const res=Math.ceil(sz*1.48),d=width/Math.max(S,1)*.48;
  const a=axes.map(axis=>o.basis.map(b=>dot(axis,b))).flat();
  const stamp=[sz,d,!!quick,...a].join(',');
  if(m.stamp!==stamp){
   const len=4*res*res;
   if(c.width!==res||!m.buf){c.width=c.height=res;m.buf=new Float32Array(len);m.frame=context.createImageData(res,res)}
   const buf=m.buf,out=m.frame.data;
   buf.fill(0);out.fill(0);
   const step=quick&&count>72000?3:1,base=step*(sz/N)**2;
   for(let i=0;i<count;i+=step){
    const j=i*4,X=xyz[j],Y=xyz[j+1],Z=xyz[j+2];
    const depth=a[6]*X+a[7]*Y+a[8]*Z,den=1-d*depth;
    if(den<.18)continue;
    const u=res/2+sz*(a[0]*X+a[1]*Y+a[2]*Z)/den-.5;
    const v=res/2+sz*(a[3]*X+a[4]*Y+a[5]*Z)/den-.5;
    if(u<0||v<0||u>=res-1||v>=res-1)continue;
    const left=u|0,top=v|0,U=u-left,V=v-top,idx=(left+top*res)*4;
    const r=rgb[i*3],g=rgb[i*3+1],b=rgb[i*3+2],weight=xyz[j+3]*base;
    for(let n=0;n<4;n++){
     const l=idx+((n&1)+(n>1?res:0))*4,f=weight*(n&1?U:1-U)*(n>1?V:1-V);
     buf[l]+=f;buf[l+1]+=r*f;buf[l+2]+=g*f;buf[l+3]+=b*f
    }
   }
   for(let j=0;j<len;j+=4){
    const wt=buf[j];if(!wt)continue;
    const f=min(1.3,1.04+.08*wt)/wt;
    out[j]=buf[j+1]*f;out[j+1]=buf[j+2]*f;out[j+2]=buf[j+3]*f;
    out[j+3]=255*min(1,wt*1.55)
   }
   context.putImageData(m.frame,0,0);m.stamp=stamp
  }
  const w=width*res/sz;
  ctx.globalAlpha=alpha;ctx.drawImage(c,x-w/2,y-w/2,w,w);ctx.globalAlpha=1
 }
 return {prepare(selected,project,span,fine,allowed){
  const items=[];
  for(const o of list){
   if(!allowed(o))continue;
   const a=smooth((o.view/span-.12)/.25);
   if(!a||span<o.view*.08||o!==selected&&span<o.view*.55)continue;
   const q=project(o.pos);if(!q||Math.hypot(q[0]-innerWidth/2,q[1]-innerHeight*.46)>Math.hypot(innerWidth,innerHeight)*.7)continue;
   items.push({o,q,alpha:a})
  }
  items.sort((a,b)=>Number(b.o===selected)-Number(a.o===selected)||b.alpha-a.alpha);
  return items.slice(0,3).filter(item=>item.model=acquire(item.o,fine&&item.o===selected)).sort((a,b)=>a.q[3]-b.q[3])
 },draw}
}
