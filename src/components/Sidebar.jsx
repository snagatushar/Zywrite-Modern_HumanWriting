import React, { useEffect, useRef, useState } from 'react';
import {
  FolderPlus,
  FilePlus2,
  Search,
  Trash2,
  HardDrive,
  FolderSync,
  BookOpen,
  X,
  Info,
  Download,
} from 'lucide-react';
import { SUBJECT_COLORS, SUBJECT_ICONS } from '../constants/styles';

export default function Sidebar({
  subjects,
  notes,
  activeSubjectId,
  activeNoteId,
  onSelectSubject,
  onSelectNote,
  onCreateSubject,
  onDeleteSubject,
  onCreateNote,
  onDeleteNote,
  onOpenStorageModal,
  onOpenInstallGuide,
  onOpenAbout,
  activeView,
  folderName,
  storageBackend,
  isOpen,
  onClose,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState(SUBJECT_COLORS[0]);
  const [newSubIcon, setNewSubIcon] = useState(SUBJECT_ICONS[0]);
  const newSubInputRef = useRef(null);

  useEffect(() => {
    if (showNewSubject) {
      newSubInputRef.current?.focus();
    }
  }, [showNewSubject]);

  const activeSubject = subjects.find((s) => s.id === activeSubjectId) || subjects[0];

  const subjectNotes = notes
    .filter((n) => n.subjectId === activeSubjectId)
    .filter((n) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const titleMatch = (n.title || '').toLowerCase().includes(q);
      const bodyMatch = (n.blocks || []).some((b) =>
        (b.content || b.caption || '').toLowerCase().includes(q)
      );
      return titleMatch || bodyMatch;
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const handleAddSubject = (e) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    onCreateSubject({
      name: newSubName.trim(),
      color: newSubColor,
      icon: newSubIcon,
    });
    setNewSubName('');
    setShowNewSubject(false);
  };

  return (
    <aside className={`sidebar no-print ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-left">
          <div className="brand-logo">✒️</div>
          <div>
            <div className="brand-name">Zywrite</div>
            <div className="brand-tag">Modern Human Writing</div>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-close-btn"
          onClick={onClose}
          title="Hide sidebar (Esc)"
        >
          <X size={18} />
        </button>
      </div>

      {/* Subjects Section */}
      <div className="sidebar-section">
        <div className="section-head">
          <span>SUBJECTS</span>
          <button
            type="button"
            className="head-action-btn"
            onClick={() => setShowNewSubject((s) => !s)}
            title="Create new subject"
          >
            <FolderPlus size={14} />
            <span>New</span>
          </button>
        </div>

        {showNewSubject && (
          <form className="new-subject-form" onSubmit={handleAddSubject}>
            <input
              ref={newSubInputRef}
              type="text"
              placeholder="Subject name (e.g. Chemistry)"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
            />
            <div className="picker-row">
              {SUBJECT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  className={`emoji-chip ${newSubIcon === ic ? 'active' : ''}`}
                  onClick={() => setNewSubIcon(ic)}
                >
                  {ic}
                </button>
              ))}
            </div>
            <div className="picker-row">
              {SUBJECT_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`color-chip ${newSubColor === col ? 'active' : ''}`}
                  style={{ backgroundColor: col }}
                  onClick={() => setNewSubColor(col)}
                />
              ))}
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowNewSubject(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mini-btn primary">
                Add Subject
              </button>
            </div>
          </form>
        )}

        <div className="subject-list">
          {subjects.map((subj) => {
            const count = notes.filter((n) => n.subjectId === subj.id).length;
            const isActive = subj.id === activeSubjectId;
            return (
              <div
                key={subj.id}
                className={`subject-item ${isActive ? 'active' : ''}`}
                style={isActive ? { borderLeftColor: subj.color } : undefined}
              >
                <button
                  type="button"
                  className="subject-select-btn"
                  onClick={() => onSelectSubject(subj.id)}
                >
                  <span className="subj-icon">{subj.icon || '📘'}</span>
                  <span className="subj-name">{subj.name}</span>
                  <span className="subj-count">{count}</span>
                </button>
                {subjects.length > 1 && (
                  <button
                    type="button"
                    className="item-del-btn"
                    title="Delete subject & its notes"
                    onClick={() => onDeleteSubject(subj.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Notes inside Active Subject */}
      <div className="sidebar-section notes-section">
        <div className="section-head">
          <span className="truncate">
            <BookOpen size={12} style={{ verticalAlign: '-1px', marginRight: 5 }} />
            {activeSubject ? activeSubject.name : 'Notes'}
          </span>
          <button
            type="button"
            className="head-action-btn primary"
            onClick={onCreateNote}
            title="New note in this subject"
          >
            <FilePlus2 size={14} />
            <span>New Note</span>
          </button>
        </div>

        <div className="search-box">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            placeholder={`Search in ${activeSubject?.name || 'subject'}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="note-list">
          {subjectNotes.length === 0 ? (
            <div className="empty-notes-hint">
              No notes here yet. Click <strong>New Note</strong> to start writing!
            </div>
          ) : (
            subjectNotes.map((note) => {
              const isActive = note.id === activeNoteId;
              const previewText =
                note.blocks?.find((b) => b.type === 'text' && b.content?.trim())?.content ||
                'Empty page';
              return (
                <div
                  key={note.id}
                  className={`note-list-item ${isActive ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="note-select-btn"
                    onClick={() => {
                      onSelectNote(note.id);
                      onClose();
                    }}
                  >
                    <div className="note-item-top">
                      <span className="note-item-title">{note.title || 'Untitled Note'}</span>
                    </div>
                    <div className="note-item-preview">{previewText.slice(0, 64)}</div>
                    <div className="note-item-meta">
                      {new Date(note.updatedAt || Date.now()).toLocaleDateString()} ·{' '}
                      {note.blocks?.filter((b) => b.type === 'diagram').length || 0} diagrams
                    </div>
                  </button>
                  <button
                    type="button"
                    className="item-del-btn note-del-btn"
                    title="Delete note"
                    onClick={() => onDeleteNote(note.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Offline PC Storage & About Footer */}
      <div className="sidebar-footer">
        <button type="button" className="storage-status-btn" onClick={onOpenStorageModal}>
          {folderName ? <FolderSync size={16} className="ok-icon" /> : <HardDrive size={16} />}
          <div className="storage-status-text">
            <div className="storage-title">
              {folderName ? `PC Folder: ${folderName}` : 'Offline Storage Active'}
            </div>
            <div className="storage-sub">
              {storageBackend === 'indexeddb' ? 'IndexedDB on PC' : 'Local Browser Storage'} ·
              Sync / Backup
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`about-nav-btn ${activeView === 'install' ? 'active' : ''}`}
          onClick={onOpenInstallGuide}
        >
          <Download size={15} />
          <span>Install Guide &amp; Apps</span>
        </button>

        <button
          type="button"
          className={`about-nav-btn ${activeView === 'about' ? 'active' : ''}`}
          onClick={onOpenAbout}
        >
          <Info size={15} />
          <span>About Zywrite &amp; Creator</span>
        </button>
      </div>
    </aside>
  );
}
