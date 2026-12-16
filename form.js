// 교육일지 공통 화면 동작 (안전교육일지·보안교육일지가 함께 사용)
// 양식별 설정은 페이지에서 window.FORM 으로 넘김:
//   key      : 브라우저 저장 공간 이름 앞에 붙는 구분자 (양식마다 데이터를 따로 저장)
//   name     : 파일명·메일 제목에 쓰는 양식 이름
//   ids      : 자동 저장할 입력칸 id 목록
//   rowCells : 참석자 행에서 번호 칸 뒤에 올 칸 ('dept'/'emp'/'name'/'sig')
//   split    : true면 참석자 명단을 좌우 2단(#attL, #attR), 아니면 #attBody 한 단
//   absJoin  : 미서명자 → 미참석자 때 이름을 이어 붙일 구분 문자
//   signParam: 서명 링크에 붙일 양식 구분 (sign.html 화면 구성용)
const FORM = window.FORM;
const K = k => (FORM.key || '') + k; // 저장 공간 이름
const ids = FORM.ids;
let photos = [];
const MAIL_TO = '';

// 입력값 자동 저장/복원
function save(){ try{ const o={}; ids.forEach(i=>o[i]=document.getElementById(i).value); localStorage.setItem(K('safetyLog'),JSON.stringify(o)); }catch(e){} }
try{ const o=JSON.parse(localStorage.getItem(K('safetyLog'))||'{}'); ids.forEach(i=>{ if(o[i]!=null) document.getElementById(i).value=o[i]; }); }catch(e){}
ids.forEach(i=>document.getElementById(i).addEventListener('input',save));
function resetAll(){
  if(!confirm('입력 내용과 참석자 명단·서명을 모두 지울까요? (진행 중인 서명 링크도 새로 바뀝니다)')) return;
  ['safetyLog','signSession','attRows','photos','appr'].forEach(k=>{ try{ localStorage.removeItem(K(k)); }catch(e){} });
  location.reload();
}

// 사진: 용량 줄이기 위해 1280px로 축소
function addPhotos(input){
  const files=[...input.files]; input.value='';
  if(!files.length) return;
  let fail=0;
  const next=i=>{
    if(i>=files.length){ if(fail) alert(`사진 ${fail}장을 읽지 못했습니다.\n· 아이폰: 설정 > 카메라 > 포맷 > '높은 호환성'으로 바꾸거나\n· [🖼 앨범에서 선택]으로 다시 넣어 주세요.`); return; }
    const f=files[i], url=URL.createObjectURL(f), img=new Image();
    img.onload=()=>{
      try{
        const s=Math.min(1,1280/Math.max(img.width,img.height));
        const c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        photos.push(c.toDataURL('image/jpeg',0.8)); renderPhotos();
      }catch(e){ fail++; }
      URL.revokeObjectURL(url); next(i+1);
    };
    img.onerror=()=>{ fail++; URL.revokeObjectURL(url); next(i+1); };
    img.src=url;
  };
  next(0);
}
// 사진도 브라우저에 저장: 휴대폰은 카메라 앱을 여는 동안 브라우저 탭이 새로 고쳐지는 경우가 있음
function savePhotos(){ try{ localStorage.setItem(K('photos'),JSON.stringify(photos)); }catch(e){ try{ localStorage.removeItem(K('photos')); }catch(_){} } }
function renderPhotos(){
  document.getElementById('photos').innerHTML = photos.map((p,i)=>
    `<figure><img src="${p}"><button class="del" onclick="photos.splice(${i},1);renderPhotos()">×</button></figure>`).join('');
  savePhotos(); updateTotals();
}
try{ const a=JSON.parse(localStorage.getItem(K('photos'))||'[]'); if(Array.isArray(a)&&a.length){ photos=a; setTimeout(renderPhotos,0); } }catch(e){}

