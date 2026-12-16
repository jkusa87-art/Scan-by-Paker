const $ = (id) => document.getElementById(id);
let S = {};                 // ustawienia
let previewImg = null;      // { dataUrl }
let region = null;          // {x,y,w,h} ułamki 0..1 na podglądzie
let pages = [];             // { dataUrl, dpi, mode, rotation, w, h }
let viewing = 'preview';    // 'preview' | indeks strony
let busy = false;

function status(msg, kind = '') { const s = $('status'); s.textContent = msg; s.className = kind; }
function setBusy(on, text) {
  busy = on; $('busy').hidden = !on; if (text) $('busyText').textContent = text;
  for (const id of ['btnPreview', 'btnScan', 'btnRefresh']) $(id).disabled = on;
}

// ---------- ustawienia ----------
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
  $('scannerMsg').textContent = 'Szukam skanerów…'; $('scannerMsg').className = 'hint';
  const r = await window.api.listScanners();
  const sel = $('scanner'); sel.innerHTML = '';
  if (!r.ok) { $('scannerMsg').textContent = r.error; $('scannerMsg').className = 'hint err'; return; }
  if (!r.list.length) {
    $('scannerMsg').textContent = 'Nie znaleziono skanera. Włącz urządzenie, podłącz je i kliknij ⟳.';
    $('scannerMsg').className = 'hint err'; return;
  }
  for (const s of r.list) { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; sel.appendChild(o); }
  const want = selectId || S.lastScanner;
  if (want && r.list.some(s => s.id === want)) sel.value = want;
  S = await window.api.setSettings({ lastScanner: sel.value });
  $('scannerMsg').textContent = `Znaleziono: ${r.list.length}`;
}

// ---------- widok ----------
function showView() {
  const frame = $('frame'), empty = $('empty'), img = $('view');
  let src = null, info = '';
  if (viewing === 'preview' && previewImg) { src = previewImg.dataUrl; info = 'Podgląd – zaznacz myszką obszar do zeskanowania'; }
  else if (typeof viewing === 'number' && pages[viewing]) {
    const p = pages[viewing]; src = p.dataUrl;
    info = `Strona ${viewing + 1} z ${pages.length} · ${p.w}×${p.h} px · ${p.dpi} DPI`;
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
      ? `<b></b>${p.pageCount} str.` : `<b>Strona ${i + 1}</b>${p.dpi} DPI`;
    if (p.kind === 'pdf') m.querySelector('b').textContent = p.name;
    const ord = document.createElement('div'); ord.className = 'ord';
    const up = document.createElement('button'); up.textContent = '▲'; up.title = 'Przesuń wyżej';
    const dn = document.createElement('button'); dn.textContent = '▼'; dn.title = 'Przesuń niżej';
    up.onclick = (e) => { e.stopPropagation(); movePage(i, -1); };
    dn.onclick = (e) => { e.stopPropagation(); movePage(i, 1); };
    ord.append(up, dn);
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = 'Usuń z listy';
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
  status(errs.length ? `Dodano: ${added}. Nie udało się otworzyć: ${errs.map(e => e.name).join(', ')}` : `Dodano plików: ${added}. Ustaw kolejność strzałkami i kliknij Zapisz.`, errs.length ? 'err' : 'ok');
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
    status(region ? 'Zaznaczono obszar – kliknij Skanuj, aby zeskanować tylko ten fragment.' : '');
  });
  window.addEventListener('resize', drawSelection);
  $('view').addEventListener('load', drawSelection);
})();

