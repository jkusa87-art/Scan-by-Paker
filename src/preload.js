const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  getSettings: call('settings:get'),
  setSettings: call('settings:set'),
  chooseFolder: call('folder:choose'),
  openFolder: call('folder:open'),
  listScanners: call('scanners:list'),
  scan: call('scan:run'),
  savePages: call('save:pages'),
  pickFolder: call('folder:pick'),
  defaultName: call('name:default'),
  pickFiles: call('files:pick'),
  reveal: call('file:reveal'),
  workBegin: call('work:begin'),
  workPut: call('work:put'),
  workEnd: call('work:end'),
  workGet: call('work:get'),
  workImage: call('work:image'),
  workPdf: call('work:pdf'),
  workDone: call('work:done'),
});
