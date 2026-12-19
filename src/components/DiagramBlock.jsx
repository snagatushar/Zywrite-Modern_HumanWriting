import React, { memo, useEffect, useRef, useState, useCallback } from 'react';
import {
  Pencil,
  Highlighter,
  Eraser,
  Square,
  Circle,
  ArrowUpRight,
  Minus,
  Diamond,
  Type,
  Undo2,
  Redo2,
  Trash2,
  ImagePlus,
  Sparkles,
  ChevronUp,
  ChevronDown,
  LayoutTemplate,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { DIAGRAM_PALETTE } from '../constants/styles';
import { validateAndReadImageFile } from './ImageBlock';
import { createId } from '../utils/id';
import { useMediaUrl } from '../utils/useMediaUrl';

const TOOLS = [
  { id: 'pen', label: 'Pen', icon: Pencil },
  { id: 'highlighter', label: 'Marker', icon: Highlighter },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { id: 'rect', label: 'Box', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'diamond', label: 'Diamond', icon: Diamond },
  { id: 'text', label: 'Label', icon: Type },
];

function seededNoise(seedStr, idx) {
  let hash = 2166136261;
  const s = `${seedStr}-${idx}`;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 1000 - 0.5;
}

function drawHandLine(ctx, x1, y1, x2, y2, seed, sketchy) {
  if (!sketchy) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    return;
  }
  const mx = (x1 + x2) / 2 + seededNoise(seed, 1) * 3.5;
  const my = (y1 + y2) / 2 + seededNoise(seed, 2) * 3.5;
  ctx.beginPath();
  ctx.moveTo(x1 + seededNoise(seed, 3) * 1.2, y1 + seededNoise(seed, 4) * 1.2);
  ctx.quadraticCurveTo(mx, my, x2 + seededNoise(seed, 5) * 1.2, y2 + seededNoise(seed, 6) * 1.2);
  ctx.stroke();
}

function drawElement(ctx, el, sketchy, fontFamily) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.tool === 'highlighter') {
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = el.color;
    ctx.lineWidth = (el.width || 2.5) * 5.5;
  } else if (el.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = (el.width || 2.5) * 7;
  } else {
    ctx.strokeStyle = el.color || '#1d4ed8';
    ctx.fillStyle = el.color || '#1d4ed8';
    ctx.lineWidth = el.width || 2.5;
  }

  if (el.tool === 'pen' || el.tool === 'highlighter' || el.tool === 'eraser') {
    const pts = el.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2;
        const yc = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (el.tool === 'line' && el.start && el.end) {
    drawHandLine(ctx, el.start.x, el.start.y, el.end.x, el.end.y, el.id, sketchy);
  } else if (el.tool === 'arrow' && el.start && el.end) {
    const { x: x1, y: y1 } = el.start;
    const { x: x2, y: y2 } = el.end;
    drawHandLine(ctx, x1, y1, x2, y2, el.id, sketchy);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 12 + (el.width || 2) * 1.2;
    drawHandLine(
      ctx,
      x2,
      y2,
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6),
      `${el.id}-a1`,
      sketchy
    );
    drawHandLine(
      ctx,
      x2,
      y2,
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6),
      `${el.id}-a2`,
      sketchy
    );
  } else if (el.tool === 'rect' && el.start && el.end) {
    const x1 = el.start.x;
    const y1 = el.start.y;
    const x2 = el.end.x;
    const y2 = el.end.y;
    drawHandLine(ctx, x1, y1, x2, y1, `${el.id}-t`, sketchy);
    drawHandLine(ctx, x2, y1, x2, y2, `${el.id}-r`, sketchy);
    drawHandLine(ctx, x2, y2, x1, y2, `${el.id}-b`, sketchy);
    drawHandLine(ctx, x1, y2, x1, y1, `${el.id}-l`, sketchy);
  } else if (el.tool === 'diamond' && el.start && el.end) {
    const cx = (el.start.x + el.end.x) / 2;
    const cy = (el.start.y + el.end.y) / 2;
    drawHandLine(ctx, cx, el.start.y, el.end.x, cy, `${el.id}-d1`, sketchy);
    drawHandLine(ctx, el.end.x, cy, cx, el.end.y, `${el.id}-d2`, sketchy);
    drawHandLine(ctx, cx, el.end.y, el.start.x, cy, `${el.id}-d3`, sketchy);
    drawHandLine(ctx, el.start.x, cy, cx, el.start.y, `${el.id}-d4`, sketchy);
  } else if (el.tool === 'circle' && el.start && el.end) {
    const cx = (el.start.x + el.end.x) / 2;
    const cy = (el.start.y + el.end.y) / 2;
    const rx = Math.abs(el.end.x - el.start.x) / 2;
    const ry = Math.abs(el.end.y - el.start.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
    if (sketchy && rx > 6 && ry > 6) {
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(
        cx + seededNoise(el.id, 7) * 2,
        cy + seededNoise(el.id, 8) * 2,
        rx + 1.2,
        ry - 1.0,
        seededNoise(el.id, 9) * 0.06,
        0.2,
        Math.PI * 2.05
      );
      ctx.stroke();
    }
  } else if (el.tool === 'text' && el.start && el.text) {
    ctx.font = `600 20px ${fontFamily || "'Caveat', cursive"}`;
    ctx.fillStyle = el.color || '#1d4ed8';
    ctx.fillText(el.text, el.start.x, el.start.y);
  }

  ctx.restore();
}

