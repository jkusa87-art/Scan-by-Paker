'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const manifest = require('../installer/generate-uninstall');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-scan-test-'));
try {
  fs.mkdirSync(path.join(dir,'resources'));
  fs.writeFileSync(path.join(dir,'resources','app.asar'),'test');
  fs.writeFileSync(path.join(dir,'app.exe'),'test');
  fs.writeFileSync(path.join(dir,'debug.pdb'),'test');
  const actual = manifest(dir);
  assert(actual.includes('Delete "$INSTDIR\\resources\\app.asar"'));
  assert(actual.includes('RMDir "$INSTDIR\\resources"'));
  assert(actual.includes('Delete "$INSTDIR\\app.exe"'));
  assert(!actual.includes('debug.pdb'));
  assert(!actual.includes('RMDir /r'));
  fs.writeFileSync(path.join(dir,'bad$path'),'test');
  assert.throws(() => manifest(dir), /Unsupported installer path/);
  const nsi = fs.readFileSync('installer/scan.nsi', 'utf8');
  assert(nsi.includes('!include "uninstall-files.nsh"'));
  assert(!/RMDir\s+\/r/i.test(nsi));
  const pkg = require('../package.json'), lock = require('../package-lock.json');
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert(nsi.includes('!define VERSION "' + pkg.version + '"'));
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('Installer manifest and version guards passed');
