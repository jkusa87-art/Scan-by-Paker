const $ = (id) => document.getElementById(id);
let T = (s) => s;
let S = {};                 // ustawienia
let previewImg = null;      // { dataUrl }
let region = null;          // {x,y,w,h} ułamki 0..1 na podglądzie
let pages = [];             // { dataUrl, dpi, mode, rotation, w, h }
let viewing = 'preview';    // 'preview' | indeks strony
let busy = false;
let waiting = 0;            // trwa zapis dokumentu albo wybór plików
// Dokument zostaje w programie po zapisie: { name, folder, saved: [pliki], dirty }
const freshDoc = () => ({ name: '', folder: '', saved: [], dirty: false });
let doc = freshDoc();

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
  for (const id of ['btnPreview', 'btnScan', 'btnRefresh', 'btnRescan', 'btnDelPage', 'btnSave', 'btnClear', 'btnAddFiles']) $(id).disabled = on;
  if (!on) refreshUi();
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
    if (doc.saved.length && ['format', 'jpegQuality', 'pdfMulti'].includes(key)) doc.dirty = true;
    refreshUi();
  });
}
function refreshUi() {
  applyTheme();
  $('folderPath').textContent = S.folder;
  $('qualityRow').style.display = S.format === 'png' ? 'none' : '';
  $('multiRow').style.display = S.format === 'pdf' ? '' : 'none';
  $('qualityVal').textContent = S.jpegQuality;
  $('btnSave').disabled = busy || !pages.length || (doc.saved.length > 0 && !doc.dirty);
  $('btnClear').disabled = busy || !pages.length;
  const page = typeof viewing === 'number' && !!pages[viewing];
  $('btnDelPage').hidden = !page; $('btnRescan').hidden = !page || pages[viewing].kind === 'pdf'; $('btnClearSel').hidden = page;
  $('docInfo').hidden = !pages.length || !doc.name;
  $('docName').textContent = doc.name; $('docFolder').textContent = doc.folder || S.folder;
  $('pageCount').textContent = pageTotal();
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
    info = p.kind === 'pdf' ? `${T('Strona {0}', viewing + 1)} · ${p.name} · ${p.page + 1}/${p.pageCount}` : T('Strona {0} z {1} · {2}×{3} px · {4} DPI', viewing + 1, pages.length, p.w, p.h, p.dpi);
  }
  empty.hidden = !!src; frame.hidden = !src;
  if (src) {
    img.src = src;
    const rot = typeof viewing === 'number' ? (pages[viewing].rotation || 0) : 0;
    img.style.transform = rot ? `rotate(${rot}deg)${rot % 180 ? ' scale(.8)' : ''}` : ''; frame.classList.toggle('bok', rot % 180 !== 0);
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
    if (!p.dataUrl) { thumb = document.createElement('div'); thumb.className = 'pdfIcon'; thumb.textContent = 'PDF'; }
    else { thumb = document.createElement('img'); thumb.src = p.dataUrl; if (p.rotation) thumb.style.transform = `rotate(${p.rotation}deg)${p.rotation % 180 ? ' scale(.74)' : ''}`; }
    const m = document.createElement('div'); m.className = 'meta';
    m.innerHTML = p.kind === 'pdf'
      ? `<b>${Number.isInteger(p.page) ? T('Strona {0}', i + 1) : ''}</b><span></span>` : `<b>${T('Strona {0}', i + 1)}</b>${p.dpi} DPI`;
    if (p.kind === 'pdf') { const all = !Number.isInteger(p.page), s = m.querySelector('span'); if (all) m.querySelector('b').textContent = p.name; s.textContent = all ? T('{0} str.', p.pageCount) : `${p.name} · ${p.page + 1}/${p.pageCount}`; s.title = p.name; s.className = 'fn'; }
    const ord = document.createElement('div'); ord.className = 'ord';
    const up = document.createElement('button'); up.textContent = '▲'; up.title = T('Przesuń wyżej');
    const dn = document.createElement('button'); dn.textContent = '▼'; dn.title = T('Przesuń niżej');
    up.onclick = (e) => { e.stopPropagation(); movePage(i, -1); };
    dn.onclick = (e) => { e.stopPropagation(); movePage(i, 1); };
    ord.append(up, dn);
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = T('Usuń z listy');
    x.onclick = (e) => { e.stopPropagation(); removePage(i); };
    d.onclick = () => { if (!p.dataUrl) return; viewing = i; showView(); };
    d.append(thumb, m, ord, x); box.appendChild(d);
  });
  refreshUi();
}
function removePage(i) {
  if (busy || !pages[i]) return;
  pages.splice(i, 1); doc.dirty = true;
  if (typeof viewing === 'number') {
    if (viewing > i) viewing--;
    if (viewing >= pages.length || !pages[viewing] || !pages[viewing].dataUrl) viewing = lastScanned();
  }
  if (!pages.length) doc = freshDoc();
  showView(); status(T('Usunięto stronę {0}.', i + 1), 'ok');
}
function lastScanned() { for (let i = pages.length - 1; i >= 0; i--) if (pages[i].dataUrl) return i; return 'preview'; }
function movePage(i, dir) {
  const j = i + dir; if (j < 0 || j >= pages.length) return;
  [pages[i], pages[j]] = [pages[j], pages[i]];
  doc.dirty = true;
  if (viewing === i) viewing = j; else if (viewing === j) viewing = i;
  showView();
}
// PDF z komputera rozkładamy na strony, żeby było widać, co trafi do dokumentu, i dało się usunąć zbędne
const PDF_MAX = 100; let pdfLib = null;
function splitPdf(f) {
  const { data, ...one } = f; if (f.pageCount > PDF_MAX) return [one];
  const list = Array.from({ length: f.pageCount }, (_, i) => ({ ...one, page: i, rotation: 0 }));
  drawPdf(data, list).catch(() => {}); // bez podglądu strona i tak się zapisze
  return list;
}
async function drawPdf(data, list) {
  if (!pdfLib) { pdfLib = await import('./pdfjs/pdf.min.mjs'); pdfLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', location.href).href; }
  const pdf = await pdfLib.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise;
  try {
    for (const p of list) {
      if (!pages.includes(p)) continue;
      const pg = await pdf.getPage(p.page + 1), v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 1100 / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; p.dataUrl = c.toDataURL('image/jpeg', 0.85); pg.cleanup();
      if (!busy) renderPages();
    }
  } finally { pdf.destroy(); }
}
const pageTotal = () => pages.reduce((n, p) => n + (p.kind === 'pdf' && !Number.isInteger(p.page) ? p.pageCount : 1), 0);
async function addFiles() {
  waiting++; const list = await window.api.pickFiles().finally(() => { waiting--; });
  if (!list.length) return;
  const errs = list.filter(f => f.kind === 'error');
  for (const f of list) if (f.kind !== 'error') { pages.push(...(f.kind === 'pdf' ? splitPdf(f) : [f])); doc.dirty = true; doc.ask = true; }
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
// replace: numer strony, którą nowy skan ma podmienić; bez niego skan jest kolejną stroną
async function doScan(replace) {
  if (busy) return;
  if (!$('scanner').value) return status(T('Najpierw wybierz skaner.'), 'err');
  const old = typeof replace === 'number' ? pages[replace] : null;
  const area = old ? (old.region || null) : region;
  const back = viewing;
  setBusy(true, T('Skanowanie…')); $('frame').hidden = false; $('empty').hidden = true;
  status(T('Skanuję…'));
  const r = await window.api.scan(scanOpts({ region: area }));
  const good = r.ok && await normalizeScan(r);
  setBusy(false);
  if (!good) { viewing = back; showView(); return status(r.ok ? T('Skaner nie zwrócił obrazu.') : r.error, 'err'); }
  const page = { dataUrl: r.dataUrl, dpi: S.dpi, mode: S.mode, rotation: 0, w: r.width, h: r.height, region: area };
  const at = old ? pages.indexOf(old) : -1;
  // przy zapisie od razu każdy skan to osobny dokument, dopóki użytkownik nie zacznie poprzedniego poprawiać
  if (!old && S.autoSave && doc.saved.length && !doc.dirty) { pages = []; doc = freshDoc(); }
  const joined = !old && doc.saved.length > 0;
  if (at >= 0) { pages[at] = page; viewing = at; } else { pages.push(page); viewing = pages.length - 1; }
  doc.dirty = true; showView();
  status(old ? T('Strona {0} zeskanowana od nowa.', viewing + 1) : T('Zeskanowano stronę {0}. Zeskanuj kolejną lub zapisz.', pages.length), 'ok');
  if (S.autoSave) await saveDoc(); else if (S.askAfterScan) openDlg(viewing, joined);
}
async function saveDoc() {
  if (!pages.length) return false;
  status(T('Zapisuję…'));
  waiting++; const r = await window.api.savePages(pages.map(p => p.kind === 'pdf' ? { ...p, dataUrl: undefined } : p), { name: doc.name, folder: doc.folder, saved: doc.saved }).finally(() => { waiting--; });
  if (!r.ok) { status(r.error, 'err'); return r.error; }
  doc = { name: r.name, folder: r.folder, saved: r.saved, dirty: false }; S.recentFolders = r.recentFolders;
  showView();
  status(T('Zapisano w folderze {0}: {1}', r.folder, r.files.map(f => f.split(/[\\/]/).pop()).join(', ')) + ' · ' + T('Dokument zostaje w programie, możesz go dalej zmieniać.'), 'ok');
  return true;
}
// „Zapisz”: pierwszy raz i po dodaniu plików z komputera pyta o nazwę i folder, potem zapisuje poprawki do tego samego pliku
function doSave() { if (S.askAfterScan && (!doc.name || !doc.saved.length || doc.ask)) openDlg(null); else saveDoc(); }
function newDoc() { pages = []; doc = freshDoc(); viewing = 'preview'; showView(); status(''); }
function clearDoc() { if (doc.dirty) { $('ask').hidden = false; $('askNo').focus(); } else newDoc(); }

// ---------- okienko: nazwa, folder i co dalej ze stroną ----------
let dlgPage = null;
function fillFolders(sel) {
  const list = [...new Set([sel, S.folder, ...(S.recentFolders || [])].filter(Boolean))];
  $('dlgFolder').replaceChildren(...list.map(f => { const o = document.createElement('option'); o.value = f; o.textContent = f; return o; }));
  $('dlgFolder').value = sel;
}
async function openDlg(page, joined = false) {
  dlgPage = page; const scan = page !== null, shown = scan ? page : pages.findIndex(p => p.dataUrl);
  $('dlgTitle').textContent = scan ? T('Zeskanowano') + ' · ' + T('Strona {0}', page + 1) : T('Nazwa i folder dokumentu');
  $('dlgPage').hidden = !scan; $('dlgNew').hidden = !joined;
  const im = $('dlgImg'), p = pages[shown]; im.parentElement.hidden = !p;
  if (p) { im.src = p.dataUrl; im.style.transform = p.rotation ? `rotate(${p.rotation}deg)` : ''; im.className = p.rotation ? '' : 'up'; }
  $('dlgErr').textContent = ''; $('dlgCount').hidden = scan; $('dlgCount').textContent = T('Stron w dokumencie: {0}', pageTotal());
  const name = doc.name || await window.api.defaultName();
  $('dlgName').value = name; fillFolders(doc.folder || S.folder);
  $('dlg').hidden = false; $('dlgName').focus(); $('dlgName').select();
}
function keepDlg() { // nazwa i folder wpisane w okienku zostają przy dokumencie, także bez zapisu
  const n = $('dlgName').value.trim(), f = $('dlgFolder').value;
  // po dodaniu plików nowa nazwa albo folder to nowy plik; wcześniej zapisany skan zostaje na miejscu
  if (n !== doc.name || f !== (doc.folder || S.folder)) { doc.dirty = true; if (doc.ask) doc.saved = []; }
  doc.name = n; doc.folder = f;
}
function closeDlg() { if ($('dlg').hidden) return; keepDlg(); $('dlg').hidden = true; refreshUi(); }
(function setupDlg() {
  const act = (id, fn) => { $(id).onclick = () => { const i = dlgPage; closeDlg(); fn(i); }; };
  $('dlgX').onclick = $('dlgClose').onclick = closeDlg;
  act('dlgNext', () => doScan()); act('dlgAgain', (i) => doScan(i)); act('dlgDel', (i) => removePage(i));
  $('dlgNew').onclick = async () => { // poprzedni dokument jest już zapisany, w programie zostaje tylko nowa strona
    const p = pages[dlgPage]; pages = [p]; doc = freshDoc(); doc.dirty = true; viewing = 0; showView(); await openDlg(0);
  };
  $('dlgPick').onclick = async () => { const f = await window.api.pickFolder($('dlgFolder').value); if (f) fillFolders(f); };
  $('dlgBox').onsubmit = async (e) => {
    e.preventDefault(); keepDlg(); $('dlgSave').disabled = true;
    const r = await saveDoc(); $('dlgSave').disabled = false;
    if (r === true) $('dlg').hidden = true; else $('dlgErr').textContent = r || '';
  };
  let from = null;
  for (const id of ['dlg', 'ask']) {
    $(id).addEventListener('mousedown', (e) => { from = e.target; });
    $(id).addEventListener('click', (e) => { if (e.target === $(id) && from === $(id)) { if (id === 'dlg') closeDlg(); else $('ask').hidden = true; } });
  }
  $('askNo').onclick = () => { $('ask').hidden = true; };
  $('askYes').onclick = () => { $('ask').hidden = true; newDoc(); };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('ask').hidden) $('ask').hidden = true; else closeDlg(); }
    else if (e.key === 'Delete' && $('dlg').hidden && $('ask').hidden && typeof viewing === 'number' && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !document.getElementById('paker-set')) removePage(viewing);
  });
})();

