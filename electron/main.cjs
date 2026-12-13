const {
  app,
  BrowserWindow,
  Menu,
  shell,
  session,
  protocol,
  net,
  ipcMain,
  dialog,
} = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const IS_DEV = Boolean(process.env.VITE_DEV_SERVER_URL);
const APP_ORIGIN = 'app://bundle';
const MAX_BACKUP_READ_BYTES = 25 * 1024 * 1024;
const MAX_WRITE_FILES = 5000;
const REPO_RELEASES_API =
  'https://api.github.com/repos/snagatushar/Zywrite-Modern_HumanWriting/releases/latest';
const ALLOWED_RELEASE_URL_PREFIX =
  'https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/';
const FALLBACK_RELEASES_URL =
  'https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/latest';

let authorizedFolderPath = null;

// Register secure standard scheme before app ready so IndexedDB, ES modules & CSP 'self' work identically to HTTPS
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'github.com',
  'www.github.com',
  'linkedin.com',
  'www.linkedin.com',
]);

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

function isTrustedSender(event) {
  const frameUrl = event?.senderFrame?.url || '';
  if (IS_DEV && process.env.VITE_DEV_SERVER_URL) {
    return frameUrl.startsWith(process.env.VITE_DEV_SERVER_URL);
  }
  return frameUrl.startsWith(`${APP_ORIGIN}/`);
}

function getFolderConfigFilePath() {
  return path.join(app.getPath('userData'), 'zywrite-folder-config.json');
}

function loadSavedFolderPathFromDisk() {
  try {
    const cfgPath = getFolderConfigFilePath();
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (typeof raw?.folderPath === 'string' && fs.existsSync(raw.folderPath)) {
      const stat = fs.statSync(raw.folderPath);
      if (stat.isDirectory()) return path.resolve(raw.folderPath);
    }
  } catch {
    // ignore corrupt config
  }
  return null;
}

function persistFolderPathToDisk(folderPath) {
  try {
    const cfgPath = getFolderConfigFilePath();
    if (folderPath) {
      fs.writeFileSync(cfgPath, JSON.stringify({ folderPath }), 'utf8');
    } else if (fs.existsSync(cfgPath)) {
      fs.unlinkSync(cfgPath);
    }
  } catch {
    // ignore config write errors
  }
}

function sanitizeSegment(name) {
  if (typeof name !== 'string') return '';
  const base = path.basename(name).trim();
  if (!base || base === '.' || base === '..') return '';
  if (base.includes('/') || base.includes('\\')) return '';
  return base;
}

function resolveInsideAuthorized(subdir, fileName) {
  if (!authorizedFolderPath) {
    throw new Error('No local PC folder is currently linked.');
  }
  const root = path.resolve(authorizedFolderPath);
  const safeFile = sanitizeSegment(fileName);
  if (!safeFile) {
    throw new Error('Invalid file name.');
  }
  let targetDir = root;
  if (subdir) {
    const safeSubdir = sanitizeSegment(subdir);
    if (!safeSubdir) {
      throw new Error('Invalid folder name.');
    }
    targetDir = path.resolve(root, safeSubdir);
    if (!targetDir.startsWith(`${root}${path.sep}`)) {
      throw new Error('Invalid folder path.');
    }
  }
  const targetFile = path.resolve(targetDir, safeFile);
  if (!targetFile.startsWith(`${root}${path.sep}`)) {
    throw new Error('Invalid file path.');
  }
  return { root, targetDir, targetFile };
}

function assertRealPathInsideRoot(rootPath, candidatePath) {
  const realRoot = fs.realpathSync(rootPath);
  const realTarget = fs.realpathSync(candidatePath);
  if (realTarget !== realRoot && !realTarget.startsWith(`${realRoot}${path.sep}`)) {
    throw new Error('Symlink path outside authorized folder is blocked.');
  }
}

