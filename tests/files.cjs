// Zapis dokumentu: nazwy, poprawki do tego samego pliku, cudze pliki nietknięte.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { clean, writeDocument } = require('../src/files');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-')), gone = [];
  const trash = async (f) => { gone.push(path.basename(f)); fs.unlinkSync(f); };
  const ls = () => fs.readdirSync(dir).sort(), txt = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const pdf = (s) => [{ suffix: '', ext: '.pdf', bytes: s }];
  assert.equal(clean('Umowa: najem/2026?'), 'Umowa_ najem_2026_'); assert.equal(clean('  . '), 'Skan'); assert.equal(clean('CON'), '_CON'); assert.equal(clean('Faktura 1.'), 'Faktura 1');
  fs.writeFileSync(path.join(dir, 'Faktura.pdf'), 'cudzy');
  let own = await writeDocument({ dir, base: 'Faktura', items: pdf('v1'), trash });
  assert.deepEqual(ls(), ['Faktura (2).pdf', 'Faktura.pdf']); assert.equal(txt('Faktura.pdf'), 'cudzy');
  own = await writeDocument({ dir, base: 'Faktura', items: pdf('v2'), own, trash });
  assert.deepEqual(ls(), ['Faktura (2).pdf', 'Faktura.pdf']); assert.equal(txt('Faktura (2).pdf'), 'v2');
  own = await writeDocument({ dir, base: 'Rachunek', items: pdf('v3'), own, trash });
  assert.deepEqual(ls(), ['Faktura.pdf', 'Rachunek.pdf']); assert.deepEqual(gone, ['Faktura (2).pdf']);
  fs.writeFileSync(path.join(dir, 'Rachunek.pdf'), 'zmieniony gdzie indziej');
  own = await writeDocument({ dir, base: 'Rachunek', items: pdf('v4'), own, trash });
  assert.equal(txt('Rachunek.pdf'), 'zmieniony gdzie indziej'); assert.equal(txt('Rachunek (2).pdf'), 'v4');
  const kept = own[0].file; // własny plik dodany z powrotem na listę jest wejściem – nie wolno go nadpisać
  own = await writeDocument({ dir, base: 'Rachunek', items: pdf('v5'), own, keep: [kept], trash });
  assert.equal(txt('Rachunek (2).pdf'), 'v4'); assert.equal(txt('Rachunek (3).pdf'), 'v5');
  const img = (n) => Array.from({ length: n }, (_, i) => ({ suffix: n > 1 ? `_${i + 1}` : '', ext: '.jpg', bytes: 'p' + i }));
  own = await writeDocument({ dir, base: 'Zdj', items: img(3), trash }); own = await writeDocument({ dir, base: 'Zdj', items: img(2), own, trash });
  assert.deepEqual(ls().filter(f => f.startsWith('Zdj')), ['Zdj_1.jpg', 'Zdj_2.jpg']);
  fs.rmSync(dir, { recursive: true }); console.log('Zapis dokumentu: OK');
})().catch((e) => { console.error(e); process.exit(1); });
