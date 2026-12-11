/* 채용공고 게시판 (회원이 올리고 누구나 봄)
 * - saftyhub.kr 과 같은 Firebase 프로젝트의 Firestore 'jobs' 컬렉션 (REST)
 * - 보기: 로그인 없이 · 올리기: 로그인 회원만 · 지우기: 올린 사람만
 * - 마감일이 지나면 목록에서 자동으로 빠짐
 * - Firestore 보안 규칙에 'jobs' 규칙을 넣어야 동작 (README '채용공고' 참고) */
'use strict';
const JOBS_CFG={COL:'jobs',SHOW:3,DAYS:[7,14,30],ROLES:['형틀목공','철근','타설','조적','미장','도장','방수','배관','전기','용접','설비','비계','신호수','안전관리자','일반공','기타']};
const Jobs=(()=>{
  const base=`https://firestore.googleapis.com/v1/projects/${MEMBER_CFG.projectId}/databases/(default)/documents`;
  let cache=null,at=0,state='';/* state: '' | 'loading' | 'perm' | 'net' */
  const F=v=>typeof v==='number'?{integerValue:String(Math.round(v))}:{stringValue:String(v==null?'':v)};
  const un=f=>{const o={};for(const k in f||{}){const x=f[k];o[k]=x.stringValue!=null?x.stringValue:x.integerValue!=null?+x.integerValue:''}return o};
  const SAMPLE=()=>{const d=864e5,n=Date.now();return [
    {id:'s1',title:'[예시] 형틀목공 3명 구합니다',co:'(주)세이프건설',region:'서울 양천구',role:'형틀목공',count:'3명',period:'12/8 ~ 12/31',pay:'일당 25만원',phone:'010-0000-0000',body:'경력 2년 이상, 안전교육 이수증 필수.\n숙소 제공.',uid:'x',by:'김안전',created:n-36e5,until:n+10*d},
    {id:'s2',title:'[예시] 신호수 1명 (단기)',co:'OO설비',region:'경기 부천시',role:'신호수',count:'1명',period:'12/9 ~ 12/12',pay:'일당 16만원',phone:'010-0000-0000',body:'',uid:'x',by:'이감독',created:n-5*36e5,until:n+4*d}]};
  async function list(force){
    if(!force&&cache&&Date.now()-at<120000)return cache;
    if(window.SH_PREVIEW){cache=cache||SAMPLE();at=Date.now();return cache}
    state='loading';
    try{
      const r=await fetch(`${base}:runQuery?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({structuredQuery:{from:[{collectionId:JOBS_CFG.COL}],orderBy:[{field:{fieldPath:'created'},direction:'DESCENDING'}],limit:60}})});
      if(r.status===403||r.status===401){state='perm';return cache=[]}
      if(!r.ok)throw new Error(r.status);
      const j=await r.json();
      cache=j.filter(x=>x.document).map(x=>Object.assign(un(x.document.fields),{id:x.document.name.split('/').pop()})).filter(x=>!x.until||x.until>=Date.now());
      at=Date.now();state='';return cache;
    }catch(e){state='net';return cache||[]}
  }
  async function auth(){
    const t=await Member.token();return {'Content-Type':'application/json',Authorization:'Bearer '+t};
  }
  async function post(d){
    if(window.SH_PREVIEW){const m=Member.get()||{uid:'me',name:'나'};cache=[Object.assign({id:'p'+Date.now(),uid:m.uid,by:m.name},d),...(cache||[])];return}
    const m=Member.get();const doc=Object.assign({},d,{uid:m.uid,by:m.name||m.email.split('@')[0]});
    const fields={};for(const k in doc)fields[k]=F(doc[k]);
    const r=await fetch(`${base}/${JOBS_CFG.COL}`,{method:'POST',headers:await auth(),body:JSON.stringify({fields})});
    if(r.status===403)throw new Error('올릴 권한이 없습니다 (게시판 설정이 아직 끝나지 않았습니다)');
    if(!r.ok)throw new Error('올리지 못했습니다 ('+r.status+')');
    at=0;
  }
  async function remove(id){
    if(window.SH_PREVIEW){cache=(cache||[]).filter(x=>x.id!==id);return}
    const r=await fetch(`${base}/${JOBS_CFG.COL}/${encodeURIComponent(id)}`,{method:'DELETE',headers:await auth()});
    if(!r.ok)throw new Error('지우지 못했습니다 ('+r.status+')');
    cache=(cache||[]).filter(x=>x.id!==id);
  }
  /* 신고·차단 (Google Play 사용자 제작 콘텐츠 정책): 신고는 Firestore 'jobReports' 에 쌓이고 운영자가 콘솔에서 확인·삭제.
   * 차단은 이 폰에서 그 작성자의 공고를 안 보이게 함(store 'jobBlock') */
  const blocked=()=>store.get('jobBlock',{uids:[],ids:[]});
  const visible=l=>{const b=blocked();return (l||[]).filter(x=>!b.uids.includes(x.uid)&&!b.ids.includes(x.id))};
  async function report(j,reason){
    const b=blocked();b.ids=[...new Set([...(b.ids||[]),j.id])].slice(-300);store.set('jobBlock',b);
    if(window.SH_PREVIEW)return;
    const me=Member.get();const doc={jobId:j.id,title:String(j.title||'').slice(0,60),author:String(j.uid||''),reason:String(reason||'').slice(0,300),reporter:me?me.uid:'',created:Date.now()};
    const fields={};for(const k in doc)fields[k]=F(doc[k]);
    const h=me?await auth().catch(()=>({'Content-Type':'application/json'})):{'Content-Type':'application/json'};
    const r=await fetch(`${base}/jobReports?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:h,body:JSON.stringify({fields})});
    if(!r.ok)throw new Error('신고를 보내지 못했습니다 ('+r.status+'). 이 공고는 내 화면에서 숨겼습니다.');
  }
  function block(uid){const b=blocked();b.uids=[...new Set([...(b.uids||[]),uid])].slice(-300);store.set('jobBlock',b)}
  function unblockAll(){store.set('jobBlock',{uids:[],ids:[]});at=0}
  return {list:async f=>visible(await list(f)),post,remove,report,block,unblockAll,blockedCount:()=>{const b=blocked();return (b.uids||[]).length+(b.ids||[]).length},state:()=>state,cached:()=>cache&&visible(cache)};
})();

