(()=>{"use strict";
const grid=document.getElementById("astro-grid"),status=document.getElementById("astro-status");if(!grid||!status)return;
const catalog=document.currentScript?.dataset.catalog||"satellites";const url="data/"+catalog+".json?v=atlas7";
const search=document.getElementById("astro-search"),parent=document.getElementById("astro-parent"),sort=document.getElementById("astro-sort");
const labels={sun:"太陽",earth:"地球",mars:"火星",jupiter:"木星",saturn:"土星",uranus:"天王星",neptune:"海王星",pluto:"冥王星",haumea:"妊神星",makemake:"鳥神星",eris:"鬩神星"};
let items=[],openId=null;const collator=new Intl.Collator("zh-Hant",{numeric:true,sensitivity:"base"});
const norm=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().replace(/\s+/g,"");
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n}
function distance(x){return x.id==="sun"?0:x.sky?.[2]??Infinity}
function filtered(){const q=norm(search?.value);const list=items.filter(x=>(!parent||parent.value==="all"||x.physical?.parentBody===parent.value)&&(!q||[x.name,x.englishName,x.designation,x.physical?.kind,...(x.aliases||[])].some(y=>norm(y).includes(q))));const mode=sort?.value;if(mode==="distance")list.sort((a,b)=>distance(a)-distance(b));else if(mode==="name")list.sort((a,b)=>collator.compare(a.englishName,b.englishName));else if(mode?.startsWith("diameter"))list.sort((a,b)=>(b.physical?.diameterKm||0)-(a.physical?.diameterKm||0));if(mode==="diameter-asc")list.reverse();else if(mode==="period-asc")list.sort((a,b)=>(a.physical?.orbitalPeriodDays||Infinity)-(b.physical?.orbitalPeriodDays||Infinity));else if(mode==="discovery-asc")list.sort((a,b)=>(a.physical?.discoveryYear||Infinity)-(b.physical?.discoveryYear||Infinity));return list}
function fact(dl,label,value){if(value===null||value===undefined||value==="")return;const wrap=el("div");wrap.append(el("dt","",label),el("dd","",value));dl.append(wrap)}
function detail(x){const box=el("section","astro-detail");box.id=x.id;box.setAttribute("aria-label",x.name+"詳細資料");if(new URLSearchParams(location.search).get('from')==='cosmos'){
 const back=el('a','astro-pill atlas-back','← 返回剛才的地圖');
 back.href='cosmos.html#'+(catalog==='satellites'&&['europa','hydra'].includes(x.id)?'sat-':'')+x.id;
 if(document.referrer && new URL(document.referrer).pathname.endsWith('/cosmos.html'))back.onclick=e=>{e.preventDefault();history.back()};
 box.append(back)
}
box.append(el("h3","",x.name+" · "+x.englishName));const dl=el("dl","astro-facts");fact(dl,"類型",x.physical?.kind);
if(x.sky)fact(dl,x.id==="milky-way"?"到銀河中心（約）":"距太陽（約）",x.sky[2].toLocaleString("zh-TW")+" 光年");
fact(dl,"尺度與位置",x.physical?.scale);
fact(dl,x.physical?.periodLabel,x.physical?.periodText);
fact(dl,"所屬天體",labels[x.physical?.parentBody]||x.physical?.parentBody);if(x.physical?.catalogSatelliteCount!==undefined)fact(dl,"本站收錄衛星數",x.physical.catalogSatelliteCount+" 顆");if(x.physical?.catalogPlanetCount!==undefined)fact(dl,"本站收錄行星數",x.physical.catalogPlanetCount+" 顆");fact(dl,["vega","altair"].includes(x.id)?"赤道直徑（約）":"平均直徑（約）",x.physical?.diameterKm?x.physical.diameterKm.toLocaleString("zh-TW")+" 公里":null);fact(dl,catalog==="comets"?"繞太陽公轉週期（約）":"公轉週期（約）",x.physical?.orbitalPeriodDays?(x.physical.orbitalPeriodDays>=365.25?(Math.round(x.physical.orbitalPeriodDays/365.25*100)/100).toLocaleString("zh-TW")+" 地球年":x.physical.orbitalPeriodDays.toLocaleString("zh-TW")+" 地球日"):null);fact(dl,"發現年份",x.physical?.discoveryYear);if(x.spectralType){const wrap=el("div");wrap.append(el("dt","","光譜分類"));const dd=el("dd"),a=el("a","",x.spectralType+" ↗");a.href="stellar-spectra.html#type-"+x.spectralType[0].toLowerCase();dd.append(a);wrap.append(dd);dl.append(wrap)}box.append(dl);
if(x.details){
 const fold=el('details','astro-essay');fold.append(el('summary','','詳細介紹'));
 for(const text of x.details)fold.append(el('p','',text));
 box.append(fold)
}
for(const [heading,body] of [["科學介紹",x.description.science],["命名與神話",x.description.mythology]])box.append(el("h4","",heading),el("p","",body));
if(x.physical?.discoverer)box.append(el("p","astro-discoverer","發現者："+x.physical.discoverer));
if(x.related?.length){const rel=el("div","astro-related");rel.setAttribute("aria-label",x.name+"相關通道");rel.append(el("h4","","相關通道"));const links=el("div","astro-links");if(["stars","planets","nebulae","clusters","galaxies","structures","dwarf-planets","dwarf-candidates","small-bodies","satellites"].includes(catalog)){
 const map=el("a","astro-pill","在 3D 地圖定位 ↗");map.href="cosmos.html#"+(catalog==="satellites"&&["europa","hydra"].includes(x.id)?"sat-":"")+x.id;links.append(map)
}
for(const link of x.related){const a=el("a","astro-pill",link.label+" ↗");a.href=link.url;links.append(a)}rel.append(links);box.append(rel)}
const credit=el("p","astro-image-credit","圖片來源："+(x.image?.credit||"來源待補")+"。"+(x.image?.imageId?" 影像編號："+x.image.imageId+"。":""));box.append(credit);
if(x.image?.catalogUrl){const a=el("a","astro-source-link","查看官方影像來源 ↗");a.href=x.image.catalogUrl;a.target="_blank";a.rel="noopener noreferrer";box.append(a)}
if(x.sources?.length){const refs=el("details");refs.append(el("summary","","參考資料"));const ul=el("ul");for(const src of x.sources){const li=el("li"),a=el("a","",(src.publisher||"來源")+"："+src.title);a.href=src.url;a.target="_blank";a.rel="noopener noreferrer";li.append(a);ul.append(li)}refs.append(ul);box.append(refs)}return box}
// Small, deterministic teaching diagrams, also available when the survey is offline.
const drawings=new Map();
function diagram(x){
 if(drawings.has(x.id))return drawings.get(x.id);
 const n=el("canvas","astro-diagram");drawings.set(x.id,n);n.width=640;n.height=360;
 n.setAttribute("role","img");n.setAttribute("aria-label",x.name+" 示意圖");
 const ctx=n.getContext("2d"),pi=Math.PI;
 let seed=Array.from(x.id).reduce((s,c)=>s*33+c.charCodeAt(0),1)>>>0;
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const dot=(u,v,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(u,v,r,0,2*pi);ctx.fill()};
 ctx.fillStyle="#060c1f";ctx.fillRect(0,0,640,360);ctx.translate(320,180);
 for(let i=0;i<480;i++)dot(rand()*640-320,rand()*360-180,rand()*1.3,"#d8e1ff80");
 ctx.globalCompositeOperation="lighter";
 const glow=(u,v,r,c)=>{const g=ctx.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,c);g.addColorStop(1,"#00000000");dot(u,v,r,g)};
 if(x.id==='arrokoth'){
  for(const [cx,cy,w,h] of [[-78,0,104,93],[97,-6,78,68]]){
   const color=ctx.createRadialGradient(cx-25,cy-30,4,cx,cy,w);
   color.addColorStop(0,'#d98e68');color.addColorStop(1,'#5b2a22');
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(cx,cy,w,h,-.13,0,2*pi);ctx.fill()
  }
 }else if(x.category==="small-bodies"){
  for(let i=0;i<1200;i++){
   const a=rand()*2*pi,t=rand(),r=120+t*106;
   if(x.region){const b=x.id==='outer-oort'?Math.acos(2*rand()-1):pi/2+(rand()-.5)*(x.id==='inner-oort'?1.22:.18);
    dot(r*Math.sin(b)*Math.cos(a),r*(Math.cos(b)*.67+Math.sin(a)*.36),rand()*1.7,x.id==='asteroid-belt'?'#ffcc97':'#9cd7ff')
   }else{
    const z=rand()*2-1,w=Math.sqrt(1-z*z),u=w*Math.cos(a),v=w*Math.sin(a);
    if(z>0)dot(123*u,97*v,rand()*6,'rgba(208,184,158,'+(.1+.35*Math.max(0,z-u-v))+')')
   }
  }
  if(x.region)glow(0,0,24,'#ffb963')
 }else if(x.category==="star"){
  let c=({M:"#fd7441",K:"#ffb25c",G:"#ffdf8d",F:"#fff4cf",A:"#d1e8ff",B:"#82baff"})[x.spectralType?.[0]]||"#a2c5ff";
  glow(0,0,162,c+"87");glow(0,0,87,c);dot(0,0,49,c+"ce");
  ctx.font="24px sans-serif";ctx.fillStyle=c;ctx.fillText(x.spectralType||"",78,12)
 }else if(x.id==="laniakea"||x.id==="great-attractor"){
  for(let i=0;i<220;i++){
   let a=rand()*2*pi,b=rand()**.5;
   ctx.beginPath();ctx.moveTo(-30,15);ctx.bezierCurveTo(110*Math.cos(a),-126*Math.sin(a),-116+270*b*Math.cos(a),95*Math.sin(a),310*b*Math.cos(a),165*b*Math.sin(a));ctx.strokeStyle="#ffc37c42";ctx.stroke()
  }glow(-30,15,45,"#ffba7e")
 }else if(x.model&&['pair','group'].includes(x.model.form)){
  for(let i=0;i<480;i++){
   const a=rand()*2*pi,b=rand()**1.7*140,c=x.model.form==='pair'?(i%2?-102:102):0;
   const u=c+b*Math.cos(a),v=c*.36+b*Math.sin(a);
   glow(u,v,rand()*12+3,i%3?'#99cfff80':'#ffc87989')
  }
 }else if(x.category==="structures"&& !["virgo","local-group"].includes(x.id)){
  const pts=Array.from({length:130},()=>[rand()*640-320,rand()*360-180]).filter(([u,v])=>x.id==="local-void"||x.model?.form==="void"?Math.hypot(u,v)>105:x.id==="observable"?Math.hypot(u,v)<166:x.id==="sloan-wall"||x.model?.form==="wall"?Math.abs(v-60*Math.sin(u/80))<45:true);
  for(const [u,v] of pts){glow(u,v,21,"#9cabff40");dot(u,v,1.8,"#e7eaff");
   for(const [a,b] of pts)if(a>u&&Math.hypot(a-u,b-v)<92){ctx.strokeStyle="#76c7ff4f";ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(a,b);ctx.stroke()}
  }
 }else{
  const spiral=x.category==="galaxies",cloud=x.category==="nebulae",group=x.id==="local-group";
  for(let i=0;i<2600;i++){
   let r=rand()**1.55,a=spiral?r*7+i%3*2*pi/3+rand()*.56:rand()*2*pi;
   let u=230*r*Math.cos(a),v=(spiral?86:155)*r*Math.sin(a);
   if(group){u=u*.26+[-135,90,148][i%3];v=v*.36+[-60,50,-55][i%3]}
   if(cloud)glow(u,v,rand()*25,i%3?"#fe54740a":"#5bacff15");
   else dot(u,v,rand()*1.6,r<.22?"#ffdb9a9f":"#aacaefaa")
  }
 }
 ctx.globalCompositeOperation="source-over";ctx.font="19px sans-serif";ctx.fillStyle="#ccdafa";ctx.fillText("示意圖",235,158);return n
}
let renderMoon;
function moonDiagram(x){
 if(drawings.has(x.id))return drawings.get(x.id);
 const card=el('canvas','astro-diagram');card.width=720;card.height=380;
 card.setAttribute('role','img');card.setAttribute('aria-label',x.name+'的立體形貌示意');
 const ctx=card.getContext('2d'),angle=['atlas','pan'].includes(x.id)?.18:.43;
 ctx.fillStyle='#090f21';ctx.fillRect(0,0,720,380);
 renderMoon??=createSurfaces(()=>{});
 renderMoon(ctx,{...x,key:'satellites',color:x.modelColor,pole:[0,Math.sin(angle),Math.cos(angle)],prime:.23,spin:1,pos:[.62,-.64,-.55]},
  360,185,127,[[-1,0,0],[0,0,-1],[0,1,0]],0,true,null);
 ctx.font='22px system-ui';ctx.fillStyle='#f6d497';ctx.fillText('形貌示意',266,352);
 drawings.set(x.id,card);return card
}
function makeImage(x){if(!x.image?.src&&x.modelColor&&typeof createSurfaces==='function')return moonDiagram(x);if(x.category==="structures"||x.category==="small-bodies"&&!x.image?.src)return diagram(x);if(!x.image?.src)return el("div","astro-image-placeholder","尚無可確認的清晰實拍影像");const img=el("img");img.alt=x.image.alt||x.name;img.loading="lazy";img.addEventListener("error",async()=>{
 const key=catalog==='satellites'&&['europa','hydra'].includes(x.id)?'sat-'+x.id:x.id;
 if(typeof atlasIndex!=='undefined'&&atlasIndex[key]&&!img.dataset.packed){
  img.dataset.packed='1';
  try{const backup=await atlasPhoto(key);backup.alt=img.alt;img.replaceWith(backup);return}catch{}
 }
 if(x.image.fallbackSrc&&!img.dataset.fallback){img.dataset.fallback="1";img.src=x.image.fallbackSrc;img.alt=x.name+"替代影像"}else if(x.sky)img.replaceWith(diagram(x));else img.replaceWith(el("div","astro-image-placeholder","官方影像暫時無法載入 · 請查看來源連結"))});img.src=x.image.src;return img}
