const $=id=>document.getElementById(id), K='registro';
let db={st:{},rec:{}};
try{db=JSON.parse(localStorage.getItem(K))||db}catch(e){}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(db))}catch(e){alert('Impossibile salvare sul dispositivo')}};
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10), oggi=()=>iso(new Date());
const ora=()=>new Date().toTimeString().slice(0,5);
let last=oggi();$('date').value=last;
const old=iso(new Date(Date.now()-30*864e5));for(const d in db.rec)if(d<old)delete db.rec[d];save();

function oraScol(g,h){const ven=new Date(g+'T12:00').getDay()===5;
  const f=ven?['08:00','08:50','09:50','10:50','11:50','12:40','13:40','14:30']:['08:00','09:00','10:00','11:00','12:00','13:00','14:00'];
  const i=f.findIndex((x,n)=>h>=x&&h<f[n+1]);return i<0?'':(i+1)+'ª ora'}
const stato=r=>!r?[]:[r.t==='A'?'Assente':r.t==='R'?'Ingresso in ritardo alle '+r.ora:'',r.u?'Uscita anticipata '+r.u+' '+oraScol($('date').value,r.u):'',r.up?'Uscita in ritardo '+r.up:''].filter(Boolean);
const classi=()=>[...new Set(Object.values(db.st).map(s=>s.c))];
const alunni=()=>Object.entries(db.st).filter(([,s])=>s.c===$('sel').value).sort((a,b)=>a[1].n-b[1].n);
let open=null;
function draw(){
  const c=$('sel').value||classi()[0]||'';
  $('sel').replaceChildren(...classi().map(x=>new Option(x,x)));$('sel').value=c;
  $('cl').textContent=c?'Classe '+c:'Registro di classe';
  const g=$('date').value;
  $('day').textContent=new Date(g+'T12:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const R=db.rec[g]||{},L=alunni(),n=t=>L.filter(([id])=>R[id]?.t===t).length;
  $('sum').textContent=L.length?`${n('A')} assenti, ${n('R')} ritardi, ${L.filter(([id])=>R[id]?.u).length} uscite anticipate, ${L.filter(([id])=>R[id]?.up).length} uscite in ritardo`:'Per iniziare importa il PDF del foglio di classe.';
  $('list').replaceChildren(...L.map(([id,s])=>{
    const li=document.createElement('li'),r=R[id];li.className=r?.u||r?.up?'U':r?.t||'';
    li.textContent=s.n+'. '+s.nome;const m=document.createElement('small');m.textContent=stato(r).join(' · ')||'Nessuna segnalazione';li.append(m);
    li.onclick=e=>{if(e.target.closest('input,button'))return;open=open===id?null:id;draw()};
    if(open===id){const t=document.createElement('input');t.type='time';t.value=ora();li.append(t);
      const esce=x=>{if(x.t==='A')delete x.t};
      for(const [txt,fn] of [['Ingresso in ritardo',x=>{x.t='R';x.ora=t.value}],['Uscita anticipata',x=>{esce(x);delete x.up;x.u=t.value}],['Uscita in ritardo',x=>{esce(x);delete x.u;x.up=t.value}],['Assente',x=>{x.t='A';delete x.ora;delete x.u;delete x.up}],['Annulla segnalazioni',null]]){
        const b=document.createElement('button');b.textContent=txt;
        b.onclick=()=>{if(!t.value)return;const D=db.rec[g]??={};if(fn)fn(D[id]??={});else delete D[id];open=null;save();draw()};li.append(b)}}
    return li}));
}
$('sel').onchange=$('date').onchange=draw;
setInterval(()=>{const t=oggi();if(t!==last){if($('date').value===last)$('date').value=t;last=t;draw()}},15000);

pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
ZXingWASM.prepareZXingModule({overrides:{locateFile:p=>p.endsWith('.wasm')?'zxing_reader.wasm':p}});
const read=img=>ZXingWASM.readBarcodes(img,{formats:['Code128'],tryHarder:true,maxNumberOfSymbols:80});
function aggiungi(found){
  const classes=new Set(Object.values(found).map(s=>s.c)),key=s=>s.c+'|'+s.nome.toUpperCase();
  const nuovi=Object.fromEntries(Object.entries(found).map(([id,s])=>[key(s),id]));
  for(const [id,s] of Object.entries(db.st))if(classes.has(s.c)){
    const to=nuovi[key(s)];if(to&&to!==id)for(const D of Object.values(db.rec))if(D[id]){D[to]=D[id];delete D[id]}
    delete db.st[id]}
  Object.assign(db.st,found);save();draw();$('sel').value=[...classes][0];draw();
  return `${Object.keys(found).length} alunni (${[...classes].join(', ')})`;
}
async function daPdf(f){
  const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise,found={},dubbi=[];let cl='';
  for(let i=1;i<=doc.numPages;i++){
    const pg=await doc.getPage(i),vp=pg.getViewport({scale:3}),items=(await pg.getTextContent()).items.filter(it=>it.str.trim());
    const c=items.map(it=>it.str).join(' ').match(/Classe\s*:\s*(\S+)/);if(c)cl=c[1];
    const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;
    const x=cv.getContext('2d',{willReadFrequently:true});await pg.render({canvasContext:x,viewport:vp}).promise;
    // si parte dai codici: a ciascuno si assegna il testo alla sua sinistra, sulla stessa riga
    const codes=(await read(x.getImageData(0,0,cv.width,cv.height))).filter(c=>c.text[0]==='A').map(c=>{const p=c.position,q=[p.topLeft,p.topRight,p.bottomLeft,p.bottomRight];
      return{id:c.text.slice(1),x:p.topLeft.x,w:p.topRight.x-p.topLeft.x,y:q.reduce((s,a)=>s+a.y,0)/4,t:[]}}).sort((a,b)=>a.y-b.y);
    const persi=[];
    for(const it of items){const [px,base]=vp.convertToViewportPoint(it.transform[4],it.transform[5]),py=base-it.height;
      let best;for(const k of codes)if(!best||Math.abs(k.y-py)<Math.abs(best.y-py))best=k;
      if(best&&px<best.x-best.w*.3&&Math.abs(best.y-py)<best.w*.13)best.t.push({px,py,s:it.str});
      else if(best&&px<best.x-best.w*.3&&py>codes[0].y&&/^\s*\d{1,2}(\s+\D|\s*$)/.test(it.str))persi.push(parseInt(it.str))}
    codes.forEach((k,j)=>{k.t.sort((a,b)=>Math.abs(a.py-b.py)<8?a.px-b.px:a.py-b.py);
      // il numero progressivo è il testo più a sinistra che inizia con una cifra
      const num=k.t.filter(t=>/^\s*\d{1,3}(?![\d\/.-]\d)/.test(t.s)).sort((a,b)=>a.px-b.px)[0];
      const n=num?parseInt(num.s):Object.keys(found).length+1;
      const s=k.t.map(t=>t===num?t.s.replace(/^\s*\d{1,3}\.?/,''):t.s).join(' ').replace(/\s+/g,' ').trim();
      const nome=s.replace(/\(?\s*\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\s*\)?/g,'').replace(/[()]/g,'').trim();
      if(!nome)dubbi.push(n);
      found[k.id]={n,nome:nome||'Alunno '+n+' (nome non letto)',c:cl}});
    dubbi.push(...persi);
  }
  if(!cl||!Object.keys(found).length)throw Error('foglio non riconosciuto');
  return aggiungi(found)+(dubbi.length?`. Controlla sul foglio i numeri: ${dubbi.join(', ')}`:'');
}
async function daCsv(f){
  const buf=await f.arrayBuffer();let t;
  try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){t=new TextDecoder('windows-1252').decode(buf)}
  const found={};
  for(const line of t.replace(/^\ufeff/,'').split(/\r?\n/)){
    const [c,n,nome]=line.split(/[;,\t]/).map(x=>(x||'').trim().replace(/^"|"$/g,''));
    if(c&&nome&&/^\d+$/.test(n))found[`m:${c}:${n}`]={n:+n,nome,c}}
  if(!Object.keys(found).length)throw Error('servono le colonne Classe;Numero;Alunno');
  const conCodici=Object.entries(db.st).find(([id,s])=>!id.startsWith('m:')&&Object.values(found).some(x=>x.c===s.c));
  if(conCodici)throw Error(`la classe ${conCodici[1].c} è già importata dal PDF con i codici a barre`);
  return aggiungi(found);
}
$('pdf').onchange=async e=>{const out=[];
  for(const f of [...e.target.files]){$('msg').textContent=`Importazione di ${f.name}…`;
    try{out.push('Importati '+await(/\.csv$/i.test(f.name)?daCsv(f):daPdf(f)))}
    catch(err){out.push(`${f.name} non importato: ${err.message}`)}}
  $('msg').textContent=out.join('. ');e.target.value=''};

