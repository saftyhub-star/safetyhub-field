/* 광고 (안드로이드 앱 전용 · 구글 애드몹 띠 광고)
 * - 홈·보관함 화면 아래에만 표시. TBM 서명·작업허가·촬영 화면에는 넣지 않음
 * - 아이폰 웹앱·브라우저·Claude 테스트 화면에서는 아무것도 하지 않음
 * - 지금은 구글 공식 "테스트 광고" 번호. 애드몹 승인 후 아래 두 값을 바꾸면 됨
 *     1) BANNER_ID · INTER_ID (애드몹 > 앱 > 광고 단위 > 배너 / 전면, ca-app-pub-xxxx/yyyy)
 *     2) TESTING    false 로
 *   그리고 android/app/src/main/AndroidManifest.xml 의 APPLICATION_ID (ca-app-pub-xxxx~zzzz)
 */
'use strict';
const AD_CFG={
  BANNER_ID:'ca-app-pub-7109777828675935/3596897288', /* 실제: 현장서류_배너_홈보관함 */
  INTER_ID:'ca-app-pub-7109777828675935/5999699349',  /* 실제: 현장서류_전면_PDF보내기 (PDF·엑셀 보내기 전, 홈 보드판 카메라 — 몇 초 뒤 닫기 가능) */
  CAM_GAP:5*60*1000,  /* 홈 보드판 카메라 전면 광고는 5분에 한 번까지만 */
  TESTING:false,
  TABS:['home','arch']
};
const Ads=(()=>{
  const P=isNative?CAP.registerPlugin('AdMob'):null;
  let lastH=0,ready=null,shown=false,created=false,want=false,busy=Promise.resolve();
  const setPad=h=>document.body.style.setProperty('--ad',(h||0)+'px');
  async function init(){
    try{
      await P.initialize({initializeForTesting:AD_CFG.TESTING});
      try{const ci=await P.requestConsentInfo();if(ci.isConsentFormAvailable&&ci.status==='REQUIRED')await P.showConsentForm()}catch(e){}
      P.addListener('bannerAdSizeChanged',s=>{lastH=s.height||lastH;setPad(shown?lastH:0)});
      P.addListener('bannerAdFailedToLoad',()=>setPad(0));
      prepInter();
      return true;
    }catch(e){console.warn('ads init',e);return false}
  }
  function apply(){
    busy=busy.then(async()=>{
      if(!(await ready))return;
      const nav=$("#bnav");const margin=nav?Math.round(window.innerHeight-nav.getBoundingClientRect().top+6):90;
      try{
        if(want&&!shown){
          if(!created){await P.showBanner({adId:AD_CFG.BANNER_ID,adSize:'ADAPTIVE_BANNER',position:'BOTTOM_CENTER',margin,isTesting:AD_CFG.TESTING});created=true}
          else await P.resumeBanner();
          shown=true;if(lastH)setPad(lastH);
        }else if(!want&&shown){await P.hideBanner();shown=false;setPad(0)}
      }catch(e){console.warn('ads',e)}
    });
  }
  /* 전면 광고: PDF 보내기 전에 1번. 광고가 없거나 실패하면 바로 넘어감 */
  let interReady=false,lastShown=0;
  async function prepInter(){try{await P.prepareInterstitial({adId:AD_CFG.INTER_ID,isTesting:AD_CFG.TESTING});interReady=true}catch(e){interReady=false}}
  /* gap(ms): 마지막 전면 광고 뒤 이 시간이 안 지났으면 건너뜀 (카메라처럼 자주 누르는 곳) */
  async function interstitial(o={}){
    if(!P||!(await ready))return;
    if(o.gap&&Date.now()-lastShown<o.gap)return;
    if(!interReady)await Promise.race([prepInter(),new Promise(r=>setTimeout(r,4000))]);
    if(!interReady)return;
    interReady=false;lastShown=Date.now();
    await new Promise(async res=>{const hs=[];let ok=false;const fin=()=>{if(ok)return;ok=true;hs.forEach(h=>{try{h.remove()}catch(e){}});res()};
      hs.push(await P.addListener('interstitialAdDismissed',fin));hs.push(await P.addListener('interstitialAdFailedToShow',fin));
      setTimeout(fin,120000);try{await P.showInterstitial()}catch(e){fin()}});
    prepInter();
  }
  /* 지금 화면에 광고를 보일지: 허용된 탭 + 열린 창(모달·서명판·로딩) 없음 */
  function sync(tab){if(!P)return;want=AD_CFG.TABS.includes(tab)&&!document.querySelector('.modal,.busy');apply()}
  if(P){ready=init();new MutationObserver(()=>sync(typeof S!=='undefined'?S.tab:'home')).observe(document.body,{childList:true})}
  return {sync,interstitial,enabled:!!P};
})();
