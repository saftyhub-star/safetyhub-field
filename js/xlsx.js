/* 사진대지 엑셀(xlsx) 저장: 사진을 칸 안에 넣은 A4 인쇄용 시트 (ExcelJS)
 * - 쪽당 2장 = 한 줄에 1장(크게), 4·6장 = 한 줄에 2장
 * - 결과는 PDF와 같은 모양의 파일 객체({mime, output()}) → 메일·공유·저장 함수를 그대로 씀 */
'use strict';
const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function fileObj(blob,mime){
  let du=null;
  const dataUri=()=>du||(du=new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob)}));
  return {mime,blob,size:blob.size,dataUri,
    output(kind){if(kind==='blob')return blob;if(kind==='bloburl')return URL.createObjectURL(blob);throw new Error('use dataUri()')}};
}
async function photoXlsx(s){
  const pair=s.layout==='pair';
  const per=pair?6:(+s.per||4),cols=pair||per!==2?2:1,groupsPerPage=pair?3:per/cols;
  const wb=new ExcelJS.Workbook();wb.creator='세이프티허브 현장 앱';wb.created=new Date();
  const ws=wb.addWorksheet(pair?'조치 전후':'사진대지',{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,
    margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2},horizontalCentered:true},
    headerFooter:{oddFooter:'&C&P / &N'},views:[{showGridLines:false}]});
  /* 열: [구분, 값] × cols (사이 간격 1열) */
  const W=cols===1?[12,74]:[9,33,2,9,33];
  ws.columns=W.map(w=>({width:w}));
  const last=W.length;
  const thin={style:'thin',color:{argb:'FF94A3B8'}},box={top:thin,left:thin,bottom:thin,right:thin};
  const font={name:'맑은 고딕',size:10},bold={...font,bold:true};
  const th={type:'pattern',pattern:'solid',fgColor:{argb:'FFF1F5F9'}};
  const set=(r,c,v,o={})=>{const cell=ws.getCell(r,c);cell.value=v==null?'':v;cell.font=o.font||font;cell.border=box;
    cell.alignment={vertical:'middle',horizontal:o.h||'left',wrapText:true};if(o.fill)cell.fill=o.fill;return cell};
  const merge=(r1,c1,r2,c2)=>{if(r1!==r2||c1!==c2)ws.mergeCells(r1,c1,r2,c2)};
  /* 머리 */
  let r=1;
  if(typeof formCo==='function'&&formCo('photo')){merge(r,1,r,last);const c=ws.getCell(r,1);c.value=formCo('photo');c.font={name:'맑은 고딕',size:13,bold:true};c.alignment={horizontal:'center',vertical:'middle'};ws.getRow(r).height=22;r++}
  merge(r,1,r,last);const t=ws.getCell(r,1);t.value=pair?'조치 전·후 사진대지':'사 진 대 지';t.font={name:'맑은 고딕',size:18,bold:true};t.alignment={horizontal:'center',vertical:'middle'};ws.getRow(r).height=34;r++;
  const items=s.items||[];
  const done=items.filter(i=>i.after&&i.after.photo).length;
  const info=[['제목',s.title||''],['현장',s.site||''],['작성일',fmtDate(s.date)],['작성자',(s.author||'')+(pair?`  (조치 ${done}/${items.length}건)`:'')]];
  for(let i=0;i<info.length;i+=2){
    if(cols===1){set(r,1,info[i][0],{font:bold,fill:th,h:'center'});set(r,2,`${info[i][1]}    (${info[i+1][0]}: ${info[i+1][1]})`)}
    else{set(r,1,info[i][0],{font:bold,fill:th,h:'center'});set(r,2,info[i][1]);ws.getCell(r,3).border={};
      set(r,4,info[i+1][0],{font:bold,fill:th,h:'center'});set(r,5,info[i+1][1])}
    ws.getRow(r).height=20;r++;
  }
  r++;
  /* 한 줄(그룹) = 칸 cols개. 칸 = {photo, empty, f:[[항목,값],...]} */
  const groups=[];
  if(pair)items.forEach((it,i)=>{const af=it.after||{};groups.push([
    {photo:it.photo,f:[['번호',`${i+1} · 조치 전${it.place?' · '+it.place:''}`],['일시',it.when],['지적 내용',it.desc]]},
    {photo:af.photo,empty:'조치 후 사진 없음 (미조치)',f:[['상태',af.photo?'조치 완료':'미조치'],['일시',af.when],['조치 내용',af.desc]]}])});
  else for(let i=0;i<items.length;i+=cols)groups.push(items.slice(i,i+cols).map((it,c)=>({photo:it.photo,
    f:[['번호',`${i+c+1}${it.tag?' · '+it.tag:''}`],['일시',it.when],['위치',it.place],['내용',it.desc]]})));
  /* 사진 칸 크기(포인트): 쪽당 장수에 맞춰 A4 한 쪽에 들어가게 */
  const imgRows=pair?7:per===6?7:11,rowH=20;
  const colPx=w=>Math.floor(w*7+5);
  const boxW=colPx(W[0])+colPx(W[1]),boxH=imgRows*rowH*4/3;
  for(let g=0;g<groups.length;g++){
    if(g&&g%groupsPerPage===0)ws.getRow(r-1).addPageBreak();/* 쪽 나눔 */
    const top=r,grp=groups[g];
    for(let k=0;k<imgRows;k++)ws.getRow(top+k).height=rowH;
    for(let c=0;c<grp.length;c++){
      const cell=grp[c],c0=c*3+1;
      merge(top,c0,top+imgRows-1,c0+1);const mc=ws.getCell(top,c0);mc.border=box;
      const src=cell.photo&&PHOTO[cell.photo];
      if(src&&/^data:image\/(jpeg|png)/.test(src)){
        const ext=src.startsWith('data:image/png')?'png':'jpeg';
        const id=wb.addImage({base64:src,extension:ext});
        const im=await loadImg(src);const k=Math.min((boxW-8)/im.width,(boxH-8)/im.height);
        const w=Math.round(im.width*k),h=Math.round(im.height*k);
        /* 칸 가운데 맞춤: 열/행 단위 소수 위치 */
        const offX=(boxW-w)/2,offY=(boxH-h)/2;
        const cw=[colPx(W[c0-1]),colPx(W[c0])],rp=rowH*4/3;
        const nc=offX<cw[0]?c0-1:c0,cOff=offX<cw[0]?offX:offX-cw[0],nr=top-1+Math.floor(offY/rp),rOff=offY%rp;
        ws.addImage(id,{tl:{nativeCol:nc,nativeColOff:Math.round(cOff*9525),nativeRow:nr,nativeRowOff:Math.round(rOff*9525)},ext:{width:w,height:h},editAs:'oneCell'});
      }else if(cell.empty){mc.value=cell.empty;mc.font={...font,color:{argb:'FF94A3B8'}};mc.alignment={horizontal:'center',vertical:'middle'}}
    }
    r=top+imgRows;
    const nf=grp[0].f.length;
    for(let q=0;q<nf;q++){
      for(let c=0;c<grp.length;c++){const c0=c*3+1,[L,v]=grp[c].f[q];
        set(r,c0,L,{font:bold,fill:th,h:'center'});set(r,c0+1,v||'',L==='상태'?{font:{...bold,color:{argb:v==='조치 완료'?'FF047857':'FFB91C1C'}}}:{})}
      ws.getRow(r).height=q===nf-1?(per===6&&!pair?26:34):18;r++;
    }
    r++;/* 사진 사이 빈 줄 */
  }
  ws.pageSetup.printArea=`A1:${String.fromCharCode(64+last)}${r}`;
  const buf=await wb.xlsx.writeBuffer();
  return fileObj(new Blob([buf],{type:XLSX_MIME}),XLSX_MIME);
}

