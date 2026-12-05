/* 세이프티허브 현장 앱 - 공통: 유틸 · 저장소 · 카메라 · PDF · 메일 */
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nl=v=>esc(v).replace(/\n/g,'<br>');
const pad=n=>String(n).padStart(2,'0');
const isoDate=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>isoDate(new Date());
const nowTime=()=>{const d=new Date();return `${pad(d.getHours())}:${pad(d.getMinutes())}`};
const uid=(p='r')=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const lines=v=>String(v||'').split('\n').map(x=>x.trim()).filter(Boolean);
const clone=o=>JSON.parse(JSON.stringify(o));
const fmtDate=s=>{if(!s)return '';const [y,m,d]=s.split('-');const w='일월화수목금토'[new Date(+y,m-1,+d).getDay()];return `${y}. ${+m}. ${+d}.(${w})`};
const fmtShort=s=>s?s.slice(2).replace(/-/g,'.'):'';

/* ---------- 설정 (localStorage) ---------- */
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const CFG_DEF={email:'',name:'',company:'',site:'',sites:[],siteCo:{},siteBy:{},ind:'시설관리'};
const setCfg=o=>store.set('cfg',Object.assign(cfg(),o));
const cfg=()=>Object.assign({},CFG_DEF,store.get('cfg',{}));

/* ---------- 기록·사진 저장소 (IndexedDB, 기기 안에 저장) ---------- */
const DB=(()=>{
  let dbp=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('no idb'));const r=indexedDB.open('safetyhub-field',1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('records',{keyPath:'id'});d.createObjectStore('photos',{keyPath:'id'})};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const mem={records:new Map(),photos:new Map()};let useMem=false;
  const memOp={put:(st,v)=>(mem[st].set(v.id,v),v.id),get:(st,id)=>mem[st].get(id),del:(st,id)=>mem[st].delete(id),all:st=>[...mem[st].values()]};
  const tx=async(st,mode,fn)=>{let d;try{if(useMem)throw 0;d=await open()}catch(e){useMem=true;return null}return new Promise((res,rej)=>{const t=d.transaction(st,mode);const s=t.objectStore(st);const out=fn(s);t.oncomplete=()=>res(out&&'result' in out?out.result:out);t.onerror=()=>rej(t.error)})};
  const run=async(op,st,a,fn,mode)=>{if(!useMem){const r=await tx(st,mode,fn);if(!useMem)return r}return memOp[op](st,a)};
  return {
    put:(st,v)=>run('put',st,v,s=>s.put(v),'readwrite'),
    get:(st,id)=>run('get',st,id,s=>s.get(id),'readonly'),
    del:(st,id)=>run('del',st,id,s=>s.delete(id),'readwrite'),
    all:(st)=>run('all',st,null,s=>s.getAll(),'readonly')
  };
})();
/* 사진: 메모리 캐시 + IndexedDB */
const PHOTO={};
async function photoUrl(id){if(!id)return '';if(PHOTO[id])return PHOTO[id];const p=await DB.get('photos',id);if(p)PHOTO[id]=p.data;return PHOTO[id]||''}
async function loadPhotos(ids){await Promise.all((ids||[]).map(photoUrl))}
async function savePhoto(dataUrl,meta={}){const id=uid('p');await DB.put('photos',{id,data:dataUrl,at:Date.now(),...meta});PHOTO[id]=dataUrl;return id}
async function gcPhotos(){/* 어떤 기록에서도 쓰지 않는 사진 정리 */
  const recs=await DB.all('records');const used=new Set();
  const walk=o=>{if(!o)return;if(Array.isArray(o))o.forEach(walk);else if(typeof o==='object')Object.values(o).forEach(walk);else if(typeof o==='string'&&o.startsWith('p'))used.add(o)};
  recs.forEach(r=>walk(r.data));walk(store.get('drafts',{}));walk(store.get('boardSet',[]));walk(store.get('tpls',[]));
  for(const p of await DB.all('photos'))if(!used.has(p.id)&&Date.now()-p.at>864e5){await DB.del('photos',p.id);delete PHOTO[p.id]}
}

