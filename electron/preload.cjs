const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('zywritePlatform', {
  isDesktop: true,
  os: process.platform,
});
