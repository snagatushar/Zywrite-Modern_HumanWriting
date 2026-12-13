const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zywritePlatform', {
  isDesktop: true,
  os: process.platform,
  checkForUpdates: () => ipcRenderer.invoke('zywrite:checkForUpdates'),
  exportPdf: (options) => ipcRenderer.invoke('zywrite:exportPdf', options),
  onTriggerPrint: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const listener = (_, mode) => cb(mode);
    ipcRenderer.on('zywrite:triggerPrint', listener);
    return () => ipcRenderer.removeListener('zywrite:triggerPrint', listener);
  },
});

contextBridge.exposeInMainWorld('zywriteDesktopFs', {
  pickFolder: () => ipcRenderer.invoke('zywrite:pickFolder'),
  getSavedFolder: () => ipcRenderer.invoke('zywrite:getSavedFolder'),
  clearFolder: () => ipcRenderer.invoke('zywrite:clearFolder'),
  readFolderBackup: () => ipcRenderer.invoke('zywrite:readFolderBackup'),
  writeFolderFiles: (files) => ipcRenderer.invoke('zywrite:writeFolderFiles', { files }),
});
