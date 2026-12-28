// Obsługa skanerów: Windows (WIA przez PowerShell), Linux (SANE / scanimage), tryb symulacji.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MOCK = process.env.SCAN_MOCK === '1';
let T = (s) => s;
function setTranslator(fn) { T = fn; }

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 256 * 1024 * 1024, windowsHide: true, timeout: 5 * 60 * 1000, ...opts },
      (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message || '').toString().trim() || T('Błąd skanera')));
        resolve(stdout.toString());
      });
  });
}

// Windows 7 ma PowerShell 2.0, bez ConvertTo-Json: lista wraca jako wiersze „id|nazwa” w base64.
const OLD = parseInt(process.versions.electron, 10) === 22;
const oldList = (t) => t.split(/\s+/).filter((l) => l.includes('|')).map((l) => { const [id, name] = l.split('|').map((x) => Buffer.from(x, 'base64').toString('utf8')); return { id, name: name || id }; });

const PS = (script) => run('powershell.exe',
  ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script]);

// ---------- Lista skanerów ----------
async function listScanners() {
  if (MOCK) return [
    { id: 'mock-1', name: 'Skaner testowy (symulacja)' },
    { id: 'mock-2', name: 'Skaner testowy z podajnikiem (symulacja)' }
  ];
  if (process.platform === 'win32' && OLD) {
    const t = await PS(`
$ErrorActionPreference='Stop'
function B64($s) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$s)) }
$dm = New-Object -ComObject WIA.DeviceManager
foreach ($d in $dm.DeviceInfos) { if ($d.Type -eq 1) { (B64 $d.DeviceID) + '|' + (B64 $d.Properties.Item('Name').Value) } }`);
    return oldList(t);
  }
  if (process.platform === 'win32') {
    const out = await PS(`
$ErrorActionPreference='Stop'
$dm = New-Object -ComObject WIA.DeviceManager
$list = @()
foreach ($d in $dm.DeviceInfos) {
  if ($d.Type -eq 1) {
    $list += [pscustomobject]@{ id = $d.DeviceID; name = [string]$d.Properties.Item('Name').Value }
  }
}
ConvertTo-Json -InputObject @($list) -Compress`);
    const t = out.trim();
    return t ? JSON.parse(t) : [];
  }
  if (process.platform === 'linux') {
    let out;
    try { out = await run('scanimage', ['-f', '%d|%v %m%n']); }
    catch (e) { throw new Error(T('Nie znaleziono SANE (polecenie scanimage). Zainstaluj pakiet sane-utils.')); }
    return out.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [id, name] = l.split('|');
      return { id, name: name || id };
    });
  }
  throw new Error(T('Ten system nie jest jeszcze obsługiwany.'));
}

