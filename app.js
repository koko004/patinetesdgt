const $=id=>document.getElementById(id);
const grid=$('grid'),count=$('count'),q=$('q'),fMarca=$('f-marca'),fPot=$('f-pot'),
  fOrden=$('f-orden'),fFicha=$('f-ficha'),stats=$('stats'),dgtBody=$('dgt-body'),
  q2=$('q2'),modalBg=$('modal-bg'),modal=$('modal'),cmpBg=$('cmp-bg'),
  lightboxBg=$('lightbox-bg'),lightboxImg=$('lightbox-img'),lightboxCaption=$('lightbox-caption');

const ESC_MAP={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>ESC_MAP[c]);
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const normKey=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
const slugify=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const enrichedById=new Map(ENRICHED.map(e=>[e.id,e]));
const modelHref=id=>{
  const e=enrichedById.get(id);
  if(!e)return '/catalogo/';
  const b=slugify(e.marca);
  const slug=e.id.startsWith(b+'-')?e.id.slice(b.length+1):e.id;
  return `/${b}/${slug}/`;
};
const brandHref=m=>`/${slugify(m)}/`;
const safeUrl=u=>{
  if(typeof u!=='string'||!u.trim())return '';
  const s=u.trim();
  try{
    const x=new URL(s,location.href);
    if(x.protocol!=='http:'&&x.protocol!=='https:'&&x.protocol!=='file:')return '';
    // conserva rutas relativas (imagenes locales) y devuelve absolutas para enlaces externos
    return /^[a-z][a-z0-9+.-]*:/i.test(s)?x.href:s;
  }catch(e){return '';}
};
const fmt=(v,u)=> (v===null||v===undefined||v==='')?'—':(u?v+' '+u:v);
const priceB=e=>{const o=bestOffer(e);return o.p===null?'<b>A consultar</b>':`<b>${e.precioEst?'≈':''}${esc(o.p)} €</b>`;};
const bestOffer=e=>{
  if(e.ofertas&&e.ofertas.length){
    const v=e.ofertas.filter(o=>o.p!=null).sort((a,b)=>a.p-b.p)[0];
    if(v)return v;
  }
  return {t:e.tienda||'',u:safeUrl(e.buy),p:e.precio??null};
};
const offerLinks=e=>{
  if(!(e.ofertas&&e.ofertas.length))return esc(fmt(e.tienda));
  const links=e.ofertas.slice().sort((a,b)=>(a.p??1e12)-(b.p??1e12)).map(o=>{
    const u=safeUrl(o.u);
    const label=`${esc(o.t)}${o.p!=null?` <small>${esc(o.p)} €</small>`:''}`;
    return u?`<a target="_blank" rel="noopener" href="${esc(u)}">${label}</a>`:label;
  }).join('');
  return `<span class="offers">${links||'—'}</span>`;
};
const imgTag=(src,alt,cls,zoom)=>{
  const u=safeUrl(src);if(!u)return '';
  const cl=zoom?(cls?cls+' zoomable':'zoomable'):cls;
  const za=zoom?` tabindex="0" role="button" data-zoom aria-label="Ampliar foto de ${esc(alt)}"`:'';
  return `<img${cl?` class="${esc(cl)}"`:''}${za} loading="lazy" decoding="async" src="${esc(u)}" alt="${esc(alt)}" onerror="this.remove()">`;
};

const marcas=[...new Set(ENRICHED.map(e=>e.marca))].sort((a,b)=>a.localeCompare(b,'es'));
const enrichedBM=new Map();
const enrichedCerts=new Map();
ENRICHED.forEach(e=>{
  enrichedBM.set(normKey(e.marca)+'|'+normKey(e.modelo),e.id);
  String(e.cert||'').split(',').forEach(c=>{const k=normKey(c);if(k&&!enrichedCerts.has(k))enrichedCerts.set(k,e.id);});
});
const rowModelId=r=>{
  const certs=String(r[2]||'').split(',').map(normKey).filter(Boolean);
  for(const c of certs){if(enrichedCerts.has(c))return enrichedCerts.get(c);}
  return enrichedBM.get(normKey(r[0])+'|'+normKey(r[1]))||null;
};

