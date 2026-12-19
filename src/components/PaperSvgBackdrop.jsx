import React, { memo, useId } from 'react';

/**
 * Renders notebook paper background (ivory sheet, red margin, grid, or dots)
 * as foreground vector SVG so it prints reliably in PDF export even when
 * the browser's "Background graphics" print option is unchecked.
 */
const PaperSvgBackdrop = memo(function PaperSvgBackdrop({ paperId }) {
  const uid = useId().replace(/:/g, '');
  const gridId = `zy-grid-${uid}`;
  const dotsId = `zy-dots-${uid}`;

  return (
    <svg
      className="paper-svg-backdrop"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern
          id={gridId}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#cbd5e1"
            strokeOpacity="0.6"
            strokeWidth="1"
          />
        </pattern>
        <pattern
          id={dotsId}
          width="22"
          height="22"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="11" cy="11" r="1.2" fill="#94a3b8" fillOpacity="0.85" />
        </pattern>
      </defs>

      {/* Warm ivory paper sheet */}
      <rect width="100%" height="100%" fill="#fdfbf7" />

      {paperId === 'grid' && (
        <rect width="100%" height="100%" fill={`url(#${gridId})`} />
      )}

      {paperId === 'dotted' && (
        <rect width="100%" height="100%" fill={`url(#${dotsId})`} />
      )}

      {paperId === 'ruled' && (
        <line
          className="paper-red-margin-line"
          x1="59"
          y1="0"
          x2="59"
          y2="100%"
          stroke="#fca5a5"
          strokeWidth="2"
        />
      )}
    </svg>
  );
});

export default PaperSvgBackdrop;
