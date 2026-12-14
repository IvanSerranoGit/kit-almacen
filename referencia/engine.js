// ===== Motor de la demo v2: Almacén Central + 4 unidades =====
const START=Date.UTC(2026,8,14),DAYS=90,HOY=DAYS-1;
const iso=i=>new Date(START+i*864e5).toISOString().slice(0,10);
const dow=i=>(1+i)%7;
const pad=(n,w)=>String(n).padStart(w,'0');
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// t: 'c' central, 'u' unidad · rq: días en que la unidad pide al central (0 = domingo)
const ALM=[
 {k:'CEN',n:'Almacén Central',c:'Central',t:'c',r:'Laura Méndez',p:'Jefa de almacén central',a:[]},
 {k:'NTE',n:'Unidad Norte',c:'Norte',t:'u',r:'Jorge Ramírez',p:'Almacenista',f:1.3,a:['URG','CEX','HOS','QX','LAB','CUR'],rq:[1,3,5]},
 {k:'SUR',n:'Unidad Sur',c:'Sur',t:'u',r:'Ana Torres',p:'Almacenista',f:1,a:['URG','CEX','HOS','LAB','CUR'],rq:[2,5]},
 {k:'ORI',n:'Unidad Oriente',c:'Oriente',t:'u',r:'Miguel Ortiz',p:'Almacenista',f:.8,a:['URG','CEX','LAB','CUR'],rq:[1,4]},
 {k:'PTE',n:'Unidad Poniente',c:'Poniente',t:'u',r:'Sofía Navarro',p:'Almacenista',f:.6,a:['CEX','LAB','CUR'],rq:[3,6]}];
const UNI=ALM.filter(a=>a.t==='u');
const AREAS=[
 {k:'URG',n:'Urgencias',d:[.8,1,1,1,1,1,.8],v:[1,3,5]},
 {k:'CEX',n:'Consulta externa',d:[0,1,1,1,1,1,.5],v:[2,5]},
 {k:'HOS',n:'Hospitalización',d:[1,1,1,1,1,1,1],v:[1,3,5]},
 {k:'QX',n:'Quirófano',d:[0,1,1,1,1,1,.3],v:[1,4]},
 {k:'LAB',n:'Laboratorio',d:[0,1,1,1,1,1,.6],v:[2,5]},
 {k:'CUR',n:'Curaciones',d:[0,1,1,1,1,1,.6],v:[2,5]}];
const PROV=[
 {k:'P01',n:'Distribuidora Orión',lt:6},
 {k:'P02',n:'Suministros Tláloc',lt:8},
 {k:'P03',n:'Insumos Clínicos Andrómeda',lt:10},
 {k:'P04',n:'Grupo Cuauhtli Laboratorio',lt:12}];
const CATS={
 CUR:{n:'Curación',p:'P01',w:{URG:.3,CEX:.1,HOS:.2,QX:.1,CUR:.3}},
 EPP:{n:'Protección personal',p:'P02',w:{URG:.25,CEX:.15,HOS:.2,QX:.2,LAB:.1,CUR:.1}},
 INY:{n:'Aplicación e infusión',p:'P03',w:{URG:.35,CEX:.1,HOS:.35,QX:.1,CUR:.1}},
 SOL:{n:'Soluciones',p:'P03',w:{URG:.4,HOS:.45,QX:.15}},
 DES:{n:'Antisepsia y limpieza',p:'P02',w:{URG:.2,CEX:.15,HOS:.2,QX:.15,LAB:.15,CUR:.15}},
 LAB:{n:'Laboratorio y diagnóstico',p:'P04',w:{LAB:.85,URG:.1,CEX:.05}},
 QUI:{n:'Quirúrgico',p:'P01',w:{QX:.6,URG:.3,CUR:.1}}};