/* ---------- 화면 ---------- */
const jobAgo=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'방금':m<60?m+'분 전':m<1440?Math.round(m/60)+'시간 전':Math.round(m/1440)+'일 전'};
const jobLeft=t=>{const d=Math.ceil((t-Date.now())/864e5);return d<=0?'오늘 마감':d===1?'내일 마감':`D-${d}`};
function jobRow(j){
  return `<button class="jrow" data-act="job-open" data-id="${esc(j.id)}"><span class="jt"><b>${esc(j.title)}</b><small>${esc([j.co,j.region].filter(Boolean).join(' · '))}</small></span>
   <span class="jm">${j.pay?`<em>${esc(j.pay)}</em>`:''}<small>${j.until?jobLeft(j.until):''} · ${jobAgo(j.created)}</small></span></button>`;
}
/* 홈 카드: 처음엔 틀만 그리고 목록은 받아서 채움 */
function jobsCard(){
  return `<div class="card jobs" id="jobs-card"><div class="card-h"><div><span class="eyebrow">JOBS · 현장채용</span><h2>채 용 공 고</h2></div><button class="btn sm primary" data-act="job-new">${ic('plus','s')}공고 올리기</button></div>
   <div id="jobs-list">${jobsInner(Jobs.cached())}</div></div>`;
}
function jobsInner(l){
  const st=Jobs.state();
  if(!l)return `<div class="jempty">불러오는 중…</div>`;
  if(st==='perm')return `<div class="jempty">채용공고 게시판을 준비하고 있습니다.</div>`;
  if(!l.length)return `<div class="jempty">${st==='net'?'인터넷에 연결되면 채용공고가 보입니다.':'아직 올라온 공고가 없습니다.<br><small>현장에 사람이 필요하면 첫 공고를 올려 보세요.</small>'}</div>`;
  return l.slice(0,JOBS_CFG.SHOW).map(jobRow).join('')+(l.length>JOBS_CFG.SHOW?`<button class="btn sm ghost block" data-act="job-all" style="margin-top:8px">전체 공고 ${l.length}건 보기${ic('chevron-right','s')}</button>`:'');
}
async function jobsRefresh(force){
  const l=await Jobs.list(force);const box=$('#jobs-list');if(box)box.innerHTML=jobsInner(l);
}
function jobAll(){
  const l=Jobs.cached()||[];
  modal(`<h3>${ic('briefcase')} 채용공고 <small style="font-size:12.5px;color:var(--mute);font-weight:600">${l.length}건</small></h3>
   <div class="jlist">${l.map(jobRow).join('')||'<div class="jempty">공고가 없습니다</div>'}</div>
   ${Promo.slot('app-jobs')}
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">닫기</button><button class="btn primary" data-act="job-new">${ic('plus','s')}공고 올리기</button></div>`);
  Promo.fill();
}
function jobOpen(id){
  const j=(Jobs.cached()||[]).find(x=>x.id===id);if(!j)return;
  const me=Member.get(),mine=me&&me.uid===j.uid;
  const tel=String(j.phone||'').replace(/[^\d+]/g,'');
  const row=(k,v)=>v?`<tr><th>${k}</th><td>${esc(v)}</td></tr>`:'';
  modal(`<h3>${esc(j.title)}</h3><div class="hint" style="margin-top:-4px">${esc(j.by||'')} · ${jobAgo(j.created)} 올림${j.until?' · '+jobLeft(j.until):''}</div>
   <table class="jtab">${row('업체',j.co)}${row('지역·현장',j.region)}${row('모집 직종',j.role)}${row('인원',j.count)}${row('근무 기간',j.period)}${row('급여',j.pay)}${row('연락처',j.phone)}</table>
   ${j.body?`<div class="jbody">${esc(j.body)}</div>`:''}
   <div class="hint">개인 간 연락입니다. 임금·계약 조건은 직접 확인하세요.</div>
   ${mine?'':`<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn sm ghost" data-x="rep">${ic('flag','s')}신고</button><button class="btn sm ghost" data-x="blk">${ic('ban','s')}이 작성자 차단</button></div>`}
   <div style="display:grid;grid-template-columns:${mine?'1fr 1fr 1fr':'1fr 1.4fr'};gap:8px;margin-top:10px"><button class="btn" data-act="m-close">닫기</button>
    ${mine?`<button class="btn danger" data-x="del">${ic('trash-2','s')}삭제</button>`:''}${tel?`<a class="btn primary" href="tel:${esc(tel)}">${ic('phone','s')}전화하기</a>`:''}</div>`,m=>{
    const rp=m.querySelector('[data-x=rep]');if(rp)rp.onclick=()=>jobReport(j);
    const bk=m.querySelector('[data-x=blk]');if(bk)bk.onclick=async()=>{if(!await ask(`${j.by||'이 작성자'} 님의 공고를 이 폰에서 더 이상 보지 않을까요?\n(설정에서 다시 볼 수 있습니다)`,'차단'))return;
      Jobs.block(j.uid);history.back();toast('차단했습니다. 이 작성자의 공고가 보이지 않습니다');jobsRefresh()};
    const d=m.querySelector('[data-x=del]');if(d)d.onclick=async()=>{if(!await ask('이 공고를 지울까요?','지우기'))return;
      try{await busy('지우는 중…',()=>Jobs.remove(j.id));history.back();toast('공고를 지웠습니다');jobsRefresh()}catch(e){toast(e.message||String(e))}}});
}
async function jobNew(){
  if(!Member.get()&&!await Member.prompt('채용공고는 <b>로그인한 회원</b>만 올릴 수 있습니다. 구글 계정으로 로그인하면 바로 올릴 수 있습니다.'))return;
  const c=cfg();let days=14;
  const m=modal(`<h3>${ic('briefcase')} 채용공고 올리기</h3>
   <label>제목<input id="j-title" maxlength="60" placeholder="예: 형틀목공 3명 구합니다"></label>
   <div class="row2"><label>업체<input id="j-co" maxlength="40" value="${esc(c.company||'')}"></label><label>지역·현장<input id="j-region" maxlength="40" placeholder="예: 서울 양천구"></label></div>
   <div class="row2"><label>모집 직종<input id="j-role" maxlength="30" list="dl-jrole" placeholder="예: 형틀목공"></label><label>인원<input id="j-count" maxlength="20" placeholder="예: 3명"></label></div>
   <datalist id="dl-jrole">${JOBS_CFG.ROLES.map(r=>`<option value="${r}">`).join('')}</datalist>
   <div class="row2"><label>근무 기간<input id="j-period" maxlength="40" placeholder="예: 12/8 ~ 12/31"></label><label>급여<input id="j-pay" maxlength="30" placeholder="예: 일당 25만원"></label></div>
   <label>연락처 <small>모든 사람에게 공개됩니다</small><input id="j-phone" type="tel" maxlength="20" placeholder="010-0000-0000"></label>
   <label>상세 내용<textarea id="j-body" rows="3" maxlength="1000" placeholder="자격, 숙소·식사, 준비물 등"></textarea></label>
   <label style="margin:0 0 6px">공고 기간</label><div class="seg" id="j-days" style="margin:0 0 12px">${JOBS_CFG.DAYS.map(n=>`<button class="${n===days?'on':''}" data-d="${n}">${n}일</button>`).join('')}</div>
   <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px"><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="ok">올리기</button></div>`);
  m.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{days=+b.dataset.d;m.querySelectorAll('[data-d]').forEach(x=>x.classList.toggle('on',x===b))});
  m.querySelector('[data-x=ok]').onclick=async()=>{
    const v=id=>m.querySelector(id).value.trim();
    const d={title:v('#j-title'),co:v('#j-co'),region:v('#j-region'),role:v('#j-role'),count:v('#j-count'),period:v('#j-period'),pay:v('#j-pay'),phone:v('#j-phone'),body:v('#j-body'),created:Date.now(),until:Date.now()+days*864e5};
    if(!d.title)return toast('제목을 입력하세요');
    if(!d.phone)return toast('연락처를 입력하세요');
    try{await busy('올리는 중…',()=>Jobs.post(d));history.back();toast('채용공고를 올렸습니다');await jobsRefresh(true)}catch(e){toast(e.message||String(e))}
  };
}

