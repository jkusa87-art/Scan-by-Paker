const $ = (id) => document.getElementById(id);
let T = (s) => s;
let S = {};                 // ustawienia
let previewImg = null;      // { dataUrl }
let region = null;          // {x,y,w,h} ułamki 0..1 na podglądzie
let pages = [];             // { dataUrl, dpi, mode, rotation, w, h }
let viewing = 'preview';    // 'preview' | indeks strony
let busy = false;

function status(msg, kind = '') { const s = $('status'); s.textContent = msg; s.className = kind; }
let animTimer = null, animIdx = 0;
function setBusyAnim(on) {
  clearInterval(animTimer); animTimer = null;
  if (!on) return;
  animIdx = 0; const im = $('busyAnim'); im.src = 'anim/s1.png';
  animTimer = setInterval(() => { animIdx = (animIdx + 1) % 5; im.src = `anim/s${animIdx + 1}.png`; }, 350);
}
// logo w nagłówku: po najechaniu gra tę samą animację co ekran skanowania
(function () {
  const lg = document.querySelector('.logo'); if (!lg) return;
  let t = null, i = 0;
  lg.addEventListener('mouseenter', () => { clearInterval(t); i = 0; t = setInterval(() => { i = (i + 1) % 5; lg.src = `anim/s${i + 1}.png`; }, 200); });
  lg.addEventListener('mouseleave', () => { clearInterval(t); t = null; lg.src = 'icon.png'; });
})();
function setBusy(on, text) {
  busy = on; setBusyAnim(on); $('busy').hidden = !on; if (text) $('busyText').textContent = text;
  for (const id of ['btnPreview', 'btnScan', 'btnRefresh']) $(id).disabled = on;
}

// ---------- ustawienia ----------
function translateDom() {
  T = I18N.make(S.lang || 'pl');
  document.documentElement.lang = S.lang || 'pl';
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    if (n.__pl === undefined) n.__pl = n.nodeValue;
    const t = n.__pl.trim(); if (!t) continue;
    const tr = T(t); n.nodeValue = n.__pl.replace(t, tr);
  }
  for (const el of document.querySelectorAll('[title]')) {
    if (el.__plTitle === undefined) el.__plTitle = el.getAttribute('title');
    el.setAttribute('title', T(el.__plTitle));
  }
  const name = I18N.appName(S.lang || 'pl');
  $('appName').textContent = name; document.title = name;
}
function applyTheme() { document.documentElement.dataset.theme = S.theme || 'auto'; }
function bindSetting(id, key, type = 'value') {
  const el = $(id);
  if (type === 'check') el.checked = !!S[key]; else el.value = S[key];
  el.addEventListener('change', async () => {
    let v = type === 'check' ? el.checked : el.value;
    if (key === 'dpi' || key === 'jpegQuality') v = Number(v);
    S = await window.api.setSettings({ [key]: v });
    refreshUi();
  });
}
function refreshUi() {
  applyTheme();
  $('folderPath').textContent = S.folder;
  $('qualityRow').style.display = S.format === 'png' ? 'none' : '';
  $('multiRow').style.display = S.format === 'pdf' ? '' : 'none';
  $('qualityVal').textContent = S.jpegQuality;
  $('btnSave').disabled = !pages.length;
  $('btnClear').disabled = !pages.length;
  $('pageCount').textContent = pages.length;
}

// ---------- skanery ----------
async function loadScanners(selectId) {
  $('scannerMsg').textContent = T('Szukam skanerów…'); $('scannerMsg').className = 'hint';
  const r = await window.api.listScanners();
  const sel = $('scanner'); sel.innerHTML = '';
  if (!r.ok) { $('scannerMsg').textContent = r.error; $('scannerMsg').className = 'hint err'; return; }
  if (!r.list.length) {
    $('scannerMsg').textContent = T('Nie znaleziono skanera. Włącz urządzenie, podłącz je i kliknij ⟳.');
    $('scannerMsg').className = 'hint err'; return;
  }
  for (const s of r.list) { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; sel.appendChild(o); }
  const want = selectId || S.lastScanner;
  if (want && r.list.some(s => s.id === want)) sel.value = want;
  S = await window.api.setSettings({ lastScanner: sel.value });
  $('scannerMsg').textContent = T('Znaleziono: {0}', r.list.length);
}