/* ---------- TBM·작업허가 엑셀 (6열 표 양식, A4 세로) ---------- */
function xBook(sheetName,kind){
  const wb=new ExcelJS.Workbook();wb.creator='세이프티허브 현장 앱';wb.created=new Date();
  const ws=wb.addWorksheet(sheetName,{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,
    margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2},horizontalCentered:true},headerFooter:{oddFooter:'&C&P / &N'},views:[{showGridLines:false}]});
  const W=[12,18,24,11,24,12];ws.columns=W.map(w=>({width:w}));
  const thin={style:'thin',color:{argb:'FF64748B'}},box={top:thin,left:thin,bottom:thin,right:thin};
  const font={name:'맑은 고딕',size:10},bold={...font,bold:true},th={type:'pattern',pattern:'solid',fgColor:{argb:'FFEEF2F7'}};
  const X={wb,ws,W,r:1,font,bold};
  X.merge=(r1,c1,r2,c2)=>{if(r1!==r2||c1!==c2)ws.mergeCells(r1,c1,r2,c2)};
  /* 칸(합치기 포함) 채우기. o: {th, h:'center', b:bold, color, size} */
  X.cell=(r,c1,c2,v,o={})=>{X.merge(r,c1,r,c2);for(let c=c1;c<=c2;c++)ws.getCell(r,c).border=box;const cl=ws.getCell(r,c1);cl.value=v==null?'':v;
    cl.font={...(o.th||o.b?bold:font),...(o.color?{color:{argb:o.color}}:{}),...(o.size?{size:o.size}:{})};
    cl.alignment={vertical:'middle',horizontal:o.h||(o.th?'center':'left'),wrapText:true};if(o.th)cl.fill=th;if(o.fill)cl.fill={type:'pattern',pattern:'solid',fgColor:{argb:o.fill}};return cl};
  X.height=(r,h)=>{ws.getRow(r).height=h};
  X.co=()=>{const co=typeof formCo==='function'?formCo(kind):'';if(!co)return;X.merge(X.r,1,X.r,6);const c=ws.getCell(X.r,1);c.value=co;c.font={name:'맑은 고딕',size:13,bold:true};c.alignment={horizontal:'center',vertical:'middle'};X.height(X.r,22);X.r++};
  X.title=(t,sub)=>{X.merge(X.r,1,X.r,6);const c=ws.getCell(X.r,1);c.value=t;c.font={name:'맑은 고딕',size:17,bold:true};c.alignment={horizontal:'center',vertical:'middle'};X.height(X.r,32);X.r++;
    if(sub){X.merge(X.r,1,X.r,6);const s=ws.getCell(X.r,1);s.value=sub;s.font={...font,color:{argb:'FF64748B'}};s.alignment={horizontal:'center'};X.r++}};
  X.sec=t=>{X.r++;X.merge(X.r,1,X.r,6);const c=ws.getCell(X.r,1);c.value=t;c.font={name:'맑은 고딕',size:11.5,bold:true};c.alignment={vertical:'middle'};
    for(let k=1;k<=6;k++)ws.getCell(X.r,k).border={bottom:{style:'medium',color:{argb:'FF111111'}}};X.height(X.r,22);X.r++};
  /* 칸 영역 안 가운데에 그림 넣기 */
  const colPx=w=>Math.floor(w*7+5),rowPx=r=>(ws.getRow(r).height||15)*4/3;
  X.img=async(src,r1,c1,r2,c2,pad=4)=>{
    if(!src||!/^data:image\/(jpeg|png)/.test(src))return;
    const ext=src.startsWith('data:image/png')?'png':'jpeg',id=wb.addImage({base64:src,extension:ext});
    let bw=0;for(let c=c1;c<=c2;c++)bw+=colPx(W[c-1]);let bh=0;for(let r=r1;r<=r2;r++)bh+=rowPx(r);
    const im=await loadImg(src),k=Math.min((bw-pad*2)/im.width,(bh-pad*2)/im.height),w=Math.round(im.width*k),h=Math.round(im.height*k);
    let ox=(bw-w)/2,col=c1-1;while(col<c2-1&&ox>=colPx(W[col])){ox-=colPx(W[col]);col++}
    let oy=(bh-h)/2,row=r1;while(row<r2&&oy>=rowPx(row)){oy-=rowPx(row);row++}
    ws.addImage(id,{tl:{nativeCol:col,nativeColOff:Math.round(ox*9525),nativeRow:row-1,nativeRowOff:Math.round(oy*9525)},ext:{width:w,height:h},editAs:'oneCell'});
  };
  /* 결재란: 오른쪽 3칸(D·E·F) — 이름 + 서명 그림 */
  X.appr=async L=>{const r=X.r;L.forEach((x,i)=>X.cell(r,4+i,4+i,x[0],{th:true}));X.height(r,18);
    L.forEach((x,i)=>{const c=X.cell(r+1,4+i,4+i,x[1]||'',{h:'center'});c.alignment={...c.alignment,vertical:'bottom'}});X.height(r+1,46);
    for(let i=0;i<L.length;i++)if(L[i][2])await X.img(L[i][2],r+1,4+i,r+1,4+i,8);X.r=r+3};
  X.photos=async(ids,max)=>{ids=(ids||[]).filter(id=>PHOTO[id]).slice(0,max);if(!ids.length)return false;
    for(let i=0;i<ids.length;i+=2){const top=X.r;for(let k=0;k<9;k++)X.height(top+k,20);
      X.merge(top,1,top+8,3);X.merge(top,4,top+8,6);for(const [a,b] of [[1,3],[4,6]])for(let c=a;c<=b;c++)for(let k=0;k<9;k++)ws.getCell(top+k,c).border=box;
      await X.img(PHOTO[ids[i]],top,1,top+8,3);if(ids[i+1])await X.img(PHOTO[ids[i+1]],top,4,top+8,6);X.r=top+10}
    return true};
  X.done=async()=>{ws.pageSetup.printArea=`A1:F${X.r}`;const buf=await wb.xlsx.writeBuffer();return fileObj(new Blob([buf],{type:XLSX_MIME}),XLSX_MIME)};
  return X;
}
async function tbmXlsx(s){
  const t=tTopic(s),wk=weekLabel(s.week),people=lines(s.people),week=s.mode==='week';
  const X=xBook('TBM','tbm');
  X.co();X.title(week?'주간 TBM(안전점검회의) 회의록':'TBM(작업 전 안전점검회의) 일지',week?'주간 안전점검회의 · '+wk.title:'작업 전 안전점검회의');
  X.r++;await X.appr([['작성'],['검토'],['승인']]);
  const kv=(a,b,c,d)=>{X.cell(X.r,1,1,a,{th:true});X.cell(X.r,2,3,b);X.cell(X.r,4,4,c,{th:true});X.cell(X.r,5,6,d);X.height(X.r,22);X.r++};
  kv(week?'주차·기간':'일시',week?`${wk.title} (${wk.period})`:`${fmtDate(s.date)} ${s.time||''}`,'현장·부서',s.site);
  kv('장소',s.place,'진행자',s.leader);
  kv('안전 주제',t.title,'참석 인원',people.length?people.length+'명':'');
  X.sec(`1. ${week?'금주':'오늘'} 작업과 위험요인·대책`);
  ['No','작업','위험요인','위험성','안전대책','담당'].forEach((h,i)=>X.cell(X.r,i+1,i+1,h,{th:true}));X.height(X.r,20);X.r++;
  const LV={상:['FFB91C1C','FFFDECEC'],중:['FFB45309','FFFEF6E0'],하:['FF047857','FFE9F8F1']};
  [...s.rows,{},{}].forEach((rw,i)=>{const lv=LV[rw.l];
    X.cell(X.r,1,1,i+1,{h:'center'});X.cell(X.r,2,2,rw.task,{h:'center'});X.cell(X.r,3,3,rw.r);X.cell(X.r,4,4,rw.l,{h:'center',b:!!lv,color:lv&&lv[0],fill:lv&&lv[1]});X.cell(X.r,5,5,rw.m);X.cell(X.r,6,6,rw.owner,{h:'center'});
    X.height(X.r,Math.max(24,Math.ceil(Math.max(String(rw.r||'').length/12,String(rw.m||'').length/12))*14+6));X.r++});
  X.sec(`2. ${week?'이번 주':'오늘의'} 핵심 안전수칙`);
  const rules=(t.rules||[]).map((r,i)=>`${i+1}. ${r}`);
  if(rules.length){X.cell(X.r,1,6,rules.join('\n'));X.height(X.r,rules.length*15+8);X.r++}
  if(t.stop&&t.stop.length){X.cell(X.r,1,6,'이럴 땐 작업을 멈춥니다\n'+t.stop.map(x=>'• '+x).join('\n'),{color:'FFB91C1C'});X.height(X.r,(t.stop.length+1)*15+8);X.r++}
  X.sec('3. 건의·전달사항');X.cell(X.r,1,6,s.notes||'');X.height(X.r,Math.max(40,lines(s.notes||'').length*15+10));X.r++;
  /* 2쪽: 참석자 서명 */
  X.ws.getRow(X.r).addPageBreak();X.r++;
  X.co();X.title('참석자 확인','참석자는 위 위험요인과 안전대책을 공유받고 이해했음을 확인합니다.');X.r++;
  ['No','성명','서명','No','성명','서명'].forEach((h,i)=>X.cell(X.r,i+1,i+1,h,{th:true}));X.height(X.r,20);X.r++;
  const n=Math.max(people.length,12),half=Math.ceil(n/2);
  for(let i=0;i<half;i++){const r=X.r;X.height(r,32);
    for(const [j,c0] of [[i,1],[i+half,4]]){const nm=people[j];X.cell(r,c0,c0,j<n?j+1:'',{h:'center'});X.cell(r,c0+1,c0+1,nm||'',{h:'center'});X.cell(r,c0+2,c0+2,'');
      if(nm&&s.sigs[nm])await X.img(s.sigs[nm],r,c0+2,r,c0+2,3)}
    X.r++}
  X.r++;X.cell(X.r,1,1,'진행자',{th:true});X.cell(X.r,2,3,s.leader||'',{h:'center'});X.cell(X.r,4,4,'관리감독자 확인',{th:true});X.cell(X.r,5,6,'');X.height(X.r,30);X.r++;
  if((s.photos||[]).some(id=>PHOTO[id])){X.sec('4. 현장 사진');await X.photos(s.photos,4)}
  return X.done();
}
async function permitXlsx(s){
  const k=permitKind(s.kind),crew=lines(s.crew),A=apprLabels(),P=s.psig||{};
  const wl=s.kind==='밀폐공간'?'감시인':s.kind==='화기'?'화재감시자':'안전 확인자';let n=0;
  const X=xBook('작업허가','permit');
  X.co();X.title(k.title,'작업허가 · '+s.kind+' · 작업 장소에 게시');
  X.r++;await X.appr([[A[0],s.leader,P.req],[A[1],s.safety,P.chk],[A[2],s.approver,P.ok]]);
  const kv=(a,b,c,d)=>{X.cell(X.r,1,1,a,{th:true});if(c==null)X.cell(X.r,2,6,b);else{X.cell(X.r,2,3,b);X.cell(X.r,4,4,c,{th:true});X.cell(X.r,5,6,d)}X.height(X.r,22);X.r++};
  kv('작업 일시',`${fmtDate(s.date)}   ${s.from||''} ~ ${s.to||''}`);
  kv('작업 장소',s.place,'상태',s.status);
  kv('작업 내용',s.desc);X.height(X.r-1,Math.max(34,lines(s.desc||'').length*15+8));
  kv('작업 업체',s.company,'작업책임자',s.leader);
  kv('작업자',crew.join(', ')+(crew.length?` (${crew.length}명)`:''));
  X.sec(`${++n}. 안전조치 확인`);
  X.cell(X.r,1,5,'확인 항목',{th:true});X.cell(X.r,6,6,'확인',{th:true});X.r++;
  for(const [g,items] of Object.entries(k.items)){X.cell(X.r,1,6,g,{b:true,fill:'FFF8FAFC'});X.r++;
    items.forEach((it,i)=>{const ok=!!s.checks[g+'|'+i];X.cell(X.r,1,5,it);X.cell(X.r,6,6,ok?'☑':'☐',{h:'center',size:13,b:ok,color:ok?'FF047857':null});X.height(X.r,21);X.r++})}
  if(k.gas){
    X.ws.getRow(X.r).addPageBreak();
    X.sec(`${++n}. 산소·유해가스 농도 측정 기록`);
    ['구분 (시각)','산소(%)','탄산가스(%)','CO(ppm)','황화수소(ppm)','측정자'].forEach((h,i)=>X.cell(X.r,i+1,i+1,h,{th:true}));X.r++;
    const bad={o2:v=>v<18||v>=23.5,co2:v=>v>=1.5,co:v=>v>=30,h2s:v=>v>=10};
    for(const g of s.gas){X.cell(X.r,1,1,g.t+(g.time?` (${g.time})`:''),{h:'center'});
      ['o2','co2','co','h2s'].forEach((f,i)=>{const v=g[f],x=parseFloat(v),b=v!==''&&v!=null&&!isNaN(x)&&bad[f](x);X.cell(X.r,i+2,i+2,v||'',{h:'center',b,color:b?'FFB91C1C':null,fill:b?'FFFDECEC':null})});
      X.cell(X.r,6,6,g.by,{h:'center'});X.height(X.r,22);X.r++}
    X.cell(X.r,1,6,'적정공기: 산소 18% 이상 23.5% 미만, 탄산가스 1.5% 미만, 일산화탄소 30ppm 미만, 황화수소 10ppm 미만 (안전보건규칙 제618조)',{color:'FF64748B'});X.height(X.r,30);X.r++;
  }
  X.sec(`${++n}. 서명`);
  X.cell(X.r,1,1,'역할',{th:true});X.cell(X.r,2,3,'이름',{th:true});X.cell(X.r,4,6,'서명',{th:true});X.r++;
  for(const [label,name,sig] of [['작업책임자',s.leader,P.req],['안전관리자',s.safety,P.chk],['허가자',s.approver,P.ok],[wl,s.watcher,P.watch],['종료 확인자',s.closer,P.close]]){
    X.cell(X.r,1,1,label,{th:true});X.cell(X.r,2,3,name||'',{h:'center'});X.cell(X.r,4,6,'');X.height(X.r,34);if(sig)await X.img(sig,X.r,4,X.r,6,3);X.r++}
  X.cell(X.r,1,1,'종료 확인',{th:true});X.cell(X.r,2,6,s.closeNote||'');X.height(X.r,28);X.r++;
  if((s.photos||[]).some(id=>PHOTO[id])){X.ws.getRow(X.r).addPageBreak();X.r++;X.sec('작업 사진');await X.photos(s.photos,6)}
  return X.done();
}
const XLSX_FN={tbm:tbmXlsx,permit:permitXlsx,photo:photoXlsx};
