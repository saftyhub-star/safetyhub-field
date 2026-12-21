/* 현장 보드판: 사진에 공사명·위치·일자 등 정보 표(보드판)를 얹어 증빙 사진 만들기
 * - 원본 사진은 그대로 두고, 저장·보내기 때 보드판을 합성한 새 사진을 만든다
 * - 공통값(모든 사진) / 개별값(사진마다) 구분, 일자는 촬영일 자동 */
'use strict';
const BOARD_TPLS={
 '공사용':{title:'공사 사진',fields:[['공사명',0],['위치',1],['일자',0,'date'],['내용',1],['업체명',0]]},
 '안전점검':{title:'안전점검',fields:[['점검명',0],['장소',1],['점검일',0,'date'],['점검결과',1],['점검자',0]]},
 '하자보수':{title:'하자 보수',fields:[['하자 부위',1],['하자 내용',1],['처리일',0,'date'],['처리 결과',1],['처리 업체',0]]},
 '자재검수':{title:'자재 검수',fields:[['품명',1],['규격·수량',1],['보관 위치',0],['확인일',0,'date'],['확인자',0]]},
 '간단형':{title:'',fields:[['위치',1],['일자',0,'date'],['내용',1]]}
};
const BOARD_THEMES={navy:{bg:'#0F172A',head:'#1E293B',ink:'#ffffff',line:'#475569',tBg:'#F59E0B',tInk:'#0F172A',name:'네이비'},white:{bg:'#ffffff',head:'#e5e7eb',ink:'#111827',line:'#374151',name:'흰 보드'},dark:{bg:'#0f172a',head:'#334155',ink:'#ffffff',line:'#94a3b8',name:'검정'},green:{bg:'#1f4d3a',head:'#173b2c',ink:'#ffffff',line:'#d1fae5',name:'칠판'}};
const POS_NAME={tl:'왼쪽 위',tr:'오른쪽 위',bl:'왼쪽 아래',br:'오른쪽 아래'};
function boardFromTpl(name){const t=BOARD_TPLS[name];const c=cfg();
  return {tpl:name,title:t.title,theme:'navy',pos:'bl',size:.36,alpha:.9,datefmt:'dot',
    fields:t.fields.map(([k,each,type])=>({k,each:!!each,type:type||'',v:/공사명|점검명/.test(k)?(c.site||''):/업체/.test(k)?(c.company||''):/점검자|확인자/.test(k)?(c.name||''):''}))}}
const BD={cfg:store.get('board',null)||boardFromTpl('공사용'),set:store.get('boardSet',[]),cur:0,next:store.get('boardNext',{stage:'작업 전',loc:''})};
const saveBoard=()=>{store.set('board',BD.cfg);store.set('boardSet',BD.set);store.set('boardNext',BD.next)};
const STAGES=['작업 전','작업 중','작업 후'];
/* 위치/공종 칸: 사진마다 다른 항목 중 위치 성격인 것 */
const locIdx=()=>{const f=BD.cfg.fields;let i=f.findIndex(x=>x.each&&/위치|장소|부위|품명|공종/.test(x.k));if(i<0)i=f.findIndex(x=>x.each);return i};
const fmtBoardDate=(t,f)=>{const d=new Date(t);return f==='dash'?`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`:f==='kor'?`${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일`:`${d.getFullYear()}. ${d.getMonth()+1}. ${d.getDate()}.`};
/* 이 사진의 보드판 행 [[이름,값],...] */
function boardRows(it){return BD.cfg.fields.map((f,i)=>{let v=f.each?(it.vals[i]||''):f.v;if(f.type==='date'&&!v)v=fmtBoardDate(it.t,BD.cfg.datefmt);return [f.k,v]})}
const missing=it=>BD.cfg.fields.some((f,i)=>f.each&&!(it.vals[i]||'').trim());

