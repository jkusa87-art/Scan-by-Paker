const { app, BrowserWindow, ipcMain, dialog, shell, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const scanner = require('./scanner');
const I18N = require('./i18n');

const curLang = () => I18N.resolve(settings && settings.language, app.getLocale());
const getT = () => { const T = I18N.make(curLang()); scanner.setTranslator(T); return T; };
const defaults = () => ({
  language: 'auto',      // auto | pl | en
  folder: path.join(app.getPath('documents'), I18N.resolve('auto', app.getLocale()) === 'pl' ? 'Skany' : 'Scans'),
  lastScanner: '',
  dpi: 200,
  mode: 'color',
  source: 'flatbed',
  format: 'pdf',          // pdf | jpg | png
  jpegQuality: 85,
  namePattern: I18N.resolve('auto', app.getLocale()) === 'pl' ? 'Skan_{data}_{godzina}' : 'Scan_{date}_{time}',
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
  n = n.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim() || 'Skan';
  return n;
}
function uniquePath(dir, base, ext) {
  let p = path.join(dir, base + ext), i = 2;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${i++})${ext}`);
  return p;
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 760, minWidth: 900, minHeight: 600,
    title: I18N.appName(curLang()), icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#f3f5f9', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.removeMenu();
  // dolny pasek i „Prześlij uwagi”: tylko nasza strona i tylko w przeglądarce systemowej
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/pakersoft\.com\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.maximize();
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  loadSettings();
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => app.quit());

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
ipcMain.handle('save:pages', async (_e, pages) => {
  const T = getT();
  try {
    if (!pages || !pages.length) throw new Error(T('Brak stron do zapisania.'));
    fs.mkdirSync(settings.folder, { recursive: true });
    const base = buildName();
    const fmt = settings.format;
    const saved = [];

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
      const makePdf = async (list) => {
        const pdf = await PDFDocument.create();
        for (const p of list) {
          const idx = pages.indexOf(p);
          if (p.kind === 'pdf') {
            try {
              const src = await PDFDocument.load(fs.readFileSync(p.path), { ignoreEncryption: true });
              const copied = await pdf.copyPages(src, src.getPageIndices());
              copied.forEach(pg => pdf.addPage(pg));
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
        const f = uniquePath(settings.folder, base, '.pdf');
        fs.writeFileSync(f, await makePdf(pages)); saved.push(f);
      } else {
        for (let i = 0; i < pages.length; i++) {
          const f = uniquePath(settings.folder, pages.length > 1 ? `${base}_${i + 1}` : base, '.pdf');
          fs.writeFileSync(f, await makePdf([pages[i]])); saved.push(f);
        }
      }
    } else {
      for (let i = 0; i < pages.length; i++) {
        const img = toImage(pages[i], i);
        const ext = fmt === 'jpg' ? '.jpg' : '.png';
        const f = uniquePath(settings.folder, pages.length > 1 ? `${base}_${i + 1}` : base, ext);
        fs.writeFileSync(f, fmt === 'jpg' ? img.toJPEG(settings.jpegQuality) : img.toPNG());
        saved.push(f);
      }
    }
    if (settings.openAfterSave && saved[0]) shell.showItemInFolder(saved[0]);
    return { ok: true, files: saved, folder: settings.folder };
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
        out.push({ kind: 'pdf', path: f, name, pageCount: doc.getPageCount() });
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
