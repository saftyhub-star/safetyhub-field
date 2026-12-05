/* 서식 사진 바로잡기 + 칸 자동 맞춤
 * - straighten(dataUrl): 종이 네 모서리를 자동으로 찾고(손으로 고칠 수 있음) 반듯한 A4로 펴서 밝게 (스캔처럼)
 * - pageGray(url) / cellAt(G,x,y): 서식 이미지에서 누른 곳을 둘러싼 표 칸(테두리 선)을 찾아 칸 크기를 돌려줌 */
'use strict';
/* 4점 → 4점 투영 변환 (8원 연립방정식) */
function homography(src,dst){
  const A=[],b=[];
  for(let i=0;i<4;i++){const [x,y]=src[i],[u,v]=dst[i];
    A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
  for(let c=0;c<8;c++){let p=c;for(let r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;
    [A[c],A[p]]=[A[p],A[c]];[b[c],b[p]]=[b[p],b[c]];
    for(let r=0;r<8;r++){if(r===c)continue;const k=A[r][c]/A[c][c];for(let j=c;j<8;j++)A[r][j]-=k*A[c][j];b[r]-=k*b[c]}}
  const h=b.map((v,i)=>v/A[i][i]);return [...h,1];
}
/* 종이 모서리 자동 찾기: 밝은 영역(종이)의 네 끝점 */
function autoCorners(img){
  const W=240,H=Math.round(img.height*W/img.width),c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d');g.drawImage(img,0,0,W,H);const d=g.getImageData(0,0,W,H).data;
  const gray=new Float32Array(W*H);let sum=0;for(let i=0;i<W*H;i++){gray[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11);sum+=gray[i]}
  /* 오츠 임계값 */
  const hist=new Array(256).fill(0);gray.forEach(v=>hist[v|0]++);let best=0,th=128,wB=0,sB=0;const tot=W*H;
  for(let t=0;t<256;t++){wB+=hist[t];if(!wB)continue;const wF=tot-wB;if(!wF)break;sB+=t*hist[t];const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>best){best=v;th=t}}
  let tl=[0,0,1e9],tr=[0,0,-1e9],br=[0,0,-1e9],bl=[0,0,-1e9],n=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(gray[y*W+x]<=th)continue;n++;
    if(x+y<tl[2])tl=[x,y,x+y];if(x-y>tr[2])tr=[x,y,x-y];if(x+y>br[2])br=[x,y,x+y];if(y-x>bl[2])bl=[x,y,y-x]}
  const pts=[tl,tr,br,bl].map(p=>[p[0]/W,p[1]/H]);
  const area=Math.abs((pts[0][0]*pts[1][1]-pts[1][0]*pts[0][1])+(pts[1][0]*pts[2][1]-pts[2][0]*pts[1][1])+(pts[2][0]*pts[3][1]-pts[3][0]*pts[2][1])+(pts[3][0]*pts[0][1]-pts[0][0]*pts[3][1]))/2;
  if(n<tot*.2||area<.25)return [[.04,.04],[.96,.04],[.96,.96],[.04,.96]];
  return pts;
}
/* 네 모서리(0~1) 안쪽을 반듯한 직사각형으로 펴고 밝기 보정 */
function warpPaper(img,q,clean){
  const qs=q.map(([x,y])=>[x*img.width,y*img.height]);
  const wTop=Math.hypot(qs[1][0]-qs[0][0],qs[1][1]-qs[0][1]),hLeft=Math.hypot(qs[3][0]-qs[0][0],qs[3][1]-qs[0][1]);
  const land=wTop>hLeft*1.1,OW=land?1700:1202,OH=land?1202:1700;
  const H=homography([[0,0],[OW,0],[OW,OH],[0,OH]],qs);/* 결과 → 원본 */
  const sc=document.createElement('canvas');sc.width=img.width;sc.height=img.height;const sg=sc.getContext('2d');sg.drawImage(img,0,0);
  const S=sg.getImageData(0,0,img.width,img.height).data,SW=img.width,SH=img.height;
  const oc=document.createElement('canvas');oc.width=OW;oc.height=OH;const og=oc.getContext('2d');const out=og.createImageData(OW,OH),O=out.data;
  for(let y=0;y<OH;y++)for(let x=0;x<OW;x++){
    const z=H[6]*x+H[7]*y+1,sx=(H[0]*x+H[1]*y+H[2])/z,sy=(H[3]*x+H[4]*y+H[5])/z;
    const o=(y*OW+x)*4;if(sx<0||sy<0||sx>=SW-1||sy>=SH-1){O[o]=O[o+1]=O[o+2]=255;O[o+3]=255;continue}
    const x0=sx|0,y0=sy|0,fx=sx-x0,fy=sy-y0,i=(y0*SW+x0)*4,j=i+SW*4;
    for(let c=0;c<3;c++){const v=(S[i+c]*(1-fx)+S[i+4+c]*fx)*(1-fy)+(S[j+c]*(1-fx)+S[j+4+c]*fx)*fy;O[o+c]=v}
    O[o+3]=255;
  }
  if(clean){/* 스캔처럼: 종이 바탕은 하얗게, 글씨는 진하게 */
    const L=[];for(let i=0;i<O.length;i+=4*37)L.push(O[i]*.3+O[i+1]*.59+O[i+2]*.11);L.sort((a,b)=>a-b);
    const hi=Math.max(120,L[Math.floor(L.length*.6)]*.92),lo=Math.min(hi-60,L[Math.floor(L.length*.02)]);
    for(let i=0;i<O.length;i+=4)for(let c=0;c<3;c++){const v=(O[i+c]-lo)*255/(hi-lo);O[i+c]=v<0?0:v>255?255:v}
  }
  og.putImageData(out,0,0);return oc.toDataURL('image/jpeg',.9);
}
/* 사진 서식 바로잡기 화면. 결과 dataUrl (그대로 쓰기면 원본) */
function straighten(src){
  return new Promise(async res=>{
    const img=await loadImg(src);let q=autoCorners(img),done=false;
    const m=modal(`<h3>${ic('crop')} 서식 반듯하게 펴기</h3>
     <div class="hint" style="margin-top:-4px">노란 점 4개를 <b>종이의 네 모서리</b>에 맞추면 비스듬히 찍힌 서식을 스캔한 것처럼 반듯하게 펴 줍니다.</div>
     <div class="sq-wrap" style="max-width:calc(62vh * ${img.width/img.height});margin-inline:auto"><img src="${src}" alt=""><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points=""/></svg>${[0,1,2,3].map(i=>`<i data-c="${i}"></i>`).join('')}</div>
     <label class="chkline"><input type="checkbox" id="sq-clean" checked> 스캔처럼 바탕을 하얗게</label>
     <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:8px"><button class="btn" data-x="raw">그대로 쓰기</button><button class="btn primary" data-x="ok">반듯하게 펴기</button></div>`);
    const wrap=m.querySelector('.sq-wrap'),poly=m.querySelector('polygon'),hs=[...m.querySelectorAll('[data-c]')];
    const draw=()=>{hs.forEach((h,i)=>{h.style.left=q[i][0]*100+'%';h.style.top=q[i][1]*100+'%'});poly.setAttribute('points',q.map(p=>`${p[0]*100},${p[1]*100}`).join(' '))};draw();
    let dg=null;
    hs.forEach(h=>h.addEventListener('pointerdown',e=>{e.preventDefault();h.setPointerCapture(e.pointerId);dg=+h.dataset.c}));
    wrap.addEventListener('pointermove',e=>{if(dg==null)return;const r=wrap.getBoundingClientRect();q[dg]=[Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];draw()});
    const up=()=>{dg=null};wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',up);
    const fin=v=>{if(done)return;done=true;addEventListener('popstate',()=>setTimeout(()=>res(v),30),{once:true});history.back()};
    new MutationObserver((_,o)=>{if(!document.body.contains(m)){o.disconnect();if(!done){done=true;res(src)}}}).observe(document.body,{childList:true});
    m.querySelector('[data-x=raw]').onclick=()=>fin(src);
    m.querySelector('[data-x=ok]').onclick=async()=>{const clean=m.querySelector('#sq-clean').checked;const out=await busy('펴는 중…',async()=>{await new Promise(r=>setTimeout(r,30));return warpPaper(img,q,clean)});fin(out)};
  });
}
/* ---------- 칸 자동 맞춤 ---------- */
async function pageGray(url){
  const img=await loadImg(url),W=900,H=Math.round(img.height*W/img.width);
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(img,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data,G=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++)G[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)<150?1:0;/* 1 = 어두운 점 */
  return {W,H,G};
}
/* (fx,fy) 를 둘러싼 칸. 테두리 = 가로/세로로 길게 이어진 어두운 선. 못 찾으면 null */
function cellAt(P,fx,fy){
  const {W,H,G}=P,px=Math.round(fx*W),py=Math.round(fy*H),RUN=Math.round(W*.018);
  const dark=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&G[y*W+x];
  const vRun=(x,y)=>{let n=0;for(let k=-RUN;k<=RUN;k++)if(dark(x,y+k)||dark(x-1,y+k)||dark(x+1,y+k))n++;return n>=RUN*1.6};
  const hRun=(x,y)=>{let n=0;for(let k=-RUN;k<=RUN;k++)if(dark(x+k,y)||dark(x+k,y-1)||dark(x+k,y+1))n++;return n>=RUN*1.6};
  let L=-1,R=-1,T=-1,B=-1;
  for(let x=px;x>=0&&px-x<W*.7;x--)if(dark(x,py)&&vRun(x,py)){L=x;break}
  for(let x=px;x<W&&x-px<W*.7;x++)if(dark(x,py)&&vRun(x,py)){R=x;break}
  for(let y=py;y>=0&&py-y<H*.25;y--)if(dark(px,y)&&hRun(px,y)){T=y;break}
  for(let y=py;y<H&&y-py<H*.25;y++)if(dark(px,y)&&hRun(px,y)){B=y;break}
  if(L<0||R<0||T<0||B<0)return null;
  /* 선 두께만큼 안쪽으로 */
  while(L<px&&dark(L+1,py))L++;while(R>px&&dark(R-1,py))R--;while(T<py&&dark(px,T+1))T++;while(B>py&&dark(px,B-1))B--;
  const pad=Math.max(2,W*.004);const x=(L+pad)/W,y=(T+pad)/H,w=(R-L-pad*2)/W,h=(B-T-pad*2)/H;
  if(w<.01||h<.008||w>.95||h>.4)return null;
  return {x,y,w,h};
}