function rotate(dir) {
  if (typeof viewing !== 'number') return status(T('Obracanie działa na zeskanowanych stronach.'));
  const p = pages[viewing]; p.rotation = (((p.rotation || 0) + dir * 90) % 360 + 360) % 360; doc.dirty = true; showView();
}

// ---------- aktualizacja otwartego programu (wznowienie.js w procesie głównym) ----------
// Zapamiętuje strony, ich kolejność i obroty, nazwę dokumentu i podgląd. false = teraz nie można zamknąć (skan, zapis, wybór plików).
window.pakerZapiszPrace = async () => {
  if (busy || waiting) return false;
  closeDlg(); // nazwa i folder wpisane w okienku zostają przy dokumencie
  const list = pages, seen = () => JSON.stringify([pages.map(({ dataUrl, ...p }) => p), doc, viewing]), was = seen();
  await window.api.workBegin();
  for (let i = 0; i < list.length; i++) if (list[i].dataUrl) await window.api.workPut(i, list[i].dataUrl);
  if (previewImg) await window.api.workPut(-1, previewImg.dataUrl);
  if (busy || waiting || pages !== list || seen() !== was) return false; // w międzyczasie coś się zmieniło
  return window.api.workEnd({ pages: list.map(({ dataUrl, ...p }) => p), doc, viewing, region });
};
async function resumeWork() {
  const w = await window.api.workGet(); if (!w) return;
  const back = []; for (let i = 0; i < w.pages.length; i++) back.push({ ...w.pages[i], dataUrl: (await window.api.workImage(i)) || undefined });
  const prev = await window.api.workImage(-1); if (prev) previewImg = { dataUrl: prev };
  pages = back; doc = { ...freshDoc(), ...w.doc }; region = w.region || null;
  viewing = typeof w.viewing === 'number' && pages[w.viewing] && pages[w.viewing].dataUrl ? w.viewing : 'preview';
  showView();
  // strony PDF, których podgląd nie zdążył się narysować przed zamknięciem
  const later = new Map(); pages.forEach((p, i) => { if (p.kind === 'pdf' && Number.isInteger(p.page) && !p.dataUrl) later.set(p.path, [...(later.get(p.path) || []), i]); });
  for (const at of later.values()) { const data = await window.api.workPdf(at[0]); if (data) drawPdf(data, at.map(i => pages[i])).catch(() => {}); }
  await window.api.workDone();
}

