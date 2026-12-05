/* 작업자 명부: 현장별로 이름·직종·업체를 저장해 두고 TBM 참석자·작업허가 작업자를 눌러서 고른다
 * - 현장(상단 선택)마다 따로 저장. TBM·작업허가를 저장하면 새 이름은 명부에 자동으로 추가 */
'use strict';
const rosterKey=()=>cfg().site||'_';
const roster=()=>(store.get('roster',{})[rosterKey()]||[]);
const setRoster=l=>{const all=store.get('roster',{});all[rosterKey()]=l;store.set('roster',all)};
const workerOf=n=>roster().find(w=>w.name===n)||null;
const jobOf=n=>{const w=workerOf(n);return w?[w.job,w.co].filter(Boolean).join(' · '):''};
/* 서식을 저장할 때 새 이름 학습 */
function learnRoster(names){
  const l=roster();let ch=0;
  for(const n of names.map(x=>String(x||'').trim()).filter(Boolean))if(!l.some(w=>w.name===n)){l.push({name:n,job:'',co:''});ch++}
  if(ch)setRoster(l);return ch;
}
/* 입력칸 자동완성용 목록 */
const rosterDatalist=()=>`<datalist id="dl-roster">${roster().map(w=>`<option value="${esc(w.name)}">${esc([w.job,w.co].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>`;

/* 명부에서 고르기 (field: 'people' = TBM 참석자, 'crew' = 작업허가 작업자, null = 명부 관리만) */
function pickRoster(field){
  const d=field?D():null;const cur=field?lines(d[field]):[];
  const sel=new Set(cur);let q='';
  const m=modal(`<h3>${ic('users')} 작업자 명부 <small style="font-size:12.5px;color:var(--mute);font-weight:600">${esc(cfg().site||'현장 미선택')}</small></h3>
   <input id="r-q" placeholder="이름·직종·업체 검색" style="margin-bottom:10px">
   <div id="r-list" class="rlist"></div>
   <details class="radd" ${roster().length?'':'open'}><summary>${ic('plus','s')} 작업자 추가</summary>
    <div class="row3" style="margin-top:8px"><label>이름<input id="r-name"></label><label>직종<input id="r-job" placeholder="예: 배관공"></label><label>업체<input id="r-co" value="${esc(cfg().company||'')}"></label></div>
    <button class="btn sm dark block" data-x="add">명부에 추가</button></details>
   <div style="display:grid;grid-template-columns:1fr ${field?'1.4fr':''};gap:8px;margin-top:12px"><button class="btn" data-act="m-close">${field?'취소':'닫기'}</button>${field?`<button class="btn primary" data-x="ok"></button>`:''}</div>`);
  const list=m.querySelector('#r-list'),ok=m.querySelector('[data-x=ok]');
  const draw=()=>{
    const all=roster(),qq=q.trim();
    const shown=all.filter(w=>!qq||[w.name,w.job,w.co].join(' ').includes(qq));
    list.innerHTML=shown.length?shown.map(w=>`<div class="rrow2 ${sel.has(w.name)?'on':''}">${field?`<label><input type="checkbox" data-n="${esc(w.name)}" ${sel.has(w.name)?'checked':''}>`:'<label>'}<span><b>${esc(w.name)}</b><small>${esc([w.job,w.co].filter(Boolean).join(' · ')||'직종 미입력')}</small></span></label>
      <button class="iconbtn" data-e="${esc(w.name)}" aria-label="수정">${ic('pencil','s')}</button><button class="iconbtn del" data-d="${esc(w.name)}" aria-label="명부에서 삭제">${ic('trash-2','s')}</button></div>`).join('')
      :`<div class="empty" style="padding:16px 8px">${all.length?'검색 결과가 없습니다':'아직 명부가 비어 있습니다.<br><small>아래에서 추가하거나, TBM을 저장하면 참석자가 자동으로 들어옵니다.</small>'}</div>`;
    if(field){const extra=cur.filter(n=>!all.some(w=>w.name===n)&&sel.has(n)).length;ok.textContent=`${sel.size}명 선택 완료`;ok.disabled=false}
  };
  draw();
  m.querySelector('#r-q').oninput=e=>{q=e.target.value;draw()};
  list.addEventListener('change',e=>{const n=e.target.dataset.n;if(n==null)return;e.target.checked?sel.add(n):sel.delete(n);e.target.closest('.rrow2').classList.toggle('on',e.target.checked);draw()});
  list.addEventListener('click',async e=>{
    const del=e.target.closest('[data-d]'),edt=e.target.closest('[data-e]');
    if(del){const n=del.dataset.d;if(!await ask(`${n} 님을 명부에서 지울까요?\n(이미 작성한 서류에는 그대로 남습니다)`,'지우기'))return;setRoster(roster().filter(w=>w.name!==n));draw()}
    if(edt){const w=workerOf(edt.dataset.e);if(!w)return;const det=m.querySelector('.radd');det.open=true;
      m.querySelector('#r-name').value=w.name;m.querySelector('#r-job').value=w.job||'';m.querySelector('#r-co').value=w.co||'';m.querySelector('[data-x=add]').textContent='수정 저장';m.querySelector('#r-name').focus()}
  });
  m.querySelector('[data-x=add]').onclick=()=>{
    const name=m.querySelector('#r-name').value.trim(),job=m.querySelector('#r-job').value.trim(),co=m.querySelector('#r-co').value.trim();
    if(!name)return toast('이름을 입력하세요');
    const l=roster(),i=l.findIndex(w=>w.name===name);if(i>=0)l[i]={name,job,co};else l.push({name,job,co});setRoster(l);
    if(field)sel.add(name);m.querySelector('#r-name').value='';m.querySelector('#r-job').value='';m.querySelector('[data-x=add]').textContent='명부에 추가';
    toast(i>=0?`${name} 님 정보를 고쳤습니다`:`${name} 님을 명부에 추가했습니다`);draw();
  };
  if(ok)ok.onclick=()=>{
    const order=roster().map(w=>w.name);
    const kept=cur.filter(n=>sel.has(n)),added=order.filter(n=>sel.has(n)&&!kept.includes(n));
    const next=[...kept,...added];
    if(field==='people'&&d.sigs)for(const n in d.sigs)if(!next.includes(n)){delete d.sigs[n];if(d.sigT)delete d.sigT[n]}
    d[field]=next.join('\n');saveDrafts();history.back();setTimeout(()=>{const y=scrollY;render().then(()=>scrollTo(0,y));toast(`${next.length}명으로 정했습니다`)},60);
  };
}
