const { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } = require('electron');
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const fs = require('fs');
const path = require('path');
const { PDFDocument, degrees } = require('pdf-lib');
const scanner = require('./scanner');
const files = require('./files');
const I18N = require('./i18n');
const saveDir = require('./paker-folder')('Prosty Skaner Dokumentów', 'Simple Document Scanner'); // Pulpit/Paker/<nazwa>

const curLang = () => I18N.resolve(settings && settings.language, app.getLocale());
const getT = () => { const T = I18N.make(curLang()); scanner.setTranslator(T); return T; };
const defaults = () => ({
  language: 'auto',      // auto | pl | en
  folder: saveDir.standard(),
  lastScanner: '',
  dpi: 200,
  mode: 'color',
  source: 'flatbed',
  format: 'pdf',          // pdf | jpg | png
  jpegQuality: 85,
  namePattern: I18N.resolve('auto', app.getLocale()) === 'pl' ? 'Skan_{data}_{godzina}' : 'Scan_{date}_{time}',
  askAfterScan: true,     // po zeskanowaniu zapytaj o nazwę i folder
  recentFolders: [],
  autoSave: false,        // zapisz od razu po skanowaniu
  pdfMulti: true,         // wiele stron w jednym PDF
  openAfterSave: false,
  theme: 'auto'           // auto | light | dark
});

let settingsFile;
let settings;
function loadSettings() {
  settingsFile = path.join(app.getPath('userData'), 'settings.json');
  settings = defaults();
  try { Object.assign(settings, JSON.parse(fs.readFileSync(settingsFile, 'utf8'))); } catch {}
  // dawny domyślny folder (Dokumenty/Skany) zmienia się na Pulpit/Paker/…; zapisane skany zostają na miejscu
  if (['Skany', 'Scans'].some((n) => settings.folder === path.join(app.getPath('documents'), n))) settings.folder = saveDir.standard();
}
function saveSettings() {
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
}