function render(){const list=filtered();if(openId&&!list.some(x=>x.id===openId))openId=null;grid.replaceChildren();status.textContent="共顯示 "+list.length+" / "+items.length+" 個天體";if(!list.length){grid.append(el("p","astro-empty","找不到符合條件的天體。"));return}
const columns=matchMedia("(max-width:550px)").matches?1:matchMedia("(max-width:850px)").matches?2:3;
list.forEach((x,i)=>{const btn=el("button","astro-card");btn.type="button";btn.setAttribute("aria-expanded",String(openId===x.id));btn.setAttribute("aria-controls",x.id);const info=el("span","astro-card-info");info.append(el("span","astro-card-name",x.name),el("span","astro-card-sub",x.englishName+(x.designation&&x.designation!==x.englishName?" · "+x.designation:"")),el("span","astro-card-summary",(x.spectralType?"光譜型 "+x.spectralType+" · ":"")+x.description.science));btn.append(makeImage(x),info);btn.addEventListener("click",()=>{openId=openId===x.id?null:x.id;history.replaceState(null,"",openId?"#"+encodeURIComponent(openId):location.pathname+location.search);render();if(openId)document.getElementById(openId)?.scrollIntoView({block:"nearest"})});grid.append(btn);if(openId&&((i+1)%columns===0||i===list.length-1)&&list.slice(Math.floor(i/columns)*columns,i+1).some(z=>z.id===openId))grid.append(detail(list.find(z=>z.id===openId)))})}
function fromHash(){const id=decodeURIComponent(location.hash.slice(1));if(!id){openId=null;render();return}if(!items.some(x=>x.id===id))return;if(search)search.value="";if(parent)parent.value="all";openId=id;render();requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start"}))}
[search,parent,sort].filter(Boolean).forEach(n=>n.addEventListener(n===search?"input":"change",render));addEventListener("hashchange",fromHash);let width=innerWidth;addEventListener("resize",()=>{if((width<=550)!==(innerWidth<=550)||(width<=850)!==(innerWidth<=850))render();width=innerWidth});
fetch(url).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(data=>{if(!Array.isArray(data))throw Error("資料格式錯誤");items=data;render();fromHash()}).catch(e=>{status.textContent="圖鑑資料載入失敗";grid.append(el("p","astro-empty",e.message))});
})();