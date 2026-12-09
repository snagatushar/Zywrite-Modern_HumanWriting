import React, { memo, useRef, useState } from 'react';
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
  { id: 'sm', label: 'S', width: '38%' },
  { id: 'md', label: 'M', width: '62%' },
  { id: 'lg', label: 'L', width: '84%' },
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

const ImageBlock = memo(function ImageBlock({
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
  const align = block.align || 'left';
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
      className={`note-image-bare ${!block.src ? 'is-empty' : ''} ${dragActive ? 'drag-over' : ''}`}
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

      {!block.src ? (
        <div className="image-empty-box no-print">
          <div className="image-empty-top">
            <span className="image-empty-label">Add Image</span>
            <button
              type="button"
              className="diag-btn danger"
              onClick={() => onDelete(block.id)}
              title="Remove image slot"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div
            className="image-drop-placeholder"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={24} className="accent-icon" />
            <div className="drop-title">Click to choose an image, or drag &amp; drop here</div>
            <div className="drop-sub">
              PNG, JPG, WebP, GIF (max 5 MB) · Tip: Paste screenshots directly with Ctrl+V
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="image-float-toolbar no-print">
            <button
              type="button"
              className="diag-btn"
              onClick={() => fileInputRef.current?.click()}
              title="Replace image"
            >
              <RefreshCw size={12} />
            </button>

            <div className="diagram-divider" />

            {SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`diag-btn ${sizeKey === opt.id ? 'active' : ''}`}
                onClick={() => onChange({ ...block, size: opt.id })}
                title={`Width ${opt.width}`}
              >
                {opt.label}
              </button>
            ))}

            <div className="diagram-divider" />

            <button
              type="button"
              className={`diag-btn ${align === 'left' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'left' })}
              title="Align left"
            >
              <AlignLeft size={12} />
            </button>
            <button
              type="button"
              className={`diag-btn ${align === 'center' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'center' })}
              title="Align center"
            >
              <AlignCenter size={12} />
            </button>
            <button
              type="button"
              className={`diag-btn ${align === 'right' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'right' })}
              title="Align right"
            >
              <AlignRight size={12} />
            </button>

            <div className="diagram-divider" />

            <button
              type="button"
              className="diag-btn"
              disabled={isFirst}
              onClick={() => onMoveUp(block.id, -1)}
              title="Move image up"
            >
              <ChevronUp size={13} />
            </button>
            <button
              type="button"
              className="diag-btn"
              disabled={isLast}
              onClick={() => onMoveDown(block.id, 1)}
              title="Move image down"
            >
              <ChevronDown size={13} />
            </button>
            <button
              type="button"
              className="diag-btn danger"
              onClick={() => onDelete(block.id)}
              title="Delete image"
            >
              <Trash2 size={13} />
            </button>
          </div>

          <div className={`image-stage-bare align-${align}`}>
            <img
              src={block.src}
              alt={block.caption || 'Note image'}
              className="note-attached-img-bare"
              style={{ width: sizeMeta.width, ...microStyle }}
            />
          </div>

          <input
            type="text"
            className={`image-caption-bare ${block.caption ? 'has-caption' : 'no-print'}`}
            style={{ fontFamily, color: inkHex }}
            placeholder="Optional caption..."
            value={block.caption || ''}
            onChange={(e) => onChange({ ...block, caption: e.target.value })}
          />
        </>
      )}
    </div>
  );
});

export default ImageBlock;
