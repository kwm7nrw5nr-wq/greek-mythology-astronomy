// Draw one body in its own local coordinates. This keeps kilometre-scale relief
// precise even when the world camera uses light-years. Reuse one WebGL context.
function createBodyGL(refresh){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=1;
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
 if(!gl)return null;
 let program,uniforms;
 const textures=new Map(),geometry=new Map();
 function compile(type,source){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 function setup(){
  program=gl.createProgram();
  compile(gl.VERTEX_SHADER,`#version 300 es
   layout(location=0) in vec3 point;
   layout(location=1) in vec3 normal;
   layout(location=2) in vec2 uv;
   layout(location=3) in float lobe;
   uniform mat3 view;
   uniform float extent;
   out vec2 st;
   out vec3 n,local;
   flat out float part;
   void main(){
    vec3 p=view*point;
    gl_Position=vec4(p.x/extent,-p.y/extent,-p.z*.5,1.);
    st=uv; n=normal; local=point; part=lobe;
   }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
   precision highp float;
   uniform mat3 view;
   uniform vec3 light,offset;
   uniform vec2 shadow;
   uniform sampler2D albedo,night;
   uniform bool earth,cities,star,air,saturn,contact;
   in vec2 st;
   in vec3 n,local;
   flat in float part;
   out vec4 pixel;
   void main(){
    vec3 N=normalize(n),color=texture(albedo,st).rgb;
    float limb=clamp((view*N).z,0.,1.);
    if(star){
     pixel=vec4(color*(.57+.57*sqrt(limb)),1.);
     return;
    }
    float mu=dot(N,light),sunlight=sqrt(max(0.,mu));
    if(saturn && local.z*light.z<0.){
     float d=length(local.xy-light.xy*local.z/light.z);
     if(d>1.25 && d<2.29 && abs(d-1.96)>.04)sunlight*=.17;
    }
    if(contact){
     vec3 axes=part<.5?vec3(7.9,6.9,4.9):vec3(10.65,9.95,4.7);
     vec3 q=(17.85*local-vec3(part<.5?9.85:-7.45,0.,0.))/axes;
     vec3 ray=normalize(light/axes);
     float t=-dot(q,ray);
     if(t>0. && length(q+t*ray)<1.)sunlight*=.025;
     color*=1.18+.38*exp(-abs(local.x-.15)*32.);
    }
    if(shadow.y>0.){
     vec3 delta=offset-local;
     float impact=length(delta-dot(delta,light)*light);
     sunlight*=mix(.01,1.,smoothstep(shadow.x,shadow.y,impact));
    }
    vec3 rgb=color*(.067+sunlight*(earth?1.38:1.05));
    if(earth && color.b>color.r && color.g<.24)rgb+=vec3(.035,.17,.32)*sunlight;
    if(cities)rgb+=vec3(1.,.675,.28)*clamp((texture(night,st).r-.114)*1.93,0.,1.)*clamp((.04-mu)*9.,0.,1.);
    if(air)rgb+=vec3(.16,.41,.67)*pow(1.-limb,2.)*clamp((mu+.15)*4.,0.,1.);
    rgb.b+=.024*(1.-sunlight);
    pixel=vec4(rgb,1.);
   }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  uniforms={};
  for(const name of 'view extent light offset shadow albedo night earth cities star air saturn contact'.split(' ')){
   uniforms[name]=gl.getUniformLocation(program,name)
  }
  gl.uniform1i(uniforms.night,1);
 }
 function texture(map,slot){
  gl.activeTexture(gl.TEXTURE0+slot);
  let tex=textures.get(map);
  if(!tex){
   tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,map.w,map.h,0,gl.RGBA,gl.UNSIGNED_BYTE,
    new Uint8Array(map.p.buffer,map.p.byteOffset,map.p.byteLength));
   gl.generateMipmap(gl.TEXTURE_2D);
  }else gl.bindTexture(gl.TEXTURE_2D,tex);
  textures.delete(map);textures.set(map,tex);
  if(textures.size>12){
   const oldest=textures.keys().next().value;
   gl.deleteTexture(textures.get(oldest));textures.delete(oldest)
  }
 }
 function bind(mesh){
  if(!geometry.has(mesh)){
   // Duplicate vertices at the texture seam to interpolate over the short arc.
   const data=new Float32Array(mesh.faces.length*27);
   let cursor=0;
   for(const face of mesh.faces){
    const tri=face.map(i=>mesh.verts[i]),s=tri.map(v=>v.s);
    const seam=Math.max(...s)-Math.min(...s)>.5;
    for(const v of tri){
     data.set(v.p,cursor);data.set(v.normal,cursor+3);
     data[cursor+6]=seam&&!v.s?1:v.s;data[cursor+7]=v.t;data[cursor+8]=v.part;
     cursor+=9
    }
   }
   const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   geometry.set(mesh,buffer);
   if(geometry.size>8){
    const first=geometry.keys().next().value;
    gl.deleteBuffer(geometry.get(first));geometry.delete(first)
   }
  }else gl.bindBuffer(gl.ARRAY_BUFFER,geometry.get(mesh));
  [3,3,2,1].forEach((n,i)=>{
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,[0,12,24,32][i])
  })
 }
 setup();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();refresh()});
 canvas.addEventListener('webglcontextrestored',()=>{textures.clear();geometry.clear();setup();refresh()});
 return function(ctx,o,x,y,r,mesh,map,night,view,light,shadow,air,extent){
  if(gl.isContextLost())return false;
  const side=Math.min(1280,Math.ceil(r*extent*2*Math.min(2,devicePixelRatio||1)/64)*64);
  // Reuse the largest buffer. Shrinking it for each moon discards GPU storage.
  if(canvas.width<side)canvas.width=canvas.height=Math.min(1280,Math.ceil(side/256)*256);
  if(gl.isContextLost()||gl.drawingBufferWidth<side||gl.drawingBufferHeight<side)return false;
  gl.viewport(0,0,side,side);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  bind(mesh);texture(map,0);texture(night||map,1);
  const u=uniforms;
  gl.uniformMatrix3fv(u.view,false,view.flat());gl.uniform1f(u.extent,extent);
  gl.uniform3fv(u.light,light);gl.uniform3fv(u.offset,shadow?.offset||[0,0,0]);
  gl.uniform2f(u.shadow,shadow?.inner||0,shadow?.outer||0);
  gl.uniform1i(u.earth,o.id==='earth');gl.uniform1i(u.cities,!!night);
  gl.uniform1i(u.star,o.key==='stars');gl.uniform1i(u.air,air);
  gl.uniform1i(u.saturn,o.id==='saturn');gl.uniform1i(u.contact,mesh.contact);
  gl.drawArrays(gl.TRIANGLES,0,mesh.faces.length*3);
  const h=r*extent;
  // The viewport starts at lower left, drawImage source coordinates at upper left.
  if(gl.isContextLost())return false;
  ctx.drawImage(canvas,0,canvas.height-side,side,side,x-h,y-h,2*h,2*h);
  return true
 }
}
