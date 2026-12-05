/* 회사 서식
 * 1) 서식 맞춤: 작업허가 제목·체크리스트 항목, 결재란 이름, 회사 로고 (store 'form')
 * 2) 내 서식: 회사 서식(PDF·사진)을 올리고 그 위에 칸을 찍어 두면, 그 서식 모양 그대로 PDF를 만든다 (store 'tpls')
 *    - 서식 쪽 이미지는 사진 저장소(IndexedDB)에, 칸 위치는 쪽 크기 대비 비율(0~1)로 저장
 *    - 지금은 작업허가만. 칸 종류는 TPL_FIELDS.permit */
'use strict';
/* ---------- 1) 서식 맞춤 ---------- */
const formCfg=()=>store.get('form',{});
function permitKind(kind){
  const b=PERMIT_KINDS[kind]||PERMIT_KINDS['화기'],o=(formCfg().kinds||{})[kind]||{};
  return Object.assign({},b,{title:o.title||b.title,items:o.items||b.items});
}
const apprLabels=()=>{const a=formCfg().appr;return Array.isArray(a)&&a.length===3&&a.every(Boolean)?a:['신청','검토','승인']};
const formLogo=()=>formCfg().logo||'';
/* 서류 맨 위 회사명 (모든 서류 공통) */
/* 서류 맨 위 회사명: 자료(tbm·permit·photo)마다 따로. 예전 공통값(co)은 아직 안 정한 자료의 처음 값으로만 씀 */
const CO_NAME={tbm:'TBM',permit:'작업허가',photo:'사진대지'};
const formCo=kind=>{const c=formCfg(),by=c.coBy||{};return (kind in by?by[kind]:c.co)||''};
const coField=kind=>`<label>${CO_NAME[kind]||''} 맨 위 회사명 <small>${kind==='photo'?'사진대지 PDF·엑셀':CO_NAME[kind]+' PDF'} 맨 위에 들어갑니다</small><input data-co="${kind}" value="${esc(formCo(kind))}" placeholder="예: (주)한빛건설"></label>`;
const setFormCo=(kind,v)=>{const c=formCfg();c.coBy=c.coBy||{};c.coBy[kind]=String(v||'').trim().slice(0,40);store.set('form',c)};
function pickFile(accept){return new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=()=>res(i.files[0]||null);i.click()})}
const readUrl=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});

