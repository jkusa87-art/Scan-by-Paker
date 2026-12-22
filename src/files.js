// Zapis plików dokumentu: nazwy, nadpisywanie własnych plików po poprawkach i sprzątanie poprzedniej wersji.
// Program nadpisuje tylko pliki, które sam zapisał i których nikt od tego czasu nie zmienił.
const fs = require('fs');
const path = require('path');

const clean = (name, spare = 'Skan') => {
  let n = String(name || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120).replace(/[. ]+$/, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = '_' + n;
  return n || spare;
};
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const mark = (file) => { const s = fs.statSync(file); return { file, size: s.size, mtime: s.mtimeMs }; };
const untouched = (m) => { try { const s = fs.statSync(m.file); return s.size === m.size && s.mtimeMs === m.mtime; } catch { return false; } };

function freePath(dir, base, ext, taken) {
  let p = path.join(dir, base + ext), i = 2;
  while (fs.existsSync(p) || taken.some(t => same(t, p))) p = path.join(dir, `${base} (${i++})${ext}`);
  return p;
}

/**
 * items: [{ suffix, ext, bytes }], own: znaczniki z poprzedniego zapisu tego dokumentu, keep: pliki użytkownika, których nie wolno ruszyć.
 * Zwraca znaczniki nowych plików; pliki poprzedniej wersji, które przestały być potrzebne, idą do kosza (trash).
 */
async function writeDocument({ dir, base, items, own = [], keep = [], trash }) {
  fs.mkdirSync(dir, { recursive: true });
  const mine = own.filter(m => !keep.some(k => same(k, m.file)) && untouched(m));
  const out = [];
  for (const it of items) {
    const want = path.join(dir, base + it.suffix + it.ext);
    // „Faktura (2).pdf” zapisana wcześniej pod wolną nazwą też jest nasza i zostaje pod tą nazwą
    const prev = mine.find(m => same(m.file, want)) || mine.find(m => same(path.dirname(m.file), dir) && path.extname(m.file) === it.ext
      && path.basename(m.file, it.ext).replace(/ \(\d+\)$/, '') === base + it.suffix && !out.some(o => same(o.file, m.file)));
    let file = prev ? prev.file : freePath(dir, base + it.suffix, it.ext, out.map(o => o.file));
    try { fs.writeFileSync(file, it.bytes); }
    catch (e) {
      if (!prev || !['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw e;
      file = freePath(dir, base + it.suffix, it.ext, out.map(o => o.file)); // otwarty w innym programie – zapisz obok
      fs.writeFileSync(file, it.bytes);
    }
    out.push(mark(file));
  }
  for (const m of mine) if (!out.some(o => same(o.file, m.file)) && untouched(m)) { try { await trash(m.file); } catch { /* zostaje */ } }
  return out;
}
module.exports = { clean, writeDocument };