/* 캔버스에 보드판 그리기 (크기·위치는 사진 비율 기준이라 해상도가 달라도 같은 모양) */
function drawBoard(g,W,H,rows,o){
  const th=BOARD_THEMES[o.theme]||BOARD_THEMES.white;const bw=Math.round(Math.min(W*.92,Math.min(W,H)*1.33*o.size));
  const rh=Math.round(bw*.12),fs=Math.round(rh*.48),nameW=Math.round(bw*.3),padx=Math.round(fs*.45);
  const hasT=!!((o.title||'').trim()||o.stage);const bh=rh*(rows.length+(hasT?1:0));
  const m=Math.round(Math.min(W,H)*.025);const x=o.pos[1]==='l'?m:W-bw-m,y=o.pos[0]==='t'?m:H-bh-m;
  g.save();g.globalAlpha=o.alpha;g.fillStyle=th.bg;g.fillRect(x,y,bw,bh);g.fillStyle=th.head;g.fillRect(x,y+(hasT?rh:0),nameW,rh*rows.length);
  if(hasT){g.globalAlpha=th.tBg?1:o.alpha;g.fillStyle=th.tBg||th.head;g.fillRect(x,y,bw,rh)}g.globalAlpha=1;
  g.strokeStyle=th.line;g.lineWidth=Math.max(1,Math.round(fs*.07));g.strokeRect(x,y,bw,bh);
  const font=w=>`${w} ${fs}px "Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
  g.textBaseline='middle';g.fillStyle=th.ink;
  const fit=(t,maxw)=>{t=String(t||'');if(g.measureText(t).width<=maxw)return t;while(t.length>1&&g.measureText(t+'…').width>maxw)t=t.slice(0,-1);return t+'…'};
  let yy=y;
  if(hasT){let tw=bw-padx*2;
    if(o.stage){g.font=font(800);const pw=g.measureText(o.stage).width+padx*2,ph=Math.round(rh*.7),px=x+bw-padx*.6-pw,py=yy+(rh-ph)/2;
      g.fillStyle=th.tBg?'#0F172A':'#F59E0B';const r=ph/2;g.beginPath();g.moveTo(px+r,py);g.arcTo(px+pw,py,px+pw,py+ph,r);g.arcTo(px+pw,py+ph,px,py+ph,r);g.arcTo(px,py+ph,px,py,r);g.arcTo(px,py,px+pw,py,r);g.fill();
      g.fillStyle=th.tBg?'#FBBF24':'#0F172A';g.textAlign='center';g.fillText(o.stage,px+pw/2,yy+rh/2);tw=pw?bw-pw-padx*2.2:tw}
    g.fillStyle=th.tInk||th.ink;g.font=font(800);g.textAlign=o.stage?'left':'center';if((o.title||'').trim())g.fillText(fit(o.title,tw),o.stage?x+padx:x+bw/2,yy+rh/2);
    g.fillStyle=th.ink;yy+=rh;g.beginPath();g.moveTo(x,yy);g.lineTo(x+bw,yy);g.stroke()}
  rows.forEach(([k,v],i)=>{if(i){g.beginPath();g.moveTo(x,yy);g.lineTo(x+bw,yy);g.stroke()}
    g.font=font(700);g.textAlign='center';g.fillText(fit(k,nameW-padx),x+nameW/2,yy+rh/2);
    g.font=font(500);g.textAlign='left';g.fillText(fit(v,bw-nameW-padx*2),x+nameW+padx,yy+rh/2);yy+=rh});
  g.beginPath();g.moveTo(x+nameW,y+(hasT?rh:0));g.lineTo(x+nameW,y+bh);g.stroke();g.restore();
}
/* 보드판 합성 사진 만들기 → dataURL */
async function composeBoard(it,maxSide){
  const img=await loadImg(await photoUrl(it.id));const k=maxSide?Math.min(1,maxSide/Math.max(img.width,img.height)):1;
  const W=Math.round(img.width*k),H=Math.round(img.height*k);const c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d');g.drawImage(img,0,0,W,H);drawBoard(g,W,H,boardRows(it),{...BD.cfg,pos:it.pos||BD.cfg.pos,stage:it.stage||''});
  return c.toDataURL('image/jpeg',.92);
}

/* ---------- 화면 ---------- */
function boardView(){
  const b=BD.cfg,set=BD.set;if(BD.cur>=set.length)BD.cur=Math.max(0,set.length-1);const it=set[BD.cur];
  const li=locIdx();const commons=b.fields.map((f,i)=>[f,i]).filter(([f])=>!f.each),eachs=b.fields.map((f,i)=>[f,i]).filter(([f,i])=>f.each&&i!==li);
  const nMiss=set.filter(missing).length,stage=it?(it.stage||''):BD.next.stage,loc=it?(it.vals[li]||''):BD.next.loc;
  return `<div class="card" style="padding:14px">
   <div class="stage-chips">${STAGES.map(x=>`<button class="${x===stage?'on':''}" data-act="bd-stage" data-v="${x}">${x}</button>`).join('')}</div>
   ${li>=0?`<div class="locrow"><span>${esc(b.fields[li].k)}</span><input data-bdloc="1" value="${esc(loc)}" placeholder="예: 101동 3층 계단실"></div>`:''}
  </div>
  <div class="vf">${it?`<canvas id="bd-canvas"></canvas><div class="vf-hit">${['tl','tr','bl','br'].map(p=>`<button data-act="bd-pos1" data-v="${p}" aria-label="${POS_NAME[p]}로 보드판 옮기기"></button>`).join('')}</div>
    <span class="badge">STAMP ON · ${BD.cur+1}/${set.length}</span><span class="badge r">${stampTime(new Date(it.t))}</span>`
   :`<button class="vf-empty" data-act="bd-add" data-v="camera" style="border:0;width:100%">${ic('camera')}<span>셔터를 누르면 촬영됩니다<br><small style="font-weight:500">현장명·날짜·위치가 사진에 자동으로 들어갑니다</small></span></button>`}</div>
  <div class="shutter">
   <button class="side" data-act="bd-add" data-v="gallery">${ic('images')}<span>앨범</span></button>
   <button class="shoot" data-act="bd-add" data-v="camera" aria-label="촬영">${ic('camera')}</button>
   <button class="side" data-act="bd-sheet" ${set.length?'':'disabled'}>${ic('layout-grid')}<span>사진대지</span>${set.length?`<i>${set.length}</i>`:''}</button>
  </div>
  ${set.length?`<div class="card">
   <div class="navrow"><button class="iconbtn" data-act="bd-go" data-v="-1" ${BD.cur?'':'disabled'} aria-label="이전">${ic('chevron-left','s')}</button><b>${BD.cur+1}번 사진</b><button class="iconbtn" data-act="bd-go" data-v="1" ${BD.cur<set.length-1?'':'disabled'} aria-label="다음">${ic('chevron-right','s')}</button><span class="when">${it.exif?'촬영정보':'촬영'} ${stampTime(new Date(it.t))}</span></div>
   <div class="strip">${set.map((x,i)=>`<button class="sth ${i===BD.cur?'on':''} ${missing(x)?'miss':''}" data-act="bd-sel" data-v="${i}">${PHOTO[x.id]?`<img src="${PHOTO[x.id]}">`:''}<span>${i+1}</span></button>`).join('')}</div>
   <div class="hint" style="margin:0 0 8px">보드판이 대상을 가리면 사진의 빈 모서리를 누르세요. 이 사진만 그쪽으로 옮겨집니다.${it.pos?` <button class="linkbtn" data-act="bd-pos1" data-v="">기본 위치로</button>`:''}</div>
   ${eachs.map(([f,i])=>`<label>${esc(f.k)} <small>이 사진만</small><input data-bdv="${i}" value="${esc(it.vals[i]||'')}" placeholder="${/내용|결과/.test(f.k)?'예: 배관 보온 시공 후':''}"></label>`).join('')}
   <div style="display:flex;gap:8px">${BD.cur>0?`<button class="btn sm ghost" data-act="bd-prevval" style="flex:1">${ic('copy','s')}앞 사진 값</button>`:''}<button class="btn sm danger" data-act="bd-del" style="flex:1">${ic('trash-2','s')}이 사진 빼기</button><button class="btn sm ghost" data-act="bd-clear" style="flex:1">전체 비우기</button></div>
  </div>
  <div class="dock"><button class="btn primary big" data-act="bd-save">${ic('download')}${isNative?'보드판 사진 갤러리에 저장':isIOS?'보드판 사진 저장 (사진 앱)':'보드판 사진 저장'} (${set.length}장)</button>
   <div class="sub"><button class="btn dark" data-act="bd-sheet">${ic('layout-grid','s')}사진대지로</button><button class="btn outline" data-act="bd-mail">${ic('share-2','s')}메일·공유</button></div>
   ${nMiss?`<div class="hint" style="text-align:center;color:var(--md);margin-top:8px">빈 칸이 있는 사진 ${nMiss}장 (주황 점)</div>`:''}</div>`:''}
  <div class="sec-t">보드판 내용 <small>모든 사진 공통</small></div>
  <div class="card">
   ${commons.map(([f,i])=>f.type==='date'?`<label>${esc(f.k)}<input data-bdc="${i}" value="${esc(f.v)}" placeholder="비워 두면 사진마다 촬영일 자동"></label>`:`<label>${esc(f.k)}<input data-bdc="${i}" value="${esc(f.v)}"></label>`).join('')}
   <div class="hint" style="margin:0">원본 사진은 그대로 두고, 저장·보낼 때 보드판을 넣은 사진을 새로 만듭니다. 일자는 촬영일이 자동으로 들어갑니다.</div>
  </div>
  <details class="card"><summary>${ic('sliders-horizontal','s')}<b>보드판 양식·모양</b><small>${esc(b.tpl)} · ${BOARD_THEMES[b.theme].name} · ${Math.round(b.size*100)}%</small></summary>
   <h4>양식</h4>${chips(Object.keys(BOARD_TPLS),b.tpl,'bd-tpl')}
   <h4>기본 위치</h4><div class="seg">${Object.entries(POS_NAME).map(([k,n])=>`<button class="${b.pos===k?'on':''}" data-act="bd-pos" data-v="${k}">${n}</button>`).join('')}</div>
   <h4>색</h4><div class="seg">${Object.entries(BOARD_THEMES).map(([k,t])=>`<button class="${b.theme===k?'on':''}" data-act="bd-theme" data-v="${k}">${t.name}</button>`).join('')}</div>
   <label>크기 (사진 가로폭 대비) <b id="bd-size-l">${Math.round(b.size*100)}%</b><input type="range" min="22" max="60" value="${Math.round(b.size*100)}" data-bdr="size"></label>
   <label>불투명도 <b id="bd-alpha-l">${Math.round(b.alpha*100)}%</b><input type="range" min="50" max="100" value="${Math.round(b.alpha*100)}" data-bdr="alpha"></label>
   <label>제목 줄 <small>비우면 없음</small><input data-bdt="title" value="${esc(b.title)}" placeholder="예: 공사 사진"></label>
   <label>날짜 표기<select data-bdt="datefmt">${[['dot','2026. 7. 19.'],['dash','2026-07-19'],['kor','2026년 7월 19일']].map(([k,n])=>`<option value="${k}" ${b.datefmt===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <h4>항목 <small>이름 바꾸기 · 사진마다 다른 값이면 '개별'</small></h4>
   ${b.fields.map((f,i)=>`<div class="bd-field"><input data-bdk="${i}" value="${esc(f.k)}"><button class="chip ${f.each?'on':''}" data-act="bd-each" data-v="${i}">${f.each?'개별':'공통'}</button><button class="iconbtn" data-act="bd-up" data-v="${i}" ${i?'':'disabled'} aria-label="위로">↑</button><button class="iconbtn del" data-act="bd-fdel" data-v="${i}" aria-label="삭제">${ic('x','s')}</button></div>`).join('')}
   <button class="btn sm ghost" data-act="bd-fadd">${ic('plus','s')}항목 추가</button>
  </details>`;
}
let bdT;function drawPreview(){
  const cv=$('#bd-canvas'),it=BD.set[BD.cur];if(!cv||!it)return;
  cancelAnimationFrame(bdT);bdT=requestAnimationFrame(async()=>{const src=await photoUrl(it.id);if(!src)return;const img=await loadImg(src);
    const box=cv.parentElement.clientWidth||340;const k=Math.min(1,(box*2)/img.width);cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
    const g=cv.getContext('2d');g.drawImage(img,0,0,cv.width,cv.height);drawBoard(g,cv.width,cv.height,boardRows(it),{...BD.cfg,pos:it.pos||BD.cfg.pos,stage:it.stage||''})});
}
async function boardAdd(mode){
  const ph=await takePhotos(mode,{max:2400,q:.9});if(!ph.length)return;
  const prev=BD.set[BD.set.length-1];
  const li=locIdx();for(const x of ph){const vals={};if(li>=0&&BD.next.loc)vals[li]=BD.next.loc;BD.set.push({id:x.id,t:x.t.getTime(),exif:x.exif,vals,pos:'',stage:BD.next.stage||''})}
  if(mode==='camera'){const f=document.createElement('div');f.className='flash';document.body.appendChild(f);setTimeout(()=>f.remove(),400)}
  BD.cur=BD.set.length-ph.length;saveBoard();await render();toast(`${ph.length}장 촬영·추가했습니다`);
}
const bdName=(it,i)=>safeName(`${fmtBoardDate(it.t,'dash')}_${(boardRows(it).find(r=>/위치|장소|부위|품명/.test(r[0]))||['',''])[1]||'현장'}_${pad(i+1)}`)+'.jpg';
async function boardExport(how){
  const set=BD.set;if(!set.length)return;
  if(set.some(missing)&&!await ask(`개별 항목이 비어 있는 사진이 ${set.filter(missing).length}장 있습니다. 그대로 진행할까요?`,'진행'))return;
  if(how==='sheet'){/* 사진대지에 보드판 사진으로 추가 */
    await busy('사진대지에 넣는 중…',async()=>{const d=S.docs.photo;
      for(const it of set){const rows=boardRows(it);const get=re=>(rows.find(r=>re.test(r[0]))||['',''])[1];
        const id=await savePhoto(await composeBoard(it,1600));d.items.push({photo:id,t:it.t,tag:it.stage||'',place:get(/위치|장소|부위|보관/),desc:get(/내용|결과|품명/),when:stampTime(new Date(it.t)).replace(/\(.\)/,'')})}
      if(!d.site){const s=(rows=>rows.find(r=>/공사명|점검명/.test(r[0])))(boardRows(set[0]));if(s)d.site=s[1]}saveDrafts()});
    toast(`사진대지에 ${set.length}장 넣었습니다`);return go('photo');
  }
  const files=await busy(`보드판 사진 만드는 중… (${set.length}장)`,async()=>{const out=[];for(let i=0;i<set.length;i++){out.push({name:bdName(set[i],i),data:await composeBoard(set[i])})}return out});
  if(window.SH_PREVIEW)return modal(`<h3>보드판 사진 ${files.length}장</h3><div class="hint" style="background:#fef3c7;color:#92400e;padding:8px 10px;border-radius:8px">테스트 화면에서는 저장·공유가 막혀 있어 결과만 보여 드립니다. 사진을 길게 누르면 저장할 수 있는 경우도 있습니다.</div><div class="preview">${files.map(f=>`<img src="${f.data}">`).join('')}</div><button class="btn dark block" data-act="m-close" style="margin-top:10px">닫기</button>`);
  if(isNative){
    if(how==='save'){let n=0;for(const f of files){await Filesystem.writeFile({path:'Pictures/SafetyHub/'+f.name,data:f.data.split(',')[1],directory:'EXTERNAL_STORAGE',recursive:true}).then(()=>n++).catch(async()=>{await Filesystem.writeFile({path:'SafetyHub/'+f.name,data:f.data.split(',')[1],directory:'DOCUMENTS',recursive:true});n++})}return toast(`${n}장 저장했습니다 (사진/SafetyHub)`)}
    const uris=[];for(const f of files){await Filesystem.writeFile({path:f.name,data:f.data.split(',')[1],directory:'CACHE'});uris.push((await Filesystem.getUri({path:f.name,directory:'CACHE'})).uri)}
    return Share.share({title:'현장 사진',files:uris,dialogTitle:'보낼 앱 선택'});
  }
  /* 아이폰·웹: 공유 창 (아이폰은 '이미지 저장'을 누르면 사진 앱에 저장) */
  const fs=await Promise.all(files.map(async f=>new File([await (await fetch(f.data)).blob()],f.name,{type:'image/jpeg'})));
  return modal(`<h3>보드판 사진 ${files.length}장 준비됨</h3><div class="hint">${isIOS?(how==='save'?"다음 화면에서 <b>이미지 저장</b>을 누르면 사진 앱에 저장됩니다.":"다음 화면에서 <b>메일</b>이나 보낼 앱을 고르세요."):'공유를 지원하지 않는 브라우저에서는 파일로 내려받습니다.'}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn primary" data-x="go">${how==='save'?'저장하기':'보내기'}</button></div>`,m=>{
    m.querySelector('[data-x=go]').onclick=async()=>{try{
      if(navigator.canShare&&navigator.canShare({files:fs})){await navigator.share({files:fs,title:'현장 사진'}).catch(e=>{if(e.name!=='AbortError')throw e})}
      else for(const f of files){const a=document.createElement('a');a.href=f.data;a.download=f.name;a.click()}
      history.back()}catch(err){toast('저장하지 못했습니다: '+(err.message||err))}}});
}
/* 입력·버튼 */
function boardInput(el){
  const b=BD.cfg,it=BD.set[BD.cur];
  if(el.dataset.bdloc){const li=locIdx();BD.next.loc=el.value;if(it&&li>=0){it.vals[li]=el.value;$$('.sth')[BD.cur]?.classList.toggle('miss',missing(it))}}
  else if(el.dataset.bdv!=null&&it){it.vals[+el.dataset.bdv]=el.value;$$('.sth')[BD.cur]?.classList.toggle('miss',missing(it))}
  else if(el.dataset.bdc!=null)b.fields[+el.dataset.bdc].v=el.value;
  else if(el.dataset.bdk!=null)b.fields[+el.dataset.bdk].k=el.value;
  else if(el.dataset.bdt)b[el.dataset.bdt]=el.value;
  else if(el.dataset.bdr){b[el.dataset.bdr]=el.value/100;const l=$(`#bd-${el.dataset.bdr}-l`);if(l)l.textContent=el.value+'%'}
  else return false;
  saveBoard();drawPreview();return true;
}
async function boardAct(a,v){
  const b=BD.cfg,it=BD.set[BD.cur];
  switch(a){
   case 'bd-tpl':{if(v===b.tpl)return;const nb=boardFromTpl(v);Object.assign(nb,{theme:b.theme,pos:b.pos,size:b.size,alpha:b.alpha,datefmt:b.datefmt});BD.cfg=nb;BD.set.forEach(x=>x.vals={});break}
   case 'bd-add':return boardAdd(v);
   case 'bd-stage':BD.next.stage=v;if(it)it.stage=v;break;
   case 'bd-go':BD.cur=Math.min(BD.set.length-1,Math.max(0,BD.cur+(+v)));break;
   case 'bd-sel':BD.cur=+v;break;
   case 'bd-pos':b.pos=v;break;
   case 'bd-pos1':if(it)it.pos=v===b.pos?'':v;break;
   case 'bd-theme':b.theme=v;break;
   case 'bd-each':b.fields[+v].each=!b.fields[+v].each;break;
   case 'bd-up':{const i=+v;if(i>0){[b.fields[i-1],b.fields[i]]=[b.fields[i],b.fields[i-1]];BD.set.forEach(x=>{const t=x.vals[i-1];x.vals[i-1]=x.vals[i];x.vals[i]=t})}break}
   case 'bd-fdel':{const i=+v;if(b.fields.length<=1)return;b.fields.splice(i,1);BD.set.forEach(x=>{const nv={};Object.keys(x.vals).forEach(k=>{k=+k;if(k<i)nv[k]=x.vals[k];else if(k>i)nv[k-1]=x.vals[k]});x.vals=nv});break}
   case 'bd-fadd':b.fields.push({k:'항목',each:false,type:'',v:''});break;
   case 'bd-prevval':{const p=BD.set[BD.cur-1];if(p&&it)it.vals={...p.vals};break}
   case 'bd-del':if(!await ask('이 사진을 보드판 목록에서 뺄까요?'))return;BD.set.splice(BD.cur,1);break;
   case 'bd-clear':if(!await ask('보드판 사진 목록을 모두 비울까요?\n(이미 저장하거나 보낸 사진은 남아 있습니다)'))return;BD.set=[];BD.cur=0;BD.next.stage='작업 전';break;
   case 'bd-save':return boardExport('save');
   case 'bd-mail':return boardExport('share');
   case 'bd-sheet':return boardExport('sheet');
   default:return;
  }
  saveBoard();const y=window.scrollY;await render();window.scrollTo(0,y);
}
