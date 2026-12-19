import React, { memo, useEffect, useRef, useState } from 'react';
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
import {
  extractTablesAndTextFromClipboard,
  convertLooseTextToTableBlock,
} from '../utils/tableParser';
import { validateAndReadImageFile } from './ImageBlock';

const SLASH_ITEMS = [
  { id: 'diagram', label: '/diagram', desc: 'Hand-drawn canvas sketch' },
  { id: 'table', label: '/table', desc: 'Comparison or grid table' },
  { id: 'to-table', label: '/totable', desc: 'Convert this text block into a table' },
  { id: 'todo', label: '/todo', desc: 'Interactive study checklist' },
  { id: 'code', label: '/code', desc: 'Syntax code snippet box' },
  { id: 'sticky', label: '/sticky', desc: 'Key point / formula callout' },
  { id: 'image', label: '/image', desc: 'Insert image block' },
];

const TextBlock = memo(function TextBlock({
  block,
  fontMeta,
  inkHex,
  fontSize,
  paperId,
  humanize,
  quizMode,
  isFocused,
  onFocusBlock,
  registerActions,
  onChange,
  onInsertDiagramAtCursor,
  onInsertImageAtCursor,
  onInsertStickyAfter,
  onInsertTableAfter,
  onInsertChecklistAfter,
  onInsertCodeAfter,
  onInsertClipboardContent,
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
  const slashBlurTimerRef = useRef(null);
  const latestBlockRef = useRef(block);
  latestBlockRef.current = block;
  const [slashMenu, setSlashMenu] = useState(null);
  const [slashIndex, setSlashIndex] = useState(0);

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
    const rawHtml = el.innerHTML.slice(0, 400000);
    if (rawHtml === lastHtmlRef.current) return;
    lastHtmlRef.current = rawHtml;
    const plain = (el.innerText || '').replace(/\r\n/g, '\n').slice(0, 200000);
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
      if (slashBlurTimerRef.current) {
        clearTimeout(slashBlurTimerRef.current);
      }
      savedRangeRef.current = null;
      lastHtmlRef.current = '';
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

  const toggleItalic = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    document.execCommand('italic', false, null);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const toggleStrike = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    document.execCommand('strikeThrough', false, null);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const applyInkColor = (hex) => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // ignore
    }
    document.execCommand('foreColor', false, hex);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const insertSymbolAtCursor = (symbol) => {
    const range = restoreSelection();
    const el = editorRef.current;
    if (!el) return;
    if (!range) el.focus();
    emitChangeImmediate({ historyMode: 'checkpoint' });
    document.execCommand('insertText', false, symbol);
    saveSelection();
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const applyLineListPrefix = (ordered = false) => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const range = restoreSelection();
    const el = editorRef.current;
    if (!el) return;
    if (!range || range.collapsed) {
      el.focus();
      document.execCommand('insertText', false, ordered ? '1. ' : '→ ');
      saveSelection();
      emitChangeImmediate({ historyMode: 'checkpoint' });
      return;
    }
    const selectedText = range.toString();
    const lines = selectedText.split('\n');
    const formatted = lines
      .map((line, i) => {
        const trimmed = line.trimStart();
        if (!trimmed) return line;
        return ordered ? `${i + 1}. ${trimmed}` : `→ ${trimmed}`;
      })
      .join('\n');
    document.execCommand('insertText', false, formatted);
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

  const convertToTable = () => {
    emitChangeImmediate({ historyMode: 'checkpoint' });
    const el = editorRef.current;
    const range = restoreSelection();
    if (el && range && !range.collapsed && el.contains(range.commonAncestorContainer)) {
      const selectedPlain = range.toString();
      const tbl = convertLooseTextToTableBlock(selectedPlain);
      if (tbl && typeof onInsertClipboardContent === 'function') {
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
        const beforeText = htmlToPlainText(beforeHtml).trimEnd();
        const afterText = htmlToPlainText(afterHtml).trimStart();
        const hasBefore = beforeText.trim().length > 0;
        const hasAfter = afterText.trim().length > 0;

        let splitPayload = { position: 'empty' };
        if (hasBefore && hasAfter) {
          splitPayload = { position: 'split', beforeHtml, beforeText, afterHtml, afterText };
        } else if (hasBefore && !hasAfter) {
          splitPayload = { position: 'replace-tail', beforeHtml, beforeText };
        } else if (!hasBefore && hasAfter) {
          splitPayload = { position: 'replace-head', afterHtml, afterText };
        }
        onInsertClipboardContent(block.id, splitPayload, [{ kind: 'table', table: tbl }]);
        return;
      }
    }

    const fullText = el ? el.innerText : latestBlockRef.current.content || '';
    const tbl = convertLooseTextToTableBlock(fullText);
    if (tbl && typeof onInsertClipboardContent === 'function') {
      onInsertClipboardContent(block.id, { position: 'empty' }, [{ kind: 'table', table: tbl }]);
    } else {
      onInsertTableAfter(block.id);
    }
  };

  const liveActionsRef = useRef({});
  liveActionsRef.current = {
    toggleBold,
    toggleItalic,
    toggleStrike,
    toggleUnderline,
    toggleWavyUnderline,
    applyInkColor,
    insertSymbol: insertSymbolAtCursor,
    insertBulletList: () => applyLineListPrefix(false),
    insertNumberedList: () => applyLineListPrefix(true),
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
    convertToTable,
    insertChecklistAfter: () => {
      emitChangeImmediate({ historyMode: 'checkpoint' });
      onInsertChecklistAfter?.(block.id);
    },
    insertCodeAfter: () => {
      emitChangeImmediate({ historyMode: 'checkpoint' });
      onInsertCodeAfter?.(block.id);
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
      toggleItalic: () => liveActionsRef.current.toggleItalic(),
      toggleStrike: () => liveActionsRef.current.toggleStrike(),
      toggleUnderline: () => liveActionsRef.current.toggleUnderline(),
      toggleWavyUnderline: () => liveActionsRef.current.toggleWavyUnderline(),
      applyInkColor: (hex) => liveActionsRef.current.applyInkColor(hex),
      insertSymbol: (sym) => liveActionsRef.current.insertSymbol(sym),
      insertBulletList: () => liveActionsRef.current.insertBulletList(),
      insertNumberedList: () => liveActionsRef.current.insertNumberedList(),
      applyHighlight: (rgba) => liveActionsRef.current.applyHighlight(rgba),
      clearHighlight: () => liveActionsRef.current.clearHighlight(),
      applyCustomSize: (px) => liveActionsRef.current.applyCustomSize(px),
      setBlockFont: (fontId) => liveActionsRef.current.setBlockFont(fontId),
      splitAndInsertDiagram: () => liveActionsRef.current.splitAndInsertDiagram(),
      splitAndInsertImage: () => liveActionsRef.current.splitAndInsertImage(),
      insertTableAfter: () => liveActionsRef.current.insertTableAfter(),
      convertToTable: () => liveActionsRef.current.convertToTable(),
      insertChecklistAfter: () => liveActionsRef.current.insertChecklistAfter(),
      insertCodeAfter: () => liveActionsRef.current.insertCodeAfter(),
      insertStickyAfter: () => liveActionsRef.current.insertStickyAfter(),
      cleanPasted: () => liveActionsRef.current.cleanPasted(),
      flushPending: () => liveActionsRef.current.flushPending(),
      deleteBlock: () => liveActionsRef.current.deleteBlock(),
    };
    registerActions(block.id, stableProxy);
    return () => registerActions(block.id, null);
  }, [block.id, registerActions]);

  const detectSlashCommand = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) {
      setSlashMenu(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!range.collapsed || range.startContainer.nodeType !== Node.TEXT_NODE) {
      setSlashMenu(null);
      return;
    }
    const textBefore = range.startContainer.textContent.slice(0, range.startOffset);
    const slashIdx = textBefore.lastIndexOf('/');
    if (slashIdx === -1) {
      setSlashMenu(null);
      return;
    }
    if (slashIdx > 0 && !/\s/.test(textBefore[slashIdx - 1])) {
      setSlashMenu(null);
      return;
    }
    const query = textBefore.slice(slashIdx + 1);
    if (query.length > 14 || /\s/.test(query)) {
      setSlashMenu(null);
      return;
    }
    const matches = SLASH_ITEMS.filter(
      (it) =>
        it.label.slice(1).includes(query.toLowerCase()) ||
        it.desc.toLowerCase().includes(query.toLowerCase())
    );
    if (matches.length === 0) {
      setSlashMenu(null);
      return;
    }
    setSlashMenu({ query, matches, tokenLen: query.length + 1 });
    setSlashIndex(0);
  };

  const executeSlashItem = (item) => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (el && sel && sel.rangeCount > 0 && slashMenu) {
      const range = sel.getRangeAt(0);
      if (range.startContainer.nodeType === Node.TEXT_NODE) {
        const delRange = document.createRange();
        const startOffset = Math.max(0, range.startOffset - slashMenu.tokenLen);
        delRange.setStart(range.startContainer, startOffset);
        delRange.setEnd(range.startContainer, range.startOffset);
        delRange.deleteContents();
      }
    }
    setSlashMenu(null);
    emitChangeImmediate({ historyMode: 'checkpoint' });
    if (item.id === 'diagram') splitAndInsertDiagram();
    else if (item.id === 'table') onInsertTableAfter(block.id);
    else if (item.id === 'to-table') convertToTable();
    else if (item.id === 'todo') onInsertChecklistAfter?.(block.id);
    else if (item.id === 'code') onInsertCodeAfter?.(block.id);
    else if (item.id === 'sticky') onInsertStickyAfter(block.id);
    else if (item.id === 'image') splitAndInsertImage(null);
  };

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
    const html = e.clipboardData?.getData('text/html') || '';
    const segments = extractTablesAndTextFromClipboard(plain, html);
    if (segments.some((s) => s.kind === 'table') && typeof onInsertClipboardContent === 'function') {
      emitChangeImmediate({ historyMode: 'checkpoint' });
      onInsertClipboardContent(block.id, getCursorSplitData(), segments);
      return;
    }
    if (!plain) return;
    emitChangeImmediate({ historyMode: 'checkpoint' });
    document.execCommand('insertText', false, plain);
    emitChangeImmediate({ historyMode: 'checkpoint' });
  };

  const handleEditorKeyDown = (e) => {
    if (slashMenu && slashMenu.matches.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((idx) => (idx + 1) % slashMenu.matches.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((idx) => (idx - 1 + slashMenu.matches.length) % slashMenu.matches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        executeSlashItem(slashMenu.matches[slashIndex] || slashMenu.matches[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenu(null);
        return;
      }
    }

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
    } else if (!e.shiftKey && (code === 'KeyI' || key === 'i')) {
      e.preventDefault();
      toggleItalic();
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
          className={`handwritten-rich-editor ${humanize ? 'human-ink-feel' : ''} ${
            quizMode ? 'quiz-mode-editor' : ''
          }`}
          style={{
            fontFamily: effectiveFontMeta.family,
            fontSize: `${computedSize}px`,
            lineHeight: `${lineHeight}px`,
            color: inkHex,
            ...microStyle,
          }}
          data-placeholder="Write here, paste tables/images (Ctrl+V), or type / for blocks..."
          onFocus={() => onFocusBlock(block.id)}
          onInput={() => {
            emitChange();
            detectSlashCommand();
          }}
          onKeyDown={handleEditorKeyDown}
          onPaste={handlePaste}
          onMouseUp={saveSelection}
          onKeyUp={saveSelection}
          onBlur={() => {
            saveSelection();
            emitChangeImmediate({ historyMode: 'typing' });
            if (slashBlurTimerRef.current) clearTimeout(slashBlurTimerRef.current);
            slashBlurTimerRef.current = setTimeout(() => setSlashMenu(null), 160);
          }}
        />
        {slashMenu && slashMenu.matches.length > 0 && (
          <div className="slash-menu no-print" role="listbox" aria-label="Quick insert block">
            {slashMenu.matches.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`slash-menu-item ${idx === slashIndex ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  executeSlashItem(item);
                }}
              >
                <span className="slash-cmd">{item.label}</span>
                <span className="slash-desc">{item.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default TextBlock;