function formCustom(kind){
  kind=kind||S.docs.permit.kind;
  const c=formCfg(),o=(c.kinds||{})[kind]||{},k=permitKind(kind),A=apprLabels();let logo=c.logo||'';
  const m=modal(`<h3>${ic('sliders-horizontal')} 서식 맞춤 <small style="font-size:12.5px;color:var(--mute);font-weight:600">우리 회사 양식에 맞게</small></h3>
   <div class="kinds" style="margin-bottom:10px">${Object.keys(PERMIT_KINDS).map(x=>`<button class="kind ${x===kind?'on':''}" data-k="${esc(x)}">${esc(x)}</button>`).join('')}</div>
   <label>허가서 제목<input id="fc-title" value="${esc(k.title)}"></label>
   ${Object.entries(k.items).map(([g,items])=>`<label>${esc(g)} 점검 항목 <small>한 줄에 한 항목</small><textarea data-g="${esc(g)}" rows="${Math.min(8,items.length+1)}">${esc(items.join('\n'))}</textarea></label>`).join('')}
   <label style="margin-bottom:6px">결재란 이름 <small>모든 작업허가 공통</small></label>
   <div class="row3">${A.map((a,i)=>`<input data-a="${i}" value="${esc(a)}" placeholder="${['신청','검토','승인'][i]}">`).join('')}</div>
   <label style="margin:12px 0 6px">회사 로고 <small>모든 서류 머리에 들어갑니다</small></label>
   <div class="fc-logo"><span id="fc-lp">${logo?`<img src="${logo}" alt="">`:'없음'}</span><button class="btn sm" data-x="logo">${ic('image-plus','s')}올리기</button><button class="btn sm ghost" data-x="nologo">빼기</button></div>
   <div class="hint" style="margin-top:8px">점검 항목을 바꾸면 지금 작성 중인 작업허가의 체크 표시는 새로 해야 합니다.</div>
   <div style="display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn ghost" data-x="reset">기본값으로</button><button class="btn primary" data-x="ok">저장</button></div>`);
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{history.back();setTimeout(()=>formCustom(b.dataset.k),80)});
  m.querySelector('[data-x=logo]').onclick=async()=>{const f=await pickFile('image/*');if(!f)return;logo=await processPhoto(await readUrl(f),480,.92);m.querySelector('#fc-lp').innerHTML=`<img src="${logo}" alt="">`};
  m.querySelector('[data-x=nologo]').onclick=()=>{logo='';m.querySelector('#fc-lp').textContent='없음'};
  const save=(kv)=>{const c2=formCfg();c2.kinds=c2.kinds||{};if(kv===null)delete c2.kinds[kind];else c2.kinds[kind]=kv;
    const a=[...m.querySelectorAll('[data-a]')].map(x=>x.value.trim());c2.appr=a.every(Boolean)?a:null;c2.logo=logo;store.set('form',c2);
    const d=S.docs.permit;if(d.kind===kind&&!d._id)d.checks={};saveDrafts();history.back();setTimeout(()=>{render();toast('서식을 저장했습니다')},60)};
  m.querySelector('[data-x=reset]').onclick=async()=>{if(await ask(`${kind} 허가서의 제목·점검 항목을 앱 기본값으로 되돌릴까요?`,'되돌리기'))save(null)};
  m.querySelector('[data-x=ok]').onclick=()=>{
    const items={};m.querySelectorAll('[data-g]').forEach(t=>{items[t.dataset.g]=lines(t.value)});
    if(Object.values(items).every(l=>!l.length))return toast('점검 항목을 하나 이상 넣으세요');
    const title=m.querySelector('#fc-title').value.trim();
    const b=PERMIT_KINDS[kind];const same=JSON.stringify(items)===JSON.stringify(b.items)&&(!title||title===b.title);
    save(same?null:{title:title&&title!==b.title?title:'',items});
  };
}

