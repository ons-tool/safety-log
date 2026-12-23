// 서명 수합 (서버 없음): 서명 링크 QR 공유 → 참석자·결재자 휴대폰에서 서명 QR 생성
// → 이 기기 카메라로 스캔해 참석자 명단 / 결재란에 반영 (데이터는 이 브라우저에만 저장)
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
store.del('members'); // 예전 팀원 목록 기능에서 저장한 명단은 더 이상 쓰지 않으므로 삭제

// ── 서명 링크 (링크에는 세션 코드만 들어감, 개인정보 없음) ──
const newCode = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
let sessionId = store.get(K('signSession'), null);
if (!sessionId) { sessionId = newCode(); store.set(K('signSession'), sessionId); }
let shareRole = ''; // '' = 참석자, '담당' / '팀장' = 결재

function closePop(id) { document.getElementById(id).hidden = true; }

function newSession(ask) {
  if (ask && !confirm('새 링크를 발급하면 이전 링크로 만든 서명 QR은 스캔할 때 반영 여부를 묻습니다.\n(명단과 이미 받은 서명은 그대로 유지됩니다) 계속할까요?')) return;
  sessionId = newCode();
  store.set(K('signSession'), sessionId);
  openShare(shareRole);
}
// 휴대폰 서명 화면은 항상 휴대폰이 열 수 있는 주소(GitHub Pages)로 엶 (사내 Playground는 휴대폰 접속 불가)
// to= : 서명 후 [📤 교육자에게 보내기] 링크가 돌아올 이 화면 주소 (사내 주소는 저장소가 아니라 실행 중에만 링크에 들어감)
const SIGN_HOME = 'https://ons-tool.github.io/safety-log/';
const sameSite = /^(ons-tool\.github\.io|localhost|127\.0\.0\.1)$/.test(location.hostname);
function signUrl(role) {
  return new URL(`sign.html?s=${sessionId}` + (FORM.signParam ? `&f=${FORM.signParam}` : '')
    + (role ? `&r=${encodeURIComponent(role)}` : '')
    + (typeof FORM.signExtra === 'function' ? FORM.signExtra() : '')
    + (sameSite ? '' : '&to=' + (location.host + location.pathname.replace(/[^/]*$/, ''))), sameSite ? location.href : SIGN_HOME).href;
}
function openShare(role) {
  shareRole = role === '담당' || role === '팀장' ? role : '';
  const url = signUrl(shareRole);
  document.getElementById('shareTitle').textContent = shareRole
    ? `📱 결재(${shareRole}) 서명 · 결재자가 휴대폰으로 QR을 찍어 서명`
    : '🔗 휴대폰으로 QR을 찍어 서명 (참석자)';
  document.getElementById('shareUrl').textContent = url;
  const q = document.getElementById('qr'); q.innerHTML = '';
  drawQR(q, url, Math.min(280, innerWidth - 80));
  document.getElementById('shareModal').hidden = false;
}
// 서명 링크 보내기: 기기 공유 창 / Teams / 문자(휴대폰) / 메일 / 복사
function shareTo(kind) {
  const url = document.getElementById('shareUrl').textContent;
  const title = shareRole ? `${FORM.name} 결재 서명 (${shareRole})` : `${FORM.name} 참석 서명`;
  const text = shareRole ? `[${title}] 아래 링크를 휴대폰으로 열어 결재 서명해 주세요.` : `[${title}] 아래 링크를 휴대폰으로 열어 서명해 주세요.`;
  if (kind === 'copy') return copyText(url);
  sendVia(kind, title, text, url);
}
function copyLink() { shareTo('copy'); } // 예전 화면 호환
function shareLink() { shareTo('device'); }
(() => { const el = document.getElementById('shareApps'); if (el) el.innerHTML = sendButtons('shareTo', true); })();