/* ---------- 네이티브 기능 (안드로이드) ---------- */
const CAP=window.Capacitor;
const isNative=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform());
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const plug=n=>isNative?CAP.registerPlugin(n):null;
const Camera=plug('Camera'),Filesystem=plug('Filesystem'),Share=plug('Share'),Mailer=plug('Mailer');

/* 사진 크기 줄이기 + 날짜·현장 표시(스탬프) */
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src})}
const stampTime=d=>`${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())}(${'일월화수목금토'[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
/* 사진 크기 맞추기 (원본 비율 유지, 긴 변 max px) */
async function processPhoto(src,max=1600,q=.85){
  const img=await loadImg(src);const k=Math.min(1,max/Math.max(img.width,img.height));
  const w=Math.round(img.width*k),h=Math.round(img.height*k);
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
  return c.toDataURL('image/jpeg',q);
}
/* JPEG 촬영정보(EXIF)에서 촬영일시 읽기 → Date | null */
function exifDate(buf){
  try{const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return null;let o=2;
    while(o<v.byteLength-4){const m=v.getUint16(o);if((m&0xFF00)!==0xFF00)return null;const len=v.getUint16(o+2);
      if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){const t=o+10;const le=v.getUint16(t)===0x4949;
        const u16=x=>v.getUint16(x,le),u32=x=>v.getUint32(x,le);
        const str=(x,n)=>{let r='';for(let i=0;i<n;i++){const c=v.getUint8(x+i);if(!c)break;r+=String.fromCharCode(c)}return r};
        const ifd=(x,want)=>{const n=u16(x);for(let i=0;i<n;i++){const e=x+2+i*12;if(want.includes(u16(e)))return {tag:u16(e),cnt:u32(e+4),val:u32(e+8)}}return null};
        let dt=null;const sub=ifd(t+u32(t+4),[0x8769]);
        if(sub){const e=ifd(t+sub.val,[0x9003,0x9004]);if(e)dt=str(t+e.val,19)}
        if(!dt){const e=ifd(t+u32(t+4),[0x0132]);if(e)dt=str(t+e.val,19)}
        const mm=dt&&dt.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/);return mm?new Date(+mm[1],mm[2]-1,+mm[3],+mm[4],+mm[5]):null}
      o+=2+len}
  }catch(e){}return null;
}
const fileToDataUrl=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});
async function fileInfo(f,isCam){const buf=await f.arrayBuffer().catch(()=>null);const ex=buf&&exifDate(buf);
  return {src:await fileToDataUrl(f),t:isCam?Date.now():(ex?ex.getTime():(f.lastModified||Date.now())),exif:!!ex}}
function pickFilesWeb(capture){return new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept='image/*';if(capture)i.capture='environment';else i.multiple=true;
  i.onchange=async()=>res(await Promise.all([...i.files].map(f=>fileInfo(f,capture))));i.click()})}
/* 사진 가져오기: mode 'camera' | 'gallery' → [{id,t:Date,exif}] */
async function takePhotos(mode,{max=1600,q=.85}={}){
  let srcs=[];
  try{
    if(isNative&&mode==='camera'){
      /* 카메라를 여는 동안 안드로이드가 앱을 내려도(메모리 부족) 작성 중인 내용·찍은 사진을 되살릴 수 있게 미리 저장 */
      try{if(typeof S!=='undefined'){store.set('drafts',S.docs);store.set('pendingCam',{tab:S.tab,at:Date.now()})}}catch(_){}
      const opt={source:'CAMERA',resultType:'dataUrl',quality:90,width:max,correctOrientation:true,saveToGallery:true};
      let r;try{r=await Camera.getPhoto(opt)}
      catch(e){store.set('pendingCam',null);if(/cancel/i.test(String(e&&e.message||e)))throw e;
        /* 갤러리 저장 권한 문제 등 → 갤러리 저장 없이 한 번 더 */
        toast('사진 저장에 문제가 있어 다시 엽니다');r=await Camera.getPhoto({...opt,saveToGallery:false})}
      store.set('pendingCam',null);srcs=[{src:r.dataUrl,t:Date.now()}]}
    else if(isNative){const r=await Camera.pickImages({quality:90,width:max,correctOrientation:true,limit:30});
      srcs=await Promise.all(r.photos.map(async p=>{const bl=await (await fetch(p.webPath)).blob();return fileInfo(bl,false)}))}
    else srcs=await pickFilesWeb(mode==='camera');
  }catch(e){if(!/cancel/i.test(String(e&&e.message||e)))toast('사진을 가져오지 못했습니다');return []}
  const out=[];for(const x of srcs){const d=new Date(x.t);out.push({id:await savePhoto(await processPhoto(x.src,max,q)),t:d,exif:!!x.exif})}
  return out;
}

/* ---------- PDF 만들기: 시트(HTML) → 이미지 → A4 PDF ---------- */
async function sheetsToPdf(html){
  const root=$('#render-root');root.innerHTML=html;
  await Promise.all($$('img',root).map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));
  if(document.fonts&&document.fonts.ready)await document.fonts.ready;
  const {jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});let first=true;const pages=[];
  for(const el of $$('.sheet',root)){
    const cv=await html2canvas(el,{scale:2,backgroundColor:'#fff',useCORS:true,logging:false,windowWidth:794});
    const pageH=Math.round(cv.width*297/210);
    for(let y=0;y<cv.height-4;y+=pageH){/* 길면 여러 장으로 나눔 */
      const h=Math.min(pageH,cv.height-y);const part=document.createElement('canvas');part.width=cv.width;part.height=pageH;
      const g=part.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,part.width,pageH);g.drawImage(cv,0,y,cv.width,h,0,0,cv.width,h);
      const jpg=part.toDataURL('image/jpeg',.88);pages.push(jpg);
      if(!first)pdf.addPage();first=false;pdf.addImage(jpg,'JPEG',0,0,210,297,undefined,'FAST');
    }
  }
  root.innerHTML='';
  return {pdf,pages};
}
const safeName=s=>String(s).replace(/[\\/:*?"<>|]/g,'_').replace(/\s+/g,'_').slice(0,80);

/* PDF를 기기 캐시에 쓰고 경로 반환 */
/* PDF(jsPDF) 또는 엑셀 파일 객체 → base64 · 형식 */
const fileB64=async f=>(f.dataUri?await f.dataUri():f.output('datauristring')).split(',')[1];
const fileMime=f=>f.mime||'application/pdf';
async function writeCachePdf(pdf,name){
  const b64=await fileB64(pdf);
  await Filesystem.writeFile({path:name,data:b64,directory:'CACHE'});
  return (await Filesystem.getUri({path:name,directory:'CACHE'})).uri;
}
/* 메일로 보내기: 설정한 내 메일 주소가 받는 사람에 미리 들어감 */
async function sendMail(pdf,name,subject,body){
  const to=cfg().email;
  if(!isNative){/* 아이폰·웹: 공유 창에서 '메일' 선택 → PDF 첨부된 새 메일 */
    if(await webShare(pdf,name,subject,body+(to?`\n\n받는 사람: ${to}`:'')))return;
    const a=document.createElement('a');a.href=pdf.output('bloburl');a.download=name;a.click();
    if(to)location.href=`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body+'\n\n(내려받은 PDF를 첨부하세요)')}`;return}
  const uri=await writeCachePdf(pdf,name);
  await Mailer.send({to:to?[to]:[],subject,body,uri,mime:fileMime(pdf)});
}
async function webShare(pdf,name,title,text){
  const f=new File([pdf.output('blob')],name,{type:fileMime(pdf)});
  if(!(navigator.canShare&&navigator.canShare({files:[f]})))return false;
  try{await navigator.share({files:[f],title,text})}catch(e){if(e&&e.name!=='AbortError')throw e}
  return true;
}
/* 다른 앱으로 공유(카톡·드라이브 등) */
async function sharePdf(pdf,name,title){
  if(!isNative){if(await webShare(pdf,name,title))return;const a=document.createElement('a');a.href=pdf.output('bloburl');a.download=name;a.click();return}
  const uri=await writeCachePdf(pdf,name);await Share.share({title,files:[uri],dialogTitle:'공유할 앱 선택'});
}
/* 휴대폰 '문서/SafetyHub' 폴더에 저장 */
async function savePdfToDevice(pdf,name){
  if(!isNative){if(isIOS&&await webShare(pdf,name,name))return null;/* 아이폰: 공유 창 → '파일에 저장' */
    const a=document.createElement('a');a.href=pdf.output('bloburl');a.download=name;a.click();return '다운로드'}
  const b64=await fileB64(pdf);
  try{await Filesystem.writeFile({path:'SafetyHub/'+name,data:b64,directory:'DOCUMENTS',recursive:true});return '문서/SafetyHub'}
  catch(e){/* 권한 문제 등: 앱 전용 폴더에 저장 */await Filesystem.writeFile({path:'SafetyHub/'+name,data:b64,directory:'EXTERNAL',recursive:true});return '앱 폴더/SafetyHub'}
}
async function openPdf(pdf,name){if(!isNative){window.open(pdf.output('bloburl'));return}const uri=await writeCachePdf(pdf,name);await Mailer.open({uri,mime:fileMime(pdf)})}

/* ---------- 화면 도우미 ---------- */
function ask(msg,ok='확인'){return new Promise(res=>{const m=document.createElement('div');m.className='modal';
  m.innerHTML=`<div class="box"><p style="margin:0 0 14px;font-size:15px;white-space:pre-line">${esc(msg)}</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-a="0">취소</button><button class="btn primary" data-a="1">${esc(ok)}</button></div></div>`;
  m.addEventListener('click',e=>{const a=e.target.dataset.a;if(e.target===m||a!==undefined){e.stopPropagation();m.remove();res(a==='1')}});document.body.appendChild(m)})}
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}
async function busy(msg,fn){const d=document.createElement('div');d.className='busy';d.innerHTML=`<div>${esc(msg)}</div>`;document.body.appendChild(d);try{return await fn()}finally{d.remove()}}
const chips=(list,cur,act,labels={})=>`<div class="chips">${list.map(v=>`<button class="chip ${v===cur?'on':''}" data-act="${act}" data-v="${esc(v)}">${esc(labels[v]||v)}</button>`).join('')}</div>`;

/* ---------- 주차·주제 (사이트와 동일) ---------- */
const INDS=['시설관리','건설','제조'];
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();const w=Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7);return `${y}-W${pad(w)}`}
function weekRange(ws){const m=String(ws||'').match(/^(\d{4})-W(\d{2})$/);if(!m)return weekRange(isoWeek(new Date()));const y=+m[1],w=+m[2];const j4=new Date(y,0,4);const mon=new Date(y,0,4-((j4.getDay()||7)-1)+(w-1)*7);const sun=new Date(mon);sun.setDate(mon.getDate()+6);return [mon,sun]}
function weekLabel(ws){const [mon,sun]=weekRange(ws);const wom=Math.floor((mon.getDate()-1)/7)+1;const f=d=>`${d.getMonth()+1}. ${d.getDate()}.(${'일월화수목금토'[d.getDay()]})`;return {title:`${mon.getFullYear()}년 ${mon.getMonth()+1}월 ${wom}주차`,period:`${f(mon)} ~ ${f(sun)}`,month:mon.getMonth()+1,wom}}
function weekOptions(sel){const base=weekRange(isoWeek(new Date()))[0];const set=new Set();for(let i=-8;i<=4;i++){const d=new Date(base);d.setDate(base.getDate()+i*7);set.add(isoWeek(d))}if(sel)set.add(sel);return [...set].sort().map(w=>{const l=weekLabel(w);return `<option value="${w}"${w===sel?' selected':''}>${l.title} (${l.period})</option>`}).join('')}
function suggestTopic(ind,ws){const {month,wom}=weekLabel(ws);const plan=window.WEEK_PLAN||{};const list=(plan[ind]||plan['시설관리']||{})[month]||['roof'];return list[(wom-1)%list.length]}
const CUSTOM='__custom';
const TOPICS=window.TOPICS||[];
const topicById=id=>TOPICS.find(t=>t.id===id)||TOPICS[0];
const topicsFor=ind=>TOPICS.filter(t=>t.ind.includes(ind));
function tTopic(s){if(s.topic===CUSTOM){return {id:CUSTOM,title:(s.cTitle||'').trim()||'(현장 자체 주제)',rules:lines(s.cRules),stop:lines(s.cStop),risk:[]}}return topicById(s.topic)}
const topicRows=t=>(t.risk||[]).map(r=>({task:r[0],r:r[1],l:r[2],m:r[3],owner:''}));
