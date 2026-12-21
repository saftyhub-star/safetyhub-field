/* 무료 현장서류 앱 - 화면 */
'use strict';
const view=$('#view');
const S={tab:'home',arch:'all',cam:'board',hzEdit:-1,docs:Object.assign({tbm:null,permit:null,photo:null},store.get('drafts',{}))};
for(const k of ['tbm','permit','photo'])S.docs[k]=S.docs[k]?Object.assign(newDoc(k),S.docs[k]):newDoc(k);
function newDoc(k){return Object.assign({_id:null},DEF[k]())}
let saveT;function saveDrafts(){clearTimeout(saveT);saveT=setTimeout(()=>store.set('drafts',S.docs),300)}
const D=()=>S.docs[S.tab];
const KIND_IC={tbm:'clipboard-list',permit:'shield-alert',photo:'images'};
const PERMIT_IC={'화기':'flame','밀폐공간':'wind','고소':'arrow-up-from-line','정전·전기':'zap','중장비·양중':'forklift'};
const STATUS_PILL={'발행':'blue','작업 중':'amber','종료':'ok'};
const NAV=[['home','home','홈'],['tbm','clipboard-list','TBM'],['permit','shield-alert','작업허가'],['board','camera','보드판'],['photo','layout-grid','사진대지'],['arch','archive','보관함']];
const topDate=()=>{const d=new Date();return `${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())} (${'일월화수목금토'[d.getDay()]})`};
const sitesOf=c=>[...new Set([...(c.sites||[]),c.site].filter(Boolean))];

/* 오늘 현황 (홈 카드 · 상단 배지) */
async function todayStat(){
  const recs=await DB.all('records'),td=today();
  const tbm=recs.filter(r=>r.kind==='tbm'&&(r.data.date===td||r.data.mode==='week'&&r.data.week===isoWeek(new Date())&&new Date(r.updated).toDateString()===new Date().toDateString())).sort((a,b)=>b.updated-a.updated)[0];
  const permits=recs.filter(r=>r.kind==='permit'&&r.data.date===td);
  const live=permits.filter(r=>r.data.status!=='종료').length;
  const dPhotos=recs.filter(r=>r.kind==='photo'&&r.data.date===td).reduce((n,r)=>n+(r.data.items||[]).length,0);
  const bPhotos=BD.set.filter(x=>new Date(x.t).toDateString()===new Date().toDateString()).length;
  return {recs,tbm,ppl:tbm?lines(tbm.data.people).length:0,signed:tbm?Object.keys(tbm.data.sigs||{}).length:0,permits:permits.length,live,photos:dPhotos+bPhotos,dPhotos,bPhotos};
}
function chrome(st){
  const c=cfg(),sites=sitesOf(c);
  const badge=!st.tbm?['TBM 미작성','']:st.signed<st.ppl?[`TBM 서명 ${st.signed}/${st.ppl}`,'']:st.live?[`작업허가 진행 ${st.live}건`,'']:['오늘 점검 완료','ok'];
  $('#top').innerHTML=`<div class="top-row"><span class="date"><i class="live"></i>${topDate()}</span>${Member.get()?`<span class="who">${ic('users','s')}${esc((Member.get().name||'').split(' ')[0]||'회원')}</span>`:''}<span class="top-badge ${badge[1]}">${ic(badge[1]?'shield-check':'shield-alert','s')}${badge[0]}</span><button class="icon" data-act="settings" aria-label="설정">${ic('settings')}</button></div>
   <div class="site-sel"><span class="sbx">${ic('building-2')}</span><select id="site-pick" aria-label="현장 선택">${sites.length?'':'<option value="" selected disabled>현장을 등록하세요</option>'}<option value="__add">+ 현장 등록 (현장명 · 업체명 · 작성자)</option>${sites.map(x=>`<option value="${esc(x)}" ${x===c.site?'selected':''}>${esc([x,(c.siteCo||{})[x],(c.siteBy||{})[x]].filter(Boolean).join(' · '))}</option>`).join('')}</select>${ic('chevrons-up-down','r')}</div>`;
  const cur=S.tab,nPh=S.docs.photo.items.length;
  $('#bnav').innerHTML=NAV.map(([k,i,n])=>`<button data-act="tab" data-v="${k}" class="${k===cur?'on':''}">${ic(i)}<span>${n}</span>${k==='tbm'&&!st.tbm?'<span class="dot"></span>':''}${k==='photo'&&nPh?`<span class="cnt">${nPh}</span>`:''}${k==='board'&&BD.set.length?`<span class="cnt">${BD.set.length}</span>`:''}</button>`).join('');
}
$('#top').addEventListener('change',e=>{if(e.target.id==='site-pick'){const v=e.target.value;if(v==='__add'){e.target.value=cfg().site;return addSite()}setSite(v)}});
/* 현장 선택 → 현장명·업체명을 작성 중인 서식과 보드판에 자동 입력 */
function setSite(v,co,by){
  const c=cfg(),old=c.site,oldCo=c.company,oldBy=c.name,siteCo=Object.assign({},c.siteCo),siteBy=Object.assign({},c.siteBy);
  if(co!=null)siteCo[v]=co;const nco=siteCo[v]!=null&&siteCo[v]!==''?siteCo[v]:oldCo;
  if(by!=null)siteBy[v]=by;const nby=siteBy[v]?siteBy[v]:oldBy;/* 현장별 작성자 (없으면 설정의 내 이름 유지) */
  setCfg({site:v,sites:sitesOf(Object.assign({},c,{site:v})),siteCo,siteBy,company:nco,name:nby});
  const fill=(o,k,prev,val)=>{if(!o._id&&(!o[k]||o[k]===prev))o[k]=val};
  fill(S.docs.tbm,'site',old,v);fill(S.docs.photo,'site',old,v);fill(S.docs.permit,'company',oldCo,nco);
  fill(S.docs.tbm,'leader',oldBy,nby);fill(S.docs.photo,'author',oldBy,nby);fill(S.docs.permit,'approver',oldBy,nby);
  BD.cfg.fields.forEach(f=>{if(/공사명|점검명/.test(f.k)&&(!f.v||f.v===old))f.v=v;if(/업체/.test(f.k)&&(!f.v||f.v===oldCo))f.v=nco;if(/점검자|확인자/.test(f.k)&&(!f.v||f.v===oldBy))f.v=nby});saveBoard();saveDrafts();
  toast(`현장: ${[v,nco,nby].filter(Boolean).join(' · ')}`);render();
}
function addSite(){
  const m=modal(`<h3>현장 등록</h3><div class="row2"><label>현장명<input id="new-site" placeholder="예: OO센터 리모델링"></label><label>업체명<input id="new-co" value="${esc(cfg().company)}" placeholder="예: (주)세이프건설"></label></div>
   <label>작성자<input id="new-by" value="${esc(cfg().name)}" placeholder="예: 김안전" list="dl-roster"></label>${rosterDatalist()}
   <div class="hint" style="margin-top:-4px">현장을 고르면 업체명·작성자가 TBM·작업허가·보드판 사진·사진대지에 자동으로 들어갑니다.</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="ok">등록</button></div>`);
  setTimeout(()=>$('#new-site')?.focus(),50);
  m.querySelector('[data-x=ok]').onclick=()=>{const v=$('#new-site').value.trim(),co=$('#new-co').value.trim(),by=$('#new-by').value.trim();if(!v)return toast('현장명을 입력하세요');history.back();setTimeout(()=>setSite(v,co,by),50)};
}

/* ---------- 화면 그리기 ---------- */
async function render(){
  const st=await todayStat();chrome(st);
  if(S.tab==='home'){view.innerHTML=homeView(st);jobsRefresh();Promo.fill()}
  else if(S.tab==='arch')view.innerHTML=archView(st.recs);
  else if(S.tab==='board'){await loadPhotos(BD.set.map(x=>x.id));view.innerHTML=boardView();drawPreview()}
  else{const d=D();await loadPhotos(photoIds(d));if(S.tab==='photo')await loadPhotoHistory();
    view.innerHTML=S.tab==='tbm'?tbmForm(d):S.tab==='permit'?permitForm(d):photoForm(d);if(S.tab==='photo')Promo.fill()}
  Ads.sync(S.tab);
}
function go(tab){if(tab==='cam')tab=S.cam;if(S.tab===tab)return;if(tab==='board'||tab==='photo')S.cam=tab;S.tab=tab;S.hzEdit=-1;history.pushState({tab},'');window.scrollTo(0,0);render()}
window.addEventListener('popstate',e=>{const m=$('.modal');if(m){m.remove();return}S.tab=(e.state&&e.state.tab)||'home';render()});
const camToggle=()=>`<div class="toggle"><button class="${S.tab==='board'?'on':''}" data-act="tab" data-v="board">${ic('camera','s')}보드판 카메라</button><button class="${S.tab==='photo'?'on':''}" data-act="tab" data-v="photo">${ic('layout-grid','s')}사진대지 (${S.docs.photo.items.length})</button></div>`;