// ── 서명 QR 스캔 ──
let camStream = null, scanTimer = null, lastText = '', msgHold = 0;
async function openScan() {
  const msg = document.getElementById('scanMsg'), video = document.getElementById('cam');
  document.getElementById('scanModal').hidden = false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return msg.textContent = '❌ 이 브라우저/주소에서는 카메라를 쓸 수 없습니다. (localhost 또는 https 주소로 열어 주세요) — 아래 [QR 사진 파일로 읽기]를 이용하세요.';
  await startCam(document.getElementById('camSel').value);
}
async function startCam(deviceId) {
  const msg = document.getElementById('scanMsg'), video = document.getElementById('cam');
  stopCam();
  msg.textContent = '카메라를 켜는 중…';
  setTimeout(() => { if (msg.textContent === '카메라를 켜는 중…') msg.textContent = '⏳ 브라우저 주소창 아래 카메라 권한 창에서 [허용]을 눌러 주세요.'; }, 4000);
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId } } : true });
  } catch (e) {
    if (Date.now() < msgHold) return; // 그사이 사진 파일로 읽은 결과가 떠 있으면 덮어쓰지 않음
    msg.textContent = {
      NotAllowedError: /KAKAOTALK|NAVER|Instagram|FBAN|Line\//i.test(navigator.userAgent)
        ? '❌ 앱 안의 브라우저(카톡·네이버 등)에서는 카메라를 쓸 수 없습니다. 메뉴 → [다른 브라우저로 열기]를 누르거나, 아래 [📸 카메라 앱으로 찍어서 읽기]를 이용하세요.'
        : '❌ 카메라 권한이 거부되었습니다. 주소창 왼쪽 아이콘 → 권한 → 카메라 [허용] 후 다시 시도하거나, 아래 [📸 카메라 앱으로 찍어서 읽기]를 이용하세요.',
      NotFoundError: '❌ 연결된 카메라가 없습니다.',
      NotReadableError: '❌ 카메라를 다른 프로그램(Teams·Zoom 등)이 사용 중이거나 장치가 막혀 있습니다. 해당 프로그램을 종료하고 다시 시도하세요.',
    }[e.name] || `❌ 카메라 오류: ${e.name} ${e.message}`;
    return;
  }
  video.srcObject = camStream;
  try { await video.play(); } catch (e) {}
  // 카메라 목록 (권한을 받은 뒤에야 이름이 보임)
  const sel = document.getElementById('camSel'), cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const curId = camStream.getVideoTracks()[0].getSettings().deviceId;
  sel.innerHTML = cams.map((d, i) => `<option value="${d.deviceId}" ${d.deviceId === curId ? 'selected' : ''}>${esc(d.label || '카메라 ' + (i + 1))}</option>`).join('');
  sel.hidden = cams.length < 2;
  const label = camStream.getVideoTracks()[0].label || '카메라';
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  let ticks = 0, dark = 0;
  scanTimer = setInterval(() => {
    ticks++;
    if (!video.videoWidth) { if (ticks === 12) msg.textContent = `❌ ${label}: 영상이 들어오지 않습니다. 카메라 가림막·노트북 카메라 끄기 키(F키)를 확인하거나 다른 카메라를 선택하세요.`; return; }
    c.width = video.videoWidth; c.height = video.videoHeight; g.drawImage(video, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height);
    // 화면이 완전히 검은지 확인 (가림막 등)
    let sum = 0; for (let i = 0; i < img.data.length; i += 4000) sum += img.data[i];
    dark = sum / (img.data.length / 4000) < 8 ? dark + 1 : 0;
    const code = jsQR(img.data, c.width, c.height);
    if (code && code.data !== lastText) { lastText = code.data; msg.textContent = applySig(code.data); }
    else if (!lastText && Date.now() > msgHold) msg.textContent = dark > 8 ? `⚠️ ${label}: 화면이 검게 나옵니다. 카메라 가림막을 확인하세요.` : `📷 ${label} 켜짐 · 서명 QR을 화면 가운데에 크게 비춰 주세요`;
  }, 250);
}
function stopCam() {
  clearInterval(scanTimer);
  if (camStream) camStream.getTracks().forEach(t => t.stop());
  camStream = null;
}
function closeScan() { stopCam(); lastText = ''; closePop('scanModal'); }
// 사진 속 QR 찾기: 전체/가운데 영역 × 여러 크기 × 대비 보정을 차례로 시도
function findQR(src, w, h) {
  const regions = [[0, 0, 1], [0.15, 0.15, 0.7], [0.25, 0.25, 0.5]]; // [x, y, 크기] 비율
  for (const contrast of [false, true])
    for (const [rx, ry, rs] of regions)
      for (const max of [1000, 1600, 700]) {
        const sw = w * rs, sh = h * rs;
        const s = Math.min(1, max / Math.max(sw, sh));
        const c = document.createElement('canvas'); c.width = Math.round(sw * s); c.height = Math.round(sh * s);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(src, w * rx, h * ry, sw, sh, 0, 0, c.width, c.height);
        const img = g.getImageData(0, 0, c.width, c.height);
        if (contrast) {
          // 흑백 변환 후 밝기 범위를 늘려 반사·어두운 사진 보정
          const d = img.data; let lo = 255, hi = 0;
          for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10; d[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
          const k = 255 / Math.max(1, hi - lo);
          for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = (d[i] - lo) * k;
        }
        const code = jsQR(img.data, c.width, c.height);
        if (code) return code;
      }
  return null;
}
// 카메라가 안 될 때: QR 사진/캡처 파일에서 읽기
function scanFile(input) {
  const msg = document.getElementById('scanMsg');
  [...input.files].forEach(f => {
    const img = new Image();
    img.onload = () => {
      const code = findQR(img, img.naturalWidth, img.naturalHeight);
      const text = code ? applySig(code.data) : `⚠️ ${f.name}: QR을 찾지 못했습니다. QR 부분이 크고 선명하게 나오도록 캡처해 주세요.`;
      msg.textContent = text; msgHold = Date.now() + 8000;
      if (!text.startsWith('✅')) alert(text);
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  });
  input.value = '';
}
function applySig(text) {
  const s = unpackSig(text);
  if (!s) return '⚠️ 서명 QR이 아닙니다.';
  if (s.session !== sessionId && !confirm(`${s.name}님의 서명 QR은 현재 서명 링크(${sessionId})가 아닌 다른 링크(${s.session || '코드 없음'})로 만들어졌습니다.\n그래도 반영할까요?`))
    return `⚠️ ${s.name}님: 다른 서명 링크로 만든 QR이라 반영하지 않았습니다.`;
  let png;
  try { png = strokesToPng(s.strokes, s.ver); } catch (e) { return '⚠️ 서명 QR 내용이 손상되었습니다. 다시 서명해 주세요.'; }
  // 결재 서명 → 결재란
  if (s.role) {
    const cell = document.querySelector(`.appr td.sign[data-role="${s.role}"]`);
    if (!cell) return `⚠️ 알 수 없는 결재 구분입니다: ${s.role}`;
    if (cell.querySelector('img') && cell.querySelector('img').src === png) return `${s.role} 결재: 이미 반영된 서명`;
    if (cell.querySelector('img') && !confirm(`${s.role} 결재란에 이미 서명이 있습니다. ${s.name}님 서명으로 바꿀까요?`)) return `${s.role} 결재란: 기존 서명 유지`;
    if (!cell.querySelector('.sigbox')) cell.innerHTML = apprCell(s.role);
    setSigImg(cell.querySelector('.sigbox'), png);
    return `✅ 결재(${s.role}) ${s.name}님 서명 반영`;
  }
  // 참석자 서명 → 같은 이름 행, 없으면 첫 빈 행, 없으면 행 추가
  const rows = attRows();
  let tr = rows.find(t => fieldVal(t, 'name') === s.name);
  if (tr && tr.querySelector('.sigbox img') && tr.querySelector('.sigbox img').src === png) return `${s.name}님: 이미 반영된 서명`; // 같은 대화를 다시 붙여 넣은 경우
  if (tr && tr.querySelector('.sigbox img') && !confirm(`${s.name}님은 이미 서명했습니다. 새 서명으로 바꿀까요?`)) return `${s.name}님: 기존 서명 유지`;
  if (!tr) tr = rows.find(t => !fieldVal(t, 'name') && !t.querySelector('.sigbox img')) || addRow();
  setField(tr, 'name', s.name); if (s.dept) setField(tr, 'dept', s.dept); if (s.emp) setField(tr, 'emp', s.emp);
  if (typeof FORM.onSigned === 'function') FORM.onSigned(tr, s); // 양식별 추가 입력 (예: 지급일자·품목 수령)
  setSigImg(tr.querySelector('.sigbox'), png);
  return `✅ ${s.name}님 서명 반영 (${attRows().filter(t => t.querySelector('.sigbox img')).length}명 완료)`;
}
function updateCount() {
  const rows = attRows();
  const named = rows.filter(tr => fieldVal(tr, 'name')).length;
  const signed = rows.filter(tr => tr.querySelector('.sigbox img')).length;
  const att = document.getElementById('att'); if (att) att.value = signed;
  save();
  document.getElementById('liveInfo').textContent = `📷 스캔 수합 · 서명 ${signed} / ${named}명`;
  if (typeof updateTotals === 'function') updateTotals();
}

// ── 명단·서명을 이 기기에 저장/복원 (새로고침 대비, 양식별로 따로 저장) ──
// 행의 모든 입력칸(f-이름)을 저장. 예전 형식(dept/emp/name)과도 호환
function saveRows() {
  store.set(K('attRows'), attRows().map(tr => {
    const img = tr.querySelector('.sigbox img'), r = { img: img ? img.src : '' };
    FORM.rowCells.filter(c => c !== 'sig').forEach(c => r[c] = fieldVal(tr, c));
    return r;
  }));
  if (typeof updateTotals === 'function') updateTotals();
}
document.getElementById('attWrap').addEventListener('input', saveRows);
document.getElementById('attWrap').addEventListener('change', saveRows);
new MutationObserver(saveRows).observe(document.getElementById('attWrap'), { childList: true, subtree: true });
// 저장된 명단으로 행을 다시 만듦 (새로고침 때, 품목 칸 구성이 바뀔 때)
function restoreRows(rows) {
  clearRows();
  rows.forEach(r => {
    const tr = addRow(r.dept, r.name, r.emp);
    FORM.rowCells.filter(c => c !== 'sig' && r[c] != null).forEach(c => setField(tr, c, r[c]));
    if (r.img) {
      const box = tr.querySelector('.sigbox');
      box.innerHTML = `<img src="${r.img}" title="눌러서 다시 서명">`;
      box.querySelector('img').onclick = function () { openSig(this.parentNode); };
    }
  });
  updateCount();
}
(() => {
  const rows = store.get(K('attRows'), null);
  if (!Array.isArray(rows)) return;
  restoreRows(rows);
  // 예전 버전(기본 5~10행)에서 저장된 명단은 한 번만 기본 행 수까지 채움
  if (!store.get(K('rows20'), false)) { for (let i = attRows().length; i < ROWS_DEFAULT; i++) addRow(); store.set(K('rows20'), true); }
})();
store.set(K('rows20'), true);

// 🧹 명단 초기화: 같은 교육을 날짜를 바꿔 다시 할 때 (교육 내용·결재·사진은 그대로)
//  sig : 서명만 지움 (같은 사람들이 다시 서명)
//  all : 이름·사번·서명 모두 지움 (참석자가 바뀜) + 미참석 칸도 비움
function clearAttendees(mode) {
  document.getElementById('clearAttModal').hidden = true;
  if (mode === 'all') {
    clearRows(); for (let i = 0; i < ROWS_DEFAULT; i++) addRow();
    ['absCnt', 'absNames'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  } else {
    attRows().forEach(tr => { const box = tr.querySelector('.sigbox'); if (box) box.outerHTML = sigCell(); });
  }
  // 이전 회차 서명 링크로 들어오는 서명이 섞이지 않도록 서명 링크도 새로 발급
  sessionId = newCode(); store.set(K('signSession'), sessionId);
  saveRows(); updateCount();
  setTimeout(() => alert((mode === 'all' ? '참석자 명단과 서명을 비웠습니다.' : '서명만 비웠습니다. (이름·사번은 그대로)')
    + '\n서명 링크도 새로 발급했습니다. 참석자에게 [🔗 서명 링크]를 다시 보내 주세요.'), 50);
}
function openClearAtt() { document.getElementById('clearAttModal').hidden = false; }
(() => {
  const m = document.createElement('div'); m.className = 'pop'; m.id = 'clearAttModal'; m.hidden = true;
  m.onclick = e => { if (e.target === m) m.hidden = true; };
  m.innerHTML = `<div class="mbox" style="width:min(92vw,420px)"><div class="mtitle">🧹 참석자 명단 초기화</div>
    <div class="sub-hint">교육 내용·결재·사진은 그대로 두고 명단만 비웁니다. 지우기 전에 필요하면 [💾 저장]이나 [📄 PDF]로 먼저 남겨 두세요.</div>
    <div class="save-pick">
      <button type="button" data-k="sig"><b>✍️ 서명만 지우기</b><span>이름·사번은 남기고 서명만 비움 (같은 사람이 다시 서명)</span></button>
      <button type="button" data-k="all"><b>🧹 명단 전체 지우기</b><span>이름·사번·서명과 미참석 칸까지 비움 (참석자가 바뀔 때)</span></button>
    </div>
    <div class="mbtns"><button type="button" data-k="close">닫기</button></div></div>`;
  document.body.appendChild(m);
  m.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => b.dataset.k === 'close' ? (m.hidden = true) : clearAttendees(b.dataset.k));
})();

// 미서명자 → 미참석자 칸
function fillAbsent() {
  const names = attRows().filter(tr => fieldVal(tr, 'name') && !tr.querySelector('.sigbox img')).map(tr => fieldVal(tr, 'name'));
  if (!document.getElementById('absCnt')) return;
  document.getElementById('absCnt').value = names.length;
  document.getElementById('absNames').value = names.join(FORM.absJoin || '\n');
  save();
}


// ── 휴대폰에서 [📤 교육자에게 보내기]로 받은 서명 링크 (…#sg=서명데이터) ──
// 데이터는 주소의 # 뒤에 있어 서버로 전송되지 않고, 이 브라우저에서만 읽어 명단에 넣음
const SG_RE = /[#&]sg=([A-Za-z0-9%._~!*'()-]+)/g;
const Z_RE = /[#&]z=([A-Za-z0-9_-]+)/g; // 압축된 짧은 링크
async function applySigLinks(text) {
  text = String(text);
  const found = [...text.matchAll(SG_RE)].map(m => { try { return decodeURIComponent(m[1]); } catch (e) { return ''; } });
  for (const m of text.matchAll(Z_RE)) found.push(await unzipSig(m[1]));
  const uniq = [...new Set(found.filter(Boolean))];
  return { count: uniq.length, results: uniq.map(t => applySig(t)) };
}
(async () => {
  if (!/[#&](sg|z)=/.test(location.hash)) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search); // 주소창에서 서명 데이터 지움
  const { results } = await applySigLinks(hash);
  setTimeout(() => alert((results.length ? results.join('\n') : '⚠️ 서명 링크를 읽지 못했습니다. 링크가 잘리지 않았는지 확인해 주세요.') + '\n\n(같은 일지가 다른 탭에도 열려 있다면 그 탭은 자동으로 최신 명단으로 바뀝니다)'), 300);
})();
// 여러 사람 것을 한 번에: 메신저 대화를 통째로 복사해 붙여넣기
function openPasteSig() {
  document.getElementById('pasteBox').value = ''; document.getElementById('pasteMsg').textContent = '';
  document.getElementById('pasteModal').hidden = false;
  setTimeout(() => document.getElementById('pasteBox').focus(), 50);
}
async function applyPaste() {
  const { count, results } = await applySigLinks(document.getElementById('pasteBox').value);
  document.getElementById('pasteMsg').textContent = count ? `${count}건 처리\n` + results.join('\n') : '⚠️ 붙여 넣은 내용에서 서명 링크를 찾지 못했습니다. 참석자가 [📤 교육자에게 보내기]로 보낸 메시지를 복사해 주세요.';
  if (count) document.getElementById('pasteBox').value = '';
}
(() => {
  const m = document.createElement('div'); m.className = 'pop'; m.id = 'pasteModal'; m.hidden = true;
  m.onclick = e => { if (e.target === m) m.hidden = true; };
  m.innerHTML = `<div class="mbox" style="width:min(92vw,560px)"><div class="mtitle">📋 받은 서명 붙여넣기</div>
    <div class="sub-hint">참석자가 휴대폰에서 <b>📤 교육자에게 보내기</b>로 보낸 메시지를 복사해 아래에 붙여 넣으세요.<br>카톡 단톡방이면 대화를 <b>전체 선택(Ctrl+A) → 복사(Ctrl+C)</b> 후 붙여넣기(Ctrl+V) 하면 여러 명이 한 번에 들어갑니다.</div>
    <textarea id="pasteBox" class="paste-box" placeholder="여기에 붙여넣기 (Ctrl+V)"></textarea>
    <div id="pasteMsg" class="sub-hint" style="white-space:pre-line;min-height:18px"></div>
    <div class="mbtns"><button class="ok" id="pasteGo">✅ 명단에 넣기</button><button id="pasteClose">닫기</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#pasteGo').onclick = applyPaste;
  m.querySelector('#pasteClose').onclick = () => { m.hidden = true; };
})();
// 다른 탭에서 명단이 바뀌면(받은 링크를 새 탭으로 연 경우) 이 탭도 최신 명단으로 맞춤 → 오래된 탭이 덮어쓰지 않도록
window.addEventListener('storage', e => {
  if (e.key !== K('attRows') || !e.newValue) return;
  try { const rows = JSON.parse(e.newValue); if (Array.isArray(rows)) restoreRows(rows); } catch (err) {}
});
