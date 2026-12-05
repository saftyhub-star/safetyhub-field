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
        const cw=[colPx(W[c0-1]),colPx(W[c0])];
        const colPos=offX<cw[0]?c0-1+offX/cw[0]:c0+(offX-cw[0])/cw[1];
        const rowPos=top-1+offY/(rowH*4/3);
        ws.addImage(id,{tl:{col:colPos,row:rowPos},ext:{width:w,height:h},editAs:'oneCell'});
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
