import React from 'react';
import { X, Keyboard } from 'lucide-react';

export const SHORTCUT_GROUPS = [
  {
    title: 'Text Formatting (While Writing)',
    items: [
      { keys: ['Ctrl', 'B'], action: 'Bold selected text' },
      { keys: ['Ctrl', 'U'], action: 'Underline selected text' },
      { keys: ['Ctrl', 'Shift', 'U'], action: 'Red wavy "Important" underline' },
      { keys: ['Ctrl', 'Shift', 'H'], action: 'Highlight selected text (Yellow)' },
      { keys: ['Ctrl', 'V'], action: 'Paste text or image at cursor / clicked spot' },
      { keys: ['Ctrl', 'Z'], action: 'Undo last note edit (text, format, image, block)' },
      { keys: ['Ctrl', 'Y'], action: 'Redo undone edit' },
    ],
  },
  {
    title: 'Insert & Blocks',
    items: [
      { keys: ['Alt', 'D'], action: 'Add Hand-Drawn Diagram block' },
      { keys: ['Alt', 'I'], action: 'Add Image block' },
      { keys: ['Alt', 'T'], action: 'Add Advantages / Difference Table' },
      { keys: ['Alt', 'N'], action: 'Create New Note in active subject' },
    ],
  },
  {
    title: 'Workspace & Navigation',
    items: [
      { keys: ['Alt', 'S'], action: 'Open / Hide Subjects & Notes sidebar' },
      { keys: ['Ctrl', 'P'], action: 'Print or Export as PDF' },
      { keys: ['Ctrl', '/'], action: 'Open Keyboard Shortcuts window' },
      { keys: ['Esc'], action: 'Close sidebar or open window' },
    ],
  },
];

export default function ShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Keyboard size={18} className="accent-icon" />
            <h3>Keyboard Shortcuts</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          Speed up your note-taking with these keyboard shortcuts (use <code>Cmd</code> instead of{' '}
          <code>Ctrl</code> on Mac).
        </p>

        <div className="shortcuts-grid">
          {SHORTCUT_GROUPS.map((group) => (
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
      </div>
    </div>
  );
}