// 📷 카메라 촬영: 화면 안에서 카메라를 직접 띄움
// (카톡·Teams 등 앱 안 브라우저는 capture 속성을 무시하고 앨범 선택만 보여 주므로)
// 카메라를 못 열 때 안내: 앱 안 브라우저면 외부 브라우저로 여는 버튼, 아니면 기종별 권한 설정 방법
const CAM_UA=navigator.userAgent, CAM_IOS=/iPhone|iPad|iPod/i.test(CAM_UA)||(navigator.maxTouchPoints>1&&/Macintosh/.test(CAM_UA)), CAM_AND=/Android/i.test(CAM_UA);
const CAM_INAPP=/KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|Teams|SamsungBrowser\/[\d.]+ .*wv|; wv\)|DaumApps|everytimeApp|Whale\/[\d.]+.*inapp/i.test(CAM_UA) || (CAM_IOS && !/Safari\//.test(CAM_UA));
function openOutside(){
  const url=location.href;
  if(/KAKAOTALK/i.test(CAM_UA)) return location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(url);
  if(CAM_AND) return location.href='intent://'+url.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(url)+';end';
  copyText(url,'주소가 복사되었습니다.\nSafari를 열고 주소창에 붙여넣기 해 주세요.');
}
function camHelp(e){
  if(CAM_INAPP || (e && e.name==='NotAllowedError' && !CAM_IOS && !/Chrome\/|SamsungBrowser/i.test(CAM_UA)))
    return `❌ 카톡·Teams 등 <b>앱 안의 브라우저</b>에서는 카메라를 쓸 수 없습니다.<br>
      <button type="button" class="ok" style="margin:8px 0" onclick="openOutside()">🌐 ${CAM_IOS&&!/KAKAOTALK/i.test(CAM_UA)?'주소 복사 → Safari에서 열기':'크롬(기본 브라우저)으로 열기'}</button><br>
      <span style="color:#555">※ 다른 브라우저에서는 이 화면에 입력한 내용이 보이지 않습니다. 사진은 그 브라우저에서 찍어 주세요.</span>`;
  if(e && e.name==='NotAllowedError') return CAM_IOS
    ? `❌ 카메라 권한이 꺼져 있습니다.<div style="text-align:left;color:#333;margin-top:6px">① 주소창 왼쪽 <b>가가(ᴀA)</b> 버튼 → <b>웹 사이트 설정</b> → <b>카메라: 허용</b><br>② 안 되면 아이폰 <b>설정</b> → <b>Safari</b> → <b>카메라</b> → <b>허용</b><br>③ 페이지를 새로 고친 뒤 다시 [📷 카메라 촬영]</div>`
    : `❌ 카메라 권한이 꺼져 있습니다.<div style="text-align:left;color:#333;margin-top:6px">① 주소창 왼쪽 <b>자물쇠(또는 ⚙) 아이콘</b> → <b>권한</b>(또는 사이트 설정) → <b>카메라: 허용</b><br>② 안 되면 휴대폰 <b>설정</b> → <b>애플리케이션</b> → <b>Chrome</b>(또는 삼성 인터넷) → <b>권한</b> → <b>카메라: 허용</b><br>③ 페이지를 새로 고친 뒤 다시 [📷 카메라 촬영]</div>`;
  if(e && e.name==='NotFoundError') return '❌ 연결된 카메라가 없습니다.';
  return '❌ 카메라를 열 수 없습니다. 아래 링크로 사진을 넣어 주세요.';
}
let pcStream=null;
function photoCam(ev){
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return true; // 기본 동작(파일 선택)으로
  ev.preventDefault();
  let m=document.getElementById('photoCamPop');
  if(!m){
    m=document.createElement('div'); m.id='photoCamPop'; m.className='pop';
    m.innerHTML=`<div class="mbox" style="text-align:center;width:min(560px,94vw)">
      <div class="mtitle">📷 교육 사진 촬영</div>
      <video id="pcVideo" playsinline autoplay muted style="width:100%;max-height:60vh;background:#000;border-radius:8px"></video>
      <div id="pcMsg" style="font-size:13px;margin:6px 0;color:#b91c1c"></div>
      <div id="pcCount" style="font-size:13px;color:#555"></div>
      <div class="mbtns"><button class="ok" id="pcShot" onclick="photoCamShot()">📸 촬영</button><button onclick="photoCamClose()">닫기</button></div>
      <label style="display:block;margin-top:8px;font-size:13px;color:#555;text-decoration:underline;cursor:pointer">카메라가 안 나오면: 사진 넣기 (뜨는 창에서 '카메라' 선택)<input type="file" accept="image/*" capture="environment" hidden onchange="addPhotos(this);photoCamClose()"></label>
    </div>`;
    document.body.appendChild(m);
  }
  m.hidden=false; document.getElementById('pcMsg').textContent=''; document.getElementById('pcCount').textContent='';
  document.getElementById('pcShot').disabled=true;
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})
    .then(s=>{ pcStream=s; const v=document.getElementById('pcVideo'); v.srcObject=s; v.play().catch(()=>{}); document.getElementById('pcShot').disabled=false; })
    .catch(e=>{ document.getElementById('pcMsg').innerHTML=camHelp(e); });
  return false;
}
function photoCamShot(){
  const v=document.getElementById('pcVideo'); if(!v.videoWidth) return;
  const s=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight));
  const c=document.createElement('canvas'); c.width=Math.round(v.videoWidth*s); c.height=Math.round(v.videoHeight*s);
  c.getContext('2d').drawImage(v,0,0,c.width,c.height);
  photos.push(c.toDataURL('image/jpeg',0.8)); renderPhotos();
  const n=document.getElementById('pcCount'); n.dataset.n=(+n.dataset.n||0)+1; n.textContent=`✅ ${n.dataset.n}장 추가됨 · 계속 찍거나 [닫기]`;
  v.style.opacity=.3; setTimeout(()=>v.style.opacity=1,120);
}
function photoCamClose(){
  if(pcStream){ pcStream.getTracks().forEach(t=>t.stop()); pcStream=null; }
  const m=document.getElementById('photoCamPop'); if(m){ m.hidden=true; document.getElementById('pcCount').dataset.n=0; }
}

