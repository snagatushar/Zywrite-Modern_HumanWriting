import React, { useRef } from 'react';
import {
  X,
  HardDrive,
  FolderOpen,
  RefreshCw,
  Download,
  Upload,
  Laptop,
  CheckCircle2,
  AlertCircle,
  Unlink,
} from 'lucide-react';
import { isFileSystemSupported } from '../utils/storage';

export default function StorageModal({
  isOpen,
  onClose,
  folderName,
  folderNeedsPermission,
  lastFolderSync,
  syncMessage,
  onLinkFolder,
  onSyncFolderNow,
  onImportFromFolder,
  onDisconnectFolder,
  onExportJson,
  onImportJsonFile,
  installPromptEvent,
  onInstallPwa,
  onOpenInstallGuide,
}) {
  const fileInputRef = useRef(null);
  const fsSupported = isFileSystemSupported();

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop">
      <button
        type="button"
        className="modal-backdrop-hit"
        aria-label="Close storage settings"
        onClick={onClose}
      />
      <dialog open className="modal-card modal-wide" aria-modal="true">
        <div className="modal-header">
          <div className="modal-title-row">
            <HardDrive size={18} className="accent-icon" />
            <h3>Offline Local PC Storage &amp; Folder Sync</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          Even when hosted on <strong>Vercel</strong> with zero backend, Zywrite keeps 100% of your
          notes and diagrams privately inside your own PC:
        </p>

        <div className="storage-cards-grid">
          {/* Card 1: IndexedDB */}
          <div className="storage-card">
            <div className="sc-head">
              <CheckCircle2 size={18} className="ok-icon" />
              <h4>1. Auto-Save Browser Vault (Active)</h4>
            </div>
            <p>
              Every edit and sketch is saved instantly to your PC&apos;s local{' '}
              <strong>IndexedDB</strong> database. It persists across browser restarts and works
              completely offline.
            </p>
          </div>

          {/* Card 2: Native PC Folder Sync */}
          <div className="storage-card">
            <div className="sc-head">
              <FolderOpen size={18} className="accent-icon" />
              <h4>2. Sync / Open a Real Folder on Your PC</h4>
            </div>
            <p>
              Pick an existing Zywrite folder (to fetch saved notes automatically) or a new folder
              on your hard drive. Zywrite reads and writes <code>zywrite-backup.json</code> plus{' '}
              <code>.json</code> and <code>.md</code> files directly to disk.
            </p>

            {!fsSupported ? (
              <div className="fs-warning">
                <AlertCircle size={14} />
                <span>
                  Native folder access works in Chrome, Edge, or Brave on desktop. Use Export/Import
                  below in other browsers.
                </span>
              </div>
            ) : folderName ? (
              <div className="folder-linked-box">
                <div className="folder-linked-meta">
                  <strong>Linked folder:</strong> {folderName}
                  {lastFolderSync && (
                    <span className="sync-time">
                      Last synced: {new Date(lastFolderSync).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <div className="folder-btn-row">
                  <button type="button" className="btn-primary small" onClick={onSyncFolderNow}>
                    <RefreshCw size={14} />
                    <span>
                      {folderNeedsPermission ? 'Grant Access & Smart Sync' : 'Smart Sync Folder'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary small"
                    onClick={onImportFromFolder}
                  >
                    Load &amp; Replace from Folder
                  </button>
                  <button
                    type="button"
                    className="btn-secondary small danger-text"
                    onClick={onDisconnectFolder}
                  >
                    <Unlink size={14} />
                    <span>Unlink</span>
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn-primary small" onClick={onLinkFolder}>
                <FolderOpen size={14} />
                <span>Choose / Open Local PC Folder</span>
              </button>
            )}
          </div>

          {/* Card 3: Installable Desktop App (PWA) */}
          <div className="storage-card">
            <div className="sc-head">
              <Laptop size={18} className="accent-icon" />
              <h4>3. Install as Native Desktop App (PWA)</h4>
            </div>
            <p>
              Install Zywrite onto Windows, macOS, Linux, or Android — it opens in its own
              offline window with zero backend required.
            </p>
            <div className="folder-btn-row">
              {installPromptEvent && (
                <button type="button" className="btn-primary small" onClick={onInstallPwa}>
                  <Laptop size={14} />
                  <span>Install Zywrite Now</span>
                </button>
              )}
              {onOpenInstallGuide && (
                <button type="button" className="btn-secondary small" onClick={onOpenInstallGuide}>
                  <span>All-OS Install Guide &amp; Commands</span>
                </button>
              )}
            </div>
            {!installPromptEvent && (
              <div className="pwa-hint" style={{ marginTop: 8 }}>
                In Chrome/Edge, click the <strong>Install icon</strong> in the address bar (Safari
                Mac: File → Add to Dock; Mobile: Share / ⋮ → Add to Home screen).
              </div>
            )}
          </div>

          {/* Card 4: Manual JSON Backup */}
          <div className="storage-card">
            <div className="sc-head">
              <Download size={18} className="accent-icon" />
              <h4>4. Portable Backup File (.json)</h4>
            </div>
            <p>
              Download a single backup file containing all your subjects, handwritten notes, and
              diagrams, or restore one anytime.
            </p>
            <div className="folder-btn-row">
              <button type="button" className="btn-secondary small" onClick={onExportJson}>
                <Download size={14} />
                <span>Download Backup</span>
              </button>
              <button
                type="button"
                className="btn-secondary small"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>Restore Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJsonFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>

        {syncMessage && <div className="sync-toast">{syncMessage}</div>}
      </dialog>
    </div>
  );
}