function registerFolderIpcHandlers() {
  authorizedFolderPath = loadSavedFolderPathFromDisk();

  ipcMain.handle('zywrite:pickFolder', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win || undefined, {
      title: 'Choose or Open Local Zywrite Notes Folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths?.[0]) {
      return null;
    }
    const chosen = path.resolve(result.filePaths[0]);
    authorizedFolderPath = chosen;
    persistFolderPathToDisk(chosen);
    return {
      isElectronFolder: true,
      name: path.basename(chosen) || chosen,
    };
  });

  ipcMain.handle('zywrite:getSavedFolder', (event) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    if (!authorizedFolderPath) {
      authorizedFolderPath = loadSavedFolderPathFromDisk();
    }
    if (authorizedFolderPath && fs.existsSync(authorizedFolderPath)) {
      return {
        isElectronFolder: true,
        name: path.basename(authorizedFolderPath) || authorizedFolderPath,
      };
    }
    return null;
  });

  ipcMain.handle('zywrite:clearFolder', (event) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    authorizedFolderPath = null;
    persistFolderPathToDisk(null);
    return true;
  });

  ipcMain.handle('zywrite:readFolderBackup', (event) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    if (!authorizedFolderPath) {
      throw new Error('No local PC folder linked.');
    }
    const candidates = ['zywrite-backup.json', 'inknote-backup.json'];
    for (const fileName of candidates) {
      const { root, targetFile } = resolveInsideAuthorized(null, fileName);
      if (fs.existsSync(targetFile)) {
        const lstat = fs.lstatSync(targetFile);
        if (lstat.isSymbolicLink()) {
          throw new Error('Symbolic links inside backup folder are not allowed.');
        }
        assertRealPathInsideRoot(root, targetFile);
        if (lstat.size > MAX_BACKUP_READ_BYTES) {
          throw new Error('Backup file in folder is too large (max 25 MB).');
        }
        return fs.readFileSync(targetFile, 'utf8');
      }
    }
    return null;
  });

  ipcMain.handle('zywrite:writeFolderFiles', (event, payload) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    if (!authorizedFolderPath) {
      throw new Error('No local PC folder linked.');
    }
    const files = Array.isArray(payload?.files) ? payload.files.slice(0, MAX_WRITE_FILES) : [];
    for (const entry of files) {
      if (!entry || typeof entry.content !== 'string') continue;
      const { root, targetDir, targetFile } = resolveInsideAuthorized(
        entry.subdir || null,
        entry.fileName
      );
      fs.mkdirSync(targetDir, { recursive: true });
      assertRealPathInsideRoot(root, targetDir);
      if (fs.existsSync(targetFile) && fs.lstatSync(targetFile).isSymbolicLink()) {
        throw new Error('Refusing to overwrite symbolic link.');
      }
      fs.writeFileSync(targetFile, entry.content, 'utf8');
    }
    return true;
  });
}

function parseSemverParts(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  const segments = cleaned.split('.');
  if (segments.length === 0 || segments.length > 4) return null;
  const parts = [];
  for (const seg of segments) {
    if (!/^\d{1,5}$/.test(seg)) return null;
    parts.push(Number.parseInt(seg, 10));
  }
  while (parts.length < 3) parts.push(0);
  return parts.slice(0, 3);
}