// 서명: [서명하기] 버튼 → 팝업에서 서명 → 칸에 이미지로 삽입
const pad=document.getElementById('pad'), pctx=pad.getContext('2d');
let target=null, drawn=false;
function sigCell(){ return `<div class="sigbox"><button class="sbtn" onclick="openSig(this.parentNode)">✍️ 서명하기</button></div>`; }
function openSig(box){
  target=box; document.getElementById('modal').hidden=false;
  const r=pad.getBoundingClientRect(); pad.width=r.width*2; pad.height=r.height*2;
  pctx.setTransform(2,0,0,2,0,0); pctx.lineWidth=2.5; pctx.lineCap='round'; pctx.lineJoin='round'; drawn=false;
}
function closeSig(){ document.getElementById('modal').hidden=true; target=null; }
function clearPad(){ pctx.clearRect(0,0,pad.width,pad.height); drawn=false; }
function doneSig(){
  if(!drawn){ alert('서명을 입력해 주세요.'); return; }
  setSigImg(target, pad.toDataURL('image/png'));
  closeSig();
}
// 서명 이미지 넣기: 참석자 칸은 누르면 다시 서명, 결재란은 누르면 서명을 지우고 버튼(직접/QR)으로 되돌림
function setSigImg(box, src){
  const appr=box.closest('.appr td.sign');
  box.innerHTML=`<img src="${src}" title="${appr?'눌러서 서명 지우기':'눌러서 다시 서명'}">`;
  box.querySelector('img').onclick = appr
    ? function(){ if(confirm(`${appr.dataset.role} 결재 서명을 지우고 다시 받을까요?`)){ appr.innerHTML=apprCell(appr.dataset.role); saveAppr(); } }
    : function(){ openSig(this.parentNode); };
  if(appr) saveAppr();
  if(!appr && typeof saveRows==='function'){ updateCount(); saveRows(); }
}
(()=>{ let on=false;
  const pt=e=>{ const b=pad.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; };
  pad.onpointerdown=e=>{ on=true; pad.setPointerCapture(e.pointerId); pctx.beginPath(); pctx.moveTo(...pt(e)); };
  pad.onpointermove=e=>{ if(on){ pctx.lineTo(...pt(e)); pctx.stroke(); drawn=true; } };
  pad.onpointerup=pad.onpointercancel=()=>on=false;
})();
// 결재란: 직접 서명 + 결재자 휴대폰 QR 서명
function apprCell(role){ return `<div class="sigbox appr-btns"><button class="sbtn" onclick="openSig(this.parentNode)">✍️ 서명</button><button class="sbtn" onclick="openShare('${role}')">📱 QR</button></div>`; }