// ---------- instrukcja „Jak to działa” (wspólna: pakersoft.com/pomoc) ----------
$('howTo').onclick = () => {
  const title = T('Jak to działa');
  if (!navigator.onLine) return status(T('Do obejrzenia instrukcji potrzebny jest internet.'), 'err');
  const dark = S.theme === 'dark' || (S.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  const g = pages.length ? 1 : 0, d = document.createElement('div'); d.className = 'dlg guide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dlgBox"><div class="dlgHead"><b>${title}</b><button type="button" class="dlgX" title="${T('Zamknij')}">×</button></div><iframe title="${title}" src="https://pakersoft.com/pomoc/?app=scan&amp;embed=1&amp;g=${g}&amp;lang=${S.lang || 'pl'}&amp;theme=${dark ? 'dark' : 'light'}"></iframe></div>`;
  const key = (e) => { if (e.key === 'Escape') close(); }, close = () => { d.remove(); document.removeEventListener('keydown', key); $('howTo').focus(); };
  document.addEventListener('keydown', key); d.onclick = (e) => { if (e.target === d || e.target.closest('.dlgX')) close(); };
  document.body.appendChild(d); d.querySelector('.dlgX').focus();
};

window.addEventListener('DOMContentLoaded', async () => {
  S = await window.api.getSettings();
  translateDom();
  bindSetting('source', 'source'); bindSetting('mode', 'mode'); bindSetting('dpi', 'dpi');
  bindSetting('format', 'format'); bindSetting('quality', 'jpegQuality');
  bindSetting('namePattern', 'namePattern'); bindSetting('autoSave', 'autoSave', 'check'); bindSetting('askAfterScan', 'askAfterScan', 'check');
  bindSetting('pdfMulti', 'pdfMulti', 'check'); bindSetting('openAfterSave', 'openAfterSave', 'check');
  bindSetting('theme', 'theme');
  const ls = $('language'); ls.innerHTML = '<option value="auto">Auto</option>' + ['pl', ...I18N.CODES].map(c => `<option value="${c}">${I18N.NAMES[c]}</option>`).join('');
  ls.value = S.language || 'auto';
  $('language').addEventListener('change', async () => { S = await window.api.setSettings({ language: $('language').value }); translateDom(); showView(); loadScanners(); });
  $('quality').addEventListener('input', () => $('qualityVal').textContent = $('quality').value);
  $('scanner').addEventListener('change', async () => { S = await window.api.setSettings({ lastScanner: $('scanner').value }); });
  $('btnRefresh').onclick = () => loadScanners();
  $('btnChooseFolder').onclick = async () => { const f = await window.api.chooseFolder(); if (f) { S.folder = f; refreshUi(); status(T('Folder zapisu zmieniony i zapamiętany: {0}', f), 'ok'); } };
  $('btnOpenFolder').onclick = $('btnOpenFolder2').onclick = () => window.api.openFolder();
  $('btnPreview').onclick = doPreview; $('btnScan').onclick = () => doScan();
  $('btnRescan').onclick = () => { if (typeof viewing === 'number') doScan(viewing); }; $('btnDelPage').onclick = () => { if (typeof viewing === 'number') removePage(viewing); };
  $('docInfo').onclick = () => openDlg(null);
  $('btnAddFiles').onclick = addFiles; $('btnSave').onclick = () => doSave(); $('btnClear').onclick = clearDoc;
  $('btnRotL').onclick = () => rotate(-1); $('btnRotR').onclick = () => rotate(1);
  $('btnClearSel').onclick = () => { region = null; drawSelection(); status(T('Skanowanie obejmie cały obszar.')); };
  refreshUi(); showView();
  await resumeWork().catch(() => {});
  if (S.mock) status(T('Tryb symulacji – bez prawdziwego skanera.'));
  await loadScanners();
});