// ---------- Skanowanie ----------
// opts: { deviceId, dpi, mode: 'color'|'gray'|'bw', source: 'flatbed'|'feeder',
//         region: {x,y,w,h} (ułamki 0..1) | null }
// Zwraca ścieżkę do pliku PNG.
async function scan(opts) {
  const out = path.join(os.tmpdir(), `paker-scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`);
  if (MOCK) return mockScan(opts, out);

  if (process.platform === 'win32') {
    const intent = { color: 1, gray: 2, bw: 4 }[opts.mode] || 1;
    const r = opts.region || { x: 0, y: 0, w: 1, h: 1 };
    const feeder = opts.source === 'feeder' ? 1 : 0;
    const esc = (s) => String(s).replace(/'/g, "''");
    const script = `
$ErrorActionPreference='Stop'
$dm = New-Object -ComObject WIA.DeviceManager
$info = $null
foreach ($d in $dm.DeviceInfos) { if ($d.DeviceID -eq '${esc(opts.deviceId)}') { $info = $d } }
if ($info -eq $null) { throw '${esc(T('Nie znaleziono skanera. Sprawdź, czy jest włączony i podłączony.'))}' }
$dev = $info.Connect()
function SetProp($props, $id, $val) {
  foreach ($p in $props) { if ($p.PropertyID -eq $id) { try { $p.Value = $val } catch {} ; return } }
}
function GetProp($props, $id, $def) {
  foreach ($p in $props) { if ($p.PropertyID -eq $id) { try { return [int]$p.Value } catch {} } }
  return $def
}
if (${feeder} -eq 1) { SetProp $dev.Properties 3088 1 } else { SetProp $dev.Properties 3088 2 }
$item = $dev.Items.Item(1)
$dpi = ${Number(opts.dpi) || 150}
$bedW = GetProp $dev.Properties 3074 8268   # szerokość pola skanowania w tysięcznych cala
$bedH = GetProp $dev.Properties 3075 11693
$pw = [int][math]::Floor($bedW * $dpi / 1000)
$ph = [int][math]::Floor($bedH * $dpi / 1000)
SetProp $item.Properties 6146 ${intent}
SetProp $item.Properties 6147 $dpi
SetProp $item.Properties 6148 $dpi
$sx = [int][math]::Floor($pw * ${r.x.toFixed(6)})
$sy = [int][math]::Floor($ph * ${r.y.toFixed(6)})
$ex = [int][math]::Max(8, [math]::Floor($pw * ${r.w.toFixed(6)}))
$ey = [int][math]::Max(8, [math]::Floor($ph * ${r.h.toFixed(6)}))
SetProp $item.Properties 6149 $sx
SetProp $item.Properties 6150 $sy
SetProp $item.Properties 6151 $ex
SetProp $item.Properties 6152 $ey
$png = '{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}'
$img = $item.Transfer($png)
# Wiele skanerów ignoruje żądany format i oddaje BMP – wtedy konwersja do PNG
if ($img.FormatID -ne $png) {
  try {
    $ip = New-Object -ComObject WIA.ImageProcess
    $ip.Filters.Add($ip.FilterInfos.Item('Convert').FilterID)
    $ip.Filters.Item(1).Properties.Item('FormatID').Value = $png
    $img = $ip.Apply($img)
  } catch {}
}
$img.SaveFile('${esc(out)}')
Write-Output 'OK'`;
    await PS(script);
    if (!fs.existsSync(out)) throw new Error(T('Skaner nie zwrócił obrazu.'));
    return out;
  }

  if (process.platform === 'linux') {
    const mode = { color: 'Color', gray: 'Gray', bw: 'Lineart' }[opts.mode] || 'Color';
    const args = ['-d', opts.deviceId, '--resolution', String(opts.dpi), '--mode', mode, '--format=png'];
    const buf = await new Promise((resolve, reject) => {
      const p = require('child_process').spawn('scanimage', args);
      const chunks = []; let err = '';
      p.stdout.on('data', c => chunks.push(c));
      p.stderr.on('data', c => err += c);
      p.on('close', code => code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(err.trim() || T('Błąd skanowania'))));
    });
    fs.writeFileSync(out, buf);
    return out;
  }
  throw new Error(T('Ten system nie jest jeszcze obsługiwany.'));
}

// ---------- Symulacja (do testów bez skanera) ----------
function mockScan(opts, out) {
  const { nativeImage } = require('electron');
  const dpi = Number(opts.dpi) || 100;
  const W = Math.floor(8.268 * dpi), H = Math.floor(11.693 * dpi);
  const r = opts.region || { x: 0, y: 0, w: 1, h: 1 };
  const x0 = Math.floor(W * r.x), y0 = Math.floor(H * r.y);
  const w = Math.max(8, Math.floor(W * r.w)), h = Math.max(8, Math.floor(H * r.h));
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = x + x0, gy = y + y0;
      let c = [250, 250, 245];
      const mx = W * 0.1, line = Math.max(2, Math.round(dpi / 40));
      if (gx > mx && gx < W - mx && gy > H * 0.08 && gy < H * 0.92) {
        const row = Math.floor((gy - H * 0.08) / (dpi * 0.22));
        const inRow = (gy - H * 0.08) % (dpi * 0.22) < line * 2;
        const lenFrac = 0.55 + 0.4 * Math.abs(Math.sin(row * 1.7));
        if (inRow && gx < mx + (W - 2 * mx) * (row === 0 ? 0.5 : lenFrac)) c = row === 0 ? [30, 60, 140] : [70, 70, 70];
      }
      if (opts.mode === 'gray' || opts.mode === 'bw') { const g = Math.round((c[0] + c[1] + c[2]) / 3); c = [g, g, g]; }
      if (opts.mode === 'bw') { const v = c[0] > 150 ? 255 : 0; c = [v, v, v]; }
      const i = (y * w + x) * 4;
      buf[i] = c[2]; buf[i + 1] = c[1]; buf[i + 2] = c[0]; buf[i + 3] = 255; // BGRA
    }
  }
  const img = nativeImage.createFromBitmap(buf, { width: w, height: h });
  return new Promise(res => setTimeout(() => { fs.writeFileSync(out, img.toPNG()); res(out); }, 900));
}

module.exports = { listScanners, scan, MOCK, setTranslator };
