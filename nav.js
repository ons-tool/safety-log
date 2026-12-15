// 상단 바 버튼: ❓ 이용 가이드(가이드가 있는 화면) + 📱 HTML 버전(사내 Playground에서만 표시) + 🔗 바로가기(외부 사이트 링크 모음)
// 바로가기 목록은 이 기기의 브라우저에만 저장됩니다 (공개 저장소에 사내 주소를 넣지 않기 위함)
(() => {
  const PAGES = 'https://ons-tool.github.io/safety-log/';
  const KEY = 'quickLinks';
  const isPages = location.hostname === 'ons-tool.github.io';
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const store = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { alert('바로가기를 저장하지 못했습니다.'); } };
  const normUrl = u => { u = (u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };

  const bar = document.querySelector('.brandbar');
  if (bar) {
    const box = document.createElement('span'); box.className = 'bb-links';
    if (!bar.querySelector('.today')) box.style.marginLeft = 'auto';
    if (document.getElementById('guideModal')) {
      const g = document.createElement('button'); g.type = 'button'; g.className = 'bb-btn bb-guide'; g.innerHTML = '❓<span class="bt"> 이용 가이드</span>'; g.title = '이용 가이드';
      g.onclick = () => { document.getElementById('guideModal').hidden = false; }; box.appendChild(g);
    }
    if (!isPages) {
      const page = location.pathname.split('/').pop();
      const a = document.createElement('a');
      a.href = PAGES + (/^(safety|security|supply)\.html$/.test(page) ? page : '');
      a.target = '_blank'; a.rel = 'noopener'; a.className = 'bb-btn';
      a.innerHTML = '📱<span class="bt"> HTML 버전</span>'; a.title = '휴대폰에서도 열리는 GitHub Pages 버전 (입력 내용은 따로 저장됩니다)';
      box.appendChild(a);
    }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bb-btn'; b.innerHTML = '🔗<span class="bt"> 바로가기</span>'; b.title = '바로가기';
    b.onclick = () => openLinks(); box.appendChild(b);
    bar.appendChild(box);
  }

  const pop = document.createElement('div'); pop.className = 'pop'; pop.id = 'linkModal'; pop.hidden = true;
  pop.onclick = e => { if (e.target === pop) pop.hidden = true; };
  pop.innerHTML = `<div class="mbox" style="width:min(92vw,560px)">
    <div class="mtitle">🔗 바로가기</div>
    <div class="sub-hint">자주 쓰는 사이트를 등록해 두면 버튼으로 바로 열 수 있습니다. 목록은 이 기기의 브라우저에만 저장됩니다.</div>
    <div id="linkList" class="link-list"></div>
    <div class="link-add"><input id="linkName" placeholder="이름 (예: 안전보건공단)"><input id="linkUrl" placeholder="주소 (예: https://www.kosha.or.kr)" inputmode="url"><button type="button" id="linkAddBtn">➕ 추가</button></div>
    <div class="mbtns"><button type="button" class="ok" id="linkClose">닫기</button></div>
  </div>`;
  document.body.appendChild(pop);
  pop.querySelector('#linkClose').onclick = () => { pop.hidden = true; };
  pop.querySelector('#linkAddBtn').onclick = () => {
    const n = pop.querySelector('#linkName'), u = pop.querySelector('#linkUrl');
    const url = normUrl(u.value), name = n.value.trim() || url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!url) return alert('주소를 정확히 입력해 주세요. (예: https://www.kosha.or.kr)');
    const l = load(); l.push({ name, url }); store(l); n.value = ''; u.value = ''; render();
  };

  function render(){
    const l = load(), list = pop.querySelector('#linkList');
    list.innerHTML = l.length ? l.map((x, i) => `<div class="link-row"><a href="${esc(x.url)}" target="_blank" rel="noopener">↗ ${esc(x.name)}</a><span class="link-url">${esc(x.url)}</span><button type="button" title="위로" data-up="${i}">▲</button><button type="button" title="삭제" data-del="${i}">✕</button></div>`).join('')
      : '<div class="hist-empty">등록된 바로가기가 없습니다. 아래에서 추가해 주세요.</div>';
    list.querySelectorAll('[data-del]').forEach(btn => btn.onclick = () => { const l2 = load(), x = l2[+btn.dataset.del]; if (x && confirm(`'${x.name}' 바로가기를 삭제할까요?`)) { l2.splice(+btn.dataset.del, 1); store(l2); render(); } });
    list.querySelectorAll('[data-up]').forEach(btn => btn.onclick = () => { const i = +btn.dataset.up, l2 = load(); if (i > 0) { [l2[i - 1], l2[i]] = [l2[i], l2[i - 1]]; store(l2); render(); } });
    // 메인 화면의 바로가기 칸
    const home = document.getElementById('quickLinks');
    if (home) home.innerHTML = l.map(x => `<a class="ql" href="${esc(x.url)}" target="_blank" rel="noopener">↗ ${esc(x.name)}</a>`).join('')
      + '<button type="button" class="ql ql-edit" onclick="openLinks()">⚙️ 바로가기 편집</button>';
  }
  window.openLinks = () => { render(); pop.hidden = false; };
  render();
})();

// 휴대폰: 상단 탭은 짧은 이름, 상단 버튼은 자주 쓰는 3개 + [⋯ 더보기]로 펼치기
(() => {
  const SHORT = { '🏠 메인': '🏠', '🦺 안전교육일지': '안전교육', '🔒 보안교육일지': '보안교육', '🧰 안전용품 지급대장': '지급대장' };
  document.querySelectorAll('.tabs a').forEach(a => {
    const full = a.textContent.trim(), s = SHORT[full];
    if (s) a.innerHTML = `<span class="tl">${full}</span><span class="ts">${s}</span>`;
  });
  const bar = document.querySelector('.tiles-bar'); if (!bar) return;
  const KEEP = ['서명 링크', 'QR 스캔', 'PDF'];
  bar.querySelectorAll('.tile').forEach(b => { if (!KEEP.some(k => b.textContent.includes(k))) b.classList.add('m-more'); });
  bar.querySelectorAll('.grp').forEach(g => { if (!g.querySelector('.tile:not(.m-more)')) g.classList.add('m-more'); });
  const more = document.createElement('button'); more.type = 'button'; more.className = 'tile m-only';
  more.innerHTML = '<i>⋯</i>더보기'; more.title = '저장·불러오기·메일 등 다른 기능';
  more.onclick = () => { const on = bar.classList.toggle('m-open'); more.innerHTML = on ? '<i>▲</i>접기' : '<i>⋯</i>더보기'; };
  const last = [...bar.querySelectorAll('.grp:not(.m-more) .row')].pop(); if (last) last.appendChild(more);
})();
