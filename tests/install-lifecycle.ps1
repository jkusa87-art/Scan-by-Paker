$ErrorActionPreference = 'Stop'
$root = Join-Path $env:RUNNER_TEMP 'scan-install-test'
$dir = Join-Path $root 'Scan by Paker'
$previous = Join-Path $root 'previous.exe'
New-Item -ItemType Directory -Force $root | Out-Null
Invoke-WebRequest -Uri 'https://github.com/jkusa87-art/Scan-by-Paker/releases/download/v0.3.11/Scan-Setup-0.3.11.exe' -OutFile $previous
if ((Get-FileHash $previous -Algorithm SHA256).Hash -ne 'c89cbce50990e55e53c091c541092992229e451e7023a73abf3cfd83bf298673') { throw 'Prior installer checksum mismatch' }
function Install-Scan([string]$file) {
  $p = Start-Process -FilePath $file -ArgumentList "/S /D=$dir" -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Install failed: $($p.ExitCode)" }
}
$key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PakerScan'
$app = Join-Path $dir 'Prosty Skaner Dokumentów by Paker.exe'
Install-Scan $previous
if (!(Test-Path $app) -or (Get-ItemProperty $key).DisplayVersion -ne '0.3.11') { throw 'Prior version not installed' }
$sentinel = Join-Path $dir 'my-document.pdf'
$nested = Join-Path $dir 'resources\user-notes.txt'
Set-Content $sentinel 'user-file-preserve'
Set-Content $nested 'nested-user-file-preserve'
Install-Scan (Resolve-Path 'Scan-Windows.exe').Path
if (!(Test-Path $app) -or (Get-ItemProperty $key).DisplayVersion -ne '0.3.19') { throw 'Update version mismatch' }
if ((Get-Content $sentinel) -ne 'user-file-preserve' -or (Get-Content $nested) -ne 'nested-user-file-preserve') { throw 'Update overwrote user files' }
$uninstaller = Join-Path $dir 'Odinstaluj.exe'
$p = Start-Process -FilePath $uninstaller -ArgumentList "/S _?=$dir" -Wait -PassThru
if ($p.ExitCode -ne 0 -or (Test-Path $app) -or (Test-Path $key)) { throw 'Uninstall failed' }
if ((Get-Content $sentinel) -ne 'user-file-preserve' -or (Get-Content $nested) -ne 'nested-user-file-preserve') { throw 'Uninstall deleted user files' }
Write-Host 'Install v0.3.11, upgrade to 0.3.19 and uninstall with both user files preserved: OK'
