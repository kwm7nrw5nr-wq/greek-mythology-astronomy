// V07.1. One deterministic object-space distribution per catalogue entry.
// Camera distance only changes the projected scale. The measured quantities
// are image colours and sky-plane positions, not line-of-sight distances.
function createVolumes(objects,refresh){
 const {abs,cos,sin,hypot,sqrt,max,min,floor,exp,PI}=Math;
 const unit=v=>v.map(x=>x/hypot(...v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sat=x=>min(1,max(0,x)),smooth=x=>(x=sat(x),x*x*(3-2*x));
 const list=objects.filter(o=>atlasIndex[o.id]&&['nebulae','clusters','galaxies'].includes(o.key));
 const cache=new Map(),pending=new Set(),failed=new Map();
 for(const o of list){
  const n=unit(o.pos.map(v=>-v)),[a,b,c]=n,h=hypot(a,b);
  o.reference=n;o.basis=[[-b/h,a/h,0],[c*a/h,c*b/h,-h],n];
  const fov=Number(new URL(o.image.src,location.href).searchParams.get('fov'));
  if(fov)o.view=2*o.sky[2]*Math.tan(fov*PI/360)*1.28;
  else o.view/=1.39;
  if(o.key==='galaxies'){o.normal=n;o.side=o.edge=o.basis[0]}
 }

 // Identify local stellar maxima before estimating any depth. Keep saturated
 // cores together and use integrated flux to rank the stars, not pixel count.
 function findStars(lum,pixels,w,h,N,open,cluster,random){
  const candidates=[],stars=[],taken=new Uint8Array(w*h);
  for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){
   const i=y*w+x,l=lum[i];
   if(l<(cluster?42:160)||hypot(x/w-.5,y/h-.5)>.493)continue;
   if(l<=lum[i-1]||l<lum[i+1]||l<=lum[i-w]||l<lum[i+w]||
      l<lum[i-w-1]||l<lum[i-w+1]||l<lum[i+w-1]||l<lum[i+w+1])continue;
   let bg=0,flux=0,r=0,g=0,b=0;
   for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    const j=i+dy*w+dx;
    if(abs(dy)===4||abs(dx)===4)bg+=lum[j]/32;
    else if(dx*dx+dy*dy<13){flux+=lum[j]/37;r+=pixels[4*j];g+=pixels[4*j+1];b+=pixels[4*j+2]}
   }
   // An unresolved bright star may occupy a saturated plateau wider
   // than the local peak detector. Measure a second, wider annulus.
   if(open&&l>120&&x>=15&&y>=15&&x<w-15&&y<h-15){
    let outer=0;
    for(let t=-12;t<=12;t+=3){
     outer+=(lum[i+t+14*w]+lum[i+t-14*w]+lum[i+t*w+14]+lum[i+t*w-14])/36;
     for(const j of [i+t+w*7,i+t-w*7,i+t*w-7,i+t*w+7]){
      r+=2*pixels[j*4];g+=2*pixels[j*4+1];b+=2*pixels[j*4+2]
     }
    }
    bg=min(bg,outer)
   }
   if(l-bg<(cluster?18:74))continue;
   const score=(l-bg)*.63+max(0,flux-bg)*1.25+flux*.45;
   candidates.push({x,y,i,r,g,b,score})
  }
  candidates.sort((a,b)=>b.score-a.score);
  const peak=max(185,candidates[0]?.score||0);
  for(const {x,y,i,r,g,b,score} of candidates){
   if(taken[i])continue;
   const u=(x+.5-w/2)/N,v=(y+.5-h/2)/N,rad=hypot(u,v);
   const f=sat(score/peak),radius=cluster&&open?2+floor(13*f*f):2;
   for(let j=max(0,y-radius);j<=min(h-1,y+radius);j++)
    taken.fill(1,j*w+max(0,x-radius),j*w+min(w,x+radius+1));
   const z=(random()+random()+random()-1.5)*(open?.248:cluster?min(.35,.059+rad*1.12):.44);
   const hi=max(1,r,g,b);
   stars.push([u,v,z,f,r/hi,g/hi,b/hi]);
   if(stars.length>=(cluster?(open?1250:2700):65))break
  }
  return stars
 }

 function build(o,img){
  const cluster=o.key==='clusters',open=cluster&&o.physical.kind.includes('疏散');
  const galaxy=o.key==='galaxies',milky=o.id==='milky-way',horse=o.id==='horsehead';
  const round=galaxy&&(/橢圓/.test(o.physical.kind)||o.id==='m86');
  const id=o.id,planetary=o.physical.kind.includes('行星狀');
  const filament=id==='veil'||id==='c33';
  const bipolar=id==='butterfly'||id==='m76'||id==='m27';
  // Approximate inner and outer emitting radii in units of the image width.
  // These vary with the field of view of each observation.
  const shells=({cat:[.112,.245],c15:[.139,.35],c22:[.192,.337],
    c39:[.103,.263],c2:[.087,.18],c11:[.254,.29],m1:[.21,.337]})[id];
  const phase=[...id].reduce((a,ch)=>a*1.17+ch.charCodeAt(0),0);
  const size=cluster?540:456,k=min(1,size/max(img.width,img.height));
  const c=document.createElement('canvas'),w=c.width=Math.round(img.width*k),h=c.height=Math.round(img.height*k);
  const context=c.getContext('2d'),N=max(w,h);
  context.drawImage(img,0,0,w,h);
  const pixels=context.getImageData(0,0,w,h).data,lum=new Float32Array(w*h);
  let seed=3917;for(const ch of o.id)seed=(seed*31+ch.charCodeAt(0))>>>0;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let xx=0,xy=0,yy=0;
  for(let i=0;i<w*h;i++){
   const l=lum[i]=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])*.25;
   if(!galaxy)continue;
   const u=(i%w-w*.5)/N,v=(floor(i/w)-h*.5)/N;
   const b=sat((l-20)/100)**2*sat(1-4*(u*u+v*v));
   xx+=u*u*b;xy+=u*v*b;yy+=v*v*b
  }
  const angle=.5*Math.atan2(2*xy,xx-yy),cs=cos(angle),sn=sin(angle);
  const diff=hypot(xx-yy,2*xy),ratio=sqrt(max(.01,(xx+yy-diff)/(xx+yy+diff+.001)));
  const slope=galaxy&&!round&&!milky?min(4.6,sqrt(1-ratio**2)/ratio):0;
  const [X,Y,Z]=o.basis,vec=(x,y,z)=>unit(X.map((a,i)=>x*a+y*Y[i]+z*Z[i]));
  if(galaxy&&!milky){o.normal=vec(sn*slope,-cs*slope,1);o.edge=vec(cs,sn,0)}
  const stars=galaxy?[]:findStars(lum,pixels,w,h,N,open,cluster,random);

  // Keep a compact central source near the nebular centre.
  if(planetary)for(const star of stars)if(hypot(star[0],star[1])<.035)star[2]*=.035;

  // Globular cores contain unresolved sources. Sample a concentrated,
  // spherical envelope around the resolved stars, with stable luminosities.
  if(cluster&&!open){
   for(let i=0;i<1500;i++){
    const a=random()*2*PI,t=random()*2-1,r=.26*random()**2.2,d=r*sqrt(1-t*t);
    stars.push([d*cos(a),d*sin(a),r*t,.08+.46*random()**3,1,.86+random()*.14,.69+.31*random()])
   }
  }
  // Each diffuse element has a centre and a finite radial extent. Two
  // stratified samples integrate its near/far halves. After projection a
  // compact Gaussian approximation integrates neighbouring footprints.
  const pos=new Float32Array(w*h*4),rgba=new Uint8Array(w*h*4);
  // Displace neighbouring parcels together, without shifting the
  // photographed sky coordinates. The same folds persist through a turn.
  const noise=new Float32Array(32**3);
  if(!cluster&&!galaxy){
   let state=seed;
   for(let i=0;i<noise.length;i++){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    noise[i]=state/2147483648-1
   }
  }
  function field(x,y,z){
   const i=floor(x),j=floor(y),k=floor(z);
   const a=smooth(x-i),b=smooth(y-j),c=smooth(z-k);
   const l=i&31,r=(i+1)&31,t=(j&31)*32,d=((j+1)&31)*32;
   const f=(k&31)*1024,g=((k+1)&31)*1024;
   return (1-c)*((1-b)*((1-a)*noise[f+t+l]+a*noise[f+t+r])+b*((1-a)*noise[f+d+l]+a*noise[f+d+r]))
         +c*((1-b)*((1-a)*noise[g+t+l]+a*noise[g+t+r])+b*((1-a)*noise[g+d+l]+a*noise[g+d+r]))
  }
  function flow(u,v,z){
   return z+.035*field(u*8,v*8,z*11)+.019*field(u*21,v*21,z*25)+.009*field(u*46,v*46,z*54)
  }
  let count=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=i+j*w,l=lum[p],u=(i+.5-w/2)/N,v=(j+.5-h/2)/N;
   const rad=hypot(u,v),edge=.5-max(abs(u)*N/w,abs(v)*N/h);
   const window=smooth(edge/.15)*smooth((.55-hypot(u*N/w,v*N/h))/.19);
   let weight=window*(horse?1:smooth((l-6)/27));
   if(cluster&&open){
    // Only diffuse reflection light goes into the cloud. Bright cores
    // live at a single position each, even when viewed edge-on.
    weight*=sat((pixels[4*p+2]-pixels[4*p]-6)/39)*sat((190-l)/100)
   }
   if(cluster&&!open)weight*=.35;
   if(weight<.012)continue;
   const density=sat(l/170),knot=.038*sin(14*u+6*v+1.7*sin(10*v))+.018*cos(24*v+5*u)+.009*sin(41*u+32*v);
   let z=0,s=.1;
   if(cluster){z=open?knot:0;s=open?.058:min(.165,.044+.55*rad)}
   else if(round)s=.47*sqrt(max(.003,.21-rad*rad));
   else if(galaxy){
    const minor=v*cs-u*sn;
    z=.405*Math.tanh(minor*slope/.405)+.006*sin(u*17+v*8);
    // Keep emission concentrated around the nucleus, so a long sight
    // line through the disc cannot wash out the brighter central bulge.
    const core=exp(-rad*rad*74);
    s=(.010+.046*core)*(milky?1:1.12);
    weight*=.26+.74*core*density*density;
    if(o.physical.kind.includes('不規則'))s+=.05
   }else if(id==='helix'){
    // Inner disk and a differently inclined outer ring. The long axis
    // follows the red arcs. Sample their depth separately from the disk.
    const along=.81*u-.586*v,cross=.586*u+.81*v;
    const ring=(.055+.72*smooth((rad-.115)/.16))*exp(-cross*cross*20);
    if(random()<ring){
     const arc=.96*sqrt(max(0,(.31+.085*(random()-.5))**2-along*along-.4*cross*cross));
     z=(random()<sat(.5+2.6*cross)?arc:-arc)+knot*.52;
     s=.071
    }else{
     z=-.37*cross+.25*knot;
     s=.043+.082*exp(-rad*rad*22)+.023*density
    }
   }else if(id==='m57'){
    // A dense equatorial torus around elongated, diffuse
    // gas seen almost end-on. Preserve the observed ellipse.
    const r=hypot(.94*u+.34*v,1.27*(.94*v-.34*u));
    const blue=sat((pixels[p*4+2]-pixels[p*4]+28)/105);
    z=.14*v+.27*knot;
    if(random()<max(.84*blue,1-smooth((r-.132)/.095))){
     const span=.38*sqrt(max(.018,1-(r/.248)**2));
     z+=(random()*2-1)*span;s=.052
    }else s=.055+.056*sqrt(max(0,1-((r-.235)/.115)**2))
   }else if(bipolar){
    const axis=id==='butterfly'?v*.82-u*.57:id==='m27'?.86*v+.51*u:.92*u-.39*v;
    z=axis*(id==='m27'?.22:.38)+knot*.49;
    s=(id==='m27'?.108:.044)+.32*abs(axis)*smooth((.51-rad)/.25)
   }else if(shells){
    // Finite, nested envelopes. Distribute emission throughout each
    // sightline as well as near the expanding rim, avoiding two copies
    // of the source photo even where the field cuts off a shell.
    const r=id==='c11'?hypot(u-.077,v-.063):id==='c2'?hypot(u+.1,v):rad;
    const [inner,outer]=shells;
    const nested=id==='c39';
    const innerFraction=nested?.94*(1-smooth((r-.095)/.045)):.74*(1-smooth((r-inner*.69)/(.48*inner)));
    const radius=random()<innerFraction?inner:outer;
    const depth=sqrt(max(0,radius*radius*(.84+random()*.42)-r*r));
    const rim=random()<(id==='m1'?.27:id==='c11'?.64:.48);
    z=.52*knot+(rim?(random()<.5?-1:1)*.8:random()*1.6-.8)*depth;
    s=.023+.17*radius+.023*smooth((r-outer)/.12);
    if(nested){
     z+=.22*u-.15*v;
     s*=.78
    }else if(id==='c11'){
     // Offset bubble against a broader patch of surrounding emission.
     const background=smooth((r-.235)/.108);
     z=z*(1-background)+background*(knot+.17*u-.15*v);
     s+=.062*background
    }
   }else if(filament){
    // The Veil fields show fragments of a much larger remnant.
    z=(id==='veil'?.31*v:-.23*u)+1.15*knot+.029*sin(27*u-15*v);
    s=.02+.031*(1-density)
   }else{
    // Irregular clouds with a broad, tapered flow and smaller folds.
    const fold=.045*sin(8*u+4*v+phase+1.6*sin(7*v))+.026*cos(13*v-9*u+phase);
    z=.59*knot+fold+.019*sin(23*u-14*v+phase)+(density-.5)*.06;
    s=(.066+.065*density)*(.58+.42*smooth((.49-rad)/.29));
    if(horse){z+=.091-.168*smooth((l-51)/92);s*=.74}
    if(id==='m16')z+=.11*(1-density)
   }
   const q=count++*4;
   pos[q]=u;pos[q+1]=v;
   if(cluster||galaxy){
    pos[q+2]=z+s*(random()+random()-.45);pos[q+3]=z-s*(random()+random()-.45)
   }else{
    // Two continuous half-distributions with maximum density at the
    // midplane. Both samples share the same sky position and total flux.
    pos[q+2]=flow(u,v,z+s*1.68*abs(random()-random()));
    pos[q+3]=flow(u,v,z-s*1.68*abs(random()-random()))
   }
   if(milky&&random()<.048*weight*density){
    const t=random();
    stars.push([u,v,pos[q+2],.09+.25*random(),t<.4?1:.72,.86,t<.4?.59:1])
   }
   rgba[q]=pixels[p*4];rgba[q+1]=pixels[p*4+1];rgba[q+2]=pixels[p*4+2];rgba[q+3]=weight*255
  }
  c.width=c.height=1;
  return {pos:pos.slice(0,count*4),rgba:rgba.slice(0,count*4),N,c,context,stars,cluster,open,galaxy,milky,round,count}
 }

 // A separable tent filter in premultiplied colour and optical density.
 // Integrate all samples on every rotation, including during interaction.
 // No subsampling by index: a regular stride created stripes at oblique angles.
 let grid=new Float32Array(0),temp=new Float32Array(0),soft=new Float32Array(0);
 function blur(a,b,n,radius){
  const r=floor(radius),fraction=radius-r,stride=n*4,scale=1/(2*radius+1);
  for(let row=0;row<n;row++){
   const start=row*stride;
   for(let c=0;c<4;c++){
    let s=0;
    for(let i=-r;i<n;i++){
     if(i+r<n)s+=a[start+4*(i+r)+c];
     if(i>r)s-=a[start+4*(i-r-1)+c];
     if(i>=0){
      const outer=(i>r?a[start+4*(i-r-1)+c]:0)+(i+r+1<n?a[start+4*(i+r+1)+c]:0);
      b[i*stride+4*row+c]=(s+fraction*outer)*scale
     }
    }
   }
  }
 }
 function integrate(m,a,fine){
  const {N,pos,rgba,count,c,context,cluster,open,galaxy}=m;
  const width=min(N,cluster?208:fine?416:240),n=2*Math.ceil(width*.69);
  const len=n*n*4;
  if(grid.length<len){grid=new Float32Array(len);temp=new Float32Array(len);soft=new Float32Array(len)}
  grid.fill(0,0,len);
  const energy=.5*(width/N)**2/255*(galaxy&&!m.round?1/.26:1);
  for(let i=0;i<count*4;i+=4){
   const X=pos[i],Y=pos[i+1],p=energy*rgba[i+3];
   const x0=n*.5-.5+width*(a[0]*X+a[1]*Y),y0=n*.5-.5+width*(a[3]*X+a[4]*Y);
   for(let h=2;h<=3;h++){
    const u=x0+width*a[2]*pos[i+h],v=y0+width*a[5]*pos[i+h];
    if(u<0||v<0||u>=n-1||v>=n-1)continue;
    const x=u|0,y=v|0,U=u-x,V=v-y,idx=(x+y*n)*4;
    for(let k=0;k<4;k++){
     const j=idx+4*((k&1)+(k>1?n:0)),w=p*(k&1?U:1-U)*(k>1?V:1-V);
     grid[j]+=w;grid[j+1]+=w*rgba[i];grid[j+2]+=w*rgba[i+1];grid[j+3]+=w*rgba[i+2]
    }
   }
  }
  // Smooth over a larger area where the projected line of sight runs
  // along the reference plane. Interpolate radii to avoid angular steps.
  const side=hypot(a[2],a[5]);
  // Depth jitter spans several screen pixels even at small tilts.
  // Grow the gas footprint with projected depth and keep stars separate.
  const gas=!cluster&&!galaxy;
  const spread=gas?1-exp(-side*17):0;
  const radius=cluster?2.8:width/448*(.25+(galaxy?2.35*side:spread*(1.91+1.52*side)));
  const attenuation=cluster||galaxy?3.3:3.3-1.36*side*side;
  const mix=cluster?1:gas?spread:smooth(side*1.7);
  if(c.width!==n){c.width=c.height=n;m.frame=context.createImageData(n,n)}
  const out=m.frame.data;
  blur(grid,temp,n,radius);blur(temp,grid,n,radius);
  if(mix>0){blur(grid,temp,n,radius*.78);blur(temp,soft,n,radius*.78)}
  // Project a warm spheroidal nucleus and a thin, dusty disc in the same
  // basis as the arms. Optical path length increases at grazing angles.
  const grazing=m.milky?smooth(1-abs(a[8])/.52):0;
  const laneWidth=.005+.065*abs(a[8]);
  for(let j=0;j<len;j+=4){
   const w=grid[j]*(1-mix)+soft[j]*mix;
   if(w<.003){out[j+3]=0;continue}
   const gain=(cluster?(open?1.11:.9):1.08+.12*sat(w-1))/w;
   for(let h=1;h<=3;h++)out[j+h-1]=(grid[j+h]*(1-mix)+soft[j+h]*mix)*gain;
   out[j+3]=255*(1-exp(-w*(cluster?(open?1.9:1.72):attenuation)))*(galaxy?smooth(w/.275):1);
   if(grazing){
    const x=((j/4)%n-n/2+.5)/width,y=(floor(j/4/n)-n/2+.5)/width;
    const height=(x*a[2]+y*a[5])/side,length=(x*a[5]-y*a[2])/side;
    const bulge=grazing*exp(-length*length*123-height*height*610);
    const disk=grazing*exp(-length*length*10-height*height*1580);
    const dust=grazing*.76*exp(-length*length*12-((height-.002*sin(length*36))/laneWidth)**2);
    const haze=grazing*sat(abs(height)*75)*sat(1-w/12);
    const emission=1-.44*haze+.27*disk;
    out[j]=(out[j]*emission+bulge*144+disk*36)*(1-.69*dust);
    out[j+1]=(out[j+1]*emission+bulge*101+disk*22)*(1-.89*dust);
    out[j+2]=(out[j+2]*emission+bulge*30+disk*15)*(1-dust);
    out[j+3]*=1-.56*haze
   }
  }
  context.putImageData(m.frame,0,0);
  m.ratio=n/width;
  const prev=m.levels||[];
  m.levels=[c];
  // Filtered projections are derived from exactly the same integrated
  // volume. They are reused across scroll, pinch, flight and auto travel.
  for(let old=c;old.width>28;){
   const small=prev[m.levels.length]||document.createElement('canvas');
   if(small.width!==Math.ceil(old.width/2))small.width=small.height=Math.ceil(old.width/2);
   const down=small.getContext('2d');down.globalCompositeOperation='copy';down.drawImage(old,0,0,small.width,small.height);
   m.levels.push(small);old=small
  }
 }
 const sprites=new Map();
 function glow(code){
  if(sprites.has(code))return sprites.get(code);
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
  const rgb=['255,167,90','255,216,162','215,228,255','143,189,255','74,152,255'][code];
  for(const [t,b] of [[0,1],[.085,.96],[.165,.64],[.32,.22],[.6,.074],[1,0]])
   g.addColorStop(t,'rgba('+rgb+','+b+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);sprites.set(code,c);return c
 }
 function draw(ctx,item,axes,dragging=false){
  const {o,model:m,q,alpha,fine}=item,[x,y,k]=q,width=o.view*.79*k;
  const a=axes.map(axis=>o.basis.map(b=>dot(axis,b))).flat();
  // The centre uses the world camera's perspective. A local orthographic
  // projection keeps the morphology invariant when only magnification changes.
  // Reduce only the integration buffer during a drag. A wheel, pinch
  // or automatic flight reuses the cached projection at full resolution.
  const full=fine&&(!dragging||m.cluster);
  const stamp=[full,...a.slice(0,6)].join(',');
  if(m.stamp!==stamp){
   integrate(m,a,full);
   m.stamp=stamp
  }
  ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=true;
  const size=width*m.ratio,px=size*(ctx.getTransform().a||1);
  const lod=max(0,min(m.levels.length-1,Math.log2(m.c.width/max(1,px))));
  const i=floor(lod),f=lod-i;
  // Premultiplied blend of adjacent sizes, so a mip boundary cannot
  // darken the image or replace the silhouette with another distribution.
  if(f>.001){
   const lo=m.levels[i],hi=m.levels[i+1];
   const mix=m.mix||(m.mix=document.createElement('canvas'));
   if(mix.width!==lo.width)mix.width=mix.height=lo.width;
   const b=mix.getContext('2d');
   b.globalCompositeOperation='copy';b.globalAlpha=1-f;b.drawImage(lo,0,0);
   b.globalCompositeOperation='lighter';b.globalAlpha=f;b.drawImage(hi,0,0,lo.width,lo.height);
   ctx.drawImage(mix,x-size/2,y-size/2,size,size)
  }else ctx.drawImage(m.levels[i],x-size/2,y-size/2,size,size);
  if(m.stars.length){
   ctx.globalCompositeOperation='lighter';
   const zoom=width/420,reach=zoom**.64,dilution=min(1,zoom*2.1);
   for(const [u,v,z,b,r,g,l] of m.stars){
    const sx=x+width*(a[0]*u+a[1]*v+a[2]*z),sy=y+width*(a[3]*u+a[4]*v+a[5]*z);
    const bright=b**(m.open?3.5:2.4),core=(.27+(m.open?2.85:m.cluster?.98:1.07)*bright)*reach;
    const radius=max(1.15,core*(m.open?10:6.5));
    if(sx< -radius||sy< -radius||sx>innerWidth+radius||sy>innerHeight+radius)continue;
    const code=r-l>.33?0:r-l>.105?1:l-r>.29?4:l-r>.075?3:2;
    ctx.globalAlpha=alpha*min(1,(.13+b)*(m.open?1.25:m.milky?.62:.92))*dilution;
    ctx.drawImage(glow(code),sx-radius,sy-radius,2*radius,2*radius);
    if(core>.42){
     ctx.fillStyle=code<2?'#fff1cf':'#edf8ff';
     ctx.globalAlpha*=smooth((core-.42)/.27);ctx.beginPath();ctx.arc(sx,sy,core,0,PI*2);ctx.fill()
    }
   }
  }
  ctx.restore()
 }
 function acquire(o){
  const key=o.id;
  if(cache.has(key)){const model=cache.get(key);cache.delete(key);cache.set(key,model);return model}
  if(!pending.has(key)&&!(failed.get(key)>Date.now())&&pending.size<3){
   pending.add(key);
   atlasPhoto(key).then(img=>{
    cache.set(key,build(o,img));
    if(cache.size>6)cache.delete(cache.keys().next().value)
   }).catch(()=>failed.set(key,Date.now()+15000)).finally(()=>{pending.delete(key);refresh()})
  }
 }
 return {prepare(selected,project,span,fine,allowed){
  const items=[];
  for(const o of list){
   if(!allowed(o))continue;
   const q=project(o.pos);if(!q)continue;
   const width=q[2]*o.view*.79;
   const alpha=smooth((width-7)/17)*(o===selected?1:smooth((span/o.view-.105)/.42));
   if(alpha<=0||q[0]<-width||q[1]<-width||q[0]>innerWidth+width||q[1]>innerHeight+width)continue;
   items.push({o,q,width,alpha,fine})
  }
  items.sort((a,b)=>Number(b.o===selected)-Number(a.o===selected)||b.width*b.alpha-a.width*a.alpha);
  return items.slice(0,4).filter(item=>item.model=acquire(item.o)).sort((a,b)=>a.q[3]-b.q[3])
 },draw}
}