const GLU={URG:.3,HOS:.3,CEX:.3,LAB:.1},RESP={URG:.6,CEX:.4};
const ITEMS=[
 ['CUR-001','Gasa estéril 10 × 10 cm (sobre con 2)','sobre',100,2.8,36,18],
 ['CUR-002','Venda elástica 10 cm','pieza',12,14.5,60,2.5],
 ['CUR-003','Cinta microporosa 2.5 cm','rollo',12,18.9,36,2],
 ['CUR-004','Apósito transparente 6 × 7 cm','pieza',50,9.6,36,5],
 ['CUR-005','Algodón plisado 300 g','paquete',10,62,60,.6],
 ['EPP-001','Guante de nitrilo talla M (caja con 100)','caja',10,185,36,1.6],
 ['EPP-002','Guante de nitrilo talla G (caja con 100)','caja',10,185,36,1],
 ['EPP-003','Cubrebocas tricapa (caja con 50)','caja',20,45,36,1.2,1],
 ['EPP-004','Respirador N95','pieza',20,28,36,3,1],
 ['EPP-005','Bata desechable','pieza',50,22,60,6],
 ['EPP-006','Gorro desechable (paquete con 100)','paquete',10,75,60,.4],
 ['INY-001','Jeringa 5 ml con aguja 21G','pieza',100,3.2,60,30],
 ['INY-002','Jeringa 10 ml con aguja 21G','pieza',100,4.1,60,14],
 ['INY-003','Jeringa para insulina 1 ml','pieza',100,2.9,60,10],
 ['INY-004','Catéter intravenoso 22G','pieza',50,16.8,48,6],
 ['INY-005','Equipo de venoclisis','pieza',50,19.5,48,6],
 ['INY-006','Llave de tres vías','pieza',50,11.2,48,3],
 ['SOL-001','Solución salina 0.9 % 1000 ml','bolsa',12,38,24,8],
 ['SOL-002','Solución Hartmann 1000 ml','bolsa',12,41,24,4],
 ['SOL-003','Solución glucosada 5 % 500 ml','bolsa',24,29.5,24,3],
 ['SOL-004','Agua inyectable 10 ml','ampolleta',100,3.5,36,12],
 ['DES-001','Alcohol etílico 70 % 1 l','frasco',12,54,24,1.2],
 ['DES-002','Gel antibacterial 1 l','frasco',12,69,24,1.5],
 ['DES-003','Clorhexidina 2 % 500 ml','frasco',12,96,18,.5],
 ['DES-004','Yodopovidona 10 % 120 ml','frasco',24,38,18,.7],
 ['DES-005','Toallitas desinfectantes (bote con 100)','bote',12,115,24,.8],
 ['LAB-001','Tubo tapa roja 6 ml (caja con 100)','caja',10,320,18,.35],
 ['LAB-002','Tubo tapa lila EDTA 4 ml (caja con 100)','caja',10,340,18,.3],
 ['LAB-003','Tira reactiva de glucosa (frasco con 50)','frasco',10,210,12,.6,0,GLU],
 ['LAB-004','Lanceta estéril (caja con 100)','caja',10,98,36,.4,0,GLU],
 ['LAB-005','Prueba rápida de antígeno respiratorio','pieza',25,95,12,3,1,RESP],
 ['QUI-001','Sutura nylon 3-0','sobre',12,32,60,2],
 ['QUI-002','Sutura absorbible 2-0','sobre',12,58,48,1.2],
 ['QUI-003','Hoja de bisturí #15','pieza',100,4.8,60,3],
 ['QUI-004','Campo quirúrgico estéril','pieza',50,26,60,2.5],
 ['QUI-005','Sonda Foley 16 Fr','pieza',10,34,48,.6]
].map(([sku,n,u,e,c,v,r,s,w])=>{const cat=sku.slice(0,3);return{sku,n,u,e,c,v,r,s:!!s,cat,p:CATS[cat].p,w:w||CATS[cat].w}});
const IT=Object.fromEntries(ITEMS.map(i=>[i.sku,i]));
const AL=Object.fromEntries(ALM.map(s=>[s.k,s]));
const AR=Object.fromEntries(AREAS.map(a=>[a.k,a]));
const PV=Object.fromEntries(PROV.map(p=>[p.k,p]));
const avgD=a=>AR[a].d.reduce((x,y)=>x+y,0)/7;
const expU=(u,it)=>u.t==='u'?it.r*u.f*u.a.reduce((t,a)=>t+(it.w[a]||0)*avgD(a),0):0;
const COMPRAS='Rosa Gálvez';
const SAFE=typeof SAFE_DAYS!=='undefined'?SAFE_DAYS:17; // 7 de revisión semanal + 10 de seguridad