let stream,prev=new Set();
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('v').hidden=true;$('cam').textContent='Avvia scansione'}
$('cam').onclick=async()=>{if(stream)return stop();
  if(!classi().length)return $('msg').textContent='Prima importa il PDF.';
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}})}
  catch(e){return $('msg').textContent='Fotocamera non disponibile: apri l’app da indirizzo https e consenti l’accesso.'}
  const v=$('v');v.srcObject=stream;v.hidden=false;await v.play();$('cam').textContent='Ferma scansione';$('date').value=oggi();draw();
  const cv=document.createElement('canvas'),x=cv.getContext('2d',{willReadFrequently:true});
  while(stream){
    if(v.videoWidth){cv.width=v.videoWidth;cv.height=v.videoHeight;x.drawImage(v,0,0);
      const img=x.getImageData(0,0,cv.width,cv.height),now=new Set();
      for(const c of await read(img)){
        const t=c.text[0],id=c.text.slice(1),s=db.st[id];if(!s||!'AR'.includes(t))continue;
        const ok=casella(img,c.position);
        if(ok===false)$('msg').textContent=`Casella vuota: ${s.nome}, nulla da registrare`;
        if(!ok)continue;now.add(c.text);if(!prev.has(c.text))continue;
        const D=db.rec[oggi()]??={},r=D[id];
        if(r?.t===t||(r?.t==='R'&&t==='A'))continue;
        D[id]={...r,t,ora:ora()};save();draw();navigator.vibrate?.(120);
        $('msg').textContent=`Registrato: ${s.nome}, ${t==='A'?'assente':'ritardo alle '+D[id].ora}`;
      }
      prev=now}
    await new Promise(r=>setTimeout(r,150));
  }};
document.addEventListener('visibilitychange',()=>document.hidden&&stop());
$('csv').onclick=()=>{const g=$('date').value,R=db.rec[g]||{},q=s=>'"'+String(s??'').replace(/"/g,'""').replace(/^([=+\-@])/,"'$1")+'"';
  const rows=[['Data','Classe','N.','Alunno','Assenza','Ingresso in ritardo','Uscita anticipata','Ora scolastica','Uscita in ritardo'],
    ...alunni().map(([id,s])=>{const r=R[id]||{};return[g,s.c,s.n,s.nome,r.t==='A'?'Sì':'',r.t==='R'?r.ora:'',r.u,r.u?oraScol(g,r.u):'',r.up]})];
  const file=new File(['\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n')],`presenze_${$('sel').value}_${g}.csv`,{type:'text/csv'});
  if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare?.({files:[file]}))return void navigator.share({files:[file]}).catch(()=>{});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click()};
$('del').onclick=()=>{if(confirm('Cancellare alunni e presenze da questo dispositivo?')){stop();localStorage.removeItem(K);db={st:{},rec:{}};draw()}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
draw();