// ── 참석자 명단 ──
const ROWS_DEFAULT=FORM.rows||20;
// 행 목록 (화면 순서 = 번호 순서). 2단이면 왼쪽 표 → 오른쪽 표 순서
function attRows(){ return [...document.querySelectorAll('#attWrap tr.att-row')]; }
function fieldEl(tr,f){ return tr.querySelector('.f-'+f); }
// 체크박스 칸은 체크되면 '1', 아니면 ''
function fieldVal(tr,f){ const el=fieldEl(tr,f); if(!el) return ''; return el.type==='checkbox' ? (el.checked?'1':'') : el.value.trim(); }
function setField(tr,f,v){ const el=fieldEl(tr,f); if(!el) return; if(el.type==='checkbox') el.checked = v==='1'||v===true; else el.value=v; }
// 칸 이름이 'it_'로 시작하면 품목 수령 체크박스 칸
const cellHtml=c=>c==='sig' ? `<td class="sigcell">${sigCell()}</td>`
  : c.startsWith('it_') ? `<td><input type="checkbox" class="f-${c} chk" title="수령"></td>` : `<td><input class="f-${c}"></td>`;
function addRow(dept='',name='',emp=''){
  const tr=document.createElement('tr'); tr.className='att-row';
  tr.innerHTML=`<td><span class="rn"></span><button class="rdel" title="이 행 삭제" onclick="delRow(this.closest('tr'))">✕</button></td>`
    + FORM.rowCells.map(cellHtml).join('');
  setField(tr,'dept',dept); setField(tr,'emp',emp); setField(tr,'name',name);
  document.getElementById(FORM.split ? 'attR' : 'attBody').appendChild(tr);
  layoutRows();
  return tr;
}
// 번호 다시 매기기 + 2단이면 앞쪽 절반은 왼쪽 표, 나머지는 오른쪽 표로 배치
function layoutRows(){
  const rows=attRows();
  if(FORM.split){
    const L=document.getElementById('attL'), R=document.getElementById('attR'), half=Math.ceil(rows.length/2);
    rows.forEach((tr,i)=>{ const to=i<half?L:R; if(tr.parentNode!==to || to.lastElementChild!==tr) to.appendChild(tr); });
  }
  rows.forEach((tr,i)=>tr.querySelector('.rn').textContent=i+1);
  updateTotals();
}
function clearRows(){ attRows().forEach(tr=>tr.remove()); }
// 합계 줄: FORM.totals에 적힌 칸(예: 수량)의 숫자를 더해 #sum_칸이름 에 표시
function updateTotals(){
  if(typeof FORM.updateTotals==='function') return FORM.updateTotals();
  (FORM.totals||[]).forEach(f=>{
    const sum=attRows().reduce((a,tr)=>a+(parseFloat(fieldVal(tr,f).replace(/[^\d.-]/g,''))||0),0);
    const el=document.getElementById('sum_'+f), t=`${sum} 개`; if(el && el.textContent!==t) el.textContent=t;
  });
}
function delRow(tr){
  const name=fieldVal(tr,'name'), signed=!!tr.querySelector('.sigbox img');
  if((name||signed||fieldVal(tr,'dept')||fieldVal(tr,'emp'))
     && !confirm(`${tr.querySelector('.rn').textContent}번 ${name?name+'님 ':''}행을 삭제할까요?${signed?'\n(받은 서명도 함께 지워집니다)':''}`)) return;
  tr.remove(); layoutRows();
  if(typeof updateCount==='function') updateCount(); else updateTotals();
  if(typeof saveRows==='function') saveRows();
}
function delLastRow(){
  const rows=attRows();
  if(!rows.length) return alert('삭제할 행이 없습니다.');
  delRow(rows[rows.length-1]);
}
document.querySelectorAll('.appr .sign').forEach(td=>td.innerHTML=apprCell(td.dataset.role));
// 결재 서명도 브라우저에 저장 → 새로고침해도 유지, 받은 링크를 다른 탭에서 열어도 이 탭에 반영
function saveAppr(){ try{ localStorage.setItem(K('appr'),JSON.stringify(apprSigs())); }catch(e){} }
function restoreAppr(o){
  document.querySelectorAll('.appr td.sign').forEach(td=>{
    const src=o&&o[td.dataset.role], img=td.querySelector('img');
    if(src){ if(!img||img.src!==src){ td.innerHTML=apprCell(td.dataset.role); setSigImg(td.querySelector('.sigbox'),src); } }
    else if(img) td.innerHTML=apprCell(td.dataset.role);
  });
}
try{ const o=JSON.parse(localStorage.getItem(K('appr'))||'{}'); if(o&&typeof o==='object') restoreAppr(o); }catch(e){}
window.addEventListener('storage',e=>{ if(e.key===K('appr')){ try{ restoreAppr(JSON.parse(e.newValue||'{}')); }catch(err){} } });
for(let i=0;i<ROWS_DEFAULT;i++) addRow();