function build(ops){
 const R=rng(typeof SEED!=='undefined'?SEED:7),rnd=(a,b)=>a+(b-a)*R(),ri=(a,b)=>Math.floor(rnd(a,b+1)),hm=(a,b)=>Math.round(a*60+(b-a)*60*R());
 const S={movs:[],lots:new Map(),ocs:[],reqs:[],envs:[],conts:[],falt:[],dm:new Map(),n:{VS:{},RQ:{},CF:{},RE:{},EN:0,RC:0,AJ:0,OC:0,II:0},bad:[]};
 let id=0;
 const K=(a,s)=>a+'|'+s;
 const L=(a,s)=>{let x=S.lots.get(K(a,s));if(!x){x=[];S.lots.set(K(a,s),x)}return x};
 const tot=(a,s)=>L(a,s).reduce((t,l)=>t+l.q,0);
 const usable=(a,s,d)=>L(a,s).reduce((t,l)=>t+(l.cad>=d?l.q:0),0);
 const push=m=>{m.id=++id;if(m.so==null)m.so=tot(m.alm,m.sku);S.movs.push(m);return m};
 const put=(a,s,lote,cad,q,c)=>{const ls=L(a,s),l=ls.find(x=>x.lote===lote);if(l)l.q+=q;else{ls.push({lote,cad,q,c});ls.sort((x,y)=>x.cad-y.cad)}};
 const take=(a,s,q,d)=>{const ls=L(a,s),out=[];for(const l of ls){if(q<=0)break;if(l.cad<d||l.q<=0)continue;const t=Math.min(l.q,q);l.q-=t;q-=t;out.push({lote:l.lote,cad:l.cad,q:t,c:l.c})}S.lots.set(K(a,s),ls.filter(l=>l.q>0));return out};
 const dmAdd=(a,s,d,q)=>{let x=S.dm.get(K(a,s));if(!x){x=new Float64Array(DAYS);S.dm.set(K(a,s),x)}x[Math.min(d,HOY)]+=q};
 const cU=(a,s,d)=>{const x=S.dm.get(K(a,s));let t=0,n=0;for(let i=Math.max(0,d-28);i<d;i++){t+=x?x[i]:0;n++}return(t+expU(AL[a],IT[s])*(28-n))/28};
 const cNet=(s,d)=>UNI.reduce((t,u)=>t+cU(u.k,s,d),0);
 const ocTr=s=>S.ocs.reduce((t,o)=>t+(o.st==='T'?o.lines.filter(l=>l.sku===s).reduce((u,l)=>u+l.q,0):0),0);
 const envTr=(s,dst)=>S.envs.reduce((t,e)=>t+(e.st==='T'&&(!dst||e.dst===dst)?e.lines.filter(l=>l.sku===s).reduce((u,l)=>u+l.q,0):0),0);
 const reqP=(s,a)=>S.reqs.reduce((t,r)=>t+(r.st==='P'&&r.alm===a?r.lines.filter(l=>l.sku===s).reduce((u,l)=>u+l.q,0):0),0);
 const lote=d=>'L'+iso(d).slice(2,7).replace('-','')+'-'+pad(ri(1000,9999),4);
 const fol=(p,a,w)=>{S.n[p][a]=(S.n[p][a]||0)+1;return p+'-'+a+'-'+pad(S.n[p][a],w)};

 // --- operaciones ---
 function vale(d,h,a,area,lines,usr,nota,u){
  const folio=fol('VS',a,5);
  for(const {sku,q} of lines){let so=tot(a,sku);const parts=take(a,sku,q,d),got=parts.reduce((t,p)=>t+p.q,0);
   for(const p of parts){so-=p.q;push({d,h,folio,t:'SAL',con:'Entrega a área',sku,alm:a,area,q:p.q,lote:p.lote,cad:p.cad,c:p.c,usr,nota,so,u})}
   dmAdd(a,sku,d,q);if(got<q)S.falt.push({d,alm:a,area,sku,q:q-got})}
 }
 function req(d,h,a,lines,usr,nota,u){const r={folio:fol('RQ',a,4),alm:a,d,h,usr,nota,lines:lines.map(l=>({sku:l.sku,q:l.q,s:0})),st:'P',u};S.reqs.push(r);return r}
 function surtir(d,h,r,lines,usr,u){
  const e={folio:'EN-'+pad(++S.n.EN,5),req:r.folio,dst:r.alm,d,h,usr,lines:[],st:'T',ar:d+1,u};
  for(const l of lines){if(!(l.q>0))continue;let so=tot('CEN',l.sku);const parts=take('CEN',l.sku,l.q,d),got=parts.reduce((t,p)=>t+p.q,0);if(!got)continue;
   for(const p of parts){so-=p.q;push({d,h,folio:e.folio,t:'ENV',con:'Envío a unidad',sku:l.sku,alm:'CEN',dst:r.alm,q:p.q,lote:p.lote,cad:p.cad,c:p.c,ref:r.folio,usr,so,u})}
   e.lines.push({sku:l.sku,q:got,lots:parts});const rl=r.lines.find(x=>x.sku===l.sku);if(rl)rl.s+=got}
  r.st=r.lines.every(x=>x.s>=x.q)?'S':'X';r.env=e.folio;r.sd=d;r.sh=h;r.susr=usr;
  if(e.lines.length)S.envs.push(e);else{r.st='X'}
  return e;
 }
 function recibirEnv(d,h,e,recv,usr,u){
  e.st='R';e.rd=d;e.rh=h;e.rusr=usr;const folio=fol('RE',e.dst,5);e.rf=folio;
  for(const l of e.lines){const x=recv&&recv.find(y=>y.sku===l.sku);const q=Math.max(0,Math.min(l.q,x?x.q:l.q));l.r=q;let rem=q;
   for(const p of l.lots){const t=Math.min(p.q,rem);if(t<=0)break;rem-=t;put(e.dst,l.sku,p.lote,p.cad,t,p.c);push({d,h,folio,t:'RCU',con:'Recepción de envío',sku:l.sku,alm:e.dst,q:t,lote:p.lote,cad:p.cad,c:p.c,ref:e.folio,usr,u})}
   if(q<l.q){const p=l.lots[l.lots.length-1];push({d,h,folio,t:'DIF',con:'Diferencia en recepción',sku:l.sku,alm:e.dst,q:l.q-q,lote:p.lote,cad:p.cad,c:p.c,ref:e.folio,usr,u})}}
 }
 function ent(d,h,lines,prov,oc,usr,u){const folio='RC-'+pad(++S.n.RC,5);
  for(const l of lines){put('CEN',l.sku,l.lote,l.cad,l.q,l.c);push({d,h,folio,t:'ENT',con:'Recepción de compra',sku:l.sku,alm:'CEN',q:l.q,lote:l.lote,cad:l.cad,c:l.c,prov,oc,usr,u})}}
 function aj(d,h,a,lines,con,usr,nota,u,folio){folio=folio||'AJ-'+pad(++S.n.AJ,5);
  for(const l of lines){
   if(l.q>0){const ls=L(a,l.sku),last=ls[ls.length-1];const lo=last?last.lote:lote(d),cad=last?last.cad:d+IT[l.sku].v*25,c=last?last.c:IT[l.sku].c;put(a,l.sku,lo,cad,l.q,c);push({d,h,folio,t:'AJE',con,sku:l.sku,alm:a,q:l.q,lote:lo,cad,c,usr,nota,u})}
   else if(l.lote){const ls=L(a,l.sku),x=ls.find(y=>y.lote===l.lote);if(!x)continue;const q=Math.min(x.q,-l.q);x.q-=q;S.lots.set(K(a,l.sku),ls.filter(y=>y.q>0));push({d,h,folio,t:'AJS',con,sku:l.sku,alm:a,q,lote:x.lote,cad:x.cad,c:x.c,usr,nota,u})}
   else{let so=tot(a,l.sku);for(const p of take(a,l.sku,-l.q,-1e9)){so-=p.q;push({d,h,folio,t:'AJS',con,sku:l.sku,alm:a,q:p.q,lote:p.lote,cad:p.cad,c:p.c,usr,nota,so,u})}}
  }
 }
 function conteo(d,h,a,lines,usr,u){
  const folio=fol('CF',a,4),adj=[];let val=0;
  for(const l of lines){const t=tot(a,l.sku),df=l.q-t;if(df){adj.push({sku:l.sku,q:df});val+=Math.abs(df)*IT[l.sku].c}}
  if(adj.length)aj(d,h,a,adj,'Conteo físico',usr,'',u,folio);
  S.conts.push({folio,alm:a,d,h,usr,n:lines.length,dif:adj.length,val,u});
 }
 function oc(d,h,prov,lines,usr,u){const o={folio:'OC-2026-'+pad(++S.n.OC,4),d,h,prov,eta:d+PV[prov].lt,lines:lines.map(l=>({sku:l.sku,q:l.q,c:l.c??IT[l.sku].c})),st:'T',usr,u};S.ocs.push(o);return o}
 function recOC(d,h,o,lots,usr,u){o.st='R';o.rd=d;ent(d,h,o.lines.map((l,i)=>({sku:l.sku,q:l.q,c:l.c,lote:lots[i].lote,cad:lots[i].cad})),o.prov,o.folio,usr,u)}

 // --- inventario inicial (lunes 14 sep 2026) ---
 for(const a of ALM){const folio='II-'+pad(++S.n.II,4);
  for(const it of ITEMS){const net=UNI.reduce((t,u)=>t+expU(u,it),0);
   const q=a.t==='c'?Math.round(net*rnd(24,34)):Math.round(expU(a,it)*rnd(9,16));if(q<=0)continue;
   const old=Math.round(q*.35),nw=q-old,cadO=it.v<=18?ri(40,150):ri(150,520),cadN=Math.max(cadO+60,Math.round(it.v*30*rnd(.55,.85)));
   for(const [qq,cad,back] of [[old,cadO,ri(150,300)],[nw,cadN,ri(20,90)]]){if(qq<=0)continue;
    const lo='L'+iso(-back).slice(2,7).replace('-','')+'-'+pad(ri(1000,9999),4),c=+(it.c*rnd(.96,1.03)).toFixed(2);
    put(a.k,it.sku,lo,cad,qq,c);push({d:0,h:420,folio,t:'INI',con:'Inventario inicial',sku:it.sku,alm:a.k,q:qq,lote:lo,cad,c,usr:a.r})}}}
 // lotes con sobreinventario: compras locales de más que terminan por caducar
 for(const [a,sku,q,cad] of [['PTE','DES-003',14,86],['SUR','LAB-002',30,107],['ORI','LAB-003',16,112],['CEN','DES-004',60,131]]){
  const lo='L'+iso(-ri(200,320)).slice(2,7).replace('-','')+'-'+pad(ri(1000,9999),4),c=IT[sku].c;put(a,sku,lo,cad,q,c);
  push({d:0,h:420,folio:'II-'+pad(ALM.findIndex(s=>s.k===a)+1,4),t:'INI',con:'Inventario inicial',sku,alm:a,q,lote:lo,cad,c,usr:AL[a].r})}

 // --- simulación día por día ---
 const acc=new Map();
 for(const u of UNI)for(const a of u.a)for(const it of ITEMS)if(it.w[a])acc.set(u.k+'|'+a+'|'+it.sku,it.r*u.f*it.w[a]*avgD(a)*rnd(0,2.5));
 for(let d=0;d<=HOY;d++){
  const w=dow(d);
  for(const o of S.ocs)if(o.st==='T'&&o.ar===d)recOC(d,hm(10,13),o,o.lines.map(l=>({lote:lote(d),cad:IT[l.sku].v<=24&&d>=55&&R()<.45?d+ri(55,100):d+Math.round(IT[l.sku].v*30*rnd(.75,.95))})),AL.CEN.r);
  for(const e of S.envs)if(e.st==='T'&&e.ar===d)recibirEnv(d,hm(8,10),e,e.lines.map(l=>({sku:l.sku,q:l.q>3&&R()<.025?l.q-ri(1,2):l.q})),AL[e.dst].r);
  if(w===1){
   for(const a of ALM)for(const it of ITEMS){const ex=L(a.k,it.sku).filter(l=>l.cad<d);if(ex.length)aj(d,hm(8,9),a.k,ex.map(l=>({sku:it.sku,q:-l.q,lote:l.lote})),'Baja por caducidad',a.r)}
   const by={};
   for(const it of ITEMS){const c=cNet(it.sku,d),pos=ALM.reduce((t,a)=>t+usable(a.k,it.sku,d),0)+envTr(it.sku)+ocTr(it.sku),lt=PV[it.p].lt;
    const PR=Math.ceil(c*(lt+SAFE)),MX=PR+Math.ceil(c*21);
    if(c>0&&pos<=PR)(by[it.p]=by[it.p]||[]).push({sku:it.sku,q:Math.ceil((MX-pos)/it.e)*it.e,c:+(it.c*rnd(.97,1.04)).toFixed(2)})}
   const h=hm(11,13);for(const p in by){const o=oc(d,h,p,by[p],COMPRAS);o.ar=o.eta+ri(-1,2);if(p==='P03'&&d>=49&&d<56)o.ar+=7}
  }
  // el central surte las requisiciones de días anteriores (lunes a sábado)
  if(w!==0)for(const r of S.reqs)if(r.st==='P'&&r.d<d)surtir(d,hm(9,12),r,r.lines.map(l=>({sku:l.sku,q:l.q})),AL.CEN.r);
  // consumo de las áreas
  for(const u of UNI)for(const a of u.a){const f=AR[a].d[w];if(!f)continue;
   for(const it of ITEMS){const wa=it.w[a];if(!wa)continue;const se=it.s?1+.9*Math.max(0,(d-45)/44):1;const k=u.k+'|'+a+'|'+it.sku;acc.set(k,(acc.get(k)||0)+it.r*u.f*wa*f*se*rnd(.55,1.45))}}
  // vales de entrega a las áreas
  for(const u of UNI)for(const a of u.a){if(!AR[a].v.includes(w))continue;const lines=[];
   for(const it of ITEMS){const k=u.k+'|'+a+'|'+it.sku,x=acc.get(k)||0;if(x>=1){const q=Math.floor(x);acc.set(k,x-q);lines.push({sku:it.sku,q})}}
   if(lines.length)vale(d,hm(8,18),u.k,a,lines,u.r)}
  // requisiciones de las unidades al central
  for(const u of UNI){if(!u.rq.includes(w))continue;const lines=[];
   for(const it of ITEMS){const c=cU(u.k,it.sku,d+1);if(c<=0)continue;const pos=usable(u.k,it.sku,d)+envTr(it.sku,u.k)+reqP(it.sku,u.k),PR=Math.ceil(c*4),MX=Math.ceil(c*12);
    if(pos<=PR&&MX-pos>=1)lines.push({sku:it.sku,q:MX-pos})}
   if(lines.length)req(d,hm(15,18),u.k,lines,u.r)}
  // conteo físico a fin de mes
  if(iso(d+1).slice(8)==='01')for(const a of ALM){const lines=[];
   for(let j=0;j<5;j++){const it=ITEMS[ri(0,ITEMS.length-1)];const t=tot(a.k,it.sku);if(t<4||lines.some(l=>l.sku===it.sku))continue;lines.push({sku:it.sku,q:t+(j<3?[-3,-2,-1,-1,-1,1,2][ri(0,6)]:0)})}
   if(lines.length)conteo(d,hm(18,20),a.k,lines,a.r)}
 }
 const simN=S.movs.length;

 // --- operaciones capturadas en la demo ---
 for(const op of ops||[]){
  try{
   const d=HOY,h=op.h??600,u=true;
   if(op.o==='REQ'){if(!op.lines.length)throw 0;req(d,h,op.alm,op.lines,op.usr,op.nota,u)}
   else if(op.o==='SURT'){const r=S.reqs.find(x=>x.folio===op.req&&x.st==='P');if(!r)throw 0;for(const l of op.lines)if(l.q>usable('CEN',l.sku,d))throw 0;surtir(d,h,r,op.lines,op.usr,u)}
   else if(op.o==='RCU'){const e=S.envs.find(x=>x.folio===op.env&&x.st==='T');if(!e)throw 0;recibirEnv(d,h,e,op.lines,op.usr,u)}
   else if(op.o==='SAL'){for(const l of op.lines)if(usable(op.alm,l.sku,d)<l.q)throw 0;vale(d,h,op.alm,op.area,op.lines,op.usr,op.nota,u)}
   else if(op.o==='CONTEO')conteo(d,h,op.alm,op.lines,op.usr,u);
   else if(op.o==='BAJA'){if(!L(op.alm,op.sku).some(l=>l.lote===op.lote))throw 0;aj(d,h,op.alm,[{sku:op.sku,q:-1e9,lote:op.lote}],'Baja por caducidad',op.usr,'',u)}
   else if(op.o==='OC')oc(d,h,op.prov,op.lines,op.usr,u);
   else if(op.o==='REC'){const o=S.ocs.find(x=>x.folio===op.oc&&x.st==='T');if(!o)throw 0;recOC(d,h,o,op.lots,op.usr,u)}
  }catch(e){S.bad.push(op)}
 }
 Object.assign(S,{simN,tot,usable,cU,cNet,ocTr,envTr,reqP,L});
 return S;
}