const FEAT=new Set();
const ipxLevel=s=>{if(!s)return -1;const m=/IPX?(\d)(\d)?/i.exec(s);if(!m)return -1;return m[2]?+m[2]:+m[1];};
const hasDoubleSusp=s=>!!s&&(/tras/i.test(s)||/dual/i.test(s)||/damping/i.test(s)||/4 brazos/i.test(s)||/offroad/i.test(s));
const R={precio:{lo:0,hi:4000,min:0,max:4000,on:false},aut:{lo:0,hi:150,min:0,max:150,on:false},vel:{lo:0,hi:120,min:0,max:120,on:false}};
function dualSlider(key,fmtVal,step){
  const lo=$('r-'+key+'-lo'),hi=$('r-'+key+'-hi'),fill=$('r-'+key+'-fill'),val=$('r-'+key+'-val');
  function render(){
    let a=+lo.value,b=+hi.value;
    if(a>b-step){if(document.activeElement===lo){a=b-step;lo.value=a;}else{b=a+step;hi.value=b;}}
    const st=R[key];st.lo=a;st.hi=b;st.on=(a>st.min||b<st.max);
    const p=x=>((x-st.min)/(st.max-st.min)*100);
    fill.style.left=p(a)+'%';fill.style.right=(100-p(b))+'%';
    val.textContent=st.on?fmtVal(a,b):'Todo';
    applyFilters();
  }
  lo.addEventListener('input',render);hi.addEventListener('input',render);
}
dualSlider('precio',(a,b)=>a+' – '+b+' €',50);
dualSlider('aut',(a,b)=>a+' – '+b+' km',5);
dualSlider('vel',(a,b)=>a+' – '+b+' km/h',5);
[['precio',0,4000],['aut',0,150],['vel',0,120]].forEach(([k,a,b])=>{
  const st=R[k],p=x=>((x-st.min)/(st.max-st.min)*100),f=$('r-'+k+'-fill');
  f.style.left=p(a)+'%';f.style.right=(100-p(b))+'%';});

