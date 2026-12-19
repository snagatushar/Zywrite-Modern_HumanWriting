import React, { memo, useEffect, useRef } from 'react';
import PaperSvgBackdrop from './PaperSvgBackdrop';
import { HANDWRITING_FONTS, INK_COLORS } from '../constants/styles';
import { useMediaUrl } from '../utils/useMediaUrl';
import {
  buildSafeDomFragment,
  plainTextToSafeHtml,
  sanitizeRichHtml,
  htmlToPlainText,
} from '../utils/sanitizeHtml';

function BookMediaImage({ src, alt, className }) {
  const url = useMediaUrl(src);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} />;
}

function SafeHtmlBlock({ html, className, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.replaceChildren(buildSafeDomFragment(html));
  }, [html]);

  return <div ref={ref} className={className} style={style} />;
}

/**
 * Splits a sanitized rich HTML block into an array of single-line HTML strings
 * so long paragraphs flow naturally from Left Page -> Right Page -> Next Spread.
 */
function splitRichHtmlIntoLines(rawHtml, rawContent) {
  const safe = rawHtml ? sanitizeRichHtml(rawHtml) : plainTextToSafeHtml(rawContent || '');
  if (!safe) return [''];
  if (typeof DOMParser === 'undefined') {
    return (rawContent || '').split('\n');
  }

  const frag = buildSafeDomFragment(safe);
  const lines = [''];

  const appendHtml = (chunk) => {
    lines[lines.length - 1] += chunk;
  };

  const pushNewLine = () => {
    lines.push('');
  };

  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = (node.textContent || '').split('\n');
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) pushNewLine();
        const span = document.createElement('span');
        span.textContent = parts[i];
        appendHtml(span.innerHTML);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName.toUpperCase();
    if (tag === 'BR') {
      pushNewLine();
      return;
    }
    if (tag === 'DIV' || tag === 'P') {
      if (lines[lines.length - 1] !== '') pushNewLine();
      for (const child of Array.from(node.childNodes)) {
        walk(child);
      }
      pushNewLine();
      return;
    }

    // Inline element (SPAN, U, B, I, etc.): if it contains <br>, split inside; otherwise keep outerHTML
    if (node.querySelector('br')) {
      const innerFrag = document.createDocumentFragment();
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.ELEMENT_NODE && child.tagName.toUpperCase() === 'BR') {
          if (innerFrag.childNodes.length > 0) {
            const clone = node.cloneNode(false);
            clone.appendChild(innerFrag);
            appendHtml(clone.outerHTML);
          }
          pushNewLine();
        } else {
          innerFrag.appendChild(child.cloneNode(true));
        }
      }
      if (innerFrag.childNodes.length > 0) {
        const clone = node.cloneNode(false);
        clone.appendChild(innerFrag);
        appendHtml(clone.outerHTML);
      }
    } else {
      appendHtml(node.outerHTML);
    }
  };

  for (const child of Array.from(frag.childNodes)) {
    walk(child);
  }

  while (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines.length > 0 ? lines : [''];
}

