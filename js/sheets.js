/* 서식 정의와 A4 출력물(시트) */
'use strict';
const PERMIT_KINDS={
 '화기':{title:'화기작업 허가서',items:{'작업 전':['주변 가연물을 치우거나 방화포로 덮었다.','바닥·벽 틈새와 아래층으로 불티가 떨어질 곳을 막았다.','소화기(또는 소화전)를 작업 위치에 비치했다.','화재감시자를 지정했다.','감지기·스프링클러 차단 여부와 복구 담당자를 정했다.','환기 상태를 확인했다.'],'작업 중':['화재감시자가 자리를 지키고 있다.','용접기 케이블·접지 상태가 양호하다.'],'작업 종료':['작업 후 30분 이상 잔불을 확인했다.','차단한 소방설비를 복구했다.','인원·장비를 회수했다.']}},
 '밀폐공간':{title:'밀폐공간 작업 허가서',gas:true,items:{'작업 전':['출입금지 표지와 출입 인원 기록부를 준비했다.','산소·유해가스 농도를 측정했다(아래 기록).','환기 설비를 가동했다.','감시인을 배치했다.','송기마스크·안전대·구명밧줄을 준비했다.','구조 장비와 비상연락(119) 방법을 공유했다.'],'작업 중':['연속 측정과 환기를 유지하고 있다.','감시인이 자리를 비우지 않는다.'],'작업 종료':['출입 인원 전원 퇴장을 확인했다.','출입구를 닫고 잠갔다.']}},
 '고소':{title:'고소작업 허가서',items:{'작업 전':['안전대 부착설비(고정점) 위치를 정했다.','작업발판·고소작업대·사다리 상태를 점검했다.','개구부·채광창·약한 지붕재를 표시하거나 방호했다.','하부 출입통제를 했다.','기상(강풍·강우·결빙)을 확인했다.','2인 1조로 작업한다.'],'작업 중':['안전대를 체결하고 작업한다.','공구 낙하 방지 조치를 했다.'],'작업 종료':['열어 둔 덮개·난간을 복구했다.','인원·공구를 확인했다.']}},
 '정전·전기':{title:'정전작업(전기) 허가서',items:{'작업 전':['단선도로 작업 회로를 확인했다.','차단기를 개방하고 잠금·표지를 했다.','검전기로 무전압을 확인했다.','필요한 곳에 단락접지를 했다.','절연장갑·절연화 등 보호구를 준비했다.','인근 충전부를 방호했다.'],'작업 중':['잠금장치 열쇠를 작업자가 보관하고 있다.'],'작업 종료':['단락접지를 제거하고 인원을 확인했다.','작업자 본인이 잠금을 해제했다.','재투입 후 이상 유무를 확인했다.']}},
 '중장비·양중':{title:'중장비·양중작업 허가서',items:{'작업 전':['작업계획서를 작성·공유했다.','장비 정기검사·일상점검을 확인했다.','지반 상태와 아웃트리거·받침판을 확인했다.','신호수·유도자를 지정하고 신호를 통일했다.','작업 반경 출입통제를 했다.','줄걸이 용구 상태를 점검했다.'],'작업 중':['인양물 아래 출입을 막고 있다.','정격하중을 지키고 있다.'],'작업 종료':['장비를 안전한 곳에 세우고 키를 회수했다.']}}
};
const PHOTO_TAGS=['현장 전경','작업 전','작업 중','작업 후','위험요인','조치 전','조치 후','교육·TBM','기타'];
const KIND_NAME={tbm:'TBM',permit:'작업허가',photo:'사진대지'};

