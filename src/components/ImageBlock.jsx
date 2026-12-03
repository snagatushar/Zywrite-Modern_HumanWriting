import React, { useRef, useState } from 'react';
import {
  ImagePlus,
  Trash2,
  ChevronUp,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RefreshCw,
} from 'lucide-react';
import { getHumanMicroStyle } from '../utils/humanizer';

const SIZE_OPTIONS = [
  { id: 'sm', label: 'S (40%)', width: '40%' },
  { id: 'md', label: 'M (65%)', width: '65%' },
  { id: 'lg', label: 'L (85%)', width: '85%' },
  { id: 'full', label: 'Full', width: '100%' },
];

export function validateAndReadImageFile(file, onSuccess, onError) {
  if (!file) return;
  const allowedTypes = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
  ]);
  if (!allowedTypes.has(file.type)) {
    onError?.('Please choose a PNG, JPG, WebP, or GIF image.');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    onError?.('Image size must be 5 MB or less.');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
      onSuccess(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export default function ImageBlock({
  block,
  fontFamily,
  inkHex,
  humanize,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const sizeKey = block.size || 'md';
  const align = block.align || 'center';
  const sizeMeta = SIZE_OPTIONS.find((s) => s.id === sizeKey) || SIZE_OPTIONS[1];
  const microStyle = getHumanMicroStyle(block.id, humanize);

  const handleFile = (file) => {
    validateAndReadImageFile(
      file,
      (dataUrl) => onChange({ ...block, src: dataUrl }),
      (errMsg) => window.alert(errMsg)
    );
  };

  return (
    <div
      className={`note-image-card ${dragActive ? 'drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFile(file);
      }}
    >
      <div className="image-toolbar no-print">
        <button
          type="button"
          className="diag-btn"
          onClick={() => fileInputRef.current?.click()}
          title={block.src ? 'Replace image' : 'Choose image from PC'}
        >
          {block.src ? <RefreshCw size={13} /> : <ImagePlus size={13} />}
          <span>{block.src ? 'Replace' : 'Upload Image'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) handleFile(f);
          }}
        />

        <div className="diagram-divider" />

        <div className="diagram-tool-group" title="Image size">
          {SIZE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`diag-btn ${sizeKey === opt.id ? 'active' : ''}`}
              onClick={() => onChange({ ...block, size: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="diagram-divider" />

        <div className="diagram-tool-group" title="Image alignment">
          <button
            type="button"
            className={`diag-btn ${align === 'left' ? 'active' : ''}`}
            onClick={() => onChange({ ...block, align: 'left' })}
            title="Align left"
          >
            <AlignLeft size={13} />
          </button>
          <button
            type="button"
            className={`diag-btn ${align === 'center' ? 'active' : ''}`}
            onClick={() => onChange({ ...block, align: 'center' })}
            title="Align center"
          >
            <AlignCenter size={13} />
          </button>
          <button
            type="button"
            className={`diag-btn ${align === 'right' ? 'active' : ''}`}
            onClick={() => onChange({ ...block, align: 'right' })}
            title="Align right"
          >
            <AlignRight size={13} />
          </button>
        </div>

        <div className="diagram-spacer" />

        <button
          type="button"
          className="diag-btn"
          disabled={isFirst}
          onClick={onMoveUp}
          title="Move image up"
        >
          <ChevronUp size={14} />
        </button>
        <button
          type="button"
          className="diag-btn"
          disabled={isLast}
          onClick={onMoveDown}
          title="Move image down"
        >
          <ChevronDown size={14} />
        </button>
        <button
          type="button"
          className="diag-btn danger"
          onClick={onDelete}
          title="Delete image block"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {!block.src ? (
        <div
          className="image-drop-placeholder no-print"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={26} className="accent-icon" />
          <div className="drop-title">Click to choose an image, or drag &amp; drop here</div>
          <div className="drop-sub">
            Supports PNG, JPG, WebP, GIF (max 5 MB) · Or paste screenshots directly with Ctrl+V
          </div>
        </div>
      ) : (
        <div
          className={`image-stage align-${align}`}
          style={microStyle}
        >
          <div className="image-frame" style={{ width: sizeMeta.width }}>
            <div className="image-tape left" />
            <div className="image-tape right" />
            <img
              src={block.src}
              alt={block.caption || 'Note attachment'}
              className="note-attached-img"
            />
          </div>
        </div>
      )}

      <input
        type="text"
        className="diagram-caption-input"
        style={{ fontFamily, color: inkHex }}
        placeholder="Add image caption (e.g. Fig 2. Lab Setup Photo)..."
        value={block.caption || ''}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
      />
    </div>
  );
}