// --- cálculos al día de trabajo ---
function calc(S){
 const d=HOY+1,C={st:{},sug:[],prox:[],lots:[],pide:{},kpi:{}};
 for(const it of ITEMS){
  const c=S.cNet(it.sku,d),pos=ALM.reduce((t,a)=>t+S.usable(a.k,it.sku,HOY),0)+S.envTr(it.sku),tr=S.ocTr(it.sku),lt=PV[it.p].lt;
  const PR=Math.ceil(c*(lt+SAFE)),MX=PR+Math.ceil(c*21),p=pos+tr,row={sku:it.sku,c,pos,tr,PR,MX,lt,p:it.p};
  if(c>0&&p<=PR){row.q=Math.ceil((MX-p)/it.e)*it.e;row.imp=row.q*it.c;row.dias=pos/c;C.sug.push(row)}
  else if(c>0){const dd=Math.floor((p-PR)/c);if(dd<=14){row.en=dd;C.prox.push(row)}}
  C[it.sku]=row;
 }
 const sug=new Set(C.sug.map(r=>r.sku));
 for(const a of ALM)for(const it of ITEMS){
  const k=a.k,st=S.tot(k,it.sku),us=S.usable(k,it.sku,HOY),val=S.L(k,it.sku).reduce((t,l)=>t+l.q*l.c,0);
  let r;
  if(a.t==='c'){const c=C[it.sku].c;r={alm:k,sku:it.sku,st,us,c,cov:c>0?us/c:Infinity,PR:C[it.sku].PR,MX:C[it.sku].MX,pend:C[it.sku].tr,val};
   r.e=us<=0?'ago':sug.has(it.sku)?'com':r.cov>60?'exc':'ok'}
  else{const c=S.cU(k,it.sku,d),pend=S.envTr(it.sku,k)+S.reqP(it.sku,k),PR=Math.ceil(c*4),MX=Math.ceil(c*12);
   r={alm:k,sku:it.sku,st,us,c,cov:c>0?us/c:Infinity,PR,MX,pend,val};
   r.e=c<=0&&st<=0?'na':us<=0?'ago':us<=PR?(us+pend>PR?'cam':'ped'):c>0&&r.cov>30?'exc':'ok';
   if(c>0&&us+pend<=PR&&MX-us-pend>=1)(C.pide[k]=C.pide[k]||[]).push({sku:it.sku,us,pend,c,PR,MX,q:MX-us-pend})}
  C.st[k+'|'+it.sku]=r;
  for(const l of S.L(k,it.sku))if(l.q>0)C.lots.push({alm:k,sku:it.sku,lote:l.lote,cad:l.cad,dias:l.cad-HOY,q:l.q,val:l.q*l.c});
 }
 C.sug.sort((a,b)=>a.dias-b.dias);C.prox.sort((a,b)=>a.en-b.en);C.lots.sort((a,b)=>a.cad-b.cad);
 const sal=S.movs.filter(m=>m.t==='SAL');
 C.sumW=(a,b,f)=>sal.reduce((t,m)=>t+(m.d>=a&&m.d<=b&&(!f||f(m))?m.q*m.c:0),0);
 C.kpi.val=[...S.lots.values()].reduce((t,ls)=>t+ls.reduce((u,l)=>u+l.q*l.c,0),0);
 C.kpi.sug=C.sug.reduce((t,r)=>t+r.imp,0);
 const r30=S.reqs.filter(r=>r.d>=HOY-29&&r.st!=='P');let sol=0,sur=0;for(const r of r30)for(const l of r.lines){sol+=l.q;sur+=Math.min(l.s,l.q)}
 C.kpi.serv=sol?sur/sol:1;
 return C;
}
if(typeof module!=='undefined'&&module.exports)module.exports={build,calc,ITEMS,ALM,UNI,AREAS,PROV,IT,AL,AR,PV,CATS,HOY,DAYS,iso,dow};