export function buildBookSpreads(note, sheetEl, noteStyle) {
  if (!note) return [];

  const fontMeta =
    HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0];

  // Capture rendered canvas images directly from the live DOM using a safe Map (no prototype-key issues)
  const canvasImages = new Map();
  if (sheetEl) {
    const diagramCards = sheetEl.querySelectorAll('.note-diagram-card');
    const diagramBlocks = (note.blocks || []).filter((b) => b.type === 'diagram');
    diagramCards.forEach((card, idx) => {
      const canvas = card.querySelector('canvas');
      const blk = diagramBlocks[idx];
      if (canvas && blk) {
        try {
          canvasImages.set(blk.id, canvas.toDataURL('image/png'));
        } catch {
          // ignore tainted canvas if any
        }
      }
    });
  }

  const PAGE_HEIGHT_FIRST = 490;
  const PAGE_HEIGHT_NEXT = 575;
  const CONTENT_WIDTH_PX = 420;

  const pages = [[]];
  let usedH = 0;
  let chunkSeq = 0;

  const maxHForCurrent = () => (pages.length === 1 ? PAGE_HEIGHT_FIRST : PAGE_HEIGHT_NEXT);
  const startNewPage = () => {
    pages.push([]);
    usedH = 0;
  };

  for (const block of note.blocks || []) {
    if (block.type === 'text') {
      const blockFontMeta =
        (block.fontId && HANDWRITING_FONTS.find((f) => f.id === block.fontId)) || fontMeta;
      const baseSize = block.fontSize || noteStyle.fontSize;
      const computedSize = Math.round(baseSize * (blockFontMeta?.sizeScale || 1));
      const lineHeight = Math.max(
        blockFontMeta?.lineHeight || 32,
        Math.ceil(computedSize * 1.28)
      );
      const charsPerLine = Math.max(18, Math.floor(CONTENT_WIDTH_PX / (computedSize * 0.48)));

      const htmlLines = splitRichHtmlIntoLines(block.html, block.content);
      let chunkLines = [];

      const flushChunk = () => {
        if (chunkLines.length === 0) return;
        chunkSeq += 1;
        pages[pages.length - 1].push({
          id: `${block.id}-p${pages.length}-c${chunkSeq}`,
          type: 'text',
          fontMeta: blockFontMeta,
          computedSize,
          lineHeight,
          html: chunkLines.join('<br>'),
        });
        chunkLines = [];
      };

      for (const htmlLine of htmlLines) {
        const plainLen = htmlToPlainText(htmlLine).length;
        const visualRows = Math.max(1, Math.ceil(plainLen / charsPerLine));
        const linePx = visualRows * lineHeight;

        if (usedH + linePx > maxHForCurrent() && (chunkLines.length > 0 || pages[pages.length - 1].length > 0)) {
          flushChunk();
          startNewPage();
        }
        chunkLines.push(htmlLine);
        usedH += linePx;
      }
      flushChunk();
      usedH += 12;
    } else if (block.type === 'diagram') {
      const h = Math.min(340, (block.height || 270) * 0.65) + 46;
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push({
        ...block,
        type: 'diagram-img',
        dataUrl: canvasImages.get(block.id) || null,
      });
      usedH += h + 12;
    } else if (block.type === 'image' && block.src) {
      const h = 230;
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push(block);
      usedH += h + 12;
    } else if (block.type === 'table') {
      const rowCount = (block.rows || []).length;
      const h = 54 + (rowCount + 1) * 46;
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push(block);
      usedH += h + 12;
    } else if (block.type === 'sticky') {
      const lines = Math.max(2, (block.content || '').split('\n').length);
      const h = 44 + lines * 26;
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push(block);
      usedH += h + 12;
    } else if (block.type === 'checklist') {
      const itemCount = Math.max(1, (block.items || []).length);
      const h = 42 + itemCount * 28;
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push(block);
      usedH += h + 12;
    } else if (block.type === 'code') {
      const lines = Math.max(3, (block.content || '').split('\n').length);
      const h = 50 + Math.min(340, lines * 20);
      if (usedH + h > maxHForCurrent() && pages[pages.length - 1].length > 0) {
        startNewPage();
      }
      pages[pages.length - 1].push(block);
      usedH += h + 12;
    }
  }

  // Pair pages into 2-page open book spreads (Left + Right)
  const spreads = [];
  for (let i = 0; i < pages.length; i += 2) {
    spreads.push({
      left: { pageNum: i + 1, blocks: pages[i] },
      right: { pageNum: i + 2, blocks: pages[i + 1] || [] },
    });
  }
  return spreads;
}