// ---------- widok ----------
function showView() {
  const frame = $('frame'), empty = $('empty'), img = $('view');
  let src = null, info = '';
  if (viewing === 'preview' && previewImg) { src = previewImg.dataUrl; info = T('Podgląd – zaznacz myszką obszar do zeskanowania'); }
  else if (typeof viewing === 'number' && pages[viewing]) {
    const p = pages[viewing]; src = p.dataUrl;
    info = T('Strona {0} z {1} · {2}×{3} px · {4} DPI', viewing + 1, pages.length, p.w, p.h, p.dpi);
  }
  empty.hidden = !!src; frame.hidden = !src;
  if (src) {
    img.src = src;
    const rot = typeof viewing === 'number' ? (pages[viewing].rotation || 0) : 0;
    img.style.transform = rot ? `rotate(${rot}deg)` : '';
  }
  $('viewInfo').textContent = info;
  drawSelection();
  renderPages();
}
function drawSelection() {
  const sel = $('sel');
  if (viewing !== 'preview' || !region) { sel.hidden = true; return; }
  const v = $('view');
  sel.hidden = false;
  sel.style.left = region.x * v.clientWidth + 'px'; sel.style.top = region.y * v.clientHeight + 'px';
  sel.style.width = region.w * v.clientWidth + 'px'; sel.style.height = region.h * v.clientHeight + 'px';
}
function renderPages() {
  const box = $('pages'); box.innerHTML = '';
  pages.forEach((p, i) => {
    const d = document.createElement('div'); d.className = 'thumb' + (viewing === i ? ' active' : '');
    let thumb;
    if (p.kind === 'pdf') { thumb = document.createElement('div'); thumb.className = 'pdfIcon'; thumb.textContent = 'PDF'; }
    else { thumb = document.createElement('img'); thumb.src = p.dataUrl; if (p.rotation) thumb.style.transform = `rotate(${p.rotation}deg)`; }
    const m = document.createElement('div'); m.className = 'meta';
    m.innerHTML = p.kind === 'pdf'
      ? `<b></b>${T('{0} str.', p.pageCount)}` : `<b>${T('Strona {0}', i + 1)}</b>${p.dpi} DPI`;
    if (p.kind === 'pdf') m.querySelector('b').textContent = p.name;
    const ord = document.createElement('div'); ord.className = 'ord';
    const up = document.createElement('button'); up.textContent = '▲'; up.title = T('Przesuń wyżej');
    const dn = document.createElement('button'); dn.textContent = '▼'; dn.title = T('Przesuń niżej');
    up.onclick = (e) => { e.stopPropagation(); movePage(i, -1); };
    dn.onclick = (e) => { e.stopPropagation(); movePage(i, 1); };
    ord.append(up, dn);
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = T('Usuń z listy');
    x.onclick = (e) => { e.stopPropagation(); pages.splice(i, 1);
      if (viewing === i) viewing = 'preview';
      else if (typeof viewing === 'number' && viewing > i) viewing--;
      refreshUi(); showView(); };
    d.onclick = () => { if (p.kind === 'pdf') return; viewing = i; showView(); };
    d.append(thumb, m, ord, x); box.appendChild(d);
  });
  refreshUi();
}
function movePage(i, dir) {
  const j = i + dir; if (j < 0 || j >= pages.length) return;
  [pages[i], pages[j]] = [pages[j], pages[i]];
  if (viewing === i) viewing = j; else if (viewing === j) viewing = i;
  showView();
}
async function addFiles() {
  const list = await window.api.pickFiles();
  if (!list.length) return;
  const errs = list.filter(f => f.kind === 'error');
  for (const f of list) if (f.kind !== 'error') pages.push(f);
  showView();
  const added = list.length - errs.length;
  status(errs.length ? T('Dodano: {0}. Nie udało się otworzyć: {1}', added, errs.map(e => e.name).join(', ')) : T('Dodano plików: {0}. Ustaw kolejność strzałkami i kliknij Zapisz.', added), errs.length ? 'err' : 'ok');
  if (pages.some(p => p.kind === 'pdf') && S.format !== 'pdf') {
    S = await window.api.setSettings({ format: 'pdf' }); $('format').value = 'pdf'; refreshUi();
  }
}

// ---------- zaznaczanie obszaru ----------
(function setupSelection() {
  const frame = $('frame'); let start = null;
  const pt = (e) => {
    const r = $('view').getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  frame.addEventListener('mousedown', (e) => {
    if (viewing !== 'preview' || busy || e.button !== 0) return;
    start = pt(e); region = null; drawSelection(); e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!start) return; const p = pt(e);
    region = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    drawSelection();
  });
  window.addEventListener('mouseup', () => {
    if (!start) return; start = null;
    if (region && (region.w < 0.02 || region.h < 0.02)) region = null;
    drawSelection();
    status(region ? T('Zaznaczono obszar – kliknij Skanuj, aby zeskanować tylko ten fragment.') : '');
  });
  window.addEventListener('resize', drawSelection);
  $('view').addEventListener('load', drawSelection);
})();

// Skan w formacie, którego nie odczyta program (np. BMP ze skanera) → PNG przez canvas
function normalizeScan(r) {
  if (r.width > 0 && r.height > 0) return Promise.resolve(true);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      if (!im.naturalWidth) return res(false);
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext('2d').drawImage(im, 0, 0);
      r.dataUrl = c.toDataURL('image/png'); r.width = c.width; r.height = c.height; res(true);
    };
    im.onerror = () => res(false);
    im.src = r.dataUrl;
  });
}

