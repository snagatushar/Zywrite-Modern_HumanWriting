const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zywritePlatform', {
  isDesktop: true,
  os: process.platform,
  checkForUpdates: () => ipcRenderer.invoke('zywrite:checkForUpdates'),
});

contextBridge.exposeInMainWorld('zywriteDesktopFs', {
  pickFolder: () => ipcRenderer.invoke('zywrite:pickFolder'),
  getSavedFolder: () => ipcRenderer.invoke('zywrite:getSavedFolder'),
  clearFolder: () => ipcRenderer.invoke('zywrite:clearFolder'),
  readFolderBackup: () => ipcRenderer.invoke('zywrite:readFolderBackup'),
  writeFolderFiles: (files) => ipcRenderer.invoke('zywrite:writeFolderFiles', { files }),
});
