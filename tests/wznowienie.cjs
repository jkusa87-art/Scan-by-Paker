// Aktualizacja otwartego programu: niezapisane strony wracają po ponownym uruchomieniu, a w czasie skanowania program odmawia.
// Uruchomienie: xvfb-run -a node tests/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
const desk = path.join(__dirname, '..');
if (!process.versions.electron) {
  const electron = require(require.resolve('electron', { paths: [desk] })), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-'));
  const step = (n) => new Promise((ok) => { spawn(electron, ['--no-sandbox', __filename, n], { stdio: 'inherit', env: { ...process.env, PROBA: tmp, PAKER_WZNOWIENIE: path.join(tmp, 'prosby'), SCAN_MOCK: '1' } }).on('exit', ok); });
  (async () => { for (const n of ['strony', 'powrot', 'pdf', 'pusto']) { assert.equal(await step(n), 0, 'krok: ' + n); console.log('✓', n); } fs.rmSync(tmp, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, BrowserWindow } = require('electron'), tmp = process.env.PROBA, step = process.argv.at(-1), sleep = (n) => new Promise((r) => setTimeout(r, n));
  const asks = process.env.PAKER_WZNOWIENIE, data = path.join(tmp, 'dane'), id = path.basename(process.execPath).replace(/\.exe$/i, '');
  app.setPath('userData', data); app.setPath('desktop', path.join(tmp, 'pulpit')); process.argv.splice(1, process.argv.length, desk);
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 90000);
  const wait = async (f, what) => { for (let i = 0; i < 400; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  const js = (s) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(s);
  const ask = () => { const f = path.join(asks, id + '-' + Date.now() + '.zamknij'); fs.writeFileSync(f, ''); return f; }; // po zgodzie program sam kończy się kodem 0
  const refuses = async (what) => { const f = ask(); await wait(() => !fs.existsSync(f), what); await sleep(400); }; // skasowana prośba = odmowa, program działa dalej
  require(path.join(desk, 'src/main.js'));
  app.whenReady().then(async () => {
    await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    await wait(() => js('!!S.lang && !!document.querySelector("#scanner").value'), 'program');
    const kept = path.join(data, 'wznow');
    if (step === 'strony') {
      await js("window.api.setSettings({ dpi: 100, askAfterScan: false }).then((s) => { S = s; })");
      const one = js('doScan()'); await sleep(200); await refuses('odmowa w czasie skanowania'); await one; assert.ok(!fs.existsSync(kept)); await js('doScan()');
      await js("viewing = 1; rotate(1); openDlg(null)"); await js("$('dlgName').value = 'Umowa z klientem'"); ask();
    } else if (step === 'powrot') {
      await wait(() => js('pages.length === 2'), 'strony wróciły'); await wait(() => !fs.existsSync(kept), 'kopia posprzątana');
      assert.deepEqual(await js('[pages[0].rotation, pages[1].rotation, viewing, doc.name, doc.dirty, pages[1].dataUrl.startsWith("data:image/png;base64,"), pages[1].w]'), [0, 90, 1, 'Umowa z klientem', true, true, 826]);
      assert.equal(await js('saveDoc()'), true); const file = await js('doc.saved[0].file'); assert.ok(fs.statSync(file).size > 5000 && path.basename(file) === 'Umowa z klientem.pdf');
      const { PDFDocument } = require(require.resolve('pdf-lib', { paths: [desk] })), pdf = await PDFDocument.create(); pdf.addPage([200, 300]); pdf.addPage([200, 300]); const two = path.join(tmp, 'dwie.pdf'); fs.writeFileSync(two, await pdf.save());
      await js(`pages.push({ kind: 'pdf', path: ${JSON.stringify(two)}, name: 'dwie.pdf', page: 1, pageCount: 2, rotation: 0 }); doc.dirty = true; showView()`); ask(); // podgląd strony PDF jeszcze się nie narysował
    } else if (step === 'pdf') {
      await wait(() => js('pages.length === 3 && !!pages[2].dataUrl'), 'podgląd PDF dorysowany'); assert.equal(await js('doc.saved.length'), 1); await js('newDoc()'); ask();
    } else { await sleep(1500); assert.equal(await js('pages.length'), 0, 'zwykły start jest pusty'); assert.ok(!fs.existsSync(kept)); app.exit(0); }
  }).catch((e) => { console.error(e); app.exit(1); });
}
