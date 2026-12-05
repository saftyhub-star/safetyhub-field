/* 사진 편집: 90° 회전 + 자르기(자유 / 4:3 / 1:1 / 3:4)
 * - 저장하면 새 사진을 만들고 원본은 남겨 둠 → '원본으로'로 되돌리기 가능
 * - onSave(newId) / 원본으로: onSave(origId,true) */
'use strict';
async function editPhoto(id,onSave,origId){
  const src=await photoUrl(id);if(!src)return toast('사진을 찾을 수 없습니다');
  const img=await loadImg(src);
  let rot=0,ratio=0,crop={x:0,y:0,w:1,h:1};
  const RATIOS=[[0,'자유'],[4/3,'4:3'],[1,'1:1'],[3/4,'3:4']];
  const m=modal(`<h3>${ic('crop')} 사진 회전·자르기</h3>
   <div class="pe-wrap"><canvas class="pe-c"></canvas><div class="pe-crop"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>
   <div class="pe-tools"><button class="btn sm" data-x="l" aria-label="왼쪽으로 회전">${ic('rotate-ccw','s')}왼쪽</button><button class="btn sm" data-x="r" aria-label="오른쪽으로 회전">${ic('rotate-cw','s')}오른쪽</button>
    <span class="pe-rat">${RATIOS.map(([v,n],i)=>`<button class="chip ${i?'':'on'}" data-r="${i}">${n}</button>`).join('')}</span></div>
   <div class="hint" style="margin:6px 0 0">테두리 모서리를 끌어 자를 부분을 정하고, 안쪽을 끌면 위치를 옮깁니다.</div>
   <div style="display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;margin-top:10px"><button class="btn" data-act="m-close">취소</button><button class="btn ghost" data-x="reset">${origId?'원본으로':'초기화'}</button><button class="btn primary" data-x="ok">적용</button></div>`);
  const wrap=m.querySelector('.pe-wrap'),cv=m.querySelector('.pe-c'),box=m.querySelector('.pe-crop');
  const dims=()=>rot%180?[img.height,img.width]:[img.width,img.height];
  let cw=0,ch=0;
  function full(scale=1){const [rw,rh]=dims();const c=document.createElement('canvas');c.width=Math.round(rw*scale);c.height=Math.round(rh*scale);
    const g=c.getContext('2d');g.translate(c.width/2,c.height/2);g.rotate(rot*Math.PI/180);g.drawImage(img,-img.width*scale/2,-img.height*scale/2,img.width*scale,img.height*scale);return c}
  function draw(){
    const [rw,rh]=dims();const maxW=wrap.clientWidth||320,maxH=Math.round(window.innerHeight*.5);
    const k=Math.min(maxW/rw,maxH/rh);cw=Math.round(rw*k);ch=Math.round(rh*k);
    const dpr=window.devicePixelRatio||1,f=full(k*dpr);cv.width=f.width;cv.height=f.height;cv.getContext('2d').drawImage(f,0,0);
    cv.style.width=cw+'px';cv.style.height=ch+'px';place();
  }
  function place(){/* 사진이 가운데 놓이므로 사진의 실제 위치만큼 더해 줌 */box.style.left=cv.offsetLeft+crop.x*cw+'px';box.style.top=cv.offsetTop+crop.y*ch+'px';box.style.width=crop.w*cw+'px';box.style.height=crop.h*ch+'px'}
  /* 비율: 사진 픽셀 기준 가로/세로 = ratio → 정규화 좌표에서 h = w*rw/(ratio*rh) */
  const hFor=w=>{const [rw,rh]=dims();return w*rw/(ratio*rh)};
  function fitRatio(){if(!ratio){crop={x:0,y:0,w:1,h:1};return}
    let w=1,h=hFor(1);if(h>1){h=1;w=h*ratio*dims()[1]/dims()[0]}crop={x:(1-w)/2,y:(1-h)/2,w,h}}
  const MIN=.08,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  let drag=null;
  box.addEventListener('pointerdown',e=>{e.preventDefault();box.setPointerCapture(e.pointerId);drag={h:e.target.dataset.h||'',x:e.clientX,y:e.clientY,c:{...crop}}});
  box.addEventListener('pointermove',e=>{if(!drag)return;const dx=(e.clientX-drag.x)/cw,dy=(e.clientY-drag.y)/ch,c=drag.c;
    if(!drag.h){crop.x=cl(c.x+dx,0,1-c.w);crop.y=cl(c.y+dy,0,1-c.h);return place()}
    const L=drag.h.includes('w'),T=drag.h.includes('n');
    const ax=L?c.x+c.w:c.x,ay=T?c.y+c.h:c.y;/* 반대쪽 모서리 고정 */
    let w=cl(L?c.w-dx:c.w+dx,MIN,L?ax:1-ax),h=ratio?hFor(w):cl(T?c.h-dy:c.h+dy,MIN,T?ay:1-ay);
    if(ratio){const maxH=T?ay:1-ay;if(h>maxH){h=maxH;w=h*ratio*dims()[1]/dims()[0]}if(h<MIN)return}
    crop={x:L?ax-w:ax,y:T?ay-h:ay,w,h};place()});
  const end=()=>{drag=null};box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  m.querySelector('[data-x=l]').onclick=()=>{rot=(rot+270)%360;fitRatio();draw()};
  m.querySelector('[data-x=r]').onclick=()=>{rot=(rot+90)%360;fitRatio();draw()};
  m.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ratio=RATIOS[+b.dataset.r][0];m.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));fitRatio();place()});
  m.querySelector('[data-x=reset]').onclick=async()=>{
    if(origId){history.back();onSave(origId,true);return}
    rot=0;ratio=0;m.querySelectorAll('[data-r]').forEach((x,i)=>x.classList.toggle('on',!i));fitRatio();draw()};
  m.querySelector('[data-x=ok]').onclick=async()=>{
    if(!rot&&crop.w>.995&&crop.h>.995){history.back();return}
    const f=full(1),[rw,rh]=dims();const sx=Math.round(crop.x*rw),sy=Math.round(crop.y*rh),sw=Math.max(1,Math.round(crop.w*rw)),sh=Math.max(1,Math.round(crop.h*rh));
    const o=document.createElement('canvas');o.width=sw;o.height=sh;o.getContext('2d').drawImage(f,sx,sy,sw,sh,0,0,sw,sh);
    const nid=await savePhoto(o.toDataURL('image/jpeg',.9));history.back();onSave(nid,false)};
  requestAnimationFrame(draw);
}