function recentList(recs,filter,limit){
  recs=recs.slice().sort((a,b)=>b.updated-a.updated);
  if(filter&&filter!=='all')recs=recs.filter(r=>r.kind===filter);
  if(limit)recs=recs.slice(0,limit);
  if(!recs.length)return '<div class="list"><div class="empty">저장된 기록이 없습니다.<br><small>작성한 서식은 보관함에 쌓입니다.</small></div></div>';
  return `<div class="list">${recs.map(r=>{const d=r.data;let pill='';
    if(r.kind==='tbm'){const n=lines(d.people).length,s=Object.keys(d.sigs||{}).length;pill=n?`<span class="pill ${s>=n?'ok':'amber'}">서명 ${s}/${n}</span>`:''}
    else if(r.kind==='permit')pill=`<span class="pill ${STATUS_PILL[d.status]||''}">${esc(d.status)}</span>`;
    else pill=`<span class="pill">${(d.items||[]).length}매</span>`;
    return `<button class="item" data-act="open" data-id="${r.id}"><span class="bx ${r.kind}">${ic(KIND_IC[r.kind])}</span><span class="t"><b>${esc(r.title)}</b><span>${KIND_NAME[r.kind]} · ${new Date(r.updated).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span></span>${pill}</button>`}).join('')}</div>`;
}
const n2=n=>String(n).padStart(2,'0');
const hhmm=t=>{const d=new Date(t);return `${pad(d.getHours())}:${pad(d.getMinutes())}`};
const DOCNO={tbm:'TBM',permit:'PTW',photo:'PHOTO'};
const docNo=r=>`${DOCNO[r.kind]}-${String(r.data.date||'').replace(/-/g,'').slice(2)||'—'}`;
const permitWait=d=>['req','chk','ok'].some(k=>!(d.psig||{})[k]);
function timeline(recs,limit){
  recs=recs.slice().sort((a,b)=>b.updated-a.updated).slice(0,limit);
  if(!recs.length)return '<div class="card"><div class="empty">저장된 기록이 없습니다.<br><small>작성한 서식은 여기에 시간순으로 쌓입니다.</small></div></div>';
  return `<div class="card"><div class="card-h"><h3 class="plain">현장 타임라인</h3><span class="eyebrow mute">RECENT</span></div><div class="tl">${recs.map(r=>{const d=r.data;let st,cls;
    if(r.kind==='tbm'){const n=lines(d.people).length,k=Object.keys(d.sigs||{}).length;[st,cls]=n&&k>=n?['서명 완료','ok']:[`서명 ${k}/${n}`,'amber']}
    else if(r.kind==='permit'){[st,cls]=d.status==='종료'?['작업 종료','ok']:permitWait(d)?['결재 대기','amber']:[d.status,'blue']}
    else [st,cls]=[`${(d.items||[]).length}매`,''];
    const sub=r.kind==='tbm'?`참석 ${lines(d.people).length}명 · ${esc(d.leader||'')}`:r.kind==='permit'?`${esc(d.place||'장소 미입력')} · ${esc(d.from||'')}~${esc(d.to||'')}`:`${esc(d.site||'')} · ${esc(d.author||'')}`;
    return `<button class="tli ${r.kind} ${cls}" data-act="open" data-id="${r.id}"><span class="tlh"><span class="mono">${hhmm(r.updated)} · ${docNo(r)}</span><span class="pill ${cls}">${st}</span></span><b>${esc(r.title)}</b><span class="tls">${sub}</span></button>`}).join('')}</div>
   <button class="btn sm ghost block" data-act="tab" data-v="arch" style="margin-top:6px">보관함 전체 보기 ${ic('chevron-right','s')}</button></div>`;
}
function homeView(st){
  const c=cfg(),pct=st.tbm&&st.ppl?Math.round(st.signed/st.ppl*100):0;
  const wait=st.recs.filter(r=>r.kind==='permit'&&r.data.date===today()&&permitWait(r.data)).length;
  const brief=`<div class="card brief">
    <div class="card-h"><div><span class="eyebrow">TODAY OVERVIEW</span><h2>금일 현장 안전 브리핑</h2></div><span class="pill ok dotp">서류 ${st.recs.filter(r=>r.date===today()).length}건</span></div>
    <div class="stat3">
     <button class="stat" data-act="tab" data-v="tbm"><span class="l">TBM 교육${ic('arrow-up-right','s')}</span>${st.tbm?`<span class="v mono">${pct}<small>%</small></span><span class="bar"><i style="width:${pct}%"></i></span><span class="s">${st.signed}/${st.ppl}명 서명</span>`:`<span class="v mono" style="color:var(--md)">--</span><span class="bar"><i style="width:0"></i></span><span class="s warn">미작성</span>`}</button>
     <button class="stat" data-act="tab" data-v="permit"><span class="l">작업허가${ic('arrow-up-right','s')}</span><span class="v mono">${n2(st.permits)}<small>건</small></span>${wait?`<span class="pill amber xs">결재 ${wait}건 대기</span>`:`<span class="s">${st.permits?`진행 ${st.live} · 종료 ${st.permits-st.live}`:'오늘 없음'}</span>`}</button>
     <button class="stat" data-act="tab" data-v="photo"><span class="l">사진대지${ic('arrow-up-right','s')}</span><span class="v mono">${n2(st.photos)}<small>매</small></span><span class="s">보드 자동합성</span></button>
    </div></div>`;
  return `${jobsCard()}
   <div class="sec-t eyebrow-t">QUICK FIELD ACTIONS <small>터치 즉시 실행</small></div>
   <button class="cta" data-act="quick-board"><span class="bx">${ic('camera','l')}</span><span><b>보드판 현장 카메라 <em>AUTO</em></b><span>현장명·공종·일시 보드 실시간 합성 촬영</span></span><span class="go">${ic('chevron-right')}</span></button>
   <div class="duo">
    <button class="qbtn" data-act="tab" data-v="tbm"><span class="bx dark">${ic('pen-line')}</span><span><b>TBM 전자서명</b><span>위험예지 · 자필서명</span></span></button>
    <button class="qbtn" data-act="tab" data-v="permit"><span class="bx amber">${ic('file-text')}</span><span><b>작업허가(PTW)</b><span>화기·밀폐 전자결재</span></span></button>
   </div>
   <div class="brief-wrap">${brief}</div>
   ${Promo.slot('app-home')}
   ${Member.get()?'':`<div class="notice" style="margin-top:14px"><span class="tag">비회원</span><div><b>PDF 보내기 무료 ${Member.free()}회 남음</b><p>구글 계정으로 로그인하면 계속 무료로 쓸 수 있습니다.</p><button class="btn sm dark" data-act="login">${ic('users','s')}로그인 / 가입</button></div></div>`}
   ${c.email?'':`<div class="notice" style="margin-top:14px"><span class="tag">설정</span><div><b>내 메일 주소를 등록하세요</b><p>등록하면 '내 메일로 보내기'를 누를 때 받는 사람이 자동으로 들어갑니다.</p><button class="btn sm dark" data-act="settings">${ic('mail','s')}메일 등록</button></div></div>`}
   <div style="height:14px"></div>${timeline(st.recs,5)}`;
}
function archView(recs){
  return `<div class="page-h"><div><h1>보관함</h1><p>이 휴대폰에 저장된 서류 ${recs.length}건</p></div></div>
   <div class="seg">${[['all','전체'],['tbm','TBM'],['permit','작업허가'],['photo','사진대지']].map(([k,n])=>`<button class="${S.arch===k?'on':''}" data-act="arch" data-v="${k}">${n}</button>`).join('')}</div>
   ${recentList(recs,S.arch)}<div class="arch-note">기록은 이 휴대폰 안에 저장됩니다. 앱을 지우면 함께 지워지니 중요한 기록은 PDF로 보내 두세요.</div>`;
}
function dock(d){
  return `<div class="dock">
   <button class="btn primary big" data-act="mail">${ic('mail')}저장하고 내 메일로 보내기</button>
   <div class="row">
    <button class="btn" data-act="preview">${ic('eye')}PDF 미리보기</button>
    <button class="btn" data-act="share">${ic('share-2')}다른 앱 공유</button>
    <button class="btn" data-act="device">${ic('file-down')}${isIOS?'파일 앱 저장':'PDF 저장'}</button>
   </div>
   <div class="sub"><button class="btn sm dark" data-act="save">${ic('save','s')}${d._id?'덮어쓰기':'저장'}</button><button class="btn sm ghost" data-act="new">${ic('file-plus','s')}새로 작성</button>${d._id?`<button class="btn sm ghost" data-act="copy">${ic('copy','s')}복사</button><button class="btn sm danger" data-act="del" aria-label="삭제">${ic('trash-2','s')}</button>`:''}</div>
   ${['tbm','permit','photo'].includes(S.tab)?`<button class="btn block xls" data-act="xlsx">${ic('file-down')}엑셀(xlsx)로 저장·보내기</button>`:''}
   ${d._id?'<div class="hint" style="text-align:center;margin-top:8px">보관함 기록을 수정 중입니다.</div>':''}
  </div>`;
}
function photoArea(ids,w){
  if(!(ids||[]).length)return `<button class="photobox" data-act="add-photo" data-v="camera">${ic('image-plus')}<span>현장 사진 촬영</span><small style="font-weight:500">회의·작업 장면을 남기면 증빙이 됩니다</small></button>
   <button class="btn sm ghost block" data-act="add-photo" data-v="gallery" style="margin-top:8px">${ic('images','s')}앨범에서 가져오기</button>`;
  return `<div class="thumbs">${ids.map(id=>`<div class="thumb">${PHOTO[id]?`<img src="${PHOTO[id]}">`:''}<button data-act="thumb-del" data-w="${w}" data-id="${id}" aria-label="사진 빼기">${ic('x')}</button></div>`).join('')}</div>
  <div class="addph"><button class="btn sm" data-act="add-photo" data-v="camera">${ic('camera','s')}촬영</button><button class="btn sm" data-act="add-photo" data-v="gallery">${ic('images','s')}앨범</button></div>`;
}

/* ---------- TBM ---------- */
function hzRow(r,i){
  if(S.hzEdit===i)return `<div class="hz-edit">
    <div class="row2"><label>작업<input data-row="${i}" data-f="task" value="${esc(r.task)}" placeholder="예: 옥상 배관 보수"></label><label>위험성<select data-row="${i}" data-f="l">${['상','중','하'].map(l=>`<option ${l===r.l?'selected':''}>${l}</option>`).join('')}</select></label></div>
    <label>위험요인<textarea data-row="${i}" data-f="r" rows="2">${esc(r.r)}</textarea></label>
    <label>안전대책<textarea data-row="${i}" data-f="m" rows="2">${esc(r.m)}</textarea></label>
    <label>담당자<input data-row="${i}" data-f="owner" value="${esc(r.owner)}"></label>
    <div style="display:flex;gap:8px"><button class="btn sm danger" data-act="row-del" data-i="${i}">${ic('trash-2','s')}삭제</button><button class="btn sm dark" data-act="hz-edit" data-i="-1" style="flex:1">${ic('check','s')}완료</button></div></div>`;
  return `<div class="hz ${r.ok?'ok':''}"><input type="checkbox" data-hzok="${i}" ${r.ok?'checked':''} aria-label="대책 확인"><div class="t"><b>${esc(r.r||r.task||'(위험요인 입력)')}</b><span>→ ${esc(r.m||'대책 입력')}</span>${r.task||r.owner?`<em>${esc(r.task)}${r.owner?' · 담당 '+esc(r.owner):''}</em>`:''}</div>
   <div class="side"><span class="lv ${esc(r.l)}">${{상:'고위험',중:'중위험',하:'저위험'}[r.l]||esc(r.l)}</span><button class="iconbtn" data-act="hz-edit" data-i="${i}" aria-label="수정">${ic('pencil','s')}</button></div></div>`;
}
function tbmForm(s){
  const t=tTopic(s),cu=s.topic===CUSTOM,people=lines(s.people),signed=people.filter(n=>s.sigs[n]).length,okN=s.rows.filter(r=>r.ok).length;
  const opts=topicsFor(s.ind).map(x=>`<option value="${x.id}" ${x.id===s.topic?'selected':''}>${esc(x.title)}</option>`).join('');
  const no=(s.date||today()).replace(/-/g,'').slice(2);
  const st1=!!(s.leader&&(s.site||s.place)),st2=s.rows.length>0&&okN===s.rows.length,st3=people.length>0&&signed===people.length;
  const tot=s.rows.length+people.length+1,pct=Math.round(((st1?1:0)+okN+signed)/Math.max(1,tot)*100);
  const step=!st1?1:!st2?2:3;
  return `<div class="card prog"><div class="card-h"><span class="eyebrow">STEP 0${step} / 03 · ${['회의 정보','위험요인 공유','참석자 서명'][step-1]}</span><b class="mono">${pct}% 완료</b></div>
   <h2>작업 전 안전점검회의 (TBM)</h2><p class="hint" style="margin:2px 0 12px">${esc(t.title)} · 일지 #${no}</p>
   <div class="steps">${[st1,st2,st3].map((ok,i)=>`<i class="${ok?'done':i+1===step?'now':''}"></i>`).join('')}</div></div>
  <div class="card"><div class="card-h"><h3>${ic('calendar')}회의 정보</h3></div>
   <div class="seg">${[['day','일일 TBM'],['week','주간 회의']].map(([k,n])=>`<button class="${s.mode===k?'on':''}" data-act="tmode" data-v="${k}">${n}</button>`).join('')}</div>
   ${chips(INDS,s.ind,'tind')}
   ${coField('tbm')}
   ${s.mode==='week'?`<label>주차<select data-k="week">${weekOptions(s.week)}</select></label>`
     :`<div class="row2"><label>일자<input type="date" data-k="date" value="${esc(s.date)}"></label><label>시간<input type="time" data-k="time" value="${esc(s.time)}"></label></div>`}
   <label>안전 주제<select data-k="topic" data-re="topic"><option value="${CUSTOM}" ${cu?'selected':''}>직접 작성 (현장 자체 주제)</option>${opts}</select></label>
   ${cu?`<label>주제명<input data-k="cTitle" value="${esc(s.cTitle||'')}" placeholder="예: 동절기 보일러실 일산화탄소 점검"></label>
     <label>안전수칙 <small>한 줄에 하나</small><textarea data-k="cRules" rows="3">${esc(s.cRules||'')}</textarea></label>
     <label>작업중지 기준 <small>(선택)</small><textarea data-k="cStop" rows="2">${esc(s.cStop||'')}</textarea></label>`:''}
   <div class="row2"><label>현장·부서<input data-k="site" value="${esc(s.site)}"></label><label>장소<input data-k="place" value="${esc(s.place)}"></label></div>
   <label style="margin:0">진행자<input data-k="leader" list="dl-roster" value="${esc(s.leader)}"></label>${rosterDatalist()}
  </div>
  <div class="card"><div class="card-h"><h3 class="plain">중점 위험요인 및 안전대책</h3><span class="pill ${okN&&okN===s.rows.length?'ok':'hi'}">${okN&&okN===s.rows.length?'전파 완료':'필수 전파'} ${okN}/${s.rows.length}</span></div>
   <div class="hint" style="margin-top:-6px">대책을 공유했으면 체크하세요. 연필을 누르면 고칠 수 있습니다.</div>
   ${s.rows.map(hzRow).join('')}
   <button class="btn sm ghost block" data-act="row-add">${ic('plus','s')}위험요인 추가</button>
   ${!cu&&t.rules&&t.rules.length?`<details class="more"><summary>핵심 안전수칙 ${t.rules.length}개${t.intro?' · 진행 멘트':''}</summary><ol class="rules">${t.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>${t.intro?`<div class="hint"><b>진행 멘트:</b> ${esc(t.intro)}</div>`:''}</details>`:''}
   <label style="margin:4px 0 0">건의·전달사항<textarea data-k="notes" rows="2">${esc(s.notes)}</textarea></label>
  </div>
  <div class="card"><div class="card-h"><h3 class="plain">참석 작업자 자필 서명부<small>미서명 작업자를 눌러 서명패드를 여세요</small></h3><span class="pill ${people.length&&signed===people.length?'ok':'navy'}">${signed}/${people.length}명</span></div>
   <div class="rpick"><button class="btn dark" data-act="roster" data-v="people">${ic('users','s')}명부에서 선택</button><span>${roster().length?`명부 ${roster().length}명`:'저장하면 참석자가 명부에 자동 등록'}</span></div>
   <details class="more" ${people.length?'':'open'}><summary>직접 입력 <small style="font-weight:500;color:var(--mute)">한 줄에 한 명</small></summary><textarea data-k="people" data-re="1" rows="3" placeholder="홍길동&#10;김철수">${esc(s.people)}</textarea></details>
   ${people.length?`<div class="sgrid">${people.map(n=>s.sigs[n]?`<button class="scard done" data-act="sign" data-v="${esc(n)}"><span><b>${esc(n)}</b><span>${esc(jobOf(n)||'참석')}</span></span><span class="sig"><img src="${s.sigs[n]}" alt=""><small>✓ 확인</small></span></button>`
     :`<button class="scard" data-act="sign" data-v="${esc(n)}"><span><b>${esc(n)}</b><span>${esc(jobOf(n)||'미서명')}</span></span><span class="need">서명하기</span></button>`).join('')}</div>`:''}
   <div class="signote"><b>화면 서명 안내</b><br>화면 서명도 전자서명법(제3조)에 따라 서명으로 효력이 있습니다. 다만 나중에 다툼이 생기면 <b>누가·언제 서명했는지</b>를 보여 줄 수 있어야 하므로 다음을 지켜 주세요.
    <ul><li>서명은 반드시 <b>본인이 직접</b> 합니다. 대리 서명은 종이 서명과 마찬가지로 인정되지 않습니다.</li><li>회의가 끝나면 바로 <b>내 메일로 보내기</b>를 누르세요. 메일 발송 시각이 작성 시점의 증거가 됩니다.</li><li>회의 장면을 <b>현장 사진</b>으로 함께 남기면 증거력이 높아집니다.</li><li>서명을 받은 뒤에는 내용을 고치지 마세요. 고쳐야 하면 서명을 다시 받습니다.</li></ul>
    <small>일반적인 안내이며 법률 자문이 아닙니다.</small></div>
  </div>
  <div class="card"><div class="card-h"><h3>${ic('camera')}회의 현장 사진</h3><small>${(s.photos||[]).length}장</small></div>${photoArea(s.photos,'tbm')}</div>
  ${dock(s)}`;
}

/* ---------- 작업허가 ---------- */
function permitForm(s){
  const k=permitKind(s.kind),A=apprLabels();const wl=s.kind==='밀폐공간'?'감시인':s.kind==='화기'?'화재감시자':'안전 확인자';
  const SK=['req','chk','ok','watch','close'],total=Object.values(k.items).flat().length,done=Object.keys(s.checks).filter(x=>s.checks[x]).length,P=s.psig||{};
  const apv=(key,role,name,fin)=>`<button class="apv ${fin?'fin':''} ${P[key]?'done':''}" data-act="psign" data-v="${key}"><small>${role}</small><b>${esc(name||'(이름 입력)')}</b>${P[key]?`<img src="${P[key]}" alt="">`:`<span class="btn ${fin?'primary':'dark'} sm">${fin?'승인 서명':'서명'}</span>`}</button>`;
  const sgn=(key,role,name)=>P[key]?`<button class="scard done" data-act="psign" data-v="${key}"><span><b>${esc(name||'')}</b><span>${role} · ${ic('check-circle-2','s')} 서명</span></span><span class="sig"><img src="${P[key]}" alt=""></span></button>`
    :`<button class="scard" data-act="psign" data-v="${key}"><span><b>${esc(name||'(이름 입력)')}</b><span>${role}</span></span><span class="need">서명하기</span></button>`;
  const wait=permitWait(s),badge=s.status==='종료'?'작업종료':wait?'결재대기':s.status==='작업 중'?'작업중':'승인완료';
  return `<div class="pass"><div class="pass-h"><div><span class="eyebrow">PERMIT TO WORK PASS</span><h2>${esc(k.title)}</h2></div><span class="pass-b ${wait&&s.status!=='종료'?'':'ok'}">${badge}</span></div>
   <div class="pass-g"><div><small>허가서 번호</small><b class="mono">PTW-${(s.date||today()).replace(/-/g,'')}</b></div><div><small>허가 유효시간</small><b class="mono gold">${esc(s.from||'--:--')} ~ ${esc(s.to||'--:--')}</b></div>
   <div class="wide"><small>작업 구역</small><b>${esc(s.place||'작업 장소를 입력하세요')}</b></div></div></div>
  <div class="card"><span class="lbl">위험작업 분류</span>
   <div class="kinds">${Object.keys(PERMIT_KINDS).map(x=>`<button class="kind ${x===s.kind?'on':''}" data-act="pkind" data-v="${esc(x)}">${ic(PERMIT_IC[x]||'shield-alert')}${esc(x)}</button>`).join('')}</div></div>
  ${tplCard(s)}
  <div class="card"><div class="card-h"><h3>${ic('file-text')}작업 정보</h3></div>
   <label>작업일<input type="date" data-k="date" value="${esc(s.date)}"></label><div class="row2"><label>시작<input type="time" data-k="from" value="${esc(s.from)}"></label><label>종료<input type="time" data-k="to" value="${esc(s.to)}"></label></div>
   <label>작업 장소<input data-k="place" value="${esc(s.place)}" placeholder="예: B2 기계실 배관 피트"></label>
   <label>작업 내용<textarea data-k="desc" rows="2">${esc(s.desc)}</textarea></label>
   <div class="row2"><label>작업 업체<input data-k="company" value="${esc(s.company)}"></label><label>작업책임자(신청)<input data-k="leader" list="dl-roster" value="${esc(s.leader)}"></label></div>
   <label>작업자 명단 <small>한 줄에 한 명</small><textarea data-k="crew" rows="2">${esc(s.crew)}</textarea></label>
   <div class="rpick" style="margin-top:-4px"><button class="btn sm dark" data-act="roster" data-v="crew">${ic('users','s')}명부에서 선택</button><span>${lines(s.crew).length}명</span></div>${rosterDatalist()}
   <div class="row2"><label>안전관리자<input data-k="safety" list="dl-roster" value="${esc(s.safety||'')}"></label><label>허가자(승인)<input data-k="approver" list="dl-roster" value="${esc(s.approver)}"></label></div>
   <label style="margin:0">${wl}<input data-k="watcher" list="dl-roster" value="${esc(s.watcher)}"></label></div>
  <div class="card"><div class="card-h"><h3 class="plain">현장 안전조치 이행 점검</h3><b class="mono ratio ${done===total?'ok':''}">${done} / ${total} (${Math.round(done/total*100)}%)</b></div><div class="bar big"><i style="width:${Math.round(done/total*100)}%"></i></div>
   ${Object.entries(k.items).map(([g,items])=>`<div class="cgrp">${g}</div>${items.map((it,i)=>{const key=g+'|'+i;return `<label class="chk"><input type="checkbox" data-chk="${esc(key)}" ${s.checks[key]?'checked':''}><span>${esc(it)}</span><em>PASS</em></label>`}).join('')}`).join('')}</div>
  ${k.gas?`<div class="card"><div class="card-h"><h3>${ic('wind')}가스 농도 측정</h3></div><div class="hint" style="margin-top:-6px">산소 18~23.5%, 탄산가스 1.5% 미만, CO 30ppm 미만, H₂S 10ppm 미만. 벗어나면 붉게 표시됩니다.</div>
   ${s.gas.map((g,i)=>`<div class="gas"><b>${g.t}</b><div class="row3" style="margin-top:6px"><label>시각<input type="time" data-gas="${i}" data-f="time" value="${esc(g.time)}"></label>${[['o2','산소(%)',v=>v<18||v>=23.5],['co2','CO₂(%)',v=>v>=1.5],['co','CO(ppm)',v=>v>=30],['h2s','H₂S(ppm)',v=>v>=10]].map(([f,n,bad])=>{const v=parseFloat(g[f]);return `<label>${n}<input data-gas="${i}" data-f="${f}" value="${esc(g[f])}" inputmode="decimal" class="${g[f]!==''&&!isNaN(v)&&bad(v)?'bad':''}"></label>`}).join('')}<label>측정자<input data-gas="${i}" data-f="by" value="${esc(g.by)}"></label></div></div>`).join('')}</div>`:''}
  <div class="card"><div class="card-h"><h3 class="plain">전자 결재선 · 현장 서명</h3><span class="pill ${SK.every(k=>P[k])?'ok':'navy'}">서명 <b>${SK.filter(k=>P[k]).length}</b> / 5</span></div>
   <div class="cgrp">3단계 결재</div>
   <div class="apvs">${apv('req',A[0],s.leader)}${apv('chk',A[1]+' · 안전',s.safety)}${apv('ok',A[2],s.approver,1)}</div>
   <div class="cgrp" style="margin-top:14px">현장 확인</div>
   <div class="sgrid">${sgn('watch',wl,s.watcher)}${sgn('close','종료 확인자',s.closer)}</div>
   <div class="hint" style="margin:10px 0 0">결재 서명은 허가서 결재란과 서명란에, 현장 확인 서명은 서명란에 들어갑니다. 종료 확인자는 작업이 끝난 뒤 서명하세요. 다시 누르면 새로 서명할 수 있습니다.</div></div>
  <div class="card"><div class="card-h"><h3>${ic('clipboard-check')}진행 상태</h3></div>
   <div class="seg">${['발행','작업 중','종료'].map(x=>`<button class="${s.status===x?'on':''}" data-act="pstatus" data-v="${x}">${x}</button>`).join('')}</div>
   <div class="row2"><label>종료 확인자<input data-k="closer" list="dl-roster" value="${esc(s.closer||'')}"></label><span></span></div>
   <label style="margin:0">종료 확인 메모<input data-k="closeNote" value="${esc(s.closeNote)}" placeholder="예: 17:40 잔불 확인 완료, 인원 4명 퇴장"></label></div>
  <div class="card"><div class="card-h"><h3>${ic('camera')}작업 사진</h3><small>${(s.photos||[]).length}장</small></div>${photoArea(s.photos,'permit')}</div>
  ${dock(s)}`;
}

/* ---------- 사진대지 ---------- */
function photoForm(s){
  return `<div class="page-h"><div><h1>사진대지</h1><p>사진을 모아 A4 PDF로 만듭니다</p></div><span class="pill navy">${s.layout==='pair'?'지적':'사진'} <b>${s.items.length}</b>${s.layout==='pair'?'건':'장'}</span></div>${Promo.slot('app-photo','ptop')}<div class="duo" style="margin-bottom:14px">
    <button class="qbtn dark" data-act="ph-add" data-v="camera"><span class="bx">${ic('camera')}</span><span><b>${s.layout==='pair'?'조치 전 촬영':'촬영해서 등록'}</b><span>찍자마자 추가</span></span></button>
    <button class="qbtn light" data-act="ph-add" data-v="gallery"><span class="bx">${ic('images')}</span><span><b>앨범에서</b><span>여러 장 선택</span></span></button></div>
   <div class="hint" style="margin-top:-6px">공사명·위치·일자 보드판을 넣으려면 <button class="linkbtn" data-act="tab" data-v="board">보드판 카메라</button>로 찍은 뒤 '사진대지로 보내기'를 누르세요.</div>
  <div class="card"><div class="card-h"><h3>${ic('file-text')}사진대지 정보</h3></div>
   <div class="row2"><label>제목<input data-k="title" value="${esc(s.title)}" placeholder="예: 12월 1주 안전점검"></label><label>작성일<input type="date" data-k="date" value="${esc(s.date)}"></label></div>
   <div class="row2"><label>현장<input data-k="site" value="${esc(s.site)}"></label><label>작성자<input data-k="author" value="${esc(s.author)}"></label></div>
   ${coField('photo')}
   <label style="margin:0 0 6px">양식</label><div class="seg" style="margin:0 0 10px">${[['list','일반 사진대지'],['pair','조치 전·후']].map(([k,n])=>`<button class="${(s.layout||'list')===k?'on':''}" data-act="ph-layout" data-v="${k}">${n}</button>`).join('')}</div>
   ${s.layout==='pair'?`<div class="hint" style="margin:0">지적한 곳(조치 전)을 먼저 찍고, 조치한 뒤 각 항목의 <b>조치 후</b> 칸에서 찍으면 PDF·엑셀에 나란히 들어갑니다. 한 장에 3건.</div>`
   :`<label style="margin:0 0 6px">한 장에 사진</label><div class="seg" style="margin:0">${[2,4,6].map(n=>`<button class="${+s.per===n?'on':''}" data-act="per" data-v="${n}">${n}장</button>`).join('')}</div>`}</div>
  ${s.layout==='pair'?pairList(s):`
  <div class="sec-t">사진 ${s.items.length}장 <small>순서대로 PDF에 들어갑니다</small></div>
   ${s.items.length>1?`<div class="ptools">
    <div class="pt-row"><span>${ic('sliders-horizontal','s')}순서</span><button class="chip" data-act="ph-sort" data-v="time">촬영 시간순</button><button class="chip" data-act="ph-sort" data-v="stage">단계순 (전→중→후)</button></div>
    <details><summary>${ic('list-checks','s')}여러 장 한 번에 입력</summary>
     <div class="row2" style="margin-top:8px"><select id="bulk-tag"><option value="">구분 (그대로)</option>${PHOTO_TAGS.map(t=>`<option>${t}</option>`).join('')}</select><input id="bulk-place" list="dl-place" placeholder="위치 (그대로)"></div>
     <input id="bulk-desc" list="dl-desc" placeholder="내용 (그대로)" style="margin-bottom:8px">
     <div class="row2"><button class="btn sm ghost" data-act="ph-bulk" data-v="blank">빈 칸에만 넣기</button><button class="btn sm dark" data-act="ph-bulk" data-v="all">전체에 덮어쓰기</button></div></details></div>`:''}
   ${photoDatalists(s)}
   ${s.items.length?s.items.map((it,i)=>`<div class="pcard"><div class="im">${PHOTO[it.photo]?`<img src="${PHOTO[it.photo]}" alt="">`:''}<span class="no">${i+1}</span>${it.tag?`<span class="tag">${esc(it.tag)}</span>`:''}</div><div class="bd">
     ${it.when?`<div class="when">${esc(it.when)}</div>`:''}
     <select data-item="${i}" data-f="tag" data-re="1">${['',...PHOTO_TAGS].map(t=>`<option value="${t}" ${t===it.tag?'selected':''}>${t||'구분 선택'}</option>`).join('')}</select>
     <div class="row2"><input data-item="${i}" data-f="place" list="dl-place" value="${esc(it.place||'')}" placeholder="위치"><input data-item="${i}" data-f="desc" list="dl-desc" value="${esc(it.desc||'')}" placeholder="내용"></div>
     <div class="ctl"><button class="iconbtn" data-act="mv" data-i="${i}" data-v="-1" aria-label="앞으로">${ic('chevron-left','s')}</button><button class="iconbtn" data-act="mv" data-i="${i}" data-v="1" aria-label="뒤로">${ic('chevron-right','s')}</button><button class="iconbtn" data-act="ph-edit" data-i="${i}" aria-label="회전·자르기">${ic('crop','s')}</button><button class="iconbtn del" data-act="item-del" data-i="${i}" aria-label="삭제">${ic('trash-2','s')}</button></div></div></div>`).join('')
     :`<div class="card"><div class="empty">위 버튼으로 사진을 찍으면 여기에 쌓입니다.</div></div>`}`}
  ${dock(s)}`;
}

/* 조치 전·후 목록 */
const BEFORE_TAGS=['조치 전','작업 전','위험요인'],AFTER_TAGS=['조치 후','작업 후'];
function pairList(s){
  const n=s.items.length,done=s.items.filter(i=>i.after&&i.after.photo).length;
  const canAuto=s.items.some(i=>AFTER_TAGS.includes(i.tag)&&!(i.after&&i.after.photo));
  return `<div class="sec-t">지적 ${n}건 <small>조치 완료 ${done} · 미조치 ${n-done}</small></div>
   ${canAuto?`<div class="ptools"><div class="pt-row"><span>${ic('link','s')}짝짓기</span><button class="chip" data-act="ph-autopair">'조치 후'·'작업 후' 사진을 전 사진과 자동으로 잇기</button></div></div>`:''}
   ${photoDatalists(s)}
   ${n?s.items.map((it,i)=>{const af=it.after||{};return `<div class="pcard pr"><div class="bd">
     <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b class="mono">${String(i+1).padStart(2,'0')}</b><span class="st ${af.photo?'ok':''}">${af.photo?'조치 완료':'미조치'}</span>${it.tag&&!BEFORE_TAGS.includes(it.tag)?`<span class="st">${esc(it.tag)}</span>`:''}<span style="flex:1"></span><small class="when" style="margin:0">${esc(it.when||'')}</small></div>
     <div class="pair"><div class="im">${PHOTO[it.photo]?`<img src="${PHOTO[it.photo]}" alt="">`:''}<span class="lb">조치 전</span><button class="x ed" data-act="ph-edit" data-i="${i}" aria-label="조치 전 사진 회전·자르기">${ic('crop')}</button></div>
      <div class="im">${af.photo?`${PHOTO[af.photo]?`<img src="${PHOTO[af.photo]}" alt="">`:''}<span class="lb af">조치 후</span><button class="x ed" data-act="ph-edit" data-i="${i}" data-w="after" aria-label="조치 후 사진 회전·자르기">${ic('crop')}</button><button class="x" data-act="ph-after-del" data-i="${i}" aria-label="조치 후 사진 빼기">${ic('x')}</button>`
       :`<div class="slot"><b>조치 후 사진</b><button class="btn sm dark" data-act="ph-after" data-i="${i}" data-v="camera">${ic('camera','s')}촬영</button><button class="btn sm" data-act="ph-after" data-i="${i}" data-v="gallery">${ic('images','s')}앨범</button></div>`}</div></div>
     <input data-item="${i}" data-f="place" list="dl-place" value="${esc(it.place||'')}" placeholder="위치" style="margin-top:8px">
     <div class="row2"><input data-item="${i}" data-f="desc" list="dl-desc" value="${esc(it.desc||'')}" placeholder="지적 내용"><input data-after="${i}" value="${esc(af.desc||'')}" placeholder="조치 내용"${af.photo?'':' disabled'}></div>
     <div class="ctl"><button class="iconbtn" data-act="mv" data-i="${i}" data-v="-1" aria-label="앞으로">${ic('chevron-left','s')}</button><button class="iconbtn" data-act="mv" data-i="${i}" data-v="1" aria-label="뒤로">${ic('chevron-right','s')}</button><button class="iconbtn del" data-act="item-del" data-i="${i}" aria-label="삭제">${ic('trash-2','s')}</button></div></div></div>`}).join('')
   :`<div class="card"><div class="empty">위 버튼으로 지적한 곳(조치 전)을 찍으면 여기에 쌓입니다.</div></div>`}`;
}
/* '조치 후' 태그 사진을 앞쪽의 '조치 전' 사진과 이어 붙이기 (같은 위치 우선) */
function autoPair(d){
  let n=0;const items=d.items;
  for(let k=0;k<items.length;k++){const a=items[k];if(!AFTER_TAGS.includes(a.tag)||(a.after&&a.after.photo))continue;
    const free=items.filter((b,j)=>j!==k&&!AFTER_TAGS.includes(b.tag)&&!(b.after&&b.after.photo)&&itemTime(b)<=itemTime(a)+6e4);
    const pref=a.tag==='작업 후'?'작업 전':'조치 전';
    const b=free.find(b=>b.tag===pref&&a.place&&b.place===a.place)||free.filter(b=>b.tag===pref).pop()||free.find(b=>a.place&&b.place===a.place);
    if(!b)continue;b.after={photo:a.photo,when:a.when,t:a.t,desc:a.desc&&a.desc!==b.desc?a.desc:''};items.splice(k,1);k--;n++}
  return n;
}

/* 사진대지 편의: 자동완성 · 정렬 · 일괄 입력 */
let phHist={place:[],desc:[]};
async function loadPhotoHistory(){const recs=(await DB.all('records')).filter(r=>r.kind==='photo').sort((a,b)=>b.updated-a.updated);
  const pick=f=>[...new Set(recs.flatMap(r=>(r.data.items||[]).map(i=>(i[f]||'').trim())).filter(Boolean))].slice(0,40);phHist={place:pick('place'),desc:pick('desc')}}
function photoDatalists(s){const u=f=>[...new Set([...s.items.map(i=>(i[f]||'').trim()),...phHist[f]].filter(Boolean))].slice(0,50);
  return `<datalist id="dl-place">${u('place').map(v=>`<option value="${esc(v)}">`).join('')}</datalist><datalist id="dl-desc">${u('desc').map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`}
const itemTime=it=>{if(it.t)return it.t;const m=String(it.when||'').match(/(\d{2,4})\.(\d{1,2})\.(\d{1,2})\D+(\d{1,2}):(\d{2})/);if(!m)return 0;const y=+m[1]<100?2000+ +m[1]:+m[1];return new Date(y,m[2]-1,+m[3],+m[4],+m[5]).getTime()};
const STAGE_ORDER=['현장 전경','작업 전','조치 전','작업 중','위험요인','작업 후','조치 후','교육·TBM','기타',''];

/* ---------- 입력 반영 ---------- */
view.addEventListener('input',e=>{
  const el=e.target;
  if(S.tab==='board'){boardInput(el);return}
  const d=D();if(!d)return;
  if(el.dataset.k){d[el.dataset.k]=el.value;if(el.dataset.k==='people'){const ppl=lines(el.value);for(const n in d.sigs)if(!ppl.includes(n)){delete d.sigs[n];if(d.sigT)delete d.sigT[n]}}}
  else if(el.dataset.row)d.rows[+el.dataset.row][el.dataset.f]=el.value;
  else if(el.dataset.hzok)d.rows[+el.dataset.hzok].ok=el.checked;
  else if(el.dataset.gas){d.gas[+el.dataset.gas][el.dataset.f]=el.value;el.classList.remove('bad')}
  else if(el.dataset.item)d.items[+el.dataset.item][el.dataset.f]=el.value;
  else if(el.dataset.co){setFormCo(el.dataset.co,el.value);return}
  else if(el.dataset.extra){(d.extra=d.extra||{})[el.dataset.extra]=el.value}
  else if(el.dataset.after){const it=d.items[+el.dataset.after];if(it.after)it.after.desc=el.value}
  else if(el.dataset.chk){d.checks[el.dataset.chk]=el.checked;}
  saveDrafts();
});
view.addEventListener('change',e=>{
  const el=e.target,d=D();if(!d||S.tab==='board')return;
  if(el.dataset.re==='topic'&&el.value!==CUSTOM){d.rows=topicRows(topicById(el.value))}
  if(el.dataset.gas){const y=scrollY;render().then(()=>scrollTo(0,y));return}
  if(el.dataset.re||el.dataset.chk||el.dataset.hzok||el.tagName==='SELECT'&&el.dataset.k==='week'){if(el.dataset.k==='week'&&d.topic!==CUSTOM){d.topic=suggestTopic(d.ind,d.week);d.rows=topicRows(topicById(d.topic))}saveDrafts();const y=scrollY;render().then(()=>scrollTo(0,y))}
});

/* ---------- 버튼 ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,v=b.dataset.v,d=D();
  if(a.startsWith('bd-')){try{return await boardAct(a,v)}catch(err){console.error(err);return toast('문제가 생겼습니다: '+(err.message||err))}}
  try{switch(a){
   case 'tab':return go(v);
   case 'settings':return settings();
   case 'roster':return pickRoster(v||null);
   case 'login':await Member.prompt();return render();
   case 'job-new':if($('.modal'))history.back();return setTimeout(jobNew,$('.modal')?80:0);
   case 'job-all':return jobAll();
   case 'job-open':{const id=b.dataset.id;if($('.modal')){history.back();return setTimeout(()=>jobOpen(id),80)}return jobOpen(id)}
   case 'quick-cam':{go('photo');return addItems('camera')}
   case 'quick-board':{await Ads.interstitial({gap:AD_CFG.CAM_GAP});if(!BD.set.length){BD.next.stage='작업 전';saveBoard()}go('board');return boardAdd('camera')}
   case 'arch':S.arch=v;return render();
   case 'open':return openRecord(b.dataset.id);
   case 'tmode':d.mode=v;break;
   case 'tind':d.ind=v;if(d.topic!==CUSTOM&&!topicById(d.topic).ind.includes(v)){d.topic=suggestTopic(v,d.week);d.rows=topicRows(topicById(d.topic))}break;
   case 'hz-edit':S.hzEdit=+b.dataset.i;break;
   case 'row-add':d.rows.push({task:'',r:'',l:'중',m:'',owner:''});S.hzEdit=d.rows.length-1;break;
   case 'row-del':d.rows.splice(+b.dataset.i,1);S.hzEdit=-1;break;
   case 'sign':return signPad(v,png=>{S.docs.tbm.sigs[v]=png});
   case 'pkind':if(v===d.kind)return;d.kind=v;d.checks={};break;
   case 'form-custom':return formCustom();
   case 'tpl-use':d.tpl=v;if(v)toast(`'${(tplOf(d)||{}).name}' 서식으로 출력합니다`);break;
   case 'tpl-new':return tplNew();
   case 'tpl-edit':return tplEdit(v);
   case 'tpl-del':return tplDelete(v);
   case 'pstatus':d.status=v;break;
   case 'psign':{const who={req:d.leader,chk:d.safety,ok:d.approver,watch:d.watcher,close:d.closer}[v];if(!(who||'').trim())return toast('먼저 이름을 입력하세요');
     return signPad(who,png=>{(S.docs.permit.psig=S.docs.permit.psig||{})[v]=png})}
   case 'per':d.per=+v;break;
   case 'ph-layout':d.layout=v;if(v==='pair'){const n=autoPair(d);if(n)toast(`조치 전·후 ${n}쌍을 자동으로 이었습니다`)}break;
   case 'ph-autopair':{const n=autoPair(d);toast(n?`${n}쌍을 이었습니다`:'이을 사진을 찾지 못했습니다');break}
   case 'ph-after':{const i=+b.dataset.i;const ph=await takePhotos(v);if(!ph.length)return;const x=ph[0],it=S.docs.photo.items[i];
     it.after={photo:x.id,t:x.t.getTime(),when:`${fmtShort(isoDate(x.t))} ${pad(x.t.getHours())}:${pad(x.t.getMinutes())}`,desc:(it.after&&it.after.desc)||''};
     if(ph.length>1)toast('첫 번째 사진만 조치 후로 넣었습니다');else toast(`${i+1}번 조치 완료`);break}
   case 'ph-edit':{const it=d.items[+b.dataset.i],tg=b.dataset.w==='after'?it.after:it;if(!tg||!tg.photo)return;
     return editPhoto(tg.photo,async(nid,back)=>{if(back){tg.photo=nid;delete tg.orig}else{tg.orig=tg.orig||tg.photo;tg.photo=nid}
       saveDrafts();await new Promise(r=>setTimeout(r,60));const y=scrollY;await render();scrollTo(0,y);toast(back?'원본 사진으로 되돌렸습니다':'사진을 고쳤습니다')},tg.orig)}
   case 'ph-after-del':if(!await ask('조치 후 사진을 뺄까요?'))return;d.items[+b.dataset.i].after=null;break;
   case 'ph-sort':{const idx=new Map(d.items.map((x,i)=>[x,i]));
     if(v==='time')d.items.sort((a,b)=>(itemTime(a)-itemTime(b))||idx.get(a)-idx.get(b));
     else d.items.sort((a,b)=>(STAGE_ORDER.indexOf(a.tag||'')-STAGE_ORDER.indexOf(b.tag||''))||(itemTime(a)-itemTime(b))||idx.get(a)-idx.get(b));
     toast(v==='time'?'촬영 시간순으로 정렬했습니다':'작업 전 → 중 → 후 순서로 정렬했습니다');break}
   case 'ph-bulk':{const tag=$('#bulk-tag').value,place=$('#bulk-place').value.trim(),desc=$('#bulk-desc').value.trim();
     if(!tag&&!place&&!desc)return toast('넣을 값을 먼저 입력하세요');
     if(v==='all'&&!await ask(`사진 ${d.items.length}장 모두에 덮어쓸까요?`,'덮어쓰기'))return;
     let n=0;for(const it of d.items){let c=0;const put=(f,val)=>{if(val&&(v==='all'||!(it[f]||'').trim())){it[f]=val;c=1}};put('tag',tag);put('place',place);put('desc',desc);n+=c}
     toast(`${n}장에 넣었습니다`);break}
   case 'ph-add':return addItems(v);
   case 'item-del':if(!await ask('이 사진을 사진대지에서 뺄까요?'))return;d.items.splice(+b.dataset.i,1);break;
   case 'mv':{const i=+b.dataset.i,j=i+(+v);if(j<0||j>=d.items.length)return;[d.items[i],d.items[j]]=[d.items[j],d.items[i]];break}
   case 'add-photo':{const ph=await takePhotos(v);if(!ph.length)return;d.photos=[...(d.photos||[]),...ph.map(x=>x.id)];break}
   case 'thumb-del':d.photos=d.photos.filter(x=>x!==b.dataset.id);break;
   case 'save':return saveRecord();
   case 'new':if(!await ask('지금 화면을 비우고 새로 작성할까요? (보관함에 저장한 기록은 그대로 남습니다)'))return;S.docs[S.tab]=newDoc(S.tab);S.hzEdit=-1;break;
   case 'copy':{const c=clone(d);c._id=null;if(S.tab==='tbm'){c.sigs={};c.sigT={};c.photos=[];c.date=today();c.week=isoWeek(new Date());c.rows.forEach(r=>r.ok=false)}else if(S.tab==='permit'){c.date=today();c.status='발행';c.checks={};c.psig={};c.closer='';c.closeNote='';c.photos=[]}else{c.date=today();c.items=[]}S.docs[S.tab]=c;toast('복사본을 만들었습니다');break}
   case 'del':if(!await ask('보관함에서 이 기록을 삭제할까요?'))return;await DB.del('records',d._id);S.docs[S.tab]=newDoc(S.tab);toast('삭제했습니다');gcPhotos();break;
   case 'preview':return output('preview');
   case 'mail':return output('mail');
   case 'share':return output('share');
   case 'device':return output('device');
   case 'xlsx':return xlsxOut();
   default:return;
  }}catch(err){console.error(err);toast('문제가 생겼습니다: '+(err.message||err));return}
  saveDrafts();const y=scrollY;await render();if(!['new','copy','del','pkind'].includes(a))scrollTo(0,y);
});

async function addItems(mode){
  const d=S.docs.photo;const ph=await takePhotos(mode);if(!ph.length)return;
  for(const x of ph)d.items.push({photo:x.id,t:x.t.getTime(),tag:d.layout==='pair'?'조치 전':'',place:'',desc:'',when:`${fmtShort(isoDate(x.t))} ${pad(x.t.getHours())}:${pad(x.t.getMinutes())}`});
  saveDrafts();await render();
  toast(`사진 ${ph.length}장 등록 · 총 ${d.items.length}장`);
  window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});
}

/* ---------- 보관함 저장/열기 ---------- */
async function saveRecord(quiet){
  const d=D(),kind=S.tab;if(kind==='photo'&&!d.items.length)return toast('사진을 먼저 등록하세요');
  const id=d._id||uid('r');const data=clone(d);delete data._id;
  await DB.put('records',{id,kind,title:docTitle(kind,d),date:d.date||today(),updated:Date.now(),data});
  if(kind==='tbm')learnRoster([...lines(d.people),d.leader]);else if(kind==='permit')learnRoster([...lines(d.crew),d.leader,d.safety,d.watcher,d.closer]);
  d._id=id;saveDrafts();if(quiet)return;const y=scrollY;await render();scrollTo(0,y);toast('보관함에 저장했습니다');
}
async function openRecord(id){
  const r=await DB.get('records',id);if(!r)return;
  const cur=S.docs[r.kind];
  if(cur&&!cur._id&&JSON.stringify(cur)!==JSON.stringify(newDoc(r.kind))&&!await ask('작성 중인 내용이 있습니다. 보관함 기록을 열면 작성 중인 내용은 사라집니다. 열까요?'))return;
  S.docs[r.kind]=Object.assign(newDoc(r.kind),clone(r.data),{_id:r.id});saveDrafts();S.tab='';go(r.kind);
}

/* ---------- 출력: 미리보기 · 메일 · 공유 · 저장 ---------- */
async function output(how){
  const kind=S.tab,d=D();
  if(kind==='photo'&&!d.items.length)return toast('사진을 먼저 등록하세요');
  const send=how!=='preview';/* 메일·공유·저장 = 'PDF 보내기' (비회원 무료 횟수·전면 광고 대상) */
  if(send&&!await Member.gate())return;
  if(how==='mail')await saveRecord(true);/* 보내는 내용 = 보관함 기록 */
  const demo=!!window.SH_PREVIEW&&how!=='preview';if(demo)how='preview';/* Claude 미리보기: 메일·공유·다운로드가 막혀 있어 PDF 화면만 보여 줌 */
  if(kind==='photo'&&!d.items.length)return toast('사진을 먼저 등록하세요');
  await loadPhotos(photoIds(d));
  const title=docTitle(kind,d),name=safeName(title)+'.pdf';
  const T=kind==='permit'?tplOf(d):null;
  const {pdf,pages}=await busy('PDF 만드는 중…',()=>T?tplToPdf(T,d):sheetsToPdf(SHEETS[kind](d)));
  if(send){Member.used();await Ads.interstitial()}
  if(how==='preview')return modal(`<h3>${esc(title)}</h3>${demo?'<div class="demo">테스트 화면에서는 메일·공유·저장이 막혀 있어 PDF 모양만 보여 드립니다. 실제 설치한 앱에서는 이 PDF가 메일에 첨부됩니다.</div>':''}<div class="preview">${pages.map(p=>`<img src="${p}">`).join('')}</div>
    <div style="display:grid;grid-template-columns:${window.SH_PREVIEW?'1fr':'1fr 1fr'};gap:8px;margin-top:10px">${window.SH_PREVIEW?'':'<button class="btn" data-act="m-open">PDF 앱으로 열기</button>'}<button class="btn dark" data-act="m-close">닫기</button></div>`,m=>{
      const o=m.querySelector('[data-act=m-open]');if(o)o.onclick=()=>openPdf(pdf,name).catch(err=>toast('열 수 있는 PDF 앱이 없습니다'))});
  if(!d._id)await saveRecord(true);
  if(!isNative){/* 아이폰·웹: 공유 창은 사용자가 직접 누른 순간에만 열 수 있음 → 준비 후 한 번 더 누르기 */
    const label={mail:'메일 보내기',share:'공유하기',device:isIOS?'파일 앱에 저장':'PDF 저장'}[how];
    return modal(`<h3>PDF가 준비됐습니다</h3><div class="hint">${esc(title)} · ${pages.length}쪽</div>${how==='mail'?`<div class="hint">다음 화면에서 <b>메일</b>을 고르면 PDF가 첨부된 새 메일이 열립니다.${cfg().email?` 받는 사람에 <b>${esc(cfg().email)}</b>을 넣으세요.`:''}</div>`:''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="go">${label}</button></div>`,m=>{
      m.querySelector('[data-x=go]').onclick=async()=>{try{
        if(how==='mail'){const c=cfg();await sendMail(pdf,name,`[${KIND_NAME[kind]}] ${title}`,`${title}\n${c.site||c.company||''}\n\n무료 현장서류 앱에서 보냄`)}
        else if(how==='share')await sharePdf(pdf,name,title);
        else{const w=await savePdfToDevice(pdf,name);if(w)toast(`${w}에 저장했습니다`)}
        history.back()}catch(err){toast('보내지 못했습니다: '+(err.message||err))}}})}
  if(how==='mail'){const c=cfg();if(!c.email&&!await ask('내 메일 주소가 등록되지 않았습니다. 받는 사람을 직접 입력할까요?\n(설정에서 등록하면 자동으로 들어갑니다)'))return settings();
    return sendMail(pdf,name,`[${KIND_NAME[kind]}] ${title}`,`${title}\n${c.site||c.company||''}\n\n무료 현장서류 앱에서 보냄`)}
  if(how==='share')return sharePdf(pdf,name,title);
  if(how==='device'){const where=await savePdfToDevice(pdf,name);if(where)toast(`${where} 폴더에 저장했습니다`);return}
}

/* 사진대지 엑셀: 방법 고르기 → (PDF와 같이) 무료 횟수·전면 광고 → 메일/공유/저장 */
function xlsxOut(){
  const d=D(),kind=S.tab;if(kind==='photo'&&!d.items.length)return toast('사진을 먼저 등록하세요');
  const desc={photo:`사진 ${(d.items||[]).length}장이 칸 안에 들어간 A4 인쇄용 엑셀 파일(.xlsx)입니다. 엑셀에서 위치·내용을 고쳐 쓸 수 있습니다.`,
    tbm:'TBM 일지(위험요인·대책, 참석자 서명, 현장 사진)를 A4 인쇄용 엑셀 파일(.xlsx)로 만듭니다. 엑셀에서 내용을 고쳐 쓸 수 있습니다.',
    permit:'작업허가서(점검 항목, 결재·서명, 가스 측정, 작업 사진)를 A4 인쇄용 엑셀 파일(.xlsx)로 만듭니다. 엑셀에서 내용을 고쳐 쓸 수 있습니다.'}[kind];
  const m=modal(`<h3>${ic('file-down')} 엑셀로 내보내기</h3><div class="hint">${desc}</div>
   <div style="display:grid;gap:8px;margin-top:10px"><button class="btn primary" data-x="mail">${ic('mail')}내 메일로 보내기</button>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" data-x="share">${ic('share-2')}다른 앱 공유</button><button class="btn" data-x="device">${ic('file-down')}${isIOS?'파일 앱 저장':'휴대폰에 저장'}</button></div>
   <button class="btn ghost" data-act="m-close">닫기</button></div>`);
  m.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{history.back();setTimeout(()=>xlsxSend(b.dataset.x),80)});
}
async function xlsxSend(how){
  const kind=S.tab,d=D();
  if(!await Member.gate())return;
  if(how==='mail')await saveRecord(true);
  await loadPhotos(photoIds(d));
  const title=docTitle(kind,d),name=safeName(title)+'.xlsx';
  let f;try{f=await busy('엑셀 만드는 중…',()=>XLSX_FN[kind](d))}catch(e){return toast('엑셀을 만들지 못했습니다: '+(e.message||e))}
  Member.used();await Ads.interstitial();
  const kb=Math.round(f.size/1024),sz=kb>1024?(kb/1024).toFixed(1)+'MB':kb+'KB';
  if(window.SH_PREVIEW)return modal(`<h3>엑셀 파일이 만들어졌습니다</h3><div class="demo">테스트 화면에서는 메일·공유가 막혀 있습니다. 실제 앱에서는 이 파일이 메일에 첨부됩니다.</div><div class="hint">${esc(name)} · ${sz}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><a class="btn" href="${f.output('bloburl')}" download="${esc(name)}">내려받기 시도</a><button class="btn dark" data-act="m-close">닫기</button></div>`);
  if(!d._id)await saveRecord(true);
  const c=cfg(),subj=`[${KIND_NAME[kind]}·엑셀] ${title}`,body=`${title}\n${c.site||c.company||''}\n\n무료 현장서류 앱에서 보냄`;
  const run=async()=>{
    if(how==='mail')await sendMail(f,name,subj,body);
    else if(how==='share')await sharePdf(f,name,title);
    else{const w=await savePdfToDevice(f,name);if(w)toast(`${w}에 저장했습니다`)}};
  if(!isNative)return modal(`<h3>엑셀이 준비됐습니다</h3><div class="hint">${esc(name)} · ${sz}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="go">${{mail:'메일 보내기',share:'공유하기',device:isIOS?'파일 앱에 저장':'저장'}[how]}</button></div>`,mm=>{
      mm.querySelector('[data-x=go]').onclick=async()=>{try{await run();history.back()}catch(err){toast('보내지 못했습니다: '+(err.message||err))}}});
  if(how==='mail'&&!c.email&&!await ask('내 메일 주소가 등록되지 않았습니다. 받는 사람을 직접 입력할까요?\n(설정에서 등록하면 자동으로 들어갑니다)'))return settings();
  try{await run()}catch(err){toast('보내지 못했습니다: '+(err.message||err))}
}

/* ---------- 모달 · 서명 · 설정 ---------- */
function modal(html,onMount){
  $('.modal')?.remove();const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="box">${html}</div>`;
  m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.act==='m-close'){e.stopPropagation();history.back()}});
  document.body.appendChild(m);history.pushState({tab:S.tab,modal:1},'');onMount&&onMount(m);return m;
}
function signPad(name,onOk){
  const m=modal(`<h3>${esc(name)} 서명</h3><canvas class="sigpad"></canvas><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:10px"><button class="btn" data-x="clear">지우기</button><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="ok">확인</button></div>`);
  const c=m.querySelector('canvas');const r=c.getBoundingClientRect();const k=window.devicePixelRatio||1;c.width=r.width*k;c.height=r.height*k;
  const g=c.getContext('2d');g.scale(k,k);g.lineWidth=3;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#111';let drawing=false,dirty=false;
  const pt=e=>{const b=c.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  c.onpointerdown=e=>{drawing=true;dirty=true;c.setPointerCapture(e.pointerId);g.beginPath();g.moveTo(...pt(e))};
  c.onpointermove=e=>{if(!drawing)return;g.lineTo(...pt(e));g.stroke()};
  c.onpointerup=()=>drawing=false;
  m.querySelector('[data-x=clear]').onclick=()=>{g.clearRect(0,0,c.width,c.height);dirty=false};
  m.querySelector('[data-x=ok]').onclick=()=>{if(!dirty)return toast('서명해 주세요');
    const o=document.createElement('canvas');o.width=300;o.height=Math.round(300*c.height/c.width);o.getContext('2d').drawImage(c,0,0,o.width,o.height);
    onOk(o.toDataURL('image/png'));saveDrafts();history.back();setTimeout(()=>{const y=scrollY;render().then(()=>scrollTo(0,y))},50)};
}
function settings(){
  const c=cfg();
  const me=Member.get();
  const m=modal(`<h3>설정</h3>
   <div class="notice" style="background:${me?'var(--ok-bg)':'var(--amber0)'};border-color:${me?'#A7F3D0':'#FDE68A'}"><span class="tag" style="${me?'background:var(--ok);color:#fff':''}">${me?'회원':'비회원'}</span><div style="flex:1">${me?`<b>${esc(me.name||me.email)}</b><p>${esc(me.email||'')} · saftyhub.kr 계정</p><button class="btn sm ghost" data-x="logout">로그아웃</button><button class="btn sm ghost" data-x="delacc" style="color:#b91c1c">회원 탈퇴</button>`
     :`<b>PDF 보내기 무료 ${Member.free()}회 남음</b><p>구글 계정으로 로그인하면 계속 무료로 쓸 수 있습니다.</p><button class="btn sm dark" data-x="login">${ic('users','s')}로그인 / 가입</button>`}</div></div>
   <label>내 메일 주소 <small>'내 메일로 보내기' 받는 사람</small><input type="email" id="c-email" value="${esc(c.email)}" placeholder="example@gmail.com"></label>
   <div class="row2"><label>내 이름<input id="c-name" value="${esc(c.name)}"></label><label>회사<input id="c-company" value="${esc(c.company)}"></label></div>
   <label>현장 목록 <small>한 줄에 '현장명 / 업체명 / 작성자'</small><textarea id="c-sites" rows="3" placeholder="OO센터 리모델링 / (주)세이프건설 / 김안전">${esc(sitesOf(c).map(x=>{const co=(c.siteCo||{})[x]||'',by=(c.siteBy||{})[x]||'';return by?`${x} / ${co} / ${by}`:co?`${x} / ${co}`:x}).join('\n'))}</textarea></label>
   <button class="btn sm ghost block" data-x="roster" style="margin:-2px 0 12px">${ic('users','s')}작업자 명부 관리 (${roster().length}명)</button>
   <label>업종<select id="c-ind">${INDS.map(i=>`<option ${i===c.ind?'selected':''}>${i}</option>`).join('')}</select></label>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button class="btn" data-act="m-close">닫기</button><button class="btn primary" data-x="save">저장</button></div>
   ${typeof Jobs!=='undefined'&&Jobs.blockedCount()?`<div class="hint" style="text-align:center;margin-top:10px">채용공고 차단·신고 ${Jobs.blockedCount()}건 <button class="btn sm ghost" data-x="unblk">모두 다시 보기</button></div>`:''}
   <div class="hint" style="text-align:center;margin-top:14px">무료 현장서류 · saftyhub.kr · <a href="https://saftyhub-star.github.io/safetyhub-field/privacy.html" target="_blank" rel="noopener">개인정보처리방침</a></div>`);
  m.querySelector('[data-x=unblk]')?.addEventListener('click',()=>{Jobs.unblockAll();history.back();toast('차단한 공고를 다시 보여 줍니다');jobsRefresh&&jobsRefresh(true)});
  m.querySelector('[data-x=roster]').onclick=()=>{history.back();setTimeout(()=>pickRoster(null),80)};
  m.querySelector('[data-x=login]')?.addEventListener('click',()=>{history.back();setTimeout(()=>Member.prompt().then(()=>render()),80)});
  m.querySelector('[data-x=delacc]')?.addEventListener('click',async()=>{
    if(!await ask('회원 탈퇴를 하면 세이프티허브 계정이 완전히 삭제됩니다.\n\n· saftyhub.kr 홈페이지 회원도 함께 탈퇴됩니다 (같은 계정)\n· 내가 올린 채용공고와 홈페이지에 저장한 내 정보가 삭제됩니다\n· 이 폰에 저장된 서류 기록은 그대로 남습니다\n\n탈퇴할까요?','탈퇴하기'))return;
    try{await busy('탈퇴 처리 중…',()=>Member.deleteAccount());history.back();toast('탈퇴했습니다. 그동안 이용해 주셔서 감사합니다');setTimeout(render,50)}catch(e){toast(e.message||'탈퇴하지 못했습니다')}});
  m.querySelector('[data-x=logout]')?.addEventListener('click',async()=>{if(!await ask('로그아웃할까요?'))return;await Member.logout();history.back();setTimeout(render,50)});
  m.querySelector('[data-x=save]').onclick=()=>{
    const email=$('#c-email').value.trim();if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return toast('메일 주소를 확인하세요');
    const siteCo={},siteBy={},sites=lines($('#c-sites').value).map(l=>{const ps=l.split('/').map(x=>x.trim());const k=ps[0];if(!k)return '';
      if(ps.length>=3){siteBy[k]=ps.pop();if(!siteBy[k])delete siteBy[k]}const co=ps.slice(1).join('/').trim();if(co)siteCo[k]=co;return k}).filter(Boolean);
    const site=sites.includes(c.site)?c.site:(sites[0]||'');store.set('cfg',{email,name:siteBy[site]||$('#c-name').value.trim(),company:siteCo[site]||$('#c-company').value.trim(),sites,siteCo,siteBy,site,ind:$('#c-ind').value});
    history.back();toast('저장했습니다');setTimeout(render,50)};
}

history.replaceState({tab:'home'},'');
render();
/* 카메라 중에 앱이 내려갔다가 다시 켜진 경우: 찍은 사진을 원래 화면에 넣어 줌 */
if(isNative){const AppP=plug('App');AppP&&AppP.addListener('appRestoredResult',async ev=>{
  const pc=store.get('pendingCam',null);store.set('pendingCam',null);
  if(!ev||ev.pluginId!=='Camera'||!ev.success||!ev.data||!ev.data.dataUrl)return;
  const tab=pc&&pc.tab||'photo',t=new Date(),id=await savePhoto(await processPhoto(ev.data.dataUrl,1600,.85));
  if(tab==='tbm'||tab==='permit'){const d=S.docs[tab];d.photos=[...(d.photos||[]),id]}
  else if(tab==='board'){BD.set.push({id,t:t.getTime(),exif:false,vals:{},pos:'',stage:BD.next.stage||''});saveBoard()}
  else{const d=S.docs.photo;d.items.push({photo:id,t:t.getTime(),tag:d.layout==='pair'?'조치 전':'',place:'',desc:'',when:`${fmtShort(isoDate(t))} ${pad(t.getHours())}:${pad(t.getMinutes())}`})}
  store.set('drafts',S.docs);go(tab==='photo'||tab==='board'||tab==='tbm'||tab==='permit'?tab:'photo');render();toast('찍은 사진을 넣었습니다');
})}
setTimeout(()=>gcPhotos().catch(()=>{}),5000);
