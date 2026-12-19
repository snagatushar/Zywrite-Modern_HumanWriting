import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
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
  Pin,
  Copy,
  Tag,
} from 'lucide-react';
import { SUBJECT_COLORS, SUBJECT_ICONS } from '../constants/styles';

const Sidebar = memo(function Sidebar({
  subjects,
  notes,
  activeSubjectId,
  activeNoteId,
  onSelectSubject,
  onSelectNote,
  onCreateSubject,
  onDeleteSubject,
  onCreateNote,
  onDuplicateNote,
  onTogglePinNote,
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
  const [searchScope, setSearchScope] = useState('subject'); // 'subject' | 'all'
  const [activeTagFilter, setActiveTagFilter] = useState('');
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

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSubjectId) || subjects[0],
    [subjects, activeSubjectId]
  );

  const subjectCountMap = useMemo(() => {
    const counts = new Map();
    if (!isOpen) return counts;
    for (const n of notes) {
      counts.set(n.subjectId, (counts.get(n.subjectId) || 0) + 1);
    }
    return counts;
  }, [notes, isOpen]);

  const subjectMap = useMemo(
    () => (isOpen ? new Map(subjects.map((s) => [s.id, s])) : new Map()),
    [subjects, isOpen]
  );

  const allTags = useMemo(() => {
    if (!isOpen) return [];
    const seen = new Set();
    for (const n of notes) {
      if (!Array.isArray(n.tags)) continue;
      for (const t of n.tags) {
        seen.add(t);
        if (seen.size >= 12) return Array.from(seen);
      }
    }
    return Array.from(seen);
  }, [notes, isOpen]);

  const subjectNotes = useMemo(() => {
    if (!isOpen) return [];
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => (searchScope === 'all' ? true : n.subjectId === activeSubjectId))
      .filter((n) => (!activeTagFilter ? true : (n.tags || []).includes(activeTagFilter)))
      .filter((n) => {
        if (!q) return true;
        if ((n.title || '').toLowerCase().includes(q)) return true;
        if ((n.tags || []).some((t) => t.toLowerCase().includes(q))) return true;
        return (n.blocks || []).some((b) => {
          if ((b.content || b.caption || b.title || b.label || '').toLowerCase().includes(q)) {
            return true;
          }
          if (b.type === 'table') {
            return (
              (b.headers || []).some((h) => String(h).toLowerCase().includes(q)) ||
              (b.rows || []).some((r) => r.some((c) => String(c).toLowerCase().includes(q)))
            );
          }
          if (b.type === 'checklist') {
            return (b.items || []).some((it) => String(it.text || '').toLowerCase().includes(q));
          }
          return false;
        });
      })
      .sort((a, b) => {
        const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
  }, [notes, isOpen, searchScope, activeSubjectId, activeTagFilter, searchQuery]);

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
            const count = subjectCountMap.get(subj.id) || 0;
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
            placeholder={
              searchScope === 'all'
                ? 'Search all subjects...'
                : `Search in ${activeSubject?.name || 'subject'}...`
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            type="button"
            className={`scope-toggle-btn ${searchScope === 'all' ? 'active' : ''}`}
            title="Toggle between current subject and all subjects search"
            onClick={() => setSearchScope((s) => (s === 'subject' ? 'all' : 'subject'))}
          >
            {searchScope === 'all' ? 'All' : 'Subj'}
          </button>
        </div>

        {allTags.length > 0 && (
          <div className="sidebar-tag-strip">
            <Tag size={11} className="tag-strip-icon" />
            <button
              type="button"
              className={`sidebar-tag-pill ${activeTagFilter === '' ? 'active' : ''}`}
              onClick={() => setActiveTagFilter('')}
            >
              All
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                type="button"
                className={`sidebar-tag-pill ${activeTagFilter === t ? 'active' : ''}`}
                onClick={() => setActiveTagFilter((prev) => (prev === t ? '' : t))}
              >
                #{t}
              </button>
            ))}
          </div>
        )}

        <div className="note-list">
          {subjectNotes.length === 0 ? (
            <div className="empty-notes-hint">
              No matching notes. Click <strong>New Note</strong> to start writing!
            </div>
          ) : (
            subjectNotes.map((note) => {
              const isActive = note.id === activeNoteId;
              const noteSubj = subjectMap.get(note.subjectId);
              const previewText =
                note.blocks?.find((b) => b.type === 'text' && b.content?.trim())?.content ||
                note.blocks?.find((b) => b.title?.trim())?.title ||
                'Empty page';
              return (
                <div
                  key={note.id}
                  className={`note-list-item ${isActive ? 'active' : ''} ${
                    note.pinned ? 'pinned' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="note-select-btn"
                    onClick={() => {
                      onSelectNote(note.id, note.subjectId);
                      onClose();
                    }}
                  >
                    <div className="note-item-top">
                      <span className="note-item-title">
                        {note.pinned ? '📌 ' : ''}
                        {note.title || 'Untitled Note'}
                      </span>
                    </div>
                    <div className="note-item-preview">{previewText.slice(0, 64)}</div>
                    <div className="note-item-meta">
                      {searchScope === 'all' && noteSubj ? `${noteSubj.icon} ${noteSubj.name} · ` : ''}
                      {new Date(note.updatedAt || Date.now()).toLocaleDateString()} ·{' '}
                      {note.blocks?.filter((b) => b.type === 'diagram').length || 0} diagrams
                    </div>
                  </button>
                  <div className="note-item-actions">
                    {onTogglePinNote && (
                      <button
                        type="button"
                        className={`item-del-btn note-del-btn ${note.pinned ? 'pin-active' : ''}`}
                        title={note.pinned ? 'Unpin note' : 'Pin note to top'}
                        onClick={() => onTogglePinNote(note.id)}
                      >
                        <Pin size={12} />
                      </button>
                    )}
                    {onDuplicateNote && (
                      <button
                        type="button"
                        className="item-del-btn note-del-btn"
                        title="Duplicate note"
                        onClick={() => onDuplicateNote(note.id)}
                      >
                        <Copy size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="item-del-btn note-del-btn"
                      title="Delete note"
                      onClick={() => onDeleteNote(note.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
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
});

export default Sidebar;
