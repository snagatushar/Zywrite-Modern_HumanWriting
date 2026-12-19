export const HANDWRITING_FONTS = [
  {
    id: 'caveat',
    name: 'Caveat (Neat Student)',
    family: "'Caveat', cursive",
    sizeScale: 1.18,
    lineHeight: 32,
    sample: 'Quick brown notes in class...',
    tag: 'Natural Cursive',
  },
  {
    id: 'kalam',
    name: 'Kalam (Ballpoint Pen)',
    family: "'Kalam', cursive",
    sizeScale: 0.96,
    lineHeight: 32,
    sample: 'Clear classroom ballpoint style',
    tag: 'Ballpoint',
  },
  {
    id: 'patrick-hand',
    name: 'Patrick Hand (Tidy Print)',
    family: "'Patrick Hand', cursive",
    sizeScale: 1.04,
    lineHeight: 32,
    sample: 'Easy to read exam revision',
    tag: 'Clean Print',
  },
  {
    id: 'indie-flower',
    name: 'Indie Flower (Marker Pen)',
    family: "'Indie Flower', cursive",
    sizeScale: 1.0,
    lineHeight: 32,
    sample: 'Friendly casual study notes',
    tag: 'Airy Marker',
  },
  {
    id: 'architects-daughter',
    name: 'Architects Daughter (Drafting)',
    family: "'Architects Daughter', cursive",
    sizeScale: 0.92,
    lineHeight: 32,
    sample: 'Diagram labels & engineering',
    tag: 'Technical Print',
  },
  {
    id: 'shadows-into-light',
    name: 'Shadows Into Light (Journal)',
    family: "'Shadows Into Light', cursive",
    sizeScale: 1.04,
    lineHeight: 32,
    sample: 'Tall upright diary handwriting',
    tag: 'Upright Pen',
  },
  {
    id: 'gloria-hallelujah',
    name: 'Gloria Hallelujah (Sketchbook)',
    family: "'Gloria Hallelujah', cursive",
    sizeScale: 0.9,
    lineHeight: 32,
    sample: 'Bold expressive notebook ink',
    tag: 'Expressive',
  },
  {
    id: 'reenie-beanie',
    name: 'Reenie Beanie (Fast Lecture)',
    family: "'Reenie Beanie', cursive",
    sizeScale: 1.32,
    lineHeight: 32,
    sample: 'Fast messy lecture scribble',
    tag: 'Fast Scribble',
  },
  {
    id: 'nothing-you-could-do',
    name: 'Nothing You Could Do (Loose)',
    family: "'Nothing You Could Do', cursive",
    sizeScale: 0.96,
    lineHeight: 32,
    sample: 'Relaxed slanted pen strokes',
    tag: 'Loose Cursive',
  },
  {
    id: 'covered-by-your-grace',
    name: 'Covered By Your Grace (Fine Liner)',
    family: "'Covered By Your Grace', cursive",
    sizeScale: 1.15,
    lineHeight: 32,
    sample: 'Crisp fine-tip study guide',
    tag: 'Fine Liner',
  },
  {
    id: 'dancing-script',
    name: 'Dancing Script (Flowing Ink)',
    family: "'Dancing Script', cursive",
    sizeScale: 1.1,
    lineHeight: 32,
    sample: 'Smooth flowing cursive pen',
    tag: 'Flowing Cursive',
  },
  {
    id: 'homemade-apple',
    name: 'Homemade Apple (Fountain Pen)',
    family: "'Homemade Apple', cursive",
    sizeScale: 0.82,
    lineHeight: 36,
    sample: 'Classic fountain pen script',
    tag: 'Fountain Pen',
  },
];

export const INK_COLORS = [
  { id: 'royal-blue', name: 'Royal Blue Pen', hex: '#1d4ed8' },
  { id: 'ballpoint-navy', name: 'Dark Navy Ink', hex: '#1e293b' },
  { id: 'black-gel', name: 'Black Gel Pen', hex: '#111827' },
  { id: 'graphite', name: 'HB Pencil', hex: '#4b5563' },
  { id: 'teal-fountain', name: 'Teal Ink', hex: '#0f766e' },
  { id: 'crimson-red', name: 'Red Pen', hex: '#b91c1c' },
  { id: 'purple-ink', name: 'Violet Pen', hex: '#6d28d9' },
];

export const PAPER_STYLES = [
  { id: 'ruled', name: 'Ruled Notebook', description: 'Classic lined paper with red margin' },
  { id: 'grid', name: 'Graph / Grid', description: 'Square engineering & math grid' },
  { id: 'dotted', name: 'Dotted Journal', description: 'Subtle bullet-journal dots' },
  { id: 'blank', name: 'Warm Ivory Blank', description: 'Unlined cream sketchbook sheet' },
];

export const HIGHLIGHT_COLORS = [
  { id: 'yellow', name: 'Yellow', rgba: 'rgba(253, 224, 71, 0.55)', border: '#eab308' },
  { id: 'pink', name: 'Pink', rgba: 'rgba(249, 168, 212, 0.5)', border: '#ec4899' },
  { id: 'green', name: 'Mint', rgba: 'rgba(134, 239, 172, 0.5)', border: '#22c55e' },
  { id: 'blue', name: 'Sky', rgba: 'rgba(147, 197, 253, 0.5)', border: '#3b82f6' },
];

export const CALLOUT_PRESETS = [
  { id: 'yellow', label: 'Key Point', titlePlaceholder: 'Key Point...' },
  { id: 'blue', label: 'Formula Box', titlePlaceholder: 'Formula / Equation...' },
  { id: 'green', label: 'Exam Tip', titlePlaceholder: 'Exam Tip / Trick...' },
  { id: 'pink', label: 'Mistake / Warning', titlePlaceholder: 'Common Mistake...' },
];

export const MATH_SYMBOLS = [
  'θ', 'α', 'β', 'γ', 'Δ', 'π', 'λ', 'Ω',
  '∑', '∫', '√', '∞', '≈', '≠', '≤', '≥',
  '→', '⇒', '±', '°', '²', '³', '·', '÷',
];

export const CODE_LANGUAGES = [
  'JavaScript',
  'Python',
  'Java',
  'C++',
  'SQL',
  'Bash',
  'HTML/CSS',
  'Pseudocode',
];

export const SUBJECT_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#059669',
  '#d97706',
  '#dc2626',
  '#0891b2',
  '#4f46e5',
];

export const SUBJECT_ICONS = ['📘', '🧪', '💻', '📐', '🧬', '🌍', '📜', '🎨', '⚡', '🧠'];

export const DIAGRAM_PALETTE = [
  { name: 'Blue Pen', hex: '#1d4ed8' },
  { name: 'Black Ink', hex: '#111827' },
  { name: 'Red Pen', hex: '#dc2626' },
  { name: 'Green Pen', hex: '#15803d' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Purple', hex: '#7e22ce' },
];

export const DEFAULT_NOTE_STYLE = {
  fontId: 'caveat',
  inkId: 'royal-blue',
  paperId: 'ruled',
  fontSize: 22,
  humanize: true,
};