function makeTemplateElements(templateKey, width, height) {
  const idBase = createId('tpl');
  if (templateKey === 'axes') {
    return [
      {
        id: `${idBase}-y`,
        tool: 'arrow',
        color: '#111827',
        width: 2.2,
        start: { x: 70, y: height - 35 },
        end: { x: 70, y: 28 },
      },
      {
        id: `${idBase}-x`,
        tool: 'arrow',
        color: '#111827',
        width: 2.2,
        start: { x: 52, y: height - 50 },
        end: { x: width - 45, y: height - 50 },
      },
      {
        id: `${idBase}-ly`,
        tool: 'text',
        color: '#111827',
        start: { x: 35, y: 40 },
        text: 'Y',
      },
      {
        id: `${idBase}-lx`,
        tool: 'text',
        color: '#111827',
        start: { x: width - 55, y: height - 25 },
        text: 'X',
      },
    ];
  }
  if (templateKey === 'flowchart') {
    const cx = Math.round(width / 2);
    return [
      {
        id: `${idBase}-b1`,
        tool: 'rect',
        color: '#1d4ed8',
        width: 2.2,
        start: { x: cx - 80, y: 25 },
        end: { x: cx + 80, y: 75 },
      },
      {
        id: `${idBase}-a1`,
        tool: 'arrow',
        color: '#111827',
        width: 2,
        start: { x: cx, y: 76 },
        end: { x: cx, y: 118 },
      },
      {
        id: `${idBase}-d1`,
        tool: 'diamond',
        color: '#7e22ce',
        width: 2.2,
        start: { x: cx - 75, y: 120 },
        end: { x: cx + 75, y: 195 },
      },
      {
        id: `${idBase}-a2`,
        tool: 'arrow',
        color: '#15803d',
        width: 2,
        start: { x: cx + 76, y: 158 },
        end: { x: cx + 165, y: 158 },
      },
      {
        id: `${idBase}-b2`,
        tool: 'rect',
        color: '#15803d',
        width: 2.2,
        start: { x: cx + 166, y: 130 },
        end: { x: cx + 286, y: 185 },
      },
    ];
  }
  if (templateKey === 'venn') {
    const cx = Math.round(width / 2);
    const cy = Math.round(height / 2);
    return [
      {
        id: `${idBase}-c1`,
        tool: 'circle',
        color: '#1d4ed8',
        width: 2.4,
        start: { x: cx - 155, y: cy - 85 },
        end: { x: cx + 25, y: cy + 85 },
      },
      {
        id: `${idBase}-c2`,
        tool: 'circle',
        color: '#dc2626',
        width: 2.4,
        start: { x: cx - 25, y: cy - 85 },
        end: { x: cx + 155, y: cy + 85 },
      },
    ];
  }
  return [];
}