function pad(n) { return String(n).padStart(2, '0'); }
function buildName() {
  const d = new Date();
  const data = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const godzina = `${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
  let n = (settings.namePattern || 'Skan_{data}_{godzina}')
    .replace(/\{(data|date)\}/g, data).replace(/\{(godzina|time)\}/g, godzina);
  return files.clean(n);
}
let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 760, minWidth: 900, minHeight: 600,
    title: I18N.appName(curLang()), icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#f6f7fa', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.removeMenu();
  // dolny pasek i „Prześlij uwagi”: tylko nasza strona i tylko w przeglądarce systemowej
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/(pakersoft\.com|github\.com\/jkusa87-art)\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.maximize();
  win.loadFile(path.join(__dirname, 'index.html'));
}

// ---------- aktualizacja otwartego programu (wznowienie.js) ----------
// Niezapisane strony czekają w plikach na dysku. Kopia znika dopiero, gdy okno ją odtworzy (renderer.js: pakerZapiszPrace, resumeWork).
const workDir = () => path.join(app.getPath('userData'), 'wznow'), nextDir = () => workDir() + '.nowe';
const drop = (d) => fs.rmSync(d, { recursive: true, force: true });
function keptWork() {
  try { const w = JSON.parse(fs.readFileSync(path.join(workDir(), 'praca.json'), 'utf8')); return w.doc.dirty || Date.now() - w.at < 86400000 ? w : null; } catch { return null; }
}
async function saveWork() {
  if (!win || win.isDestroyed()) return true;
  const until = Date.now() + 18000;
  const ok = await win.webContents.executeJavaScript('window.pakerZapiszPrace ? window.pakerZapiszPrace() : false').catch(() => false);
  if (ok !== true || Date.now() > until) { drop(nextDir()); drop(workDir()); return false; }
  win.webContents.session.flushStorageData();
  await new Promise((r) => setTimeout(r, 1000)); // Chromium zapisuje localStorage na dysk w osobnym procesie
  return true;
}
ipcMain.handle('work:begin', () => { drop(nextDir()); fs.mkdirSync(nextDir(), { recursive: true }); });
ipcMain.handle('work:put', (_e, n, dataUrl) => fs.promises.writeFile(path.join(nextDir(), Number(n) + '.txt'), String(dataUrl)));
ipcMain.handle('work:end', (_e, w) => { fs.writeFileSync(path.join(nextDir(), 'praca.json'), JSON.stringify({ ...w, at: Date.now() })); drop(workDir()); fs.renameSync(nextDir(), workDir()); return true; });
ipcMain.handle('work:get', () => keptWork());
ipcMain.handle('work:image', (_e, n) => fs.promises.readFile(path.join(workDir(), Number(n) + '.txt'), 'utf8').catch(() => null));
ipcMain.handle('work:pdf', (_e, n) => { const p = ((keptWork() || {}).pages || [])[Number(n)]; return p && p.kind === 'pdf' ? fs.promises.readFile(p.path).catch(() => null) : null; });
ipcMain.handle('work:done', () => drop(workDir()));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    loadSettings();
    createWindow();
    require('./wznowienie.js')(app, saveWork);
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}

// ---------- IPC ----------
ipcMain.handle('settings:get', () => ({ ...settings, mock: scanner.MOCK, lang: curLang() }));
ipcMain.handle('settings:set', (_e, patch) => {
  Object.assign(settings, patch); saveSettings();
  if (win) win.setTitle(I18N.appName(curLang()));
  return { ...settings, lang: curLang() };
});

ipcMain.handle('folder:choose', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: getT()('Wybierz stały folder na zeskanowane dokumenty'),
    defaultPath: settings.folder, properties: ['openDirectory', 'createDirectory']
  });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.folder = r.filePaths[0];
  saveSettings();
  return settings.folder;
});
ipcMain.handle('folder:open', async () => {
  fs.mkdirSync(settings.folder, { recursive: true });
  await shell.openPath(settings.folder);
});
// folder tylko dla jednego dokumentu – stały folder zapisu się nie zmienia
ipcMain.handle('folder:pick', async (_e, from) => {
  const r = await dialog.showOpenDialog(win, {
    title: getT()('Folder dokumentu'), defaultPath: from || settings.folder, properties: ['openDirectory', 'createDirectory']
  });
  return r.canceled ? null : r.filePaths[0] || null;
});
ipcMain.handle('name:default', () => buildName());

ipcMain.handle('scanners:list', async () => {
  getT();
  try { return { ok: true, list: await scanner.listScanners() }; }
  catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('scan:run', async (_e, opts) => {
  getT();
  try {
    const file = await scanner.scan(opts);
    const buf = fs.readFileSync(file);
    fs.unlink(file, () => {});
    const img = nativeImage.createFromBuffer(buf);
    if (!img.isEmpty()) {
      // zawsze oddajemy prawdziwy PNG
      const { width, height } = img.getSize();
      return { ok: true, dataUrl: 'data:image/png;base64,' + img.toPNG().toString('base64'), width, height, dpi: opts.dpi };
    }
    // format nieobsługiwany przez nativeImage (np. BMP/TIFF) – renderer przekonwertuje go do PNG
    return { ok: true, dataUrl: `data:${sniffMime(buf)};base64,` + buf.toString('base64'), width: 0, height: 0, dpi: opts.dpi };
  } catch (e) { return { ok: false, error: e.message }; }
});

// pages: [{ dataUrl, dpi, rotation }]
ipcMain.handle('save:pages', async (_e, pages, doc = {}) => {
  const T = getT();
  try {
    if (!pages || !pages.length) throw new Error(T('Brak stron do zapisania.'));
    const dir = doc.folder || settings.folder;
    const base = doc.name ? files.clean(doc.name) : buildName();
    const fmt = settings.format;
    const items = [];

    const toImage = (p, i) => {
      let img = nativeImage.createFromDataURL(p.dataUrl);
      if (img.isEmpty()) throw new Error(T('Nie udało się odczytać obrazu strony {0}. Zeskanuj ją ponownie.', i + 1));
      if (p.rotation) img = rotateImage(img, p.rotation);
      return img;
    };

    const hasPdfFiles = pages.some(p => p.kind === 'pdf');
    if (hasPdfFiles && fmt !== 'pdf')
      throw new Error(T('Na liście są pliki PDF – wybierz format zapisu PDF, aby je połączyć.'));
    if (fmt === 'pdf') {
      const opened = new Map(); // ten sam plik otwieramy raz
      const makePdf = async (list) => {
        const pdf = await PDFDocument.create();
        for (const p of list) {
          const idx = pages.indexOf(p);
          if (p.kind === 'pdf') {
            try {
              let src = opened.get(p.path);
              if (!src) opened.set(p.path, src = await PDFDocument.load(fs.readFileSync(p.path), { ignoreEncryption: true }));
              // strona z listy albo (przy bardzo długim pliku) cały plik
              const copied = await pdf.copyPages(src, Number.isInteger(p.page) ? [p.page] : src.getPageIndices());
              for (const pg of copied) { if (p.rotation) pg.setRotation(degrees((pg.getRotation().angle + p.rotation) % 360)); pdf.addPage(pg); }
            } catch (e) { throw new Error(T('Nie udało się odczytać pliku {0}: {1}', p.name, e.message)); }
            continue;
          }
          const img = toImage(p, idx);
          const { width, height } = img.getSize();
          const useJpeg = p.mode !== 'bw';
          const bytes = useJpeg ? img.toJPEG(settings.jpegQuality) : img.toPNG();
          const emb = useJpeg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
          const dpi = p.dpi || 150;
          const page = pdf.addPage([width * 72 / dpi, height * 72 / dpi]);
          page.drawImage(emb, { x: 0, y: 0, width: width * 72 / dpi, height: height * 72 / dpi });
        }
        pdf.setProducer('Prosty Skaner Dokumentów by Paker'); pdf.setTitle(base);
        return pdf.save();
      };
      if (settings.pdfMulti || hasPdfFiles) {
        items.push({ suffix: '', ext: '.pdf', bytes: await makePdf(pages) });
      } else {
        for (let i = 0; i < pages.length; i++)
          items.push({ suffix: pages.length > 1 ? `_${i + 1}` : '', ext: '.pdf', bytes: await makePdf([pages[i]]) });
      }
    } else {
      for (let i = 0; i < pages.length; i++) {
        const img = toImage(pages[i], i);
        items.push({ suffix: pages.length > 1 ? `_${i + 1}` : '', ext: fmt === 'jpg' ? '.jpg' : '.png', bytes: fmt === 'jpg' ? img.toJPEG(settings.jpegQuality) : img.toPNG() });
      }
    }
    // najpierw całość w pamięci, dopiero potem zapis – błąd strony nie psuje wcześniej zapisanego pliku
    const saved = await files.writeDocument({
      dir, base, items, own: doc.saved || [], keep: pages.filter(p => p.kind === 'pdf').map(p => p.path), trash: (f) => shell.trashItem(f)
    });
    settings.recentFolders = [dir, ...(settings.recentFolders || []).filter(f => f !== dir)].slice(0, 6); saveSettings();
    if (settings.openAfterSave && saved[0] && !(doc.saved || []).length) shell.showItemInFolder(saved[0].file);
    return { ok: true, files: saved.map(s => s.file), saved, name: base, folder: dir, recentFolders: settings.recentFolders };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('files:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: getT()('Wybierz pliki do połączenia'), defaultPath: settings.folder,
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: getT()('PDF i obrazy'), extensions: ['pdf', 'jpg', 'jpeg', 'png'] }]
  });
  if (r.canceled) return [];
  const out = [];
  for (const f of r.filePaths) {
    const name = path.basename(f), ext = path.extname(f).toLowerCase();
    try {
      if (ext === '.pdf') {
        const doc = await PDFDocument.load(fs.readFileSync(f), { ignoreEncryption: true });
        out.push({ kind: 'pdf', path: f, name, pageCount: doc.getPageCount(), data: fs.readFileSync(f) });
      } else {
        const buf = fs.readFileSync(f);
        const img = nativeImage.createFromBuffer(buf);
        const { width, height } = img.getSize();
        const png = img.toPNG();
        out.push({ kind: 'page', name, dataUrl: 'data:image/png;base64,' + png.toString('base64'),
          dpi: 150, mode: 'color', rotation: 0, w: width, h: height });
      }
    } catch (e) { out.push({ kind: 'error', name, error: e.message }); }
  }
  return out;
});

// Centrum zgłoszeń PakerSoft (e-mail na pakersoft@gmail.com)
ipcMain.handle('file:reveal', (_e, f) => shell.showItemInFolder(f));

function sniffMime(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg';
  if (b[0] === 0x42 && b[1] === 0x4D) return 'image/bmp';
  if ((b[0] === 0x49 && b[1] === 0x49) || (b[0] === 0x4D && b[1] === 0x4D)) return 'image/tiff';
  return 'image/png';
}

// Obrót obrazu o wielokrotność 90° (bez zależności natywnych)
function rotateImage(img, deg) {
  deg = ((deg % 360) + 360) % 360;
  if (!deg) return img;
  const { width: w, height: h } = img.getSize();
  const src = img.toBitmap();
  const swap = deg === 90 || deg === 270;
  const nw = swap ? h : w, nh = swap ? w : h;
  const dst = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let nx, ny;
    if (deg === 90) { nx = h - 1 - y; ny = x; }
    else if (deg === 180) { nx = w - 1 - x; ny = h - 1 - y; }
    else { nx = y; ny = w - 1 - x; }
    src.copy(dst, (ny * nw + nx) * 4, (y * w + x) * 4, (y * w + x) * 4 + 4);
  }
  return nativeImage.createFromBitmap(dst, { width: nw, height: nh });
}
