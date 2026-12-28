'use strict';
const fs = require('node:fs');
const path = require('node:path');
function manifest(root) {
  const lines = [];
  function visit(dir, relative = '') {
    for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a,b) => a.name.localeCompare(b.name))) {
      if (/["$\r\n\\]/.test(e.name) || e.isSymbolicLink()) throw new Error('Unsupported installer path');
      const rel = relative ? relative + '\\' + e.name : e.name;
      if (e.isDirectory()) { visit(path.join(dir, e.name), rel); lines.push('RMDir "$INSTDIR\\' + rel + '"'); }
      else if (e.isFile() && !/\.pdb$/i.test(e.name)) lines.push('Delete "$INSTDIR\\' + rel + '"');
      else if (!e.isFile()) throw new Error('Unsupported installer entry');
    }
  }
  visit(root);
  if (!lines.some(line => line.startsWith('Delete '))) throw new Error('No files');
  return lines.join('\n') + '\n';
}
if (require.main === module) fs.writeFileSync(path.join(__dirname, 'uninstall-files.nsh'), manifest(path.resolve(process.argv[2] || path.join(__dirname, '../dist/win-unpacked'))));
module.exports = manifest;