const DEF={
 tbm:()=>{const c=cfg();const w=isoWeek(new Date());const ind=c.ind||'시설관리';const tp=suggestTopic(ind,w);
   return {mode:'day',ind,week:w,date:today(),time:nowTime(),topic:tp,site:c.site||c.company,place:'',leader:c.name,rows:topicRows(topicById(tp)),notes:'',people:'',sigs:{},sigT:{},photos:[]}},
 permit:()=>{const c=cfg();return {kind:'화기',date:today(),from:'09:00',to:'18:00',place:'',desc:'',company:c.company,crew:'',leader:'',safety:'',approver:c.name,watcher:'',closer:'',checks:{},psig:{},
   gas:[{t:'작업 전',o2:'',co2:'',co:'',h2s:'',time:'',by:''},{t:'작업 중',o2:'',co2:'',co:'',h2s:'',time:'',by:''},{t:'재입장 전',o2:'',co2:'',co:'',h2s:'',time:'',by:''}],status:'발행',closeNote:'',photos:[]}},
 photo:()=>{const c=cfg();return {title:'',site:c.site||c.company,date:today(),author:c.name,per:4,layout:'list',items:[]}}
};
function docTitle(kind,s){
  if(kind==='tbm')return `TBM ${s.mode==='week'?weekLabel(s.week).title:fmtShort(s.date)} · ${tTopic(s).title}`;
  if(kind==='permit')return `${s.kind} 작업허가 ${fmtShort(s.date)}${s.place?' · '+s.place:''}`;
  return `사진대지 ${fmtShort(s.date)}${s.title?' · '+s.title:s.site?' · '+s.site:''}`;
}

/* ---------- 시트 공통 ---------- */
const appr=(L)=>{L=L||[['작성'],['검토'],['승인']];return `<table class="appr"><tr>${L.map(x=>`<th>${esc(x[0])}</th>`).join('')}</tr><tr>${L.map(x=>`<td>${x[2]?`<img src="${x[2]}">`:''}<small>${esc(x[1]||'')}</small></td>`).join('')}</tr></table>`};
let SH_KIND='';
const head=(sub,title,right='')=>`${typeof formCo==='function'&&formCo(SH_KIND)?`<div class="sh-co">${esc(formCo(SH_KIND))}</div>`:''}<div class="sh-top">${typeof formLogo==='function'&&formLogo()?`<img class="sh-logo" src="${formLogo()}" alt="">`:''}<div class="sh-tt"><small>${esc(sub)}</small><h1>${esc(title)}</h1></div>${right}</div>`;
const sec=(n,t)=>`<div class="sec"><b>${n}</b>${esc(t)}</div>`;
const foot=(name,i,n)=>`<div class="foot"><span>${esc(name)} · ${esc(cfg().company||'SAFETY HUB 현장')}</span><span>${i} / ${n}</span></div>`;
const photoImg=id=>PHOTO[id]?`<img src="${PHOTO[id]}">`:'';
function signTable(list){return `<table><tr>${list.map(x=>`<th class="c">${esc(x.label)}</th>`).join('')}</tr><tr>${list.map(x=>`<td class="c" style="height:46px">${x.sig?`<img src="${x.sig}" style="height:30px;display:block;margin:0 auto">${esc(x.name||'')}`:`${esc(x.name||'')}<span style="color:#999;margin-left:6px">(서명)</span>`}</td>`).join('')}</tr></table>`}