// 날짜: 달력 선택 → "2026년 10월 12일" 표시 (#dateText와 .dateText 모두)
function showDate(){ const v=document.getElementById('date').value.split('-');
  const t = v.length===3 ? `${v[0]}년 ${+v[1]}월 ${+v[2]}일` : '____년 __월 __일';
  document.querySelectorAll('#dateText, .dateText').forEach(el=>el.textContent=t); }
const dt=document.getElementById('date'); if(!dt.value) dt.valueAsDate=new Date(); showDate();
dt.addEventListener('change',()=>{ showDate(); save(); });

// PDF 파일 이름: 양식별 규칙(FORM.fileName)이 있으면 그것을 사용
//   안전교육일지 → 00월_안전교육(교육주제)_팀명 / 보안교육일지 → 00월_보안교육(교육주제)_팀명
//   안전용품 지급대장 → 안전용품지급대장(품목1,품목2…)_팀명
// 비어 있는 값은 빼고, 파일 이름에 쓸 수 없는 문자(\ / : * ? " < > |)는 지움
function fileVal(i){ const el=document.getElementById(i); return el ? el.value.trim() : ''; }
function fileMonth(){ const m=fileVal('date').split('-')[1]; return m ? `${m}월` : ''; }
const cleanName = s => String(s||'').replace(/[\\/:*?"<>|\r\n]+/g,' ').replace(/\s+/g,' ').trim();
function joinName(head, inner, team){ inner=cleanName(inner); team=cleanName(team); return `${head}${inner ? `(${inner})` : ''}${team ? '_'+team : ''}`; }
function fileName(){
  const name = typeof FORM.fileName==='function' ? FORM.fileName()
    : `${FORM.name}_${fileVal('date').replaceAll('-','')}${document.getElementById('team') ? '_'+(fileVal('team')||'팀') : ''}`;
  return (cleanName(name) || FORM.name) + '.pdf';
}

// PDF: 화면 크기와 무관하게 A4 폭(194mm≈733px)의 복제본을 만들어 변환
// 화면 → A4 폭 복제본 (PDF·JPG 공통)
function buildSheet(){
  const doc=document.getElementById('doc'), clone=doc.cloneNode(true);
  clone.removeAttribute('id'); clone.classList.add('pdf-mode','pdf-sheet');
  // 복제본 안의 id 제거 (원본 명단 등과 겹쳐 저장·집계 코드가 복제본을 읽지 않도록)
  clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  // 입력칸 → 일반 글자로 바꿔 잘림 방지
  const src=doc.querySelectorAll('input,textarea'), dst=clone.querySelectorAll('input,textarea');
  dst.forEach((el,i)=>{
    const o=src[i];
    if(['file','date'].includes(o.type)) return el.remove();
    if(o.type==='checkbox'){ const t=document.createElement('span'); t.className='pdf-val'; t.textContent=o.checked?'✔':''; return el.replaceWith(t); }
    if(o.tagName==='TEXTAREA'){
      // 긴 글: 줄마다 따로 두어 PDF 페이지 경계에서 글자가 반으로 잘리지 않고 다음 장으로 넘어가게 함
      const t=document.createElement('div'); t.className='pdf-text';
      o.value.split('\n').forEach(line=>{ const l=document.createElement('div'); l.className='pdf-line'; l.textContent=line||'\u00a0'; t.appendChild(l); });
      return el.replaceWith(t);
    }
    const t=document.createElement('span'); t.className='pdf-val'; t.textContent=o.value;
    if(el.style.width) t.style.display='inline-block', t.style.minWidth=el.style.width;
    el.replaceWith(t);
  });
  const wrap=document.createElement('div'); wrap.style.cssText='position:absolute;left:0;top:0;width:733px;z-index:-1';
  wrap.appendChild(clone); document.body.appendChild(wrap);
  return {clone,wrap};
}
async function makePdf(){
  const sx=scrollX, sy=scrollY; scrollTo(0,0);
  const {clone,wrap}=buildSheet();
  try{
    return await html2pdf().set({
      margin:8, filename:fileName(), image:{type:'jpeg',quality:0.95},
      html2canvas:{scale:2, width:733, windowWidth:733, scrollX:0, scrollY:0, x:0, y:0}, jsPDF:{unit:'mm',format:'a4'},
      pagebreak:{mode:['css','legacy'], before:'.page2', avoid:['tr','figure','.att tr','.pdf-line']}
    }).from(clone).outputPdf('blob');
  } finally { wrap.remove(); scrollTo(sx,sy); }
}

// 🖼 이미지(.jpg) 저장: 교육일지 / 참석자 명단을 따로 (지급대장은 한 장)
function downloadBlob(blob,name){
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
}
async function sheetJpg(el){
  // html2pdf 묶음 안의 html2canvas 사용
  const c=await html2pdf().set({html2canvas:{scale:2,backgroundColor:'#fff',width:733,windowWidth:733,scrollX:0,scrollY:0,x:0,y:0}}).from(el).toCanvas().get('canvas');
  return await new Promise(r=>c.toBlob(r,'image/jpeg',0.92));
}
async function saveJpg(){
  if(typeof html2pdf!=='function') return alert('이미지 저장 기능을 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
  const base=fileName().replace(/\.pdf$/,''), sx=scrollX, sy=scrollY; scrollTo(0,0);
  const files=[];
  try{
    const p2sel=FORM.key==='sup_'?null:'.page2';
    const {clone,wrap}=buildSheet(); const page2=p2sel&&clone.querySelector(p2sel);
    if(page2){
      const list=clone.cloneNode(false); list.style.padding='16px 12px'; list.appendChild(page2); // 명단만 따로
      page2.style.marginTop='0';
      files.push([await sheetJpg(clone), `${base}_교육일지.jpg`]);
      clone.replaceWith(list);
      files.push([await sheetJpg(list), `${base}_참석자명단.jpg`]);
    } else files.push([await sheetJpg(clone), `${base}.jpg`]);
    wrap.remove();
  } finally { scrollTo(sx,sy); }
  for(const [b,n] of files){ downloadBlob(b,n); await new Promise(r=>setTimeout(r,600)); }
  setTimeout(()=>alert(`이미지로 저장했습니다.\n${files.map(f=>f[1]).join('\n')}\n\n※ 이미지 파일은 [📂 불러오기]로 다시 열 수 없습니다. 이어서 작성하려면 작성본(.json)도 저장해 두세요.`),300);
}

async function savePdf(){
  const blob=await makePdf();
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fileName(); a.click();
}

async function sendMail(){
  const blob=await makePdf();
  const file=new File([blob],fileName(),{type:'application/pdf'});
  const topic=document.getElementById('topic');
  const subject=`[${FORM.name}] ${topic ? topic.value : document.getElementById('dateText').textContent}`;
  // 휴대폰: 공유창 → 메일앱에 PDF 첨부
  if(navigator.canShare && navigator.canShare({files:[file]})){
    try{ await navigator.share({files:[file], title:subject, text:subject}); return; }catch(e){ if(e.name==='AbortError') return; }
  }
  // PC: PDF 다운로드 후 메일 창 열기 (첨부는 직접)
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fileName(); a.click();
  alert('PC에서는 메일 자동 첨부가 불가합니다.\n다운로드된 PDF를 메일에 직접 첨부해 주세요.');
  location.href=`mailto:${MAIL_TO}?subject=${encodeURIComponent(subject)}`;
}

// ── 작성본 저장 / 불러오기 (PDF와 별개) ──
// 지금까지 쓴 교육 내용·명단·서명·결재 서명·사진을 파일(.json) 하나로 이 PC/휴대폰에 내려받고,
// 나중에 [불러오기]로 다시 열어 이어서 추가·수정합니다. 파일은 어디에도 전송되지 않습니다.
function apprSigs(){
  const o={}; document.querySelectorAll('.appr td.sign').forEach(td=>{ const img=td.querySelector('img'); if(img) o[td.dataset.role]=img.src; }); return o;
}
function collectDraft(){
  const fields={}; ids.forEach(i=>fields[i]=document.getElementById(i).value);
  const rows=attRows().map(tr=>{ const img=tr.querySelector('.sigbox img'), r={img:img?img.src:''};
    FORM.rowCells.filter(c=>c!=='sig').forEach(c=>r[c]=fieldVal(tr,c)); return r; });
  return { type:'safety-log-draft', v:1, form:FORM.key||'', formName:FORM.name, savedAt:new Date().toISOString(),
    fields, rows, appr:apprSigs(), photos:photos.slice(), extra: typeof FORM.exportExtra==='function' ? FORM.exportExtra() : null };
}
function saveDraft(){ document.getElementById('saveModal').hidden=false; }
function saveDraftJson(){
  const d=collectDraft(), t=new Date(), p=n=>String(n).padStart(2,'0');
  const name=`${fileName().replace(/\.pdf$/,'')}_작성본_${t.getFullYear()}${p(t.getMonth()+1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}.json`;
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'})); a.download=name;
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000);
  const signed=d.rows.filter(r=>r.img).length;
  setTimeout(()=>alert(`작성본을 저장했습니다.\n${name}\n\n명단 ${d.rows.filter(r=>r.name).length}명 · 서명 ${signed}명 · 결재 ${Object.keys(d.appr).length}개 · 사진 ${d.photos.length}장\n다음에 [📂 불러오기]로 이 파일을 열면 이어서 작성할 수 있습니다.`),300);
}
let pendingDraft=null;
function openDraftFile(input){
  const f=input.files[0]; input.value=''; if(!f) return;
  f.text().then(txt=>{
    const d=JSON.parse(txt);
    if(!d || d.type!=='safety-log-draft' || !Array.isArray(d.rows)) throw new Error('형식');
    if((d.form||'')!==(FORM.key||'')){
      const page={'':'🦺 안전교육일지','sec_':'🔒 보안교육일지','sup_':'🧰 안전용품 지급대장'}[d.form||''];
      return alert(`이 파일은 ${d.formName||page||'다른 양식'} 작성본입니다.\n${page||'해당'} 화면에서 불러와 주세요.`);
    }
    pendingDraft=d;
    const when=d.savedAt ? new Date(d.savedAt).toLocaleString('ko-KR') : '';
    document.getElementById('draftInfo').innerHTML =
      `<b>${esc0(f.name)}</b><br>저장: ${esc0(when)} · 명단 ${d.rows.filter(r=>r.name).length}명 · 서명 ${d.rows.filter(r=>r.img).length}명 · 결재 ${Object.keys(d.appr||{}).length}개 · 사진 ${(d.photos||[]).length}장`;
    document.getElementById('draftModal').hidden=false;
  }).catch(()=>alert('작성본 파일을 읽지 못했습니다. [💾 작성본 저장]으로 만든 .json 파일인지 확인해 주세요.'));
}
const esc0=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// mode: 'all' = 그대로 / 'nosig' = 서명·결재·사진 빼고 (같은 교육을 다른 날 다시 할 때)
function applyDraft(mode){
  const d=pendingDraft; pendingDraft=null; document.getElementById('draftModal').hidden=true; if(!d) return;
  const keep=mode==='all';
  if(typeof FORM.importExtra==='function' && d.extra) FORM.importExtra(d.extra);
  ids.forEach(i=>{ if(d.fields && d.fields[i]!=null) document.getElementById(i).value=d.fields[i]; });
  if(!keep){ if(d.fields && 'date' in d.fields) document.getElementById('date').valueAsDate=new Date();
    ['att','absCnt','absNames'].forEach(i=>{ const el=document.getElementById(i); if(el && ids.includes(i)) el.value=''; }); }
  showDate(); save();
  const rows=d.rows.map(r=>{ const o={...r}; if(!keep){ o.img=''; Object.keys(o).filter(k=>k.startsWith('it_')).forEach(k=>o[k]=''); if('date' in o && FORM.key==='sup_') o.date=''; } return o; });
  while(rows.length<ROWS_DEFAULT) rows.push({});
  restoreRows(rows); saveRows();
  document.querySelectorAll('.appr td.sign').forEach(td=>{ td.innerHTML=apprCell(td.dataset.role);
    const src=keep && d.appr && d.appr[td.dataset.role]; if(src) setSigImg(td.querySelector('.sigbox'),src); }); saveAppr();
  photos=keep && Array.isArray(d.photos) ? d.photos.slice() : []; renderPhotos(); if(window.fitTextareas) fitTextareas();
  alert(keep ? '작성본을 불러왔습니다. 이어서 추가·수정할 수 있습니다.'
    : '교육 내용과 명단만 불러왔습니다. (서명·결재·사진은 비우고 날짜는 오늘로 바꿈)\n새로 서명을 받아 주세요.');
}
(()=>{
  // 불러오기 선택 창 (세 양식 공통, 버튼은 각 페이지 상단 2단계에 있음)
  const m=document.createElement('div'); m.className='pop'; m.id='draftModal'; m.hidden=true;
  m.innerHTML=`<div class="mbox" style="width:min(92vw,520px)"><div class="mtitle">📂 작성본 불러오기</div>
    <div id="draftInfo" class="sub-hint" style="line-height:1.6"></div>
    <div class="sub-hint" style="margin-top:8px">⚠️ 지금 화면의 내용은 불러온 내용으로 바뀝니다. 필요하면 먼저 [💾 작성본 저장]을 해 두세요.</div>
    <div class="mbtns" style="flex-direction:column"><button class="ok" id="draftAll">📋 그대로 불러오기<br><small>서명·결재·사진까지 → 이어서 추가·수정</small></button>
    <button id="draftNoSig">🔁 교육 내용·명단만 불러오기<br><small>서명·결재·사진은 비움 → 같은 교육을 다른 날 다시 할 때</small></button>
    <button id="draftCancel">취소</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#draftAll').onclick=()=>applyDraft('all');
  m.querySelector('#draftNoSig').onclick=()=>applyDraft('nosig');
  m.querySelector('#draftCancel').onclick=()=>{ pendingDraft=null; m.hidden=true; };
})();

// 💾 저장: 작성본(.json) 또는 이미지(.jpg) 선택
(()=>{
  const m=document.createElement('div'); m.className='pop'; m.id='saveModal'; m.hidden=true;
  m.onclick=e=>{ if(e.target===m) m.hidden=true; };
  const img = FORM.key==='sup_' ? '지급대장 한 장' : '교육일지 · 참석자 명단 2장';
  m.innerHTML=`<div class="mbox" style="width:min(92vw,420px)"><div class="mtitle">💾 저장</div>
    <div class="save-pick">
      <button type="button" data-k="json"><b>📄 작성본 (.json)</b><span>나중에 [📂 불러오기]로 열어 이어서 작성</span></button>
      <button type="button" data-k="jpg"><b>🖼 이미지 (.jpg)</b><span>${img} · 보관·공유용</span></button>
    </div>
    <div class="mbtns"><button type="button" data-k="close">닫기</button></div></div>`;
  document.body.appendChild(m);
  m.querySelectorAll('button[data-k]').forEach(b=>b.onclick=()=>{ m.hidden=true;
    if(b.dataset.k==='json') saveDraftJson(); else if(b.dataset.k==='jpg') saveJpg(); });
})();
// 교육내용 등 긴 글 칸: 내용만큼 자동으로 늘어나 스크롤 없이 작성
(()=>{
  const fit=t=>{ t.style.height='auto'; t.style.height=Math.max(t.scrollHeight+2, t._minH||0)+'px'; };
  document.querySelectorAll('#doc textarea').forEach(t=>{ t._minH=t.offsetHeight; fit(t); t.addEventListener('input',()=>fit(t)); });
  window.fitTextareas=()=>document.querySelectorAll('#doc textarea').forEach(fit);
})();
