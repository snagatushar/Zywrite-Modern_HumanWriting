import React, { memo, useEffect, useRef } from 'react';
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { humanizePastedText, getHumanMicroStyle } from '../utils/humanizer';
import { HANDWRITING_FONTS } from '../constants/styles';
import {
  sanitizeRichHtml,
  plainTextToSafeHtml,
  htmlToPlainText,
  buildSafeDomFragment,
} from '../utils/sanitizeHtml';
import { extractClipboardImageFile } from '../utils/mediaStore';
import { validateAndReadImageFile } from './ImageBlock';

const TextBlock = memo(function TextBlock({
  block,
  fontMeta,
  inkHex,
  fontSize,
  paperId,
  humanize,
  isFocused,
  onFocusBlock,
  registerActions,
  onChange,
  onInsertDiagramAtCursor,
  onInsertImageAtCursor,
  onInsertStickyAfter,
  onInsertTableAfter,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  canDelete,
}) {
  const editorRef = useRef(null);
  const lastHtmlRef = useRef('');
  const lastSyncTokenRef = useRef(block.syncToken || 0);
  const savedRangeRef = useRef(null);
  const emitTimerRef = useRef(null);
  const latestBlockRef = useRef(block);
  latestBlockRef.current = block;

  const effectiveFontMeta =
    (block.fontId && HANDWRITING_FONTS.find((f) => f.id === block.fontId)) || fontMeta;
  const activeBlockBaseSize = block.fontSize || fontSize;
  const computedSize = Math.round(activeBlockBaseSize * (effectiveFontMeta?.sizeScale || 1));
  const lineHeight = Math.max(
    effectiveFontMeta?.lineHeight || 32,
    Math.ceil(computedSize * 1.28)
  );

  // Initialize or externally sync DOM nodes ONLY on mount, block switch, or explicit syncToken bump
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const syncChanged = (block.syncToken || 0) !== lastSyncTokenRef.current;
    if ((lastHtmlRef.current === '' && el.childNodes.length === 0) || syncChanged) {
      const wasFocused = document.activeElement === el;
      const initialHtml = block.html
        ? sanitizeRichHtml(block.html)
        : plainTextToSafeHtml(block.content || '');
      el.replaceChildren(buildSafeDomFragment(initialHtml));
      lastHtmlRef.current = el.innerHTML;
      lastSyncTokenRef.current = block.syncToken || 0;

      if (wasFocused && syncChanged) {
        try {
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
          savedRangeRef.current = range.cloneRange();
        } catch {
          // ignore selection placement errors
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id, block.syncToken]);

  const emitChangeImmediate = (meta) => {
    const historyMode = meta?.historyMode || 'checkpoint';
    if (emitTimerRef.current) {
      clearTimeout(emitTimerRef.current);
      emitTimerRef.current = null;
    }
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = el.innerHTML;
    if (rawHtml === lastHtmlRef.current) return;
    lastHtmlRef.current = rawHtml;
    const plain = (el.innerText || '').replace(/\r\n/g, '\n');
    onChange(
      {
        ...latestBlockRef.current,
        html: rawHtml,
        content: plain,
      },
      { historyMode }
    );
  };

  const emitChange = () => {
    if (emitTimerRef.current) clearTimeout(emitTimerRef.current);
    emitTimerRef.current = setTimeout(() => {
      emitChangeImmediate({ historyMode: 'typing' });
    }, 180);
  };

  useEffect(() => {
    const flushNow = () => emitChangeImmediate({ historyMode: 'typing' });
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisChange);
      if (emitTimerRef.current) {
        clearTimeout(emitTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveSelection = () => {
    const el = editorRef.current;
    if (!el || document.activeElement !== el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  useEffect(() => {
    const onSelectionChange = () => {
      if (document.activeElement === editorRef.current) {
        saveSelection();
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return null;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      return sel.getRangeAt(0);
    }
    el.focus();
    if (savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }
    return null;
  };

  /**
   * Safely wraps each selected text run inside inline elements without ever
   * wrapping block-level <div> or <p> elements across multi-line selections.
   */
  const wrapSelectedTextRuns = (range, createWrapper) => {
    if (!range || range.collapsed) return false;
    const el = editorRef.current;
    if (!el) return false;

    const root =
      range.commonAncestorContainer.nodeType === Node.TEXT_NODE
        ? range.commonAncestorContainer.parentNode
        : range.commonAncestorContainer;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        if (!node.nodeValue || !node.nodeValue.length) return NodeFilter.FILTER_REJECT;
        return range.intersectsNode(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) {
      textNodes.push(current);
    }
    if (textNodes.length === 0) return false;

    let firstWrapper = null;
    let lastWrapper = null;

    for (let i = 0; i < textNodes.length; i++) {
      let textNode = textNodes[i];
      let startOff = textNode === range.startContainer ? range.startOffset : 0;
      let endOff =
        textNode === range.endContainer ? range.endOffset : textNode.nodeValue.length;

      if (startOff >= endOff) continue;

      if (endOff < textNode.nodeValue.length) {
        textNode.splitText(endOff);
      }
      if (startOff > 0) {
        textNode = textNode.splitText(startOff);
      }

      const wrapper = createWrapper();
      textNode.parentNode.insertBefore(wrapper, textNode);
      wrapper.appendChild(textNode);

      if (!firstWrapper) firstWrapper = wrapper;
      lastWrapper = wrapper;
    }

    if (firstWrapper && lastWrapper) {
      const sel = window.getSelection();
      const nextRange = document.createRange();
      nextRange.setStartBefore(firstWrapper);
      nextRange.setEndAfter(lastWrapper);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      emitChangeImmediate();
      return true;
    }
    return false;
  };

  const toggleUnderline = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    document.execCommand('underline', false, null);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const toggleWavyUnderline = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;

    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
    const existingWavy = node?.closest?.('.hand-u-wavy');
    if (existingWavy && editorRef.current?.contains(existingWavy)) {
      const parent = existingWavy.parentNode;
      while (existingWavy.firstChild) {
        parent.insertBefore(existingWavy.firstChild, existingWavy);
      }
      existingWavy.remove();
      emitChangeImmediate({ historyMode: 'checkpoint' });
      return;
    }

    wrapSelectedTextRuns(range, () => {
      const u = document.createElement('u');
      u.className = 'hand-u-wavy';
      return u;
    });
  };

  const toggleBold = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    document.execCommand('bold', false, null);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const stripTransparentHighlightSpans = () => {
    const el = editorRef.current;
    if (!el) return;
    el.querySelectorAll('span, mark').forEach((node) => {
      const bg = node.style?.backgroundColor;
      if (bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') {
        node.style.backgroundColor = '';
        if (!node.getAttribute('style') && node.classList.length === 0) {
          const parent = node.parentNode;
          while (node.firstChild) parent.insertBefore(node.firstChild, node);
          node.remove();
        }
      }
    });
  };

  const applyHighlight = (rgba) => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range) return;
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // ignore in browsers without styleWithCSS
    }
    document.execCommand('hiliteColor', false, rgba);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const clearHighlight = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range) return;
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // ignore
    }
    document.execCommand('hiliteColor', false, 'transparent');
    stripTransparentHighlightSpans();
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const applyCustomSize = (pxValue) => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const clamped = Math.min(56, Math.max(12, Math.round(Number(pxValue) || 22)));
    const sel = window.getSelection();
    const el = editorRef.current;
    const hasLiveSel =
      sel &&
      sel.rangeCount > 0 &&
      !sel.getRangeAt(0).collapsed &&
      el?.contains(sel.getRangeAt(0).commonAncestorContainer);
    const hasSavedSel =
      savedRangeRef.current &&
      !savedRangeRef.current.collapsed &&
      el?.contains(savedRangeRef.current.commonAncestorContainer);

    if (hasLiveSel || hasSavedSel) {
      const range = restoreSelection();
      wrapSelectedTextRuns(range, () => {
        const sp = document.createElement('span');
        sp.style.fontSize = `${clamped}px`;
        return sp;
      });
    } else {
      onChange({ ...latestBlockRef.current, fontSize: clamped }, { historyMode: 'checkpoint' });
    }
  };

  const cleanPasted = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const el = editorRef.current;
    const currentPlain = el ? el.innerText : latestBlockRef.current.content || '';
    const cleaned = humanizePastedText(currentPlain);
    const nextHtml = plainTextToSafeHtml(cleaned);
    if (el) {
      el.replaceChildren(buildSafeDomFragment(nextHtml));
      lastHtmlRef.current = el.innerHTML;
    }
    onChange(
      {
        ...latestBlockRef.current,
        content: cleaned,
        html: nextHtml,
        syncToken: (latestBlockRef.current.syncToken || 0) + 1,
      },
      { historyMode: 'checkpoint' }
    );
  };

  const getCursorSplitData = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    let range = null;
    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else if (
      el &&
      savedRangeRef.current &&
      el.contains(savedRangeRef.current.startContainer)
    ) {
      range = savedRangeRef.current;
    }

    if (el && range) {
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(el);
      beforeRange.setEnd(range.startContainer, range.startOffset);

      const afterRange = document.createRange();
      afterRange.selectNodeContents(el);
      afterRange.setStart(range.endContainer, range.endOffset);

      const beforeDiv = document.createElement('div');
      beforeDiv.appendChild(beforeRange.cloneContents());
      const afterDiv = document.createElement('div');
      afterDiv.appendChild(afterRange.cloneContents());

      const beforeHtml = sanitizeRichHtml(beforeDiv.innerHTML);
      const afterHtml = sanitizeRichHtml(afterDiv.innerHTML);
      const beforeText = htmlToPlainText(beforeHtml);
      const afterText = htmlToPlainText(afterHtml);

      const beforeHas = beforeText.trim().length > 0;
      const afterHas = afterText.trim().length > 0;

      if (beforeHas && afterHas) {
        return { position: 'split', beforeHtml, beforeText, afterHtml, afterText };
      }
      if (!beforeHas && afterHas) {
        return { position: 'before' };
      }
      if (!beforeHas && !afterHas) {
        return { position: 'empty' };
      }
      return { position: 'after' };
    }
    return { position: 'after' };
  };

  const splitAndInsertDiagram = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    onInsertDiagramAtCursor(block.id, getCursorSplitData());
  };

  const splitAndInsertImage = (initialSrc = null, capturedSplit = undefined) => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const splitData = capturedSplit !== undefined ? capturedSplit : getCursorSplitData();
    onInsertImageAtCursor(block.id, splitData, initialSrc);
  };

  const liveActionsRef = useRef({});
  liveActionsRef.current = {
    toggleBold,
    toggleUnderline,
    toggleWavyUnderline,
    applyHighlight,
    clearHighlight,
    applyCustomSize,
    setBlockFont: (fontId) =>
      onChange({ ...latestBlockRef.current, fontId }, { historyMode: 'checkpoint' }),
    splitAndInsertDiagram,
    splitAndInsertImage: () => splitAndInsertImage(null),
    insertTableAfter: () => {
      emitChangeImmediate({ historyMode: 'checkpoint' });
      onInsertTableAfter(block.id);
    },
    insertStickyAfter: () => {
      emitChangeImmediate({ historyMode: 'checkpoint' });
      onInsertStickyAfter(block.id);
    },
    cleanPasted,
    flushPending: () => emitChangeImmediate({ historyMode: 'checkpoint' }),
    deleteBlock: () => onDelete(block.id),
  };

  // Expose stable wrapper actions to the Left FormatDock without re-registering every render
  useEffect(() => {
    const stableProxy = {
      toggleBold: () => liveActionsRef.current.toggleBold(),
      toggleUnderline: () => liveActionsRef.current.toggleUnderline(),
      toggleWavyUnderline: () => liveActionsRef.current.toggleWavyUnderline(),
      applyHighlight: (rgba) => liveActionsRef.current.applyHighlight(rgba),
      clearHighlight: () => liveActionsRef.current.clearHighlight(),
      applyCustomSize: (px) => liveActionsRef.current.applyCustomSize(px),
      setBlockFont: (fontId) => liveActionsRef.current.setBlockFont(fontId),
      splitAndInsertDiagram: () => liveActionsRef.current.splitAndInsertDiagram(),
      splitAndInsertImage: () => liveActionsRef.current.splitAndInsertImage(),
      insertTableAfter: () => liveActionsRef.current.insertTableAfter(),
      insertStickyAfter: () => liveActionsRef.current.insertStickyAfter(),
      cleanPasted: () => liveActionsRef.current.cleanPasted(),
      flushPending: () => liveActionsRef.current.flushPending(),
      deleteBlock: () => liveActionsRef.current.deleteBlock(),
    };
    registerActions(block.id, stableProxy);
    return () => registerActions(block.id, null);
  }, [block.id, registerActions]);

  const handlePaste = (e) => {
    const imageFile = extractClipboardImageFile(e.clipboardData);
    if (imageFile) {
      e.preventDefault();
      e.stopPropagation();
      emitChangeImmediate({ historyMode: 'checkpoint' });
      const capturedSplit = getCursorSplitData();
      validateAndReadImageFile(
        imageFile,
        (refOrDataUrl) => splitAndInsertImage(refOrDataUrl, capturedSplit),
        (errMsg) => window.alert(errMsg)
      );
      return;
    }

    e.preventDefault();
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (!plain) return;
    emitChangeImmediate({ historyMode: 'checkpoint' });
    document.execCommand('insertText', false, plain);
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const handleEditorKeyDown = (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const code = e.code;
    const key = e.key.toLowerCase();

    if (e.shiftKey && (code === 'KeyH' || key === 'h')) {
      e.preventDefault();
      applyHighlight('rgba(253, 224, 71, 0.55)');
    } else if (e.shiftKey && (code === 'KeyU' || key === 'u')) {
      e.preventDefault();
      toggleWavyUnderline();
    } else if (!e.shiftKey && (code === 'KeyB' || key === 'b')) {
      e.preventDefault();
      toggleBold();
    } else if (!e.shiftKey && (code === 'KeyU' || key === 'u')) {
      e.preventDefault();
      toggleUnderline();
    }
  };

  const microStyle = getHumanMicroStyle(block.id, humanize);

  return (
    <div
      data-block-id={block.id}
      className={`note-text-block ${isFocused ? 'active-text-block' : ''}`}
    >
      <div className="block-mini-reorder no-print">
        <button
          type="button"
          className="blk-icon-btn"
          disabled={isFirst}
          title="Move section up"
          onClick={() => onMoveUp(block.id, -1)}
        >
          <ChevronUp size={13} />
        </button>
        <button
          type="button"
          className="blk-icon-btn"
          disabled={isLast}
          title="Move section down"
          onClick={() => onMoveDown(block.id, 1)}
        >
          <ChevronDown size={13} />
        </button>
        {canDelete && (
          <button
            type="button"
            className="blk-icon-btn danger"
            title="Delete this text section"
            onClick={() => onDelete(block.id)}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <div
        className="ruled-lines-wrapper"
        style={{ '--rule-h': `${lineHeight}px` }}
      >
        {paperId === 'ruled' && (
          <svg className="ruled-lines-svg" aria-hidden="true">
            <defs>
              <pattern
                id={`zy-rule-${block.id}`}
                width="16"
                height={lineHeight}
                patternUnits="userSpaceOnUse"
                y="-2"
              >
                <line
                  x1="0"
                  y1={lineHeight - 1}
                  x2="16"
                  y2={lineHeight - 1}
                  stroke="#bfdbfe"
                  strokeWidth="1.35"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#zy-rule-${block.id})`} />
          </svg>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Handwritten note editor"
          tabIndex={0}
          className={`handwritten-rich-editor ${humanize ? 'human-ink-feel' : ''}`}
          style={{
            fontFamily: effectiveFontMeta.family,
            fontSize: `${computedSize}px`,
            lineHeight: `${lineHeight}px`,
            color: inkHex,
            ...microStyle,
          }}
          data-placeholder="Paste text or screenshots (Ctrl+V), or write here..."
          onFocus={() => onFocusBlock(block.id)}
          onInput={emitChange}
          onKeyDown={handleEditorKeyDown}
          onPaste={handlePaste}
          onMouseUp={saveSelection}
          onKeyUp={saveSelection}
          onBlur={() => {
            saveSelection();
            emitChangeImmediate({ historyMode: 'typing' });
          }}
        />
      </div>
    </div>
  );
});

export default TextBlock;
