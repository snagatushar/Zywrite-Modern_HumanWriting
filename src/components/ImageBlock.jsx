import React, { memo, useRef, useState } from 'react';
import {
  ImagePlus,
  Trash2,
  ChevronUp,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  WrapText,
  GripVertical,
  RefreshCw,
} from 'lucide-react';
import { getHumanMicroStyle } from '../utils/humanizer';
import {
  extractClipboardImageFile,
  processAndStoreImageFile,
} from '../utils/mediaStore';
import { useMediaUrl } from '../utils/useMediaUrl';

const SIZE_OPTIONS = [
  { id: 'sm', label: 'S', width: '38%' },
  { id: 'md', label: 'M', width: '62%' },
  { id: 'lg', label: 'L', width: '84%' },
  { id: 'full', label: 'Full', width: '100%' },
];

export function validateAndReadImageFile(file, onSuccess, onError) {
  if (!file) return;
  processAndStoreImageFile(file)
    .then((refOrDataUrl) => {
      if (refOrDataUrl) onSuccess?.(refOrDataUrl);
    })
    .catch((err) => {
      onError?.(err?.message || 'Could not process image.');
    });
}

const ImageBlock = memo(function ImageBlock({
  block,
  fontFamily,
  inkHex,
  humanize,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const displayUrl = useMediaUrl(block.src);

  const sizeKey = block.size || 'md';
  const align = block.align || 'left';
  const wrap = block.wrap || 'none';
  const sizeMeta = SIZE_OPTIONS.find((s) => s.id === sizeKey) || SIZE_OPTIONS[1];
  const microStyle = getHumanMicroStyle(block.id, humanize, { allowRotate: true });

  const handleFile = (file) => {
    validateAndReadImageFile(
      file,
      (refOrDataUrl) => onChange({ ...block, src: refOrDataUrl }),
      (errMsg) => window.alert(errMsg)
    );
  };

  const handlePasteInsideSlot = (e) => {
    if (block.src) return;
    const file = extractClipboardImageFile(e.clipboardData);
    if (!file) return;
    e.preventDefault();
    e.stopPropagation();
    handleFile(file);
  };

  const wrapClass = wrap === 'left' ? 'wrap-left' : wrap === 'right' ? 'wrap-right' : '';

  return (
    <div
      data-block-id={block.id}
      tabIndex={!block.src ? 0 : undefined}
      className={`note-image-bare ${wrapClass} ${!block.src ? 'is-empty' : ''} ${
        dragActive ? 'drag-over' : ''
      }`}
      onMouseDown={() => onFocusBlock?.(block.id)}
      onFocus={() => onFocusBlock?.(block.id)}
      onPaste={handlePasteInsideSlot}
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer?.types || []);
        if (types.includes('Files')) {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(true);
        }
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        const file = e.dataTransfer?.files?.[0];
        if (file && file.type?.startsWith('image/')) {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(false);
          handleFile(file);
        } else {
          setDragActive(false);
        }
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
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/zywrite-block-id', block.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              title="Drag to move this image to another spot on the page"
            >
              <GripVertical size={12} />
            </button>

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
              className={`diag-btn ${wrap === 'none' && align === 'left' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'left', wrap: 'none' })}
              title="Align left"
            >
              <AlignLeft size={12} />
            </button>
            <button
              type="button"
              className={`diag-btn ${wrap === 'none' && align === 'center' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'center', wrap: 'none' })}
              title="Align center"
            >
              <AlignCenter size={12} />
            </button>
            <button
              type="button"
              className={`diag-btn ${wrap === 'none' && align === 'right' ? 'active' : ''}`}
              onClick={() => onChange({ ...block, align: 'right', wrap: 'none' })}
              title="Align right"
            >
              <AlignRight size={12} />
            </button>
            <button
              type="button"
              className={`diag-btn ${wrap !== 'none' ? 'active' : ''}`}
              onClick={() => {
                const nextWrap =
                  wrap === 'none' ? 'right' : wrap === 'right' ? 'left' : 'none';
                const nextSize =
                  nextWrap !== 'none' && (sizeKey === 'full' || sizeKey === 'lg')
                    ? 'sm'
                    : sizeKey;
                onChange({ ...block, wrap: nextWrap, size: nextSize });
              }}
              title="Wrap text alongside image (Off -> Right -> Left)"
            >
              <WrapText size={12} />
              <span>
                {wrap === 'right' ? 'Wrap R' : wrap === 'left' ? 'Wrap L' : 'Wrap'}
              </span>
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
            {displayUrl ? (
              <img
                src={displayUrl}
                alt={block.caption || 'Note image'}
                loading="lazy"
                decoding="async"
                className="note-attached-img-bare"
                style={
                  wrap === 'none'
                    ? { width: sizeMeta.width, ...microStyle }
                    : { width: '100%', ...microStyle }
                }
              />
            ) : (
              <div className="drop-sub" style={{ padding: '16px 0' }}>
                Loading image...
              </div>
            )}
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