/* 공고 신고: 사유 고르기 → Firestore jobReports + 내 화면에서 숨김 */
const JOB_REPORT_REASONS=['허위·사기 의심','불법 내용(임금 체불·불법 파견 등)','욕설·차별·혐오 표현','광고·도배','개인정보 노출','기타'];
function jobReport(j){
  modal(`<h3>${ic('flag')} 공고 신고</h3><div class="hint" style="margin-top:-4px">${esc(j.title)}</div>
   <div style="display:grid;gap:4px;margin:10px 0">${JOB_REPORT_REASONS.map((r,i)=>`<label style="display:flex;flex-direction:row;align-items:center;gap:10px;margin:0;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-weight:600;cursor:pointer"><input type="radio" name="jr" value="${esc(r)}" ${i?'':'checked'} style="width:18px;height:18px;flex:none;margin:0"><span>${esc(r)}</span></label>`).join('')}</div>
   <label>자세한 내용 (선택)<textarea id="jr-t" rows="2" maxlength="200" placeholder="운영자가 확인할 내용을 적어 주세요"></textarea></label>
   <div class="hint">신고한 공고는 바로 내 화면에서 숨겨지고, 운영자가 확인해 정책에 맞지 않으면 삭제합니다.</div>
   <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn danger" data-x="ok">${ic('flag','s')}신고하기</button></div>`,m=>{
    m.querySelector('[data-x=ok]').onclick=async()=>{
      const r=(m.querySelector('input[name=jr]:checked')||{}).value||'기타',t=m.querySelector('#jr-t').value.trim();
      try{await busy('신고하는 중…',()=>Jobs.report(j,t?r+' — '+t:r));history.go(-2);toast('신고했습니다. 운영자가 확인합니다')}
      catch(e){history.go(-2);toast(e.message||String(e))}
      jobsRefresh()}});
}
