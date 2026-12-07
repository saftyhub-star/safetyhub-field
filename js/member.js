/* 회원 (saftyhub.kr 과 같은 Firebase 프로젝트 · 구글 계정 로그인)
 * - 비회원: PDF 보내기(메일·공유·저장) 1번 무료. 그다음부터 로그인 필요. 미리보기는 언제나 가능
 * - 안드로이드 앱: 기기 구글 계정 선택(Credential Manager) → 구글 ID 토큰 → Firebase 로그인(REST)
 * - 웹앱(saftyhub.kr 에 올린 경우): Firebase 웹 SDK 팝업 로그인
 * 회원 정보는 이 휴대폰에만 저장(uid·이메일·이름). 기록(TBM 등)은 서버로 올라가지 않음 */
'use strict';
const MEMBER_CFG={
  apiKey:'AIzaSyB7HxbK-ujPOjh2FOXexydyJ2i846Tggv8',/* saftyhub.kr 공개 웹 설정 값 (비밀키 아님) */
  authDomain:'safetyhub-b543d.firebaseapp.com',projectId:'safetyhub-b543d',appId:'1:44265704849:web:a495ed2ffd1c1909855e30',
  webClientId:'44265704849-hmvt02mkvrd658fhed2ns5906jg5ivtf.apps.googleusercontent.com',
  FREE:1,
  JOIN_URL:'https://www.saftyhub.kr'
};
const Member=(()=>{
  const GL=isNative?CAP.registerPlugin('GoogleLogin'):null;
  const get=()=>store.get('member',null);
  const free=()=>store.get('freeUsed',0);
  async function fb(path,body){
    const r=await fetch(`https://identitytoolkit.googleapis.com/v1/${path}?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||'로그인 실패');return j;
  }
  async function loginNative(){
    const g=await GL.signIn({clientId:MEMBER_CFG.webClientId});
    const j=await fb('accounts:signInWithIdp',{postBody:`id_token=${g.idToken}&providerId=google.com`,requestUri:'http://localhost',returnSecureToken:true,returnIdpCredential:true});
    return {uid:j.localId,email:j.email||g.email,name:j.displayName||g.name||'',rt:j.refreshToken,at:Date.now()};
  }
  let webAuth=null;
  async function webSdk(){
    if(webAuth)return webAuth;const V='10.14.1';
    const [{initializeApp},A]=await Promise.all([import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`)]);
    const auth=A.getAuth(initializeApp(MEMBER_CFG,'field'));return webAuth={auth,A};
  }
  async function loginWeb(){
    const {auth,A}=await webSdk();const r=await A.signInWithPopup(auth,new A.GoogleAuthProvider());const u=r.user;
    return {uid:u.uid,email:u.email,name:u.displayName||'',at:Date.now()};
  }
  async function login(){
    const m=await busy('로그인 중…',()=>isNative?loginNative():loginWeb());
    store.set('member',m);const c=cfg();setCfg({email:c.email||m.email||'',name:c.name||m.name||''});toast(`${m.name||m.email}님, 로그인했습니다`);return m;
  }
  async function logout(){
    store.set('member',null);
    try{if(GL)await GL.signOut();else if(webAuth)await webAuth.A.signOut(webAuth.auth)}catch(e){}
    toast('로그아웃했습니다');
  }
  /* 앱을 켤 때 계정이 아직 유효한지 확인 (삭제·정지된 계정이면 로그아웃). 인터넷이 없으면 그대로 둠 */
  async function check(){
    const m=get();if(!m||!m.rt)return;
    try{const r=await fetch(`https://securetoken.googleapis.com/v1/token?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(m.rt)});
      if(r.status===400){const j=await r.json().catch(()=>({}));if(/USER_DISABLED|USER_NOT_FOUND|TOKEN_EXPIRED|INVALID_REFRESH_TOKEN/.test(JSON.stringify(j))){store.set('member',null);toast('로그인이 만료되어 다시 로그인이 필요합니다')}}
      else if(r.ok){const j=await r.json();store.set('member',Object.assign(m,{rt:j.refresh_token||m.rt,at:Date.now()}))}
    }catch(e){}
  }
  const errText=e=>{const s=String(e&&(e.code||e.message)||e);
    if(/cancel|popup-closed|NoCredential|TYPE_USER_CANCELED|CANCELED/i.test(s))return '';
    if(/NO_CLIENT_ID|developer|10:|DEVELOPER_ERROR|configuration/i.test(s))return '앱 로그인 설정이 아직 끝나지 않았습니다 (Firebase에 앱 지문 등록 필요)';
    if(/unauthorized-domain|operation-not-supported/i.test(s))return '이 주소에서는 로그인할 수 없습니다. 설치한 앱이나 saftyhub.kr 에서 로그인하세요';
    if(/network|Failed to fetch/i.test(s))return '인터넷 연결을 확인하세요';
    return '로그인하지 못했습니다: '+s};
  /* 로그인 창. 로그인하면 true */
  function prompt(reason){
    return new Promise(res=>{
      const m=modal(`<h3>${ic('shield-check')} 세이프티허브 회원 로그인</h3>
       <div class="hint" style="font-size:13.5px">${reason||'saftyhub.kr 과 같은 계정입니다.'}</div>
       <ul class="hint" style="padding-left:18px;margin:6px 0 12px"><li>saftyhub.kr 에서 쓰던 <b>구글 계정</b>으로 그대로 로그인됩니다.</li><li>처음이면 로그인과 동시에 회원으로 가입됩니다 (무료).</li><li>작성한 기록은 지금처럼 이 휴대폰에만 저장됩니다.</li></ul>
       <button class="btn primary big" data-x="go">${ic('users')}구글 계정으로 로그인</button>
       <button class="btn ghost block" data-act="m-close" style="margin-top:8px">나중에</button>`);
      let done=false;
      new MutationObserver((_,o)=>{if(!document.body.contains(m)){o.disconnect();if(!done)res(false)}}).observe(document.body,{childList:true});
      m.querySelector('[data-x=go]').onclick=async()=>{try{await login();done=true;history.back();res(true)}catch(e){const t=errText(e);if(t)toast(t)}};
    });
  }
  /* PDF 보내기 전에 호출: 보내도 되면 true */
  async function gate(){
    if(get())return true;
    if(free()<MEMBER_CFG.FREE)return true;
    return prompt(`비회원 무료 사용(PDF 보내기 ${MEMBER_CFG.FREE}회)을 모두 쓰셨습니다. <b>로그인하면 계속 무료로</b> 쓸 수 있습니다.`);
  }
  /* 서버(채용공고 등)에 보낼 로그인 토큰. 50분간 재사용 */
  let tok=null,tokAt=0;
  async function token(){
    const m=get();if(!m)throw new Error('로그인이 필요합니다');
    if(tok&&Date.now()-tokAt<50*6e4)return tok;
    if(m.rt){const r=await fetch(`https://securetoken.googleapis.com/v1/token?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(m.rt)});
      const j=await r.json().catch(()=>({}));if(!r.ok){store.set('member',null);throw new Error('로그인이 만료되었습니다. 다시 로그인하세요')}
      if(j.refresh_token)store.set('member',Object.assign(m,{rt:j.refresh_token}));tok=j.id_token;tokAt=Date.now();return tok}
    const {auth}=await webSdk();if(auth.authStateReady)await auth.authStateReady();
    if(!auth.currentUser){store.set('member',null);throw new Error('로그인이 풀렸습니다. 다시 로그인하세요')}
    tok=await auth.currentUser.getIdToken();tokAt=Date.now();return tok;
  }
  function used(){if(!get())store.set('freeUsed',free()+1)}
  /* 회원 탈퇴 (구글 플레이 정책: 앱에서 만든 계정은 앱에서 지울 수 있어야 함)
     saftyhub.kr 과 같은 계정이므로 홈페이지 회원도 함께 탈퇴됨. 순서: 내 채용공고 → 내 회원 문서 → 계정 */
  async function deleteAccount(){
    const m=get();if(!m)return false;
    tok=null;let t=await token();
    const base=`https://firestore.googleapis.com/v1/projects/${MEMBER_CFG.projectId}/databases/(default)/documents`,H=()=>({'Content-Type':'application/json',Authorization:'Bearer '+t});
    const q=await fetch(`${base}:runQuery`,{method:'POST',headers:H(),body:JSON.stringify({structuredQuery:{from:[{collectionId:'jobs'}],where:{fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:m.uid}}},limit:200}})});
    if(q.ok){const l=(await q.json()).filter(x=>x.document);for(const x of l)await fetch(`https://firestore.googleapis.com/v1/${x.document.name}`,{method:'DELETE',headers:H()})}
    await fetch(`${base}/users/${encodeURIComponent(m.uid)}`,{method:'DELETE',headers:H()}).catch(()=>{});
    let r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:t})});
    if(!r.ok){const e=await r.json().catch(()=>({}));const msg=JSON.stringify(e);
      if(/CREDENTIAL_TOO_OLD|TOKEN_EXPIRED|INVALID_ID_TOKEN/.test(msg)){
        /* 오래전에 로그인했으면 다시 로그인해야 지울 수 있음 */
        toast('본인 확인을 위해 한 번 더 로그인해 주세요');const m2=await (isNative?loginNative():loginWeb());store.set('member',m2);tok=null;t=await token();
        r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${MEMBER_CFG.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:t})});
        if(!r.ok)throw new Error('계정을 지우지 못했습니다')}
      else if(!/USER_NOT_FOUND/.test(msg))throw new Error('계정을 지우지 못했습니다')}
    tok=null;store.set('member',null);store.set('freeUsed',MEMBER_CFG.FREE);
    try{if(GL)await GL.signOut();else if(webAuth)await webAuth.A.signOut(webAuth.auth)}catch(e){}
    return true;
  }
  if(isNative)setTimeout(check,3000);
  return {get,login,logout,prompt,gate,used,token,deleteAccount,free:()=>Math.max(0,MEMBER_CFG.FREE-free())};
})();