// ---------- akcje ----------
function scanOpts(extra = {}) {
  return { deviceId: $('scanner').value, dpi: S.dpi, mode: S.mode, source: S.source, region: null, ...extra };
}
async function doPreview() {
  if (!$('scanner').value) return status('Najpierw wybierz skaner.', 'err');
  setBusy(true, 'Podgląd…'); $('frame').hidden = false; $('empty').hidden = true;
  status('Skanuję podgląd…');
  const r = await window.api.scan(scanOpts({ dpi: 75, mode: 'color', region: null }));
  setBusy(false);
  if (!r.ok) { status(r.error, 'err'); showView(); return; }
  previewImg = { dataUrl: r.dataUrl }; region = null; viewing = 'preview'; showView();
  status('Podgląd gotowy. Możesz zaznaczyć obszar myszką.', 'ok');
}
async function doScan() {
  if (!$('scanner').value) return status('Najpierw wybierz skaner.', 'err');
  setBusy(true, 'Skanowanie…'); $('frame').hidden = false; $('empty').hidden = true;
  status('Skanuję…');
  const r = await window.api.scan(scanOpts({ region: region }));
  setBusy(false);
  if (!r.ok) { status(r.error, 'err'); showView(); return; }
  pages.push({ dataUrl: r.dataUrl, dpi: S.dpi, mode: S.mode, rotation: 0, w: r.width, h: r.height });
  viewing = pages.length - 1; showView();
  if (S.autoSave) { await doSave(true); } else status(`Zeskanowano stronę ${pages.length}. Zeskanuj kolejną lub zapisz.`, 'ok');
}
async function doSave(clearAfter = false) {
  if (!pages.length) return;
  status('Zapisuję…');
  const r = await window.api.savePages(pages);
  if (!r.ok) return status(r.error, 'err');
  const names = r.files.map(f => f.split(/[\\/]/).pop()).join(', ');
  status(`Zapisano w folderze ${r.folder}: ${names}`, 'ok');
  if (clearAfter || confirmClear()) { pages = []; viewing = previewImg ? 'preview' : 'preview'; showView(); status(`Zapisano w folderze ${r.folder}: ${names}`, 'ok'); }
}
function confirmClear() { return true; } // po zapisie lista jest czyszczona, żeby nie zapisać dwa razy

function rotate(dir) {
  if (typeof viewing !== 'number') return status('Obracanie działa na zeskanowanych stronach.');
  const p = pages[viewing]; p.rotation = (((p.rotation || 0) + dir * 90) % 360 + 360) % 360; showView();
}

window.addEventListener('DOMContentLoaded', async () => {
  S = await window.api.getSettings();
  bindSetting('source', 'source'); bindSetting('mode', 'mode'); bindSetting('dpi', 'dpi');
  bindSetting('format', 'format'); bindSetting('quality', 'jpegQuality');
  bindSetting('namePattern', 'namePattern'); bindSetting('autoSave', 'autoSave', 'check');
  bindSetting('pdfMulti', 'pdfMulti', 'check'); bindSetting('openAfterSave', 'openAfterSave', 'check');
  bindSetting('theme', 'theme');
  $('quality').addEventListener('input', () => $('qualityVal').textContent = $('quality').value);
  $('scanner').addEventListener('change', async () => { S = await window.api.setSettings({ lastScanner: $('scanner').value }); });
  $('btnRefresh').onclick = () => loadScanners();
  $('btnChooseFolder').onclick = async () => { const f = await window.api.chooseFolder(); if (f) { S.folder = f; refreshUi(); status('Folder zapisu zmieniony i zapamiętany: ' + f, 'ok'); } };
  $('btnOpenFolder').onclick = $('btnOpenFolder2').onclick = () => window.api.openFolder();
  $('btnPreview').onclick = doPreview; $('btnScan').onclick = doScan;
  $('btnAddFiles').onclick = addFiles; $('btnSave').onclick = () => doSave(); $('btnClear').onclick = () => { pages = []; viewing = 'preview'; showView(); };
  $('btnRotL').onclick = () => rotate(-1); $('btnRotR').onclick = () => rotate(1);
  $('btnClearSel').onclick = () => { region = null; drawSelection(); status('Skanowanie obejmie cały obszar.'); };
  refreshUi(); showView();
  if (S.mock) status('Tryb symulacji – bez prawdziwego skanera.');
  await loadScanners();
});
