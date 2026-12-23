// ── PDF 합치기: 여러 PDF(참석/미참석 교육일지 등)를 순서대로 한 파일로 ──
// 브라우저 안에서만 처리 (vendor/pdf-lib.min.js, 서버 전송 없음)
(() => {
  let files = []; // {name, file}
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const m = document.createElement('div'); m.className = 'pop'; m.id = 'mergeModal'; m.hidden = true;
  m.innerHTML = `<div class="mbox" style="width:min(94vw,600px)">
    <div class="mtitle">📑 PDF 합치기</div>
    <div class="sub-hint">PDF를 넣고 순서를 정한 뒤 [합쳐서 내려받기]를 누르면 한 개의 PDF로 저장됩니다. <b>1번이 맨 앞</b>입니다. 파일은 이 기기 안에서만 처리됩니다.</div>
    <div class="merge-adds"><label class="merge-pick">➕ PDF 파일 추가 (여러 개)<input type="file" accept="application/pdf,.pdf" multiple hidden></label><button type="button" class="merge-pick" id="mergeAddCur">📄 지금 화면의 일지 추가</button></div>
    <div id="mergeList" class="link-list"></div>
    <div class="merge-sort" id="mergeSort" hidden>정렬: <button type="button" data-sort="name">이름순</button><button type="button" data-sort="rev">순서 뒤집기</button></div>
    <div class="sub-hint">합친 파일 이름 <input id="mergeName" class="merge-name"></div>
    <div id="mergeMsg" class="sub-hint" style="min-height:18px"></div>
    <div class="mbtns"><button class="ok" id="mergeGo">📥 합쳐서 내려받기</button><button id="mergeClose">닫기</button></div>
  </div>`;
  document.body.appendChild(m);
  const $ = s => m.querySelector(s);
  m.onclick = e => { if (e.target === m) m.hidden = true; };
  $('#mergeClose').onclick = () => { m.hidden = true; };
  $('.merge-pick input').onchange = function () {
    [...this.files].forEach(f => files.push({ name: f.name, file: f }));
    this.value = ''; render();
  };
  $('#mergeAddCur').onclick = () => {
    if (files.some(f => f.cur)) return alert('지금 화면의 일지는 이미 목록에 있습니다.');
    files.push({ name: '📄 지금 화면의 일지 (' + fileName() + ')', cur: true }); render();
  };
  $('#mergeSort').onclick = e => {
    const k = e.target.dataset.sort; if (!k) return;
    if (k === 'name') files.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
    else files.reverse();
    render();
  };
  function render() {
    const l = $('#mergeList');
    l.innerHTML = files.length ? files.map((f, i) => `<div class="link-row"><b>${i + 1}.</b><span class="link-url" style="color:inherit;font-size:14px">${esc(f.name)}</span><button title="맨 앞으로" data-top="${i}">⤒</button><button title="위로" data-up="${i}">▲</button><button title="아래로" data-dn="${i}">▼</button><button title="빼기" data-del="${i}">✕</button></div>`).join('')
      : '<div class="hist-empty">추가한 PDF가 없습니다.</div>';
    $('#mergeSort').hidden = files.length < 2;
    l.querySelectorAll('[data-top]').forEach(b => b.onclick = () => { const i = +b.dataset.top; files.unshift(files.splice(i, 1)[0]); render(); });
    l.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [files[i - 1], files[i]] = [files[i], files[i - 1]]; render(); });
    l.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < files.length - 1) [files[i + 1], files[i]] = [files[i], files[i + 1]]; render(); });
    l.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { files.splice(+b.dataset.del, 1); render(); });
  }
  window.openMerge = () => {
    if (!$('#mergeName').value) $('#mergeName').value = fileName().replace(/\.pdf$/, '') + '_합본';
    $('#mergeMsg').textContent = ''; render(); m.hidden = false;
  };
  $('#mergeGo').onclick = async () => {
    if (files.length < 2) return alert('합칠 PDF를 2개 이상 넣어 주세요. ([📄 지금 화면의 일지 추가]도 1개로 셉니다)');
    if (typeof PDFLib === 'undefined') return alert('PDF 합치기 도구를 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
    const btn = $('#mergeGo'); btn.disabled = true;
    try {
      const out = await PDFLib.PDFDocument.create();
      const srcs = files.map(f => ({ name: f.name, get: f.cur ? async () => (await makePdf()).arrayBuffer() : () => f.file.arrayBuffer() }));
      for (let i = 0; i < srcs.length; i++) {
        $('#mergeMsg').textContent = `⏳ ${i + 1}/${srcs.length} ${srcs[i].name} 합치는 중…`;
        let doc;
        try { doc = await PDFLib.PDFDocument.load(await srcs[i].get(), { ignoreEncryption: true }); }
        catch (e) { throw new Error(`'${srcs[i].name}' 파일을 열 수 없습니다 (PDF가 아니거나 손상됨)`); }
        (await out.copyPages(doc, doc.getPageIndices())).forEach(p => out.addPage(p));
      }
      const bytes = await out.save();
      const name = (cleanName($('#mergeName').value) || '합본') + '.pdf';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      $('#mergeMsg').textContent = `✅ ${srcs.length}개 파일 · ${out.getPageCount()}쪽을 '${name}'(으)로 저장했습니다.`;
    } catch (e) { $('#mergeMsg').textContent = '❌ ' + e.message; }
    finally { btn.disabled = false; }
  };
})();