// ---------- akcje ----------
function scanOpts(extra = {}) {
  return { deviceId: $('scanner').value, dpi: S.dpi, mode: S.mode, source: S.source, region: null, ...extra };
}
async function doPreview() {
  if (!$('scanner').value) return status(T('Najpierw wybierz skaner.'), 'err');
  setBusy(true, T('Podgląd…')); $('frame').hidden = false; $('empty').hidden = true;
  status(T('Skanuję podgląd…'));
  const r = await window.api.scan(scanOpts({ dpi: 75, mode: 'color', region: null }));
  setBusy(false);
  if (!r.ok) { status(r.error, 'err'); showView(); return; }
  await normalizeScan(r);
  previewImg = { dataUrl: r.dataUrl }; region = null; viewing = 'preview'; showView();
  status(T('Podgląd gotowy. Możesz zaznaczyć obszar myszką.'), 'ok');
}
async function doScan() {
  if (!$('scanner').value) return status(T('Najpierw wybierz skaner.'), 'err');
  setBusy(true, T('Skanowanie…')); $('frame').hidden = false; $('empty').hidden = true;
  status(T('Skanuję…'));
  const r = await window.api.scan(scanOpts({ region: region }));
  setBusy(false);
  if (!r.ok) { status(r.error, 'err'); showView(); return; }
  if (!(await normalizeScan(r))) { status(T('Skaner nie zwrócił obrazu.'), 'err'); showView(); return; }
  pages.push({ dataUrl: r.dataUrl, dpi: S.dpi, mode: S.mode, rotation: 0, w: r.width, h: r.height });
  viewing = pages.length - 1; showView();
  if (S.autoSave) { await doSave(true); } else status(T('Zeskanowano stronę {0}. Zeskanuj kolejną lub zapisz.', pages.length), 'ok');
}
async function doSave(clearAfter = false) {
  if (!pages.length) return;
  status(T('Zapisuję…'));
  const r = await window.api.savePages(pages);
  if (!r.ok) return status(r.error, 'err');
  const names = r.files.map(f => f.split(/[\\/]/).pop()).join(', ');
  status(T('Zapisano w folderze {0}: {1}', r.folder, names), 'ok');
  if (clearAfter || confirmClear()) { pages = []; viewing = previewImg ? 'preview' : 'preview'; showView(); status(T('Zapisano w folderze {0}: {1}', r.folder, names), 'ok'); }
}
function confirmClear() { return true; } // po zapisie lista jest czyszczona, żeby nie zapisać dwa razy

function rotate(dir) {
  if (typeof viewing !== 'number') return status(T('Obracanie działa na zeskanowanych stronach.'));
  const p = pages[viewing]; p.rotation = (((p.rotation || 0) + dir * 90) % 360 + 360) % 360; showView();
}

window.addEventListener('DOMContentLoaded', async () => {
  S = await window.api.getSettings();
  translateDom();
  bindSetting('source', 'source'); bindSetting('mode', 'mode'); bindSetting('dpi', 'dpi');
  bindSetting('format', 'format'); bindSetting('quality', 'jpegQuality');
  bindSetting('namePattern', 'namePattern'); bindSetting('autoSave', 'autoSave', 'check');
  bindSetting('pdfMulti', 'pdfMulti', 'check'); bindSetting('openAfterSave', 'openAfterSave', 'check');
  bindSetting('theme', 'theme');
  const ls = $('language'); ls.innerHTML = '<option value="auto">Auto</option>' + ['pl', ...I18N.CODES].map(c => `<option value="${c}">${I18N.NAMES[c]}</option>`).join('');
  ls.value = S.language || 'auto';
  $('language').addEventListener('change', async () => { S = await window.api.setSettings({ language: $('language').value }); translateDom(); showView(); loadScanners(); });
  $('quality').addEventListener('input', () => $('qualityVal').textContent = $('quality').value);
  $('scanner').addEventListener('change', async () => { S = await window.api.setSettings({ lastScanner: $('scanner').value }); });
  $('btnRefresh').onclick = () => loadScanners();
  $('btnChooseFolder').onclick = async () => { const f = await window.api.chooseFolder(); if (f) { S.folder = f; refreshUi(); status(T('Folder zapisu zmieniony i zapamiętany: {0}', f), 'ok'); } };
  $('btnFeedback').onclick = () => window.api.feedback();
  $('btnOpenFolder').onclick = $('btnOpenFolder2').onclick = () => window.api.openFolder();
  $('btnPreview').onclick = doPreview; $('btnScan').onclick = doScan;
  $('btnAddFiles').onclick = addFiles; $('btnSave').onclick = () => doSave(); $('btnClear').onclick = () => { pages = []; viewing = 'preview'; showView(); };
  $('btnRotL').onclick = () => rotate(-1); $('btnRotR').onclick = () => rotate(1);
  $('btnClearSel').onclick = () => { region = null; drawSelection(); status(T('Skanowanie obejmie cały obszar.')); };
  refreshUi(); showView();
  if (S.mock) status(T('Tryb symulacji – bez prawdziwego skanera.'));
  await loadScanners();
});