/* ---------- 2) 내 서식 (서식 위에 칸 찍기) ---------- */
const tpls=()=>store.get('tpls',[]);
const setTpls=l=>store.set('tpls',l);
const tplOf=d=>d&&d.tpl?tpls().find(t=>t.id===d.tpl)||null:null;
/* 칸 종류: [key, 이름, 형태(text|img|check|fixed|input), 기본 크기 w,h] */
function tplFieldList(d){
  const k=permitKind(d.kind),A=apprLabels(),wl=d.kind==='밀폐공간'?'감시인':d.kind==='화기'?'화재감시자':'안전 확인자';
  const T=(key,label)=>[key,label,'text'],I=(key,label)=>[key,label,'img'];
  const groups=[
    ['작업 정보',[T('kind','작업 종류'),T('title','허가서 제목'),T('date','작업일'),T('time','작업 시간 (시작~종료)'),T('from','시작 시각'),T('to','종료 시각'),T('place','작업 장소'),T('desc','작업 내용'),T('company','작업 업체'),T('status','진행 상태'),T('closeNote','종료 확인 메모'),T('no','허가서 번호')]],
    ['사람',[T('leader','작업책임자'),T('crew','작업자 명단'),T('crewN','작업자 수'),T('safety','안전관리자'),T('approver','허가자'),T('watcher',wl),T('closer','종료 확인자')]],
    ['서명',[I('sig:req',`${A[0]} 서명 (작업책임자)`),I('sig:chk',`${A[1]} 서명 (안전관리자)`),I('sig:ok',`${A[2]} 서명 (허가자)`),I('sig:watch',`${wl} 서명`),I('sig:close','종료 확인자 서명')]],
    ['점검 표시 (확인하면 ✓)',[['chkAll','전체 확인 시 ✓','check'],...Object.entries(k.items).flatMap(([g,items])=>items.map((it,i)=>[`chk:${g}|${i}`,`${g} ${i+1}. ${it.length>22?it.slice(0,22)+'…':it}`,'check']))]],
  ];
  if(k.gas)groups.push(['가스 측정',d.gas.flatMap((g,i)=>[['time','시각'],['o2','산소'],['co2','탄산가스'],['co','일산화탄소'],['h2s','황화수소'],['by','측정자']].map(([f,n])=>T(`gas:${i}:${f}`,`${g.t} ${n}`)))]);
  groups.push(['사진',[0,1,2,3].map(i=>I(`photo:${i}`,`작업 사진 ${i+1}`))]);
  groups.push(['기타',[['fixed','고정 글자 (예: ✓, O, 회사명)','fixed'],['input','직접 입력 칸 (이 서식에만 있는 칸)','input']]]);
  return groups;
}
const TPL_SIZE={text:[.26,.028],img:[.13,.05],check:[.03,.022],fixed:[.05,.025],input:[.26,.028]};
function tplValue(f,d){
  const P=d.psig||{},k=permitKind(d.kind),key=f.key;
  if(key==='fixed')return {t:'text',v:f.text||''};
  if(key==='input')return {t:'text',v:(d.extra||{})[f.id]||''};
  if(key.startsWith('sig:'))return {t:'img',v:P[key.slice(4)]||''};
  if(key.startsWith('photo:'))return {t:'img',v:PHOTO[(d.photos||[])[+key.slice(6)]]||''};
  if(key==='chkAll'){const all=Object.entries(k.items).flatMap(([g,it])=>it.map((_,i)=>g+'|'+i));return {t:'check',v:all.length&&all.every(x=>d.checks[x])}}
  if(key.startsWith('chk:'))return {t:'check',v:!!d.checks[key.slice(4)]};
  if(key.startsWith('gas:')){const [,i,fl]=key.split(':');return {t:'text',v:((d.gas||[])[+i]||{})[fl]||''}}
  const crew=lines(d.crew);
  const V={kind:d.kind,title:k.title,date:fmtDate(d.date),time:`${d.from||''} ~ ${d.to||''}`,from:d.from,to:d.to,place:d.place,desc:d.desc,company:d.company,status:d.status,closeNote:d.closeNote,
    no:`PTW-${(d.date||today()).replace(/-/g,'')}`,leader:d.leader,crew:crew.join(', '),crewN:crew.length?crew.length+'명':'',safety:d.safety,approver:d.approver,watcher:d.watcher,closer:d.closer};
  return {t:'text',v:V[key]||''};
}
const TPL_FONT='"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
function drawField(g,f,W,H,val){
  const x=f.x*W,y=f.y*H,w=f.w*W,h=f.h*H;
  if(val.t==='img'){if(!val.img)return;const im=val.img,k=Math.min(w/im.width,h/im.height);const iw=im.width*k,ih=im.height*k;g.drawImage(im,x+(w-iw)/2,y+(h-ih)/2,iw,ih);return}
  if(val.t==='check'){if(!val.v)return;const s=Math.min(w,h)*.95;g.fillStyle='#111';g.font=`700 ${s}px ${TPL_FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('✓',x+w/2,y+h/2);return}
  const txt=String(val.v||'');if(!txt)return;
  let fs=(f.fs||.016)*W;g.fillStyle='#111';g.textBaseline='top';
  const wrap=size=>{g.font=`500 ${size}px ${TPL_FONT}`;const out=[];for(const para of txt.split('\n')){let line='';for(const ch of para){if(g.measureText(line+ch).width>w&&line){out.push(line);line=ch}else line+=ch}out.push(line)}return out};
  let L=wrap(fs);while(L.length*fs*1.25>h&&fs>6){fs*=.9;L=wrap(fs)}
  const lh=fs*1.25,top=L.length===1?y+(h-fs)/2:y;
  g.textAlign=f.al==='c'?'center':'left';const tx=f.al==='c'?x+w/2:x+2;
  L.forEach((ln,i)=>{if(top+i*lh<y+h+1)g.fillText(ln,tx,top+i*lh)});
}
async function tplToPdf(t,d){
  await loadPhotos([...(d.photos||[]),...t.pages.map(p=>p.photo)]);
  const {jsPDF}=window.jspdf;let pdf=null;const pages=[];
  for(let pi=0;pi<t.pages.length;pi++){
    const bg=await loadImg(await photoUrl(t.pages[pi].photo));const W=bg.width,H=bg.height;
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(bg,0,0);
    for(const f of t.fields.filter(f=>f.page===pi)){const val=tplValue(f,d);if(val.t==='img'&&val.v)val.img=await loadImg(val.v).catch(()=>null);drawField(g,f,W,H,val)}
    const jpg=cv.toDataURL('image/jpeg',.9);pages.push(jpg);
    const land=W>H,pw=land?297:210,ph=land?210:297;
    if(!pdf)pdf=new jsPDF({unit:'mm',format:'a4',orientation:land?'landscape':'portrait',compress:true});else pdf.addPage('a4',land?'landscape':'portrait');
    const k=Math.min(pw/W,ph/H),iw=W*k,ih=H*k;pdf.addImage(jpg,'JPEG',(pw-iw)/2,(ph-ih)/2,iw,ih,undefined,'FAST');
  }
  return {pdf,pages};
}
/* PDF·사진 → 쪽 이미지들 */
let pdfjsReady=null;
function loadPdfJs(){return pdfjsReady=pdfjsReady||new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/pdf.min.js';s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';res(window.pdfjsLib)};s.onerror=()=>{pdfjsReady=null;rej(new Error('PDF 읽기 도구를 불러오지 못했습니다'))};document.head.appendChild(s)})}
async function fileToPages(f){
  if(/pdf/i.test(f.type)||/\.pdf$/i.test(f.name)){
    const lib=await loadPdfJs();const doc=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;const out=[];
    for(let i=1;i<=Math.min(doc.numPages,6);i++){const pg=await doc.getPage(i);const v0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:1700/Math.max(v0.width,v0.height)});
      const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
      await pg.render({canvasContext:g,viewport:vp}).promise;out.push(cv.toDataURL('image/jpeg',.9))}
    return out;
  }
  return [await processPhoto(await readUrl(f),2000,.92)];
}
async function tplNew(){
  const f=await pickFile('application/pdf,image/*');if(!f)return;
  let imgs;try{imgs=await busy('서식 읽는 중…',()=>fileToPages(f))}catch(e){return toast('서식을 읽지 못했습니다: '+(e.message||e))}
  const isImg=!(/pdf/i.test(f.type)||/\.pdf$/i.test(f.name));
  if(isImg)for(let i=0;i<imgs.length;i++){const o=await straighten(imgs[i]);imgs[i]=o===imgs[i]?await processPhoto(o,1700,.9):o}
  const pages=[];for(const u of imgs){const im=await loadImg(u);pages.push({photo:await savePhoto(u),w:im.width,h:im.height})}
  const t={id:uid('t'),name:(f.name||'내 서식').replace(/\.[^.]+$/,'').slice(0,30),kind:'permit',pages,fields:[]};
  setTpls([...tpls(),t]);const d=S.docs.permit;d.tpl=t.id;saveDrafts();
  toast(`${pages.length}쪽 서식을 올렸습니다. 이제 칸을 찍어 주세요`);tplEdit(t.id);
}
/* 서식 편집기: 쪽 위를 누르면 칸 추가, 칸을 끌면 이동, 오른쪽 아래 모서리로 크기 */
async function tplEdit(id){
  const t=tpls().find(x=>x.id===id);if(!t)return;const d=S.docs.permit;
  await loadPhotos(t.pages.map(p=>p.photo));
  let pi=0,sel=null,zoom=1,adding=null;const grays={};
  const gray=async p=>grays[p]=grays[p]||await pageGray(PHOTO[t.pages[p].photo]).catch(()=>null);
  /* 누른 곳의 표 칸 찾기 → 칸 크기에 맞춤 */
  async function snap(f,px,py){const G=await gray(f.page);const c=G&&cellAt(G,px,py);if(!c)return false;
    if(typeOf(f.key)==='img'){f.x=c.x;f.y=c.y;f.w=c.w;f.h=c.h}else{const h=Math.min(c.h,.05);f.x=c.x+.004;f.w=c.w-.008;f.h=h;f.y=c.y+(c.h-h)/2;f.fs=Math.max(.009,Math.min(.02,h*.62))}
    return true}
  const m=modal(`<div class="te-h"><input id="te-name" value="${esc(t.name)}" aria-label="서식 이름"><button class="btn sm" data-x="fix">${ic('crop','s')}<span>펴기</span></button><button class="btn sm" data-x="zoom">${ic('plus','s')}<span>확대</span></button><button class="btn sm primary" data-x="done">저장</button><button class="btn sm ghost" data-act="m-close" aria-label="닫기">${ic('x','s')}</button></div>
   <div class="te-tabs"></div>
   <div class="hint" id="te-hint" style="margin:4px 0 6px">서식에서 <b>글자를 넣을 곳을 누르면</b> 칸이 생깁니다. 칸을 끌어 옮기고, 오른쪽 아래 모서리로 크기를 맞추세요.</div>
   <div class="te-scroll"><div class="te-page"><img class="te-bg" alt=""><div class="te-layer"></div></div></div>
   <div class="te-panel" hidden></div>`);
  m.classList.add('full');
  const page=m.querySelector('.te-page'),bgEl=m.querySelector('.te-bg'),layer=m.querySelector('.te-layer'),panel=m.querySelector('.te-panel'),tabs=m.querySelector('.te-tabs');
  const nameOf=f=>{if(f.key==='fixed')return f.text||'고정 글자';if(f.key==='input')return f.label||'직접 입력';for(const [,l] of tplFieldList(d))for(const x of l)if(x[0]===f.key)return x[1];return f.key};
  const typeOf=key=>{for(const [,l] of tplFieldList(d))for(const x of l)if(x[0]===key)return x[2];return 'text'};
  function drawTabs(){tabs.innerHTML=t.pages.length>1?t.pages.map((_,i)=>`<button class="chip ${i===pi?'on':''}" data-p="${i}">${i+1}쪽</button>`).join(''):'';tabs.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{pi=+b.dataset.p;sel=null;drawAll()})}
  function drawAll(){
    bgEl.src=PHOTO[t.pages[pi].photo];page.style.width=(zoom*100)+'%';drawTabs();
    layer.innerHTML=t.fields.map((f,i)=>f.page!==pi?'':`<div class="te-f ${typeOf(f.key)} ${sel===f.id?'on':''}" data-i="${i}" style="left:${f.x*100}%;top:${f.y*100}%;width:${f.w*100}%;height:${f.h*100}%"><span>${esc(nameOf(f))}</span><i class="rz"></i></div>`).join('');
    drawPanel();
  }
  function drawPanel(){
    if(adding){
      const groups=tplFieldList(d);
      panel.hidden=false;panel.innerHTML=`<div class="te-ph"><b>이 자리에 넣을 내용</b><button class="btn sm ghost" data-x="cancel">취소</button></div><div class="te-list">${groups.map(([g,l])=>`<div class="cgrp">${esc(g)}</div>${l.map(x=>`<button class="te-opt" data-k="${esc(x[0])}">${esc(x[1])}</button>`).join('')}`).join('')}</div>`;
      panel.querySelector('[data-x=cancel]').onclick=()=>{adding=null;drawAll()};
      panel.querySelectorAll('[data-k]').forEach(b=>b.onclick=async()=>{const key=b.dataset.k,ty=typeOf(key);const f={id:uid('f'),page:pi,key,fs:.016,al:''};
        if(key==='fixed'){const v=prompt('서식에 그대로 찍을 글자 (예: ✓, O, 회사명)','✓');if(v==null)return;f.text=v}
        if(key==='input'){const v=prompt('이 칸의 이름 (작업허가 화면에 입력칸으로 나옵니다)','');if(!v)return;f.label=v.trim()}
        const [w,h]=TPL_SIZE[ty]||TPL_SIZE.text;f.w=w;f.h=h;f.x=Math.max(0,Math.min(1-w,adding.x-(ty==='check'?w/2:0)));f.y=Math.max(0,Math.min(1-h,adding.y-h/2));
        if(ty==='check')f.al='c';else if(await snap(f,adding.x,adding.y))toast('칸에 맞췄습니다');
        t.fields.push(f);sel=f.id;adding=null;drawAll()});
      return;
    }
    const f=t.fields.find(x=>x.id===sel);
    if(!f){panel.hidden=true;return}
    const ty=typeOf(f.key);panel.hidden=false;
    panel.innerHTML=`<div class="te-ph"><b>${esc(nameOf(f))}</b><button class="btn sm ghost" data-x="close">닫기</button></div>
     <div class="te-tools">${ty==='text'||ty==='fixed'||ty==='input'?`<button class="btn sm" data-x="fs-">글자 작게</button><button class="btn sm" data-x="fs+">글자 크게</button><button class="btn sm ${f.al==='c'?'dark':''}" data-x="al">${f.al==='c'?'가운데':'왼쪽'} 정렬</button>`:''}
      ${ty!=='check'?`<button class="btn sm" data-x="snap">${ic('scan','s')}칸에 맞추기</button>`:''}<button class="btn sm danger" data-x="del">${ic('trash-2','s')}칸 지우기</button></div>
     ${ty==='text'||ty==='fixed'||ty==='input'?'<div class="hint" style="margin:6px 0 0">글자가 칸보다 길면 출력할 때 자동으로 작아집니다.</div>':''}`;
    const q=s=>panel.querySelector(s);
    q('[data-x=close]').onclick=()=>{sel=null;drawAll()};
    if(q('[data-x=snap]'))q('[data-x=snap]').onclick=async()=>{if(await snap(f,f.x+f.w/2,f.y+f.h/2)){drawAll();toast('칸에 맞췄습니다')}else toast('칸 테두리를 찾지 못했습니다. 손으로 맞춰 주세요')};
    q('[data-x=del]').onclick=()=>{t.fields=t.fields.filter(x=>x.id!==f.id);sel=null;drawAll()};
    if(q('[data-x=al]')){q('[data-x="fs-"]').onclick=()=>{f.fs=Math.max(.006,(f.fs||.016)*.88);toast(`글자 크기 ${Math.round(f.fs*1000)}`)};q('[data-x="fs+"]').onclick=()=>{f.fs=Math.min(.06,(f.fs||.016)*1.14);toast(`글자 크기 ${Math.round(f.fs*1000)}`)};q('[data-x=al]').onclick=()=>{f.al=f.al==='c'?'':'c';drawPanel()}}
  }
  /* 끌기 */
  let drag=null;
  page.addEventListener('pointerdown',e=>{
    const el=e.target.closest('.te-f');const r=page.getBoundingClientRect();
    if(!el){drag={bg:true,x:e.clientX,y:e.clientY};return}
    e.preventDefault();const f=t.fields[+el.dataset.i];sel=f.id;
    drag={f,el,rz:e.target.classList.contains('rz'),x:e.clientX,y:e.clientY,o:{...f},W:r.width,H:r.height,moved:false};el.setPointerCapture(e.pointerId);
    layer.querySelectorAll('.te-f.on').forEach(x=>x.classList.remove('on'));el.classList.add('on');drawPanel();
  });
  page.addEventListener('pointermove',e=>{if(!drag||drag.bg)return;const dx=(e.clientX-drag.x)/drag.W,dy=(e.clientY-drag.y)/drag.H,f=drag.f,o=drag.o;if(Math.abs(dx)+Math.abs(dy)>.002)drag.moved=true;
    if(drag.rz){f.w=Math.max(.015,Math.min(1-o.x,o.w+dx));f.h=Math.max(.01,Math.min(1-o.y,o.h+dy))}else{f.x=Math.max(0,Math.min(1-o.w,o.x+dx));f.y=Math.max(0,Math.min(1-o.h,o.y+dy))}
    Object.assign(drag.el.style,{left:f.x*100+'%',top:f.y*100+'%',width:f.w*100+'%',height:f.h*100+'%'})});
  page.addEventListener('pointerup',e=>{const dr=drag;drag=null;if(!dr)return;
    if(dr.bg&&Math.abs(e.clientX-dr.x)+Math.abs(e.clientY-dr.y)<8){const r=page.getBoundingClientRect();adding={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};sel=null;drawAll();panel.scrollIntoView({block:'nearest'})}});
  m.querySelector('[data-x=fix]').onclick=async()=>{
    t.name=m.querySelector('#te-name').value.trim()||t.name;const cur=pi;
    history.back();await new Promise(r=>setTimeout(r,120));
    const src=PHOTO[t.pages[cur].photo],o=await straighten(src);
    if(o!==src){const im=await loadImg(o);t.pages[cur]={photo:await savePhoto(o),w:im.width,h:im.height};setTpls(tpls().map(x=>x.id===t.id?t:x));toast(t.fields.some(f=>f.page===cur)?'반듯하게 폈습니다. 칸 위치를 다시 확인해 주세요':'반듯하게 폈습니다')}
    else setTpls(tpls().map(x=>x.id===t.id?t:x));
    tplEdit(t.id)};
  m.querySelector('[data-x=zoom]').onclick=()=>{zoom=zoom===1?2:1;m.querySelector('[data-x=zoom] span').textContent=zoom===1?'확대':'축소';drawAll()};
  m.querySelector('[data-x=done]').onclick=()=>{t.name=m.querySelector('#te-name').value.trim()||t.name;setTpls(tpls().map(x=>x.id===t.id?t:x));history.back();setTimeout(()=>{render();toast(`서식 저장 · 칸 ${t.fields.length}개`)},60)};
  drawAll();
}
async function tplDelete(id){
  const t=tpls().find(x=>x.id===id);if(!t||!await ask(`'${t.name}' 서식을 지울까요?\n(이미 만든 PDF에는 영향 없음)`,'지우기'))return;
  setTpls(tpls().filter(x=>x.id!==id));if(S.docs.permit.tpl===id){S.docs.permit.tpl='';saveDrafts()}render();
}
/* 작업허가 화면의 '출력 서식' 카드 */
function tplCard(s){
  const l=tpls().filter(t=>t.kind==='permit'),cur=tplOf(s),inputs=cur?cur.fields.filter(f=>f.key==='input'):[];
  return `<div class="card"><div class="card-h"><h3>${ic('building-2')}회사명 · 서식</h3><button class="btn sm ghost" data-act="form-custom">${ic('sliders-horizontal','s')}서식 맞춤</button></div>
   ${coField('permit')}
   ${l.length?`<div class="tpl-pick" style="margin-top:8px"><button class="chip ${cur?'':'on'}" data-act="tpl-use" data-v="">앱 기본 서식</button>${l.map(t=>`<button class="chip ${cur&&cur.id===t.id?'on':''}" data-act="tpl-use" data-v="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>`:''}
   ${cur?`<div class="row2" style="margin-top:8px"><button class="btn sm dark" data-act="tpl-edit" data-v="${esc(cur.id)}">${ic('pencil','s')}칸 위치 고치기</button><button class="btn sm danger" data-act="tpl-del" data-v="${esc(cur.id)}">${ic('trash-2','s')}서식 지우기</button></div>
    ${inputs.length?`<div class="cgrp" style="margin-top:12px">이 서식에만 있는 칸</div>${inputs.map(f=>`<label>${esc(f.label)}<input data-extra="${esc(f.id)}" value="${esc((s.extra||{})[f.id]||'')}"></label>`).join('')}`:''}`:''}</div>`;
}
