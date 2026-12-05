/* 직접 광고(광고주 모집) — saftyhub.kr 홈페이지와 같은 광고 목록(data/ads.json)을 그대로 씀
 * - 광고 자리: app-home(앱 홈, 안전 브리핑 아래) · app-jobs(채용공고 전체 목록 아래) · app-photo(사진대지 '촬영해서 등록' 위). ads.json 의 slots 에 'app' 을 넣으면 앱 전체 자리에 나옴
 * - 광고가 없거나 목록을 못 읽으면 "이 자리에 광고하세요" (saftyhub.kr/ads 안내 페이지로 연결). ads.json house:false 면 숨김
 * - 서류(PDF·엑셀)에는 넣지 않음 · 모든 광고에 '광고' 표시
 * - 앱/다른 주소에서 읽으려면 saftyhub.kr 쪽 firebase.json 에 ads.json CORS 헤더 필요 (README '직접 광고') */
'use strict';
const PROMO_CFG={URL:'https://www.saftyhub.kr/data/ads.json',BASE:'https://www.saftyhub.kr/',INFO:'https://www.saftyhub.kr/ads'};
const Promo=(()=>{
  let cfg=null,loading=null;
  function load(){
    if(cfg)return Promise.resolve(cfg);
    if(window.SH_PREVIEW)return Promise.resolve(cfg={ads:[]});
    return loading=loading||fetch(PROMO_CFG.URL,{cache:'no-cache'}).then(r=>r.ok?r.json():{ads:[]}).catch(()=>({ads:[]})).then(j=>(cfg=j));
  }
  const abs=u=>/^https?:\/\//.test(u)?u:PROMO_CFG.BASE+String(u||'').replace(/^\.?\//,'');
  const slot=(name,cls='')=>`<div class="promo ${cls}" data-promo="${name}"></div>`;
  const house=()=>`<a class="promo-a house" href="${PROMO_CFG.INFO}" target="_blank" rel="noopener"><span class="adl">광고</span><b>이 자리에 광고하세요</b><span>안전관리자·현장 반장에게 직접 닿는 광고 · 광고 안내 보기</span></a>`;
  async function fill(){
    const els=[...document.querySelectorAll('.promo:not([data-f])')];if(!els.length)return;
    els.forEach(e=>e.dataset.f='1');
    const c=await load(),now=today();
    for(const el of els){
      const name=el.dataset.promo;
      const pool=(c.ads||[]).filter(a=>a.link&&(a.slots||[]).some(s=>s===name||s==='app')&&(!a.start||a.start<=now)&&(!a.end||a.end>=now));
      if(!pool.length){if(c.house===false)el.remove();else el.innerHTML=house();continue}
      const total=pool.reduce((s,x)=>s+(x.weight||1),0);let r=Math.random()*total;const ad=pool.find(x=>(r-=(x.weight||1))<0)||pool[0];
      const url=ad.link+(ad.link.includes('?')?'&':'?')+'utm_source=safetyhub_app&utm_medium=banner&utm_campaign='+encodeURIComponent(name);
      el.innerHTML=`<a class="promo-a${ad.image?' img':''}" href="${esc(url)}" target="_blank" rel="sponsored noopener"><span class="adl">광고</span>${ad.image?`<img src="${esc(abs(ad.image))}" alt="${esc(ad.alt||ad.advertiser||'')}" loading="lazy">`:`<b>${esc(ad.title||ad.advertiser||'')}</b><span>${esc(ad.text||'')}</span>`}</a>`;
    }
  }
  return {slot,fill};
})();