function isNewerVersion(latest, current) {
  const a = parseSemverParts(latest);
  const b = parseSemverParts(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function registerUpdateIpcHandler() {
  ipcMain.handle('zywrite:checkForUpdates', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    const currentVersion = app.getVersion() || '1.0.0';
    try {
      const response = await net.fetch(REPO_RELEASES_API, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `Zywrite/${currentVersion}`,
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        return {
          hasUpdate: false,
          currentVersion,
          latestVersion: currentVersion,
          releaseUrl: FALLBACK_RELEASES_URL,
          offline: true,
        };
      }
      const rawBody = await response.text();
      if (rawBody.length > 256 * 1024) {
        return {
          hasUpdate: false,
          currentVersion,
          latestVersion: currentVersion,
          releaseUrl: FALLBACK_RELEASES_URL,
          offline: true,
        };
      }
      const data = JSON.parse(rawBody);
      const rawTag = typeof data?.tag_name === 'string' ? data.tag_name : '';
      const latestParts = parseSemverParts(rawTag);
      const latestVersion = latestParts ? latestParts.join('.') : currentVersion;
      const rawUrl = typeof data?.html_url === 'string' ? data.html_url : '';
      const safeReleaseUrl =
        rawUrl.startsWith(ALLOWED_RELEASE_URL_PREFIX) && isAllowedExternalUrl(rawUrl)
          ? rawUrl
          : FALLBACK_RELEASES_URL;

      return {
        hasUpdate: isNewerVersion(latestVersion, currentVersion),
        currentVersion,
        latestVersion,
        releaseName: typeof data?.name === 'string' ? data.name.slice(0, 80) : '',
        releaseUrl: safeReleaseUrl,
        checkedAt: Date.now(),
        offline: false,
      };
    } catch {
      return {
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: FALLBACK_RELEASES_URL,
        offline: true,
      };
    }
  });
}

function buildSafePdfDefaultPath(rawTitle) {
  let clean = 'zywrite-notes';
  if (typeof rawTitle === 'string') {
    const noCtrl = Array.from(rawTitle.trim().slice(0, 80))
      .filter((ch) => ch.charCodeAt(0) >= 32)
      .join('');
    const safe = noCtrl.replace(/[<>:"/\\|?*]+/g, '-').replace(/^\.+/, '').trim();
    if (safe) clean = safe;
  }
  const baseName = clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
  return path.join(app.getPath('documents'), baseName);
}

function registerPdfIpcHandler() {
  ipcMain.handle('zywrite:exportPdf', async (event, payload) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized sender');
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) {
      throw new Error('Application window is unavailable.');
    }

    const mode =
      payload?.mode === 'book' || payload?.mode === 'single' ? payload.mode : 'paginated';
    const saveResult = await dialog.showSaveDialog(win, {
      title: 'Export Note as PDF',
      defaultPath: buildSafePdfDefaultPath(payload?.fileName),
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });

    if (saveResult.canceled || !saveResult.filePath) {
      return { canceled: true };
    }

    const savePath = saveResult.filePath;
    if (!path.isAbsolute(savePath) || !savePath.toLowerCase().endsWith('.pdf')) {
      throw new Error('Selected destination must be a .pdf file.');
    }

    let pdfOptions = {
      printBackground: true,
      preferCSSPageSize: false,
      pageSize: 'A4',
      landscape: false,
      margins: { top: 0.39, bottom: 0.39, left: 0.39, right: 0.39 },
    };

    if (mode === 'book') {
      pdfOptions = {
        printBackground: true,
        preferCSSPageSize: false,
        pageSize: 'A4',
        landscape: true,
        margins: { top: 0.31, bottom: 0.31, left: 0.31, right: 0.31 },
      };
    } else if (mode === 'single') {
      const widthPx = Number(payload?.widthPx) || 882;
      const heightPx = Number(payload?.heightPx) || 1164;
      const widthIn = Math.min(24, Math.max(4, widthPx / 96));
      const heightIn = Math.min(200, Math.max(6, heightPx / 96));
      pdfOptions = {
        printBackground: true,
        preferCSSPageSize: false,
        pageSize: { width: widthIn, height: heightIn },
        landscape: false,
        margins: { top: 0.125, bottom: 0.125, left: 0.125, right: 0.125 },
      };
    }

    const pdfBuffer = await event.sender.printToPDF(pdfOptions);
    if (
      !pdfBuffer ||
      pdfBuffer.length < 100 ||
      pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new Error('Generated PDF was empty or invalid.');
    }

    await fs.promises.writeFile(savePath, pdfBuffer);
    return {
      canceled: false,
      saved: true,
      fileName: path.basename(savePath),
    };
  });
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Print / Save PDF',
          accelerator: 'CmdOrCtrl+P',
          click: (_, win) => {
            if (win && !win.isDestroyed()) {
              win.webContents.send('zywrite:triggerPrint', 'paginated');
            }
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 820,
    minHeight: 600,
    title: 'Zywrite — Modern Human Notes Maker',
    backgroundColor: '#e9e4da',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Only allow verified https:// links on project-allowed hosts to open in the user's system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedPrefix = IS_DEV ? process.env.VITE_DEV_SERVER_URL : `${APP_ORIGIN}/`;
    if (!targetUrl.startsWith(allowedPrefix)) {
      event.preventDefault();
      if (isAllowedExternalUrl(targetUrl)) {
        void shell.openExternal(targetUrl).catch(() => {});
      }
    }
  });

  if (IS_DEV) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadURL(`${APP_ORIGIN}/index.html`);
  }
}

void app
  .whenReady()
  .then(() => {
    const distDir = path.resolve(__dirname, '..', 'dist');
    const realDistDir = fs.existsSync(distDir) ? fs.realpathSync(distDir) : distDir;

    protocol.handle('app', (request) => {
      let url;
      try {
        url = new URL(request.url);
      } catch {
        return new Response('Bad Request', { status: 400 });
      }
      if (url.hostname !== 'bundle') {
        return new Response('Forbidden', { status: 403 });
      }
      let relPath = decodeURIComponent(url.pathname || '/');
      if (relPath.includes('\0')) {
        return new Response('Bad Request', { status: 400 });
      }
      if (relPath === '/' || relPath === '') relPath = '/index.html';
      const resolved = path.resolve(distDir, `.${relPath}`);
      if (resolved !== distDir && !resolved.startsWith(`${distDir}${path.sep}`)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (fs.existsSync(resolved)) {
        const realResolved = fs.realpathSync(resolved);
        if (realResolved !== realDistDir && !realResolved.startsWith(`${realDistDir}${path.sep}`)) {
          return new Response('Forbidden', { status: 403 });
        }
      }
      return net.fetch(pathToFileURL(resolved).toString());
    });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none';",
        ],
      },
    });
  });

  registerFolderIpcHandlers();
  registerUpdateIpcHandler();
  registerPdfIpcHandler();
  buildAppMenu();
  createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  })
  .catch((err) => {
    console.error('Failed to start Zywrite desktop window:', err);
    app.quit();
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