const DiagramBlock = memo(function DiagramBlock({
  block,
  fontFamily,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const canvasRef = useRef(null);
  const bgImgRef = useRef(null);
  const fileInputRef = useRef(null);
  const textPromptInputRef = useRef(null);
  const bgUrl = useMediaUrl(block.backgroundImage);

  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#1d4ed8');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [redoStack, setRedoStack] = useState([]);
  const [hasDraft, setHasDraft] = useState(false);
  const [textPrompt, setTextPrompt] = useState(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const draftRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    if (textPrompt) {
      textPromptInputRef.current?.focus();
    }
  }, [textPrompt]);

  const elements = block.elements || [];
  const sketchy = block.sketchy !== false;
  const height = block.height || 280;
  const canvasWidth = 760;

  // Load background image if attached
  useEffect(() => {
    if (!bgUrl) {
      bgImgRef.current = null;
      redraw();
      return undefined;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      bgImgRef.current = img;
      redraw();
    };
    img.src = bgUrl;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
      img.src = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgUrl]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (bgImgRef.current) {
      const img = bgImgRef.current;
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      ctx.restore();
    }

    for (const el of elements) {
      drawElement(ctx, el, sketchy, fontFamily);
    }
    if (draftRef.current) {
      drawElement(ctx, draftRef.current, sketchy, fontFamily);
    }
  }, [elements, sketchy, fontFamily]);

  useEffect(() => {
    redraw();
  }, [redraw, height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      bgImgRef.current = null;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  const scheduleRedraw = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      redraw();
    });
  };

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e) => {
    if (e.button && e.button !== 0) return;
    onFocusBlock?.(block.id);
    const pt = getCoords(e);

    if (tool === 'text') {
      setTextPrompt({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    const id = createId('el');
    if (tool === 'pen' || tool === 'highlighter' || tool === 'eraser') {
      draftRef.current = {
        id,
        tool,
        color,
        width: strokeWidth,
        points: [pt],
      };
    } else {
      draftRef.current = {
        id,
        tool,
        color,
        width: strokeWidth,
        start: pt,
        end: pt,
      };
    }
    setHasDraft(true);
    scheduleRedraw();
  };

  const handlePointerMove = (e) => {
    const draft = draftRef.current;
    if (!draft) return;
    const pt = getCoords(e);
    if (draft.points) {
      const last = draft.points[draft.points.length - 1];
      if (last) {
        const dx = pt.x - last.x;
        const dy = pt.y - last.y;
        if (dx * dx + dy * dy < 9) return;
      }
      if (draft.points.length < 2000) {
        draft.points.push(pt);
      }
    } else {
      draft.end = pt;
    }
    scheduleRedraw();
  };

  const commitDraft = () => {
    const draft = draftRef.current;
    if (!draft) return;
    draftRef.current = null;
    setHasDraft(false);
    setRedoStack([]);
    onChange({ ...block, elements: [...elements.slice(-1999), draft] });
  };

  const handleUndo = () => {
    if (elements.length === 0) return;
    const popped = elements[elements.length - 1];
    setRedoStack((prev) => [...prev.slice(-39), popped]);
    onChange({ ...block, elements: elements.slice(0, -1) });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    onChange({ ...block, elements: [...elements.slice(-1999), restored] });
  };

  const handleClear = () => {
    if (elements.length === 0 && !block.backgroundImage) return;
    setRedoStack([]);
    onChange({ ...block, elements: [], backgroundImage: null });
  };

  const handleTemplateApply = (key) => {
    const tplElements = makeTemplateElements(key, canvasWidth, height);
    setRedoStack([]);
    onChange({ ...block, elements: [...elements, ...tplElements] });
    setShowTemplates(false);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    validateAndReadImageFile(
      file,
      (dataUrl) => onChange({ ...block, backgroundImage: dataUrl }),
      (errMsg) => window.alert(errMsg)
    );
  };

  const handleCommitTextLabel = () => {
    if (textPrompt && textPrompt.value.trim()) {
      const el = {
        id: createId('el'),
        tool: 'text',
        color,
        width: strokeWidth,
        start: { x: textPrompt.x, y: textPrompt.y },
        text: textPrompt.value.trim().slice(0, 500),
      };
      onChange({ ...block, elements: [...elements.slice(-1999), el] });
      setRedoStack([]);
    }
    setTextPrompt(null);
  };

  return (
    <div
      data-block-id={block.id}
      className="note-diagram-card"
      onFocusCapture={() => onFocusBlock?.(block.id)}
    >
      <div className="diagram-toolbar no-print">
        <div className="diagram-tool-group">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                className={`diag-btn ${tool === t.id ? 'active' : ''}`}
                onClick={() => setTool(t.id)}
              >
                <Icon size={15} />
              </button>
            );
          })}
        </div>

        <div className="diagram-divider" />

        <div className="diagram-color-group">
          {DIAGRAM_PALETTE.map((c) => (
            <button
              key={c.hex}
              type="button"
              title={c.name}
              className={`diag-swatch ${color === c.hex ? 'active' : ''}`}
              style={{ backgroundColor: c.hex }}
              onClick={() => {
                setColor(c.hex);
                if (tool === 'eraser') setTool('pen');
              }}
            />
          ))}
        </div>

        <div className="diagram-divider" />

        <select
          className="diag-size-select"
          value={strokeWidth}
          onChange={(e) => setStrokeWidth(Number(e.target.value))}
          title="Pen thickness"
        >
          <option value={1.6}>Fine</option>
          <option value={2.5}>Medium</option>
          <option value={4}>Bold</option>
        </select>

        <button
          type="button"
          className={`diag-btn ${sketchy ? 'active-soft' : ''}`}
          title="Hand-drawn sketchy wobble on shapes & arrows"
          onClick={() => onChange({ ...block, sketchy: !sketchy })}
        >
          <Sparkles size={14} />
          <span className="diag-btn-text">Sketchy</span>
        </button>

        <div className="diagram-template-wrap">
          <button
            type="button"
            className="diag-btn"
            title="Insert diagram starter template"
            onClick={() => setShowTemplates((s) => !s)}
          >
            <LayoutTemplate size={14} />
            <span className="diag-btn-text">Templates</span>
          </button>
          {showTemplates && (
            <div className="template-popover">
              <button type="button" onClick={() => handleTemplateApply('axes')}>
                XY Graph Axes
              </button>
              <button type="button" onClick={() => handleTemplateApply('flowchart')}>
                Flowchart Starter
              </button>
              <button type="button" onClick={() => handleTemplateApply('venn')}>
                Venn Diagram
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="diag-btn"
          title="Upload reference image to sketch over"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={14} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={handleImageUpload}
        />

        <div className="diagram-spacer" />

        <button
          type="button"
          className="diag-btn"
          title="Undo stroke"
          disabled={elements.length === 0}
          onClick={handleUndo}
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="diag-btn"
          title="Redo stroke"
          disabled={redoStack.length === 0}
          onClick={handleRedo}
        >
          <Redo2 size={14} />
        </button>
        <button
          type="button"
          className="diag-btn"
          title={height > 320 ? 'Compact canvas' : 'Expand canvas height'}
          onClick={() =>
            onChange({ ...block, height: height >= 420 ? 240 : height + 90 })
          }
        >
          {height >= 420 ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
        <button type="button" className="diag-btn" title="Clear sketch" onClick={handleClear}>
          Clear
        </button>

        <div className="diagram-divider" />

        <button
          type="button"
          className="diag-btn"
          disabled={isFirst}
          title="Move diagram up"
          onClick={() => onMoveUp(block.id, -1)}
        >
          <ChevronUp size={14} />
        </button>
        <button
          type="button"
          className="diag-btn"
          disabled={isLast}
          title="Move diagram down"
          onClick={() => onMoveDown(block.id, 1)}
        >
          <ChevronDown size={14} />
        </button>
        <button
          type="button"
          className="diag-btn danger"
          title="Delete diagram block"
          onClick={() => onDelete(block.id)}
        >
          <Trash2 size={14} />
        </button>
      </div>

      <div className="diagram-canvas-stage" style={{ position: 'relative' }}>
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={height}
          className={`diagram-canvas tool-${tool}`}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={commitDraft}
          onMouseLeave={commitDraft}
          onTouchStart={(e) => {
            e.preventDefault();
            handlePointerDown(e);
          }}
          onTouchMove={(e) => {
            e.preventDefault();
            handlePointerMove(e);
          }}
          onTouchEnd={commitDraft}
        />

        {elements.length === 0 && !block.backgroundImage && !hasDraft && (
          <div className="diagram-empty-hint no-print">
            Draw freely with Pen / Arrows / Boxes, or pick a Template above
          </div>
        )}

        {textPrompt && (
          <div
            className="diagram-text-input-float no-print"
            style={{
              left: `${(textPrompt.x / canvasWidth) * 100}%`,
              top: `${(textPrompt.y / height) * 100}%`,
            }}
          >
            <input
              ref={textPromptInputRef}
              type="text"
              placeholder="Type label & press Enter..."
              style={{ fontFamily, color }}
              value={textPrompt.value}
              onChange={(e) => setTextPrompt({ ...textPrompt, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitTextLabel();
                if (e.key === 'Escape') setTextPrompt(null);
              }}
              onBlur={handleCommitTextLabel}
            />
          </div>
        )}
      </div>

      <input
        type="text"
        className="diagram-caption-input"
        style={{ fontFamily }}
        placeholder="Add figure caption (e.g. Fig 1. Circuit Diagram)..."
        value={block.caption || ''}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
      />
    </div>
  );
});

export default DiagramBlock;
