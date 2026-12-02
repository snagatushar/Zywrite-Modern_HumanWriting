export const STARTER_SUBJECTS = [
  {
    id: 'subj-physics',
    name: 'Physics',
    color: '#2563eb',
    icon: '⚡',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'subj-cs',
    name: 'Computer Science',
    color: '#7c3aed',
    icon: '💻',
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'subj-bio',
    name: 'Biology',
    color: '#059669',
    icon: '🧬',
    createdAt: Date.now() - 3600000 * 5,
  },
];

export const STARTER_NOTES = [
  {
    id: 'note-projectile-1',
    subjectId: 'subj-physics',
    title: 'Projectile Motion — Quick Revision Notes',
    createdAt: Date.now() - 3600000 * 4,
    updatedAt: Date.now() - 3600000 * 2,
    style: {
      fontId: 'caveat',
      inkId: 'royal-blue',
      paperId: 'ruled',
      fontSize: 23,
      humanize: true,
    },
    blocks: [
      {
        id: 'blk-intro',
        type: 'text',
        content:
          'PROJECTILE MOTION:\nWhen an object is thrown near the Earth’s surface, it moves along a curved parabolic path under gravity alone (ignoring air resistance).\n\n→ Horizontal velocity (vx = u cos θ) stays constant.\n→ Vertical velocity (vy = u sin θ - gt) changes due to g = 9.8 m/s².',
      },
      {
        id: 'blk-diagram-1',
        type: 'diagram',
        height: 270,
        caption: 'Fig 1. Parabolic trajectory with horizontal & vertical components',
        sketchy: true,
        elements: [
          {
            id: 'el-y-axis',
            tool: 'arrow',
            color: '#111827',
            width: 2.2,
            start: { x: 80, y: 225 },
            end: { x: 80, y: 35 },
          },
          {
            id: 'el-x-axis',
            tool: 'arrow',
            color: '#111827',
            width: 2.2,
            start: { x: 65, y: 215 },
            end: { x: 560, y: 215 },
          },
          {
            id: 'el-curve',
            tool: 'pen',
            color: '#1d4ed8',
            width: 3,
            points: [
              { x: 80, y: 215 },
              { x: 130, y: 145 },
              { x: 195, y: 92 },
              { x: 265, y: 65 },
              { x: 335, y: 68 },
              { x: 405, y: 100 },
              { x: 465, y: 152 },
              { x: 510, y: 215 },
            ],
          },
          {
            id: 'el-vec-u',
            tool: 'arrow',
            color: '#dc2626',
            width: 2.4,
            start: { x: 80, y: 215 },
            end: { x: 165, y: 115 },
          },
          {
            id: 'el-hmax',
            tool: 'line',
            color: '#15803d',
            width: 2,
            start: { x: 295, y: 63 },
            end: { x: 295, y: 215 },
          },
          {
            id: 'el-lbl-u',
            tool: 'text',
            color: '#dc2626',
            width: 2,
            start: { x: 130, y: 102 },
            text: 'u (initial speed)',
          },
          {
            id: 'el-lbl-h',
            tool: 'text',
            color: '#15803d',
            width: 2,
            start: { x: 305, y: 145 },
            text: 'H max',
          },
          {
            id: 'el-lbl-r',
            tool: 'text',
            color: '#111827',
            width: 2,
            start: { x: 492, y: 238 },
            text: 'Range (R)',
          },
        ],
      },
      {
        id: 'blk-sticky-1',
        type: 'sticky',
        color: 'yellow',
        label: 'Exam Tip / Key Formulas',
        content:
          'Time of Flight: T = (2u sin θ) / g\nMax Height: H = (u² sin² θ) / 2g\nHorizontal Range: R = (u² sin 2θ) / g  [Max at θ = 45°]',
      },
      {
        id: 'blk-outro',
        type: 'text',
        content:
          'TIP: Put your cursor anywhere inside a text block and click "Insert Diagram Here" to split your pasted notes and sketch right in the middle!',
      },
    ],
  },
  {
    id: 'note-cs-trees',
    subjectId: 'subj-cs',
    title: 'Binary Search Trees (BST)',
    createdAt: Date.now() - 3600000 * 3,
    updatedAt: Date.now() - 3600000,
    style: {
      fontId: 'kalam',
      inkId: 'ballpoint-navy',
      paperId: 'grid',
      fontSize: 20,
      humanize: true,
    },
    blocks: [
      {
        id: 'blk-cs-1',
        type: 'text',
        content:
          'BINARY SEARCH TREE RULES:\n1. Left subtree contains nodes with keys LESS than the parent node.\n2. Right subtree contains nodes with keys GREATER than the parent node.\n3. Average Search / Insert / Delete = O(log n), Worst case (skewed) = O(n).',
      },
    ],
  },
];