let CMP=[];try{CMP=JSON.parse(localStorage.getItem('patdgt_cmp')||'[]');if(!Array.isArray(CMP))CMP=[];}catch(e){CMP=[];}
const CMPSAVE=()=>{try{localStorage.setItem('patdgt_cmp',JSON.stringify(CMP));}catch(e){}};
const CMPROWS=[
 ['Precio',e=>{const o=bestOffer(e);return o.p===null?'A consultar':(e.precioEst?'≈':'')+o.p+' €';},'min',e=>bestOffer(e).p],
 ['Velocidad legal',e=>'25 km/h',null,null],
 ['Velocidad real',e=>fmt(e.velReal,'km/h'),'max',e=>e.velReal],
 ['Autonomía máx.',e=>fmt(e.autonomia,'km'),'max',e=>e.autonomia],
 ['Potencia nominal',e=>fmt(e.potNom,'W'),'max',e=>e.potNom],
 ['Potencia máxima',e=>fmt(e.potMax,'W'),'max',e=>e.potMax],
 ['Batería',e=>[e.batWh!=null?e.batWh+' Wh':null,e.batAh!=null?e.batAh+' Ah':null,e.volt!=null?e.volt+' V':null].filter(Boolean).join(' · ')||'—','max',e=>e.batWh],
 ['Peso',e=>fmt(e.peso,'kg'),'min',e=>e.peso],
 ['Carga máxima',e=>fmt(e.carga,'kg'),'max',e=>e.carga],
 ['Ruedas',e=>e.rueda==null?'—':e.rueda+'"',null,null],
 ['Frenos',e=>fmt(e.frenos),null,null],
 ['Suspensión',e=>fmt(e.susp),null,null],
 ['Protección',e=>fmt(e.ipx),null,null],
 ['Tiempo de carga',e=>fmt(e.cargaH,'h'),'min',e=>e.cargaH],
 ['Certificado VMP',e=>e.cert,null,null],
 ['Tiendas',e=>offerLinks(e),null,null]
];
const overlayFocus=new WeakMap();
function openOverlay(el){
  if(!el)return;
  if(!el.classList.contains('open'))overlayFocus.set(el,document.activeElement);
  el.classList.add('open');el.setAttribute('aria-hidden','false');
  const focusable=el.querySelector('button,a[href],input,select,[tabindex]');
  if(focusable)focusable.focus();
}
function closeOverlay(el){
  if(!el)return;
  el.classList.remove('open');el.setAttribute('aria-hidden','true');
  const prev=overlayFocus.get(el);overlayFocus.delete(el);
  if(prev&&typeof prev.focus==='function')prev.focus();
}
let lbReturnFocus=null;
function openLightbox(src,alt,trigger){
  const u=safeUrl(src);if(!u)return;
  lbReturnFocus=trigger||document.activeElement;
  lightboxImg.src=u;
  lightboxImg.alt=alt||'';
  lightboxCaption.textContent=alt||'';
  openOverlay(lightboxBg);
}
function closeLightbox(){
  if(!lightboxBg||!lightboxBg.classList.contains('open'))return;
  closeOverlay(lightboxBg);
  if(lbReturnFocus&&typeof lbReturnFocus.focus==='function')lbReturnFocus.focus();
  lbReturnFocus=null;
}
function bestIdx(items,dir,numFn){
  if(!dir)return -1;
  let bi=-1,bv=null,n=0;
  items.forEach((e,i)=>{const v=numFn(e);if(v===null||v===undefined)return;n++;
    if(bv===null||(dir==='max'?v>bv:v<bv)){bv=v;bi=i;}});
  return n>1?bi:-1;
}
function openCompare(){
  const items=CMP.map(id=>ENRICHED.find(e=>e.id===id)).filter(Boolean);
  if(!items.length)return;
  const cm=$('cmp-modal');
  let h=`<h2 class="cmp-title" id="cmp-title">Tabla comparativa</h2><div class="cmp-wrap"><table class="cmp-table"><thead><tr><th>Producto</th>${items.map(e=>`<th>${esc(e.marca)}<br>${esc(e.modelo)}</th>`).join('')}</tr></thead><tbody>`;
  h+=`<tr><td>Foto</td>${items.map(e=>`<td>${imgTag(e.img,`${e.marca} ${e.modelo}`)||'🛴'}</td>`).join('')}</tr>`;
  CMPROWS.forEach(([label,fn,dir,numFn])=>{
    const bi=bestIdx(items,dir,numFn);
    const isHtml=label==='Tiendas';
    h+=`<tr><td>${esc(label)}</td>${items.map((e,i)=>`<td${i===bi?' class="best"':''}>${isHtml?fn(e):esc(fn(e))}</td>`).join('')}</tr>`;
  });
  h+=`<tr><td>Comprar</td>${items.map(e=>{
    const o=bestOffer(e),u=safeUrl(o.u);
    return `<td>${u?`<a class="cmp-buy" target="_blank" rel="noopener" href="${esc(u)}">🛒 Ver ofertas</a>`:'<span class="muted">Sin oferta</span>'}</td>`;
  }).join('')}</tr>`;
  h+=`</tbody></table></div><div class="buybox"><button type="button" class="btn-sm detail" data-close="cmp-bg">Cerrar</button></div>`;
  cm.innerHTML=h;
  openOverlay(cmpBg);
}
function renderCmpBar(){
  const bar=$('cmp-bar');
  bar.classList.toggle('open',CMP.length>0);
  $('cmp-count').textContent=CMP.length?`${CMP.length}/4 en comparativa`:'';
}
function toggleCmp(id){
  const i=CMP.indexOf(id);
  if(i>=0)CMP.splice(i,1);
  else{
    if(CMP.length>=4){
      $('cmp-count').textContent='Máximo 4 modelos';
      setTimeout(renderCmpBar,1600);
      return;
    }
    CMP.push(id);
  }
  CMPSAVE();renderCmpBar();
  document.querySelectorAll('[data-cmp]').forEach(b=>{
    if(b.getAttribute('data-cmp')!==id)return;
    const on=CMP.includes(id);b.classList.toggle('on',on);b.textContent=on?'✓':'＋';
    b.setAttribute('aria-pressed',on?'true':'false');
    b.setAttribute('aria-label',on?'Quitar de la comparativa':'Añadir a la comparativa');
  });
}
$('cmp-open').addEventListener('click',openCompare);
$('cmp-clear').addEventListener('click',()=>{CMP=[];CMPSAVE();renderCmpBar();applyFilters();});
cmpBg.addEventListener('click',e=>{if(e.target===cmpBg)closeOverlay(cmpBg);});
modalBg.addEventListener('click',e=>{if(e.target===modalBg)closeOverlay(modalBg);});
lightboxBg.addEventListener('click',e=>{if(e.target===lightboxBg)closeLightbox();});
document.addEventListener('click',e=>{
  const cl=e.target.closest('[data-close-lightbox]');
  if(cl){e.preventDefault();closeLightbox();return;}
  const z=e.target.closest('[data-zoom]');
  if(z&&!e.target.closest('#lightbox-bg')){e.preventDefault();openLightbox(z.getAttribute('data-full')||z.currentSrc||z.src,z.alt,z);return;}
  const b=e.target.closest('[data-close]');
  if(b)closeOverlay($(b.getAttribute('data-close')));
});
document.addEventListener('keydown',e=>{
  if((e.key==='Enter'||e.key===' ')&&document.activeElement&&document.activeElement.matches&&document.activeElement.matches('[data-zoom]')){
    e.preventDefault();const z=document.activeElement;
    openLightbox(z.getAttribute('data-full')||z.currentSrc||z.src,z.alt,z);return;
  }
  if(e.key==='Tab'){
    const open=[lightboxBg,modalBg,cmpBg].find(el=>el&&el.classList.contains('open'));
    if(!open)return;
    const f=[...open.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    return;
  }
  if(e.key!=='Escape')return;
  if(lightboxBg.classList.contains('open'))closeLightbox();
  else if(modalBg.classList.contains('open'))closeOverlay(modalBg);
  else if(cmpBg.classList.contains('open'))closeOverlay(cmpBg);
});
marcas.forEach(m=>{const o=document.createElement('option');o.value=m;o.textContent=m;fMarca.appendChild(o);});

stats.innerHTML=`<div class="stat"><b>${ENRICHED.length}</b><span>fichas de modelos</span></div>
<div class="stat"><b>${DGT_LIST.length}</b><span>modelos DGT</span></div>
<div class="stat"><b>${new Set(DGT_LIST.map(r=>r[0])).size}</b><span>marcas DGT</span></div>
<div class="stat"><b>25 km/h</b><span>límite legal VMP</span></div>`;
$('total-dgt').textContent=`(${DGT_LIST.length} modelos)`;

function cardHTML(e){
  const o=bestOffer(e),u=safeUrl(o.u);
  const ph=imgTag(e.img,`${e.marca} ${e.modelo}`,'',true);
  const inCmp=CMP.includes(e.id);
  const buy=u
    ?`<a class="btn-sm buy" target="_blank" rel="noopener" href="${esc(u)}">${o.p!=null?'🛒 Comprar':'🔎 Ver tienda'}</a>`
    :'<span class="btn-sm buy disabled" aria-disabled="true">Sin oferta</span>';
  return `<div class="card"><div class="photo"><span>🛴</span>${ph}<button type="button" class="cmp-toggle${inCmp?' on':''}" data-cmp="${esc(e.id)}" aria-pressed="${inCmp?'true':'false'}" aria-label="${inCmp?'Quitar de la comparativa':'Añadir a la comparativa'}" title="Añadir a la comparativa">${inCmp?'✓':'＋'}</button></div><div class="card-top"><a class="brand" href="${esc(brandHref(e.marca))}">${esc(e.marca)}</a>
<h3><a href="${esc(modelHref(e.id))}">${esc(e.modelo)}</a></h3><span class="cert">Cert. VMP ${esc(e.cert)}</span></div>
<div class="specs"><div class="spec">${priceB(e)}<span>Precio ${e.precioEst?'estimado':'aprox.'}</span></div>
<div class="spec"><b>${esc(fmt(e.autonomia,'km'))}</b><span>Autonomía</span></div>
<div class="spec"><b>${e.potMax!=null?esc(fmt(e.potMax,'W')):esc(fmt(e.potNom,'W'))}</b><span>${e.potMax!=null?`Potencia máx${e.potNom?' ('+esc(e.potNom)+' nom)':''}`:'Potencia nominal'}</span></div>
<div class="spec"><b>${esc(fmt(e.batWh,'Wh'))}</b><span>Batería${e.volt?' '+esc(e.volt)+'V':''}</span></div>
<div class="spec"><b>25 km/h</b><span>Vel. legal DGT</span></div>
<div class="spec"><b>${esc(fmt(e.velReal,'km/h'))}</b><span>Vel. real hardware</span></div></div>
<div class="price-row"><span class="store">🛒 ${esc(o.t||'')}</span></div>
<div class="card-actions">${buy}
<button type="button" class="btn-sm detail" data-id="${esc(e.id)}">Ficha</button></div></div>`;
}
function applyFilters(){
  let t=normKey(q.value),list=ENRICHED.filter(e=>{
    if(fFicha.checked&&bestOffer(e).p===null)return false;
    if(fMarca.value&&norm(e.marca)!==norm(fMarca.value))return false;
    if(t&&!normKey(e.marca+' '+e.modelo).includes(t))return false;
    if(R.precio.on){const bp=bestOffer(e).p;if(bp===null||bp<R.precio.lo||bp>R.precio.hi)return false;}
    if(R.aut.on&&(e.autonomia===null||e.autonomia===undefined||e.autonomia<R.aut.lo||e.autonomia>R.aut.hi))return false;
    if(R.vel.on&&(e.velReal===null||e.velReal===undefined||e.velReal<R.vel.lo||e.velReal>R.vel.hi))return false;
    if(FEAT.has('nutt')&&!(e.frenos&&/nutt/i.test(e.frenos)))return false;
    if(FEAT.has('zoom')&&!(e.frenos&&/zoom/i.test(e.frenos)))return false;
    if(FEAT.has('hidr')&&!(e.frenos&&/hidr/i.test(e.frenos)))return false;
    if(FEAT.has('r10')&&!(e.rueda!=null&&e.rueda>=10&&e.rueda<11))return false;
    if(FEAT.has('r11')&&!(e.rueda!=null&&e.rueda>=11&&e.rueda<12))return false;
    if(FEAT.has('ipx5')&&ipxLevel(e.ipx)<5)return false;
    if(FEAT.has('ipx6')&&ipxLevel(e.ipx)<6)return false;
    if(FEAT.has('doble')&&!hasDoubleSusp(e.susp))return false;
    if(fPot.value){const[a,b]=fPot.value.split('-').map(Number);if(e.potMax===null||e.potMax===undefined||e.potMax<a||e.potMax>=b)return false;}
    return true;});
  const num=(v,d)=> (v===null||v===undefined)?d:v;
  if(fOrden.value==='precio-asc')list.sort((a,b)=>num(bestOffer(a).p,1e12)-num(bestOffer(b).p,1e12));
  if(fOrden.value==='precio-desc')list.sort((a,b)=>num(bestOffer(b).p,-1)-num(bestOffer(a).p,-1));
  if(fOrden.value==='autonomia-desc')list.sort((a,b)=>num(b.autonomia,-1)-num(a.autonomia,-1));
  if(fOrden.value==='potencia-desc')list.sort((a,b)=>num(b.potMax,-1)-num(a.potMax,-1));
  if(fOrden.value==='velreal-desc')list.sort((a,b)=>num(b.velReal,-1)-num(a.velReal,-1));
  count.textContent=`Mostrando ${list.length} de ${ENRICHED.length} fichas${fFicha.checked?' con precio':''} · ${DGT_LIST.length} modelos en el listado oficial DGT`;
  grid.innerHTML=list.map(cardHTML).join('')||'<p>Sin resultados. Prueba con otra búsqueda.</p>';
}
[q,fMarca,fPot,fOrden,fFicha].forEach(el=>el.addEventListener('input',applyFilters));
$('chips').addEventListener('click',ev=>{
  const b=ev.target.closest('[data-feat]');if(!b)return;
  const f=b.getAttribute('data-feat');
  if(FEAT.has(f)){FEAT.delete(f);b.classList.remove('on');b.setAttribute('aria-pressed','false');}
  else{FEAT.add(f);b.classList.add('on');b.setAttribute('aria-pressed','true');}
  applyFilters();
});

grid.addEventListener('click',ev=>{
  const c=ev.target.closest('[data-cmp]');
  if(c){toggleCmp(c.getAttribute('data-cmp'));return;}
  const b=ev.target.closest('.detail');if(!b)return;
  const e=ENRICHED.find(x=>x.id===b.dataset.id);if(!e)return;
  const o=bestOffer(e),u=safeUrl(o.u);
  const mph=imgTag(e.img,`${e.marca} ${e.modelo}`,'modal-photo',true);
  modal.innerHTML=`<h2 id="modal-title">${esc(e.marca)} · ${esc(e.modelo)}</h2>
<p><span class="cert">Certificado VMP: ${esc(e.cert)}</span></p>${mph}
<div class="kvs">
<div class="kv"><b>${(()=>{const oo=bestOffer(e);return oo.p===null?'A consultar':esc((e.precioEst?'≈':'')+oo.p+' €');})()}</b><span>Mejor precio${e.precioEst?' estimado':''}</span></div>
<div class="kv"><b>25 km/h</b><span>Velocidad legal DGT</span></div>
<div class="kv"><b>${esc(fmt(e.velReal,'km/h'))}</b><span>Velocidad real hardware</span></div>
<div class="kv"><b>${e.potNom!=null&&e.potMax!=null?esc(e.potNom+' W / '+e.potMax+' W'):esc(fmt(e.potMax!=null?e.potMax:e.potNom,'W'))}</b><span>Potencia nominal / máx</span></div>
<div class="kv"><b>${esc([e.batWh!=null?e.batWh+' Wh':null,e.batAh!=null?e.batAh+' Ah':null,e.volt!=null?e.volt+' V':null].filter(Boolean).join(' · ')||'—')}</b><span>Batería</span></div>
<div class="kv"><b>${esc(fmt(e.autonomia,'km'))}</b><span>Autonomía máx</span></div>
<div class="kv"><b>${esc(fmt(e.cargaH,'h'))}</b><span>Tiempo de carga</span></div>
<div class="kv"><b>${esc(fmt(e.peso,'kg'))}${e.carga?' (máx '+esc(e.carga)+' kg)':''}</b><span>Peso / carga</span></div>
<div class="kv"><b>${e.rueda===null||e.rueda===undefined?'—':esc(e.rueda)+'"'}</b><span>Ruedas</span></div>
<div class="kv"><b>${esc(fmt(e.frenos))}</b><span>Frenos</span></div>
<div class="kv"><b>${esc(fmt(e.susp))}</b><span>Suspensión</span></div>
<div class="kv"><b>${esc(fmt(e.ipx))}</b><span>Protección</span></div>
<div class="kv"><b>${offerLinks(e)}</b><span>Dónde comprar · mejor precio primero</span></div></div>
<p class="small" style="color:#5b6b82">En España los VMP deben circular limitados a 25 km/h; la velocidad real indica la capacidad del hardware (modo sport / deslimitado, solo para uso privado donde la ley lo permita). Todos llevan luces, reflectantes, timbre y nº de bastidor.</p>
<div class="buybox">${u?`<a class="btn-sm buy" target="_blank" rel="noopener" href="${esc(u)}">${o.p!=null?'🛒 Ver ofertas':'🔎 Ver tienda'}</a>`:'<span class="btn-sm buy disabled" aria-disabled="true">Sin oferta</span>'}
<a class="btn-sm detail" href="${esc(modelHref(e.id))}">Ficha completa</a>
<button type="button" class="btn-sm detail" data-close="modal-bg">Cerrar</button></div>`;
  modal.setAttribute('aria-labelledby','modal-title');
  openOverlay(modalBg);
});

function renderDGT(f=''){
  const nf=normKey(f),rows=DGT_LIST.filter(r=>!nf||normKey(r[0]+' '+r[1]+' '+r[2]).includes(nf));
  dgtBody.innerHTML=rows.map(r=>{const id=rowModelId(r);return `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td><code>${esc(r[2])}</code></td><td>${id?`<a class="pill" href="${esc(modelHref(id))}">ficha</a>`:''}</td></tr>`;}).join('')||'<tr><td colspan="4">Sin resultados</td></tr>';
}
q2.addEventListener('input',()=>renderDGT(q2.value));
try{const u=new URLSearchParams(location.search);const qq=u.get('q');if(qq){q.value=qq;}}catch(e){}
applyFilters();renderDGT();renderCmpBar();
