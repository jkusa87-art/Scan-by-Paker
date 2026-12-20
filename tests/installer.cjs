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
  const i18n = require('../src/i18n');
  const names = {
  "pl": "Prosty Skaner Dokumentów by Paker",
  "en": "Simple Document Scanner by Paker",
  "de": "Einfacher Dokumentenscanner by Paker",
  "fr": "Scanner de documents simple by Paker",
  "es": "Escáner de documentos sencillo by Paker",
  "it": "Scanner di documenti semplice by Paker",
  "pt": "Scanner de documentos simples by Paker",
  "nl": "Eenvoudige documentscanner by Paker",
  "cs": "Jednoduchý skener dokumentů by Paker",
  "sk": "Jednoduchý skener dokumentov by Paker",
  "uk": "Простий сканер документів by Paker",
  "ru": "Простой сканер документов by Paker",
  "tr": "Basit Belge Tarayıcı by Paker",
  "zh": "简易文档扫描 by Paker"
};
  const locales = {"POLISH":"pl","ENGLISH":"en","GERMAN":"de","FRENCH":"fr","SPANISH":"es","ITALIAN":"it","PORTUGUESEBR":"pt","DUTCH":"nl","CZECH":"cs","SLOVAK":"sk","UKRAINIAN":"uk","RUSSIAN":"ru","TURKISH":"tr","SIMPCHINESE":"zh"};
  for (const [nsis, lang] of Object.entries(locales)) {
    assert.equal(i18n.appName(lang), names[lang]);
    assert(nsi.includes('LangString APPTITLE ${LANG_' + nsis + '} "' + names[lang] + '"'));
  }
  assert.equal(i18n.appName('unsupported'), names.en);
  const pkg = require('../package.json'), lock = require('../package-lock.json');
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert(nsi.includes('!define VERSION "' + pkg.version + '"'));
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('Installer manifest and version guards passed');