const BookPrintView = memo(function BookPrintView({
  spreads,
  note,
  subject,
  noteStyle,
}) {
  if (!note || !spreads || spreads.length === 0) return null;

  const fontMeta =
    HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0];
  const inkMeta =
    INK_COLORS.find((c) => c.id === noteStyle.inkId) || INK_COLORS[0];

  const renderBookPage = (page, side) => {
    const isFirstPage = page.pageNum === 1;
    return (
      <div className={`book-page ${side} paper-${noteStyle.paperId}`}>
        <PaperSvgBackdrop paperId={noteStyle.paperId} />

        <div className="book-page-inner">
          {isFirstPage ? (
            <>
              <div className="book-meta-bar">
                <span className="book-subj-tag">
                  {subject?.icon} {subject?.name}
                </span>
                <span
                  className="book-date"
                  style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                >
                  {new Date(note.updatedAt || Date.now()).toLocaleDateString()}
                </span>
              </div>
              <div
                className="book-note-title"
                style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
              >
                {note.title || 'Untitled Note'}
              </div>
            </>
          ) : (
            <div className="book-running-head">
              <span>{subject?.name}</span>
              <span>{note.title || 'Untitled Note'}</span>
            </div>
          )}

          <div className="book-page-blocks">
            {page.blocks.map((blk) => {
              if (blk.type === 'text') {
                return (
                  <div
                    key={blk.id}
                    className="ruled-lines-wrapper book-ruled-wrap"
                    style={{ '--rule-h': `${blk.lineHeight}px` }}
                  >
                    {noteStyle.paperId === 'ruled' && (
                      <svg className="ruled-lines-svg" aria-hidden="true">
                        <defs>
                          <pattern
                            id={`zy-book-rule-${blk.id}`}
                            width="16"
                            height={blk.lineHeight}
                            patternUnits="userSpaceOnUse"
                            y="-2"
                          >
                            <line
                              x1="0"
                              y1={blk.lineHeight - 1}
                              x2="16"
                              y2={blk.lineHeight - 1}
                              stroke="#bfdbfe"
                              strokeWidth="1.2"
                            />
                          </pattern>
                        </defs>
                        <rect
                          width="100%"
                          height="100%"
                          fill={`url(#zy-book-rule-${blk.id})`}
                        />
                      </svg>
                    )}
                    <SafeHtmlBlock
                      html={blk.html}
                      className="handwritten-rich-editor book-text-body"
                      style={{
                        fontFamily: blk.fontMeta.family,
                        fontSize: `${blk.computedSize}px`,
                        lineHeight: `${blk.lineHeight}px`,
                        color: inkMeta.hex,
                      }}
                    />
                  </div>
                );
              }

              if (blk.type === 'diagram-img') {
                return (
                  <div key={blk.id} className="book-diagram-box">
                    {blk.dataUrl && (
                      <img
                        src={blk.dataUrl}
                        alt={blk.caption || 'Diagram'}
                        className="book-diagram-img"
                      />
                    )}
                    {blk.caption && (
                      <div
                        className="book-caption"
                        style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                      >
                        {blk.caption}
                      </div>
                    )}
                  </div>
                );
              }

              if (blk.type === 'image' && blk.src) {
                return (
                  <div key={blk.id} className="book-image-box">
                    <BookMediaImage
                      src={blk.src}
                      alt={blk.caption || 'Image'}
                      className="book-attached-img"
                    />
                    {blk.caption && (
                      <div
                        className="book-caption"
                        style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                      >
                        {blk.caption}
                      </div>
                    )}
                  </div>
                );
              }

              if (blk.type === 'table') {
                const headers = blk.headers || ['Advantages', 'Disadvantages'];
                return (
                  <div key={blk.id} className="book-table-box">
                    {blk.title && (
                      <div
                        className="book-table-title"
                        style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                      >
                        {blk.title}
                      </div>
                    )}
                    <table className="hand-table book-hand-table">
                      <thead>
                        <tr>
                          {headers.map((h, i) => (
                            <th
                              key={i}
                              style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(blk.rows || []).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {headers.map((_, cIdx) => (
                              <td
                                key={cIdx}
                                style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                              >
                                {row[cIdx] || ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              if (blk.type === 'sticky') {
                return (
                  <div key={blk.id} className="book-sticky-box">
                    {blk.label && (
                      <div
                        className="book-sticky-label"
                        style={{ fontFamily: fontMeta.family }}
                      >
                        {blk.label}
                      </div>
                    )}
                    <div
                      className="book-sticky-text"
                      style={{ fontFamily: fontMeta.family }}
                    >
                      {blk.content}
                    </div>
                  </div>
                );
              }

              if (blk.type === 'checklist') {
                return (
                  <div key={blk.id} className="book-checklist-box">
                    {blk.title && (
                      <div
                        className="book-sticky-label"
                        style={{ fontFamily: fontMeta.family }}
                      >
                        {blk.title}
                      </div>
                    )}
                    {(blk.items || []).map((it) => (
                      <div
                        key={it.id}
                        className="book-check-row"
                        style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                      >
                        <span>{it.done ? '☑' : '☐'}</span>
                        <span style={it.done ? { textDecoration: 'line-through', opacity: 0.7 } : undefined}>
                          {it.text}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              }

              if (blk.type === 'code') {
                return (
                  <div key={blk.id} className="book-code-box">
                    <div className="book-code-head">
                      {blk.language || 'Code'}
                      {blk.title ? ` — ${blk.title}` : ''}
                    </div>
                    <pre className="book-code-pre">{blk.content || ''}</pre>
                  </div>
                );
              }

              return null;
            })}
          </div>
        </div>

        <div
          className={`book-page-num ${side}`}
          style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
        >
          Page {page.pageNum}
        </div>
      </div>
    );
  };

  return (
    <div className="book-print-root" aria-hidden="true">
      {spreads.map((spread, idx) => (
        <div
          key={spread.left.pageNum}
          className={`book-spread-row ${idx === spreads.length - 1 ? 'last-spread' : ''}`}
        >
          {renderBookPage(spread.left, 'left')}
          <div className="book-spine-gutter" />
          {renderBookPage(spread.right, 'right')}
        </div>
      ))}
    </div>
  );
});

export default BookPrintView;
