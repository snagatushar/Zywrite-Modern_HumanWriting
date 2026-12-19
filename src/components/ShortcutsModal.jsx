import React, { useState } from 'react';
import { X, Keyboard } from 'lucide-react';

export function detectClientOs() {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'mac';
  if (ua.includes('linux')) return 'linux';
  return 'windows';
}

export const OS_SHORTCUT_TABS = [
  { id: 'windows', label: 'Windows' },
  { id: 'mac', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'android', label: 'Android / Tablet' },
];

export function getShortcutGroupsForOs(osId) {
  const isMac = osId === 'mac';
  const isAndroid = osId === 'android';
  const mod = isMac ? '⌘ Cmd' : 'Ctrl';
  const alt = isMac ? '⌥ Option' : 'Alt';
  const shift = isMac ? '⇧ Shift' : 'Shift';

  if (isAndroid) {
    return [
      {
        title: 'Touch & Tablet Editing',
        items: [
          { keys: ['Long Press'], action: 'Select text to Bold, Underline, or Highlight' },
          { keys: ['Tap Sheet'], action: 'Place paste cursor anywhere on the page' },
          { keys: ['Toolbar ↶ / ↷'], action: 'Undo / Redo edits cleanly anytime' },
          { keys: ['Chrome ⋮ → Install'], action: 'Install Zywrite to Home Screen offline' },
        ],
      },
      {
        title: 'Bluetooth / USB Keyboard (Android)',
        items: [
          { keys: ['Ctrl', 'B'], action: 'Bold selected text' },
          { keys: ['Ctrl', 'U'], action: 'Underline selected text' },
          { keys: ['Ctrl', 'Shift', 'U'], action: 'Red wavy "Important" underline' },
          { keys: ['Ctrl', 'Shift', 'H'], action: 'Highlight selected text (Yellow)' },
          { keys: ['Ctrl', 'V'], action: 'Paste clean text or screenshot image' },
          { keys: ['Ctrl', 'Z'], action: 'Undo last edit' },
          { keys: ['Ctrl', 'Y'], action: 'Redo undone edit' },
        ],
      },
      {
        title: 'Quick Block Shortcuts (External Keyboard)',
        items: [
          { keys: ['Alt', 'D'], action: 'Add Hand-Drawn Diagram block' },
          { keys: ['Alt', 'I'], action: 'Add Image block' },
          { keys: ['Alt', 'T'], action: 'Add Advantages / Difference Table' },
          { keys: ['Alt', 'S'], action: 'Open / Hide Subjects & Notes sidebar' },
        ],
      },
    ];
  }

  return [
    {
      title: 'Text Formatting (While Writing)',
      items: [
        { keys: [mod, 'B'], action: 'Bold selected text' },
        { keys: [mod, 'I'], action: 'Italic selected text' },
        { keys: [mod, 'U'], action: 'Underline selected text' },
        { keys: [mod, shift, 'U'], action: 'Red wavy "Important" underline' },
        { keys: [mod, shift, 'H'], action: 'Highlight selected text (Yellow)' },
        { keys: [mod, 'V'], action: 'Paste text, tables, or images at cursor' },
        { keys: ['/'], action: 'Open quick-insert block slash menu' },
        { keys: [mod, 'Z'], action: 'Undo last note edit (text, format, image, block)' },
        {
          keys: isMac ? [mod, shift, 'Z'] : [mod, 'Y'],
          action: 'Redo undone edit',
        },
      ],
    },
    {
      title: 'Insert & Blocks',
      items: [
        { keys: [alt, 'D'], action: 'Add Hand-Drawn Diagram block' },
        { keys: [alt, 'I'], action: 'Add Image block' },
        { keys: [alt, 'T'], action: 'Add Advantages / Difference Table' },
        { keys: [alt, 'N'], action: 'Create New Note in active subject' },
      ],
    },
    {
      title: 'Workspace & Navigation',
      items: [
        { keys: [alt, 'S'], action: 'Open / Hide Subjects & Notes sidebar' },
        { keys: [mod, 'F'], action: 'Find words inside current note' },
        { keys: [mod, 'S'], action: 'Save offline & sync PC folder immediately' },
        { keys: [mod, 'P'], action: 'Print or Export as PDF' },
        { keys: [mod, '/'], action: 'Open Keyboard Shortcuts window' },
        { keys: ['Esc'], action: 'Close sidebar or open window' },
      ],
    },
  ];
}

export const SHORTCUT_GROUPS = getShortcutGroupsForOs('windows');

export default function ShortcutsModal({ isOpen, onClose }) {
  const [osTab, setOsTab] = useState(detectClientOs);

  if (!isOpen) return null;

  const groups = getShortcutGroupsForOs(osTab);

  return (
    <div className="modal-backdrop">
      <button
        type="button"
        className="modal-backdrop-hit"
        aria-label="Close keyboard shortcuts"
        onClick={onClose}
      />
      <dialog open className="modal-card modal-wide" aria-modal="true">
        <div className="modal-header">
          <div className="modal-title-row">
            <Keyboard size={18} className="accent-icon" />
            <h3>Keyboard Shortcuts (All Operating Systems)</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="os-tabs-row" role="tablist" aria-label="Choose Operating System">
          {OS_SHORTCUT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={osTab === tab.id}
              className={`os-tab-btn ${osTab === tab.id ? 'active' : ''}`}
              onClick={() => setOsTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="shortcuts-grid">
          {groups.map((group) => (
            <div key={group.title} className="shortcut-group-card">
              <h4>{group.title}</h4>
              <div className="shortcut-list">
                {group.items.map((item) => (
                  <div key={item.action} className="shortcut-row">
                    <span className="shortcut-desc">{item.action}</span>
                    <span className="shortcut-keys">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={k}>
                          <kbd className="kbd-key">{k}</kbd>
                          {idx < item.keys.length - 1 && <span className="kbd-plus">+</span>}
                        </React.Fragment>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </dialog>
    </div>
  );
}