/* ---------- TBM ---------- */
function tbmSheets(s){
  const t=tTopic(s),wk=weekLabel(s.week),people=lines(s.people);
  const title=s.mode==='week'?'주간 TBM(안전점검회의) 회의록':'TBM(작업 전 안전점검회의) 일지';
  const p1=`${head(s.mode==='week'?'주간 안전점검회의 · '+wk.title:'작업 전 안전점검회의',title,appr())}
   <table><colgroup><col style="width:14%"><col style="width:36%"><col style="width:14%"><col></colgroup>
    <tr><th>${s.mode==='week'?'주차·기간':'일시'}</th><td>${s.mode==='week'?`${wk.title}<br>${wk.period}`:`${fmtDate(s.date)} ${esc(s.time)}`}</td><th>현장·부서</th><td>${esc(s.site)}</td></tr>
    <tr><th>장소</th><td>${esc(s.place)}</td><th>진행자</th><td>${esc(s.leader)}</td></tr>
    <tr><th>안전 주제</th><td>${esc(t.title)}</td><th>참석 인원</th><td>${people.length?people.length+'명':''}</td></tr></table>
   ${sec(1,(s.mode==='week'?'금주':'오늘')+' 작업과 위험요인·대책')}
   <table><colgroup><col style="width:6%"><col style="width:16%"><col style="width:28%"><col style="width:9%"><col><col style="width:11%"></colgroup>
    <thead><tr><th>No</th><th>작업</th><th>위험요인</th><th>위험성</th><th>안전대책</th><th>담당</th></tr></thead>
    <tbody>${s.rows.map((r,i)=>`<tr><td class="c">${i+1}</td><td class="c">${esc(r.task)}</td><td>${esc(r.r)}</td><td class="c lv ${esc(r.l)}">${esc(r.l)}</td><td>${esc(r.m)}</td><td class="c">${esc(r.owner)}</td></tr>`).join('')}
    ${[1,2].map(k=>`<tr><td class="c" style="height:30px">${s.rows.length+k}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
   ${sec(2,(s.mode==='week'?'이번 주':'오늘의')+' 핵심 안전수칙')}
   <div class="box">${t.rules&&t.rules.length?`<ol>${t.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ol>`:'&nbsp;'}${t.stop&&t.stop.length?`<div style="margin-top:6px;color:#b91c1c;font-weight:800">이럴 땐 작업을 멈춥니다</div><ul>${t.stop.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div>
   ${sec(3,'건의·전달사항')}<div class="box" style="min-height:60px">${nl(s.notes)||'&nbsp;'}</div>`;
  const rowsN=Math.max(people.length,12);const half=Math.ceil(rowsN/2);
  const cell=i=>{const n=people[i];if(i>=rowsN)return '<td></td><td></td><td></td>';return `<td class="c">${i+1}</td><td class="c">${esc(n||'')}</td><td class="c sig" style="height:38px">${n&&s.sigs[n]?`<img src="${s.sigs[n]}">`:''}</td>`};
  const p2=`${head(title,'참석자 확인 · 현장 사진')}
   <div class="note" style="margin-bottom:6px">참석자는 위 위험요인과 안전대책을 공유받고 이해했음을 확인합니다.</div>
   <table><colgroup><col style="width:6%"><col style="width:18%"><col style="width:26%"><col style="width:6%"><col style="width:18%"><col style="width:26%"></colgroup>
    <thead><tr><th>No</th><th>성명</th><th>서명</th><th>No</th><th>성명</th><th>서명</th></tr></thead>
    <tbody>${Array.from({length:half},(_,i)=>`<tr>${cell(i)}${cell(i+half)}</tr>`).join('')}</tbody></table>
   <div style="margin-top:10px">${signTable([{label:'진행자',name:s.leader},{label:'관리감독자 확인',name:''}])}</div>
   ${sec(4,'현장 사진')}${s.photos.length?`<div class="mini">${s.photos.slice(0,4).map(photoImg).join('')}</div>`:'<div class="box" style="min-height:120px;color:#999">사진 없음</div>'}`;
  return [p1,p2].map((p,i)=>`<div class="sheet">${p}${foot('TBM 기록',i+1,2)}</div>`).join('');
}

/* ---------- 작업허가 ---------- */
function gasCell(v,bad){if(v===''||v==null)return '<td class="c"></td>';const n=parseFloat(v);return `<td class="c ${!isNaN(n)&&bad(n)?'bad':'ok'}">${esc(v)}</td>`}
function permitSheets(s){
  const k=permitKind(s.kind),crew=lines(s.crew),A=apprLabels();
  const wl=s.kind==='밀폐공간'?'감시인':s.kind==='화기'?'화재감시자':'안전 확인자';let n=0;
  const P=s.psig||{};
  const p1=`${head('작업허가 · '+s.kind+' · 작업 장소에 게시',k.title,appr([[A[0],s.leader,P.req],[A[1],s.safety,P.chk],[A[2],s.approver,P.ok]]))}
   <table><colgroup><col style="width:14%"><col style="width:40%"><col style="width:14%"><col></colgroup>
    <tr><th>작업 일시</th><td colspan="3">${fmtDate(s.date)}&nbsp;&nbsp; ${esc(s.from)} ~ ${esc(s.to)}</td></tr>
    <tr><th>작업 장소</th><td>${esc(s.place)}</td><th>상태</th><td>${esc(s.status)}</td></tr>
    <tr><th>작업 내용</th><td colspan="3" style="height:40px">${nl(s.desc)}</td></tr>
    <tr><th>작업 업체</th><td>${esc(s.company)}</td><th>작업책임자</th><td>${esc(s.leader)}</td></tr>
    <tr><th>작업자</th><td colspan="3" style="height:34px">${crew.map(esc).join(', ')}${crew.length?` (${crew.length}명)`:''}</td></tr></table>
   ${sec(++n,'안전조치 확인')}
   <table><colgroup><col><col style="width:12%"></colgroup><thead><tr><th>확인 항목</th><th>확인</th></tr></thead>
    <tbody>${Object.entries(k.items).map(([g,items])=>`<tr class="grp"><td colspan="2">${g}</td></tr>${items.map((it,i)=>`<tr><td>${esc(it)}</td><td class="c" style="font-size:15px">${s.checks[g+'|'+i]?'☑':'☐'}</td></tr>`).join('')}`).join('')}</tbody></table>
   ${k.gas?`${foot('작업허가 기록',1,2)}</div><div class="sheet">${head('작업허가 · '+s.kind,k.title+' (계속)')}${sec(++n,'산소·유해가스 농도 측정 기록')}
   <table><colgroup><col style="width:14%"><col style="width:11%"><col><col><col><col><col style="width:14%"></colgroup><thead><tr><th>구분</th><th>시각</th><th>산소(%)</th><th>탄산가스(%)</th><th>일산화탄소(ppm)</th><th>황화수소(ppm)</th><th>측정자</th></tr></thead>
    <tbody>${s.gas.map(g=>`<tr><td class="c">${g.t}</td><td class="c">${esc(g.time)}</td>${gasCell(g.o2,v=>v<18||v>=23.5)}${gasCell(g.co2,v=>v>=1.5)}${gasCell(g.co,v=>v>=30)}${gasCell(g.h2s,v=>v>=10)}<td class="c">${esc(g.by)}</td></tr>`).join('')}</tbody></table>
   <div class="note">적정공기: 산소 18% 이상 23.5% 미만, 탄산가스 1.5% 미만, 일산화탄소 30ppm 미만, 황화수소 10ppm 미만 (안전보건규칙 제618조). 범위를 벗어나면 붉게 표시되며 작업을 허가하지 않습니다.</div>`:''}
   ${sec(++n,'서명')}
   ${signTable([{label:'작업책임자',name:s.leader,sig:P.req},{label:'안전관리자',name:s.safety,sig:P.chk},{label:'허가자',name:s.approver,sig:P.ok},{label:wl,name:s.watcher,sig:P.watch},{label:'종료 확인자',name:s.closer,sig:P.close}])}
   <table style="margin-top:6px"><colgroup><col style="width:14%"><col></colgroup><tr><th>종료 확인</th><td style="height:30px">${esc(s.closeNote)}</td></tr></table>`;
  const pages=[p1];
  if(s.photos&&s.photos.length)pages.push(`${head(k.title,'작업 사진')}<div class="mini">${s.photos.slice(0,6).map(photoImg).join('')}</div>`);
  const total=pages.length+(k.gas?1:0);
  return pages.map((p,i)=>{const no=i+1+(k.gas&&i>0?1:0);return `<div class="sheet">${p}${foot('작업허가 기록',k.gas&&i===0?2:no,total)}</div>`}).join('');
}

/* ---------- 사진대지 ---------- */
/* 사진대지에 쓰인 사진 id 전부 (조치 후 사진 포함) */
const photoIds=d=>[...(d.photos||[]),...(d.items||[]).flatMap(i=>[i.photo,i.after&&i.after.photo])].filter(Boolean);
/* 조치 전·후 사진대지: 한 쪽에 3건, 왼쪽 조치 전 · 오른쪽 조치 후 */
function pairSheets(s){
  const per=3,items=s.items,pages=[];
  for(let i=0;i<Math.max(items.length,1);i+=per)pages.push(items.slice(i,i+per));
  const done=items.filter(i=>i.after&&i.after.photo).length;
  return pages.map((list,pi)=>`<div class="sheet">
   ${head(s.site||'현장 사진 기록','조치 전·후 사진대지',`<table class="appr"><tr><th>작성</th><th>확인</th></tr><tr><td></td><td></td></tr></table>`)}
   <table style="margin-bottom:10px"><colgroup><col style="width:14%"><col style="width:36%"><col style="width:14%"><col></colgroup>
    <tr><th>제목</th><td>${esc(s.title)}</td><th>작성일</th><td>${fmtDate(s.date)}</td></tr>
    <tr><th>현장</th><td>${esc(s.site)}</td><th>작성자 · 조치</th><td>${esc(s.author)} · 조치 ${done}/${items.length}건</td></tr></table>
   ${list.map((it,j)=>{const af=it.after||{};return `<div class="prc">
    <div class="prh"><b>${pi*per+j+1}</b><span>위치 · ${esc(it.place||'')}</span>${af.photo?'<em class="ok">조치 완료</em>':'<em class="bad">미조치</em>'}</div>
    <div class="prg"><div><div class="lb">조치 전 <small>${esc(it.when||'')}</small></div><div class="im">${photoImg(it.photo)}</div></div>
     <div><div class="lb">조치 후 <small>${esc(af.when||'')}</small></div><div class="im">${af.photo?photoImg(af.photo):'<span class="none">조치 후 사진 없음</span>'}</div></div></div>
    <table><colgroup><col style="width:58px"><col><col style="width:58px"><col></colgroup><tr><th>지적 내용</th><td>${esc(it.desc||'')}</td><th>조치 내용</th><td>${esc(af.desc||'')}</td></tr></table></div>`}).join('')}
   ${foot('조치 전·후 사진대지',pi+1,pages.length)}</div>`).join('');
}
function photoSheets(s){
  if(s.layout==='pair')return pairSheets(s);
  const per=+s.per||4,items=s.items.length?s.items:[];const pages=[];
  for(let i=0;i<Math.max(items.length,1);i+=per)pages.push(items.slice(i,i+per));
  const imH=per===2?360:per===4?240:150;
  return pages.map((list,pi)=>`<div class="sheet">
   ${head(s.site||'현장 사진 기록','사진대지',`<table class="appr"><tr><th>작성</th><th>확인</th></tr><tr><td></td><td></td></tr></table>`)}
   <table style="margin-bottom:10px"><colgroup><col style="width:14%"><col style="width:36%"><col style="width:14%"><col></colgroup>
    <tr><th>제목</th><td>${esc(s.title)}</td><th>작성일</th><td>${fmtDate(s.date)}</td></tr>
    <tr><th>현장</th><td>${esc(s.site)}</td><th>작성자</th><td>${esc(s.author)}</td></tr></table>
   <div class="ph c${per}">${list.map((it,j)=>`<div class="phc"><div class="im" style="height:${imH}px">${photoImg(it.photo)}</div>
     <table><tr><th>번호</th><td>${pi*per+j+1}${it.tag?' · '+esc(it.tag):''}</td></tr><tr><th>일시</th><td>${esc(it.when||'')}</td></tr><tr><th>위치</th><td>${esc(it.place||'')}</td></tr><tr><th>내용</th><td style="height:${per===6?22:34}px">${esc(it.desc||'')}</td></tr></table></div>`).join('')}</div>
   ${foot('사진대지',pi+1,pages.length)}</div>`).join('');
}
const SHEETS={tbm:s=>(SH_KIND='tbm',tbmSheets(s)),permit:s=>(SH_KIND='permit',permitSheets(s)),photo:s=>(SH_KIND='photo',photoSheets(s))};
