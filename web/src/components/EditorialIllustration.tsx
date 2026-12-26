import React from 'react';

/**
 * Minimalist editorial vector line-art illustration in the style of Notion and New Yorker
 * spot illustrations for KIM / KIN. Strictly flat 2D monoline pure black (#111111) strokes
 * on solid warm off-white (#F7F6F2) — zero shading, zero gradients.
 */
export const EditorialIllustration: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[460px]' }) => (
  <svg
    viewBox="0 0 560 400"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Editorial monoline illustration of a person organizing an open spiral notebook surrounded by floating wireframe cards, folders, search bar, charts, and glowing ideas"
    className={className}
  >
    {/* Solid warm off-white canvas */}
    <rect width="560" height="400" fill="#F7F6F2" />

    {/* Dotted connector paths & subtle dynamic motion arcs */}
    <path d="M128 118 C162 118, 178 148, 206 164" stroke="#111111" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round" />
    <path d="M432 108 C398 116, 384 146, 362 162" stroke="#111111" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round" />
    <path d="M122 288 C160 282, 184 268, 204 252" stroke="#111111" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round" />
    <path d="M446 278 C412 274, 392 256, 366 244" stroke="#111111" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round" />

    {/* Floating page-turn motion arcs */}
    <path d="M230 144 C262 122, 304 122, 336 144" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M328 136 L337 144 L326 147" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M244 132 C268 117, 298 117, 322 132" stroke="#111111" strokeWidth="1.3" strokeDasharray="2 4" strokeLinecap="round" />

    {/* Top-Left: Floating Search Bar Wireframe */}
    <g transform="translate(34 44)">
      <rect x="0" y="0" width="142" height="32" rx="16" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <circle cx="19" cy="16" r="5.5" stroke="#111111" strokeWidth="1.8" />
      <path d="M23.5 20.5 L27.5 24.5" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38 16 H98" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="112" y="9" width="20" height="14" rx="4" stroke="#111111" strokeWidth="1.5" />
      <path d="M118 16 H126" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" />
    </g>

    {/* Mid-Left: Nested Folder Tree Card */}
    <g transform="translate(28 106)">
      <rect x="0" y="0" width="112" height="94" rx="8" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <path d="M14 22 H40 M14 22 V16 H27 L31 20 H40 V32 H14 Z" stroke="#111111" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M50 24 H96" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 36 V74 H34" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 54 H34" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="38" y="47" width="58" height="14" rx="4" stroke="#111111" strokeWidth="1.5" />
      <rect x="38" y="67" width="44" height="14" rx="4" stroke="#111111" strokeWidth="1.5" />
    </g>

    {/* Bottom-Left: Tag Pills & Node Cluster */}
    <g transform="translate(36 254)">
      <rect x="0" y="0" width="66" height="24" rx="12" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <circle cx="13" cy="12" r="3" fill="#111111" />
      <path d="M22 12 H54" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="18" y="34" width="78" height="24" rx="12" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <circle cx="31" cy="46" r="3" stroke="#111111" strokeWidth="1.6" />
      <path d="M40 46 H82" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
    </g>

    {/* Top-Right: Floating Abstract Chart Wireframe Card */}
    <g transform="translate(410 42)">
      <rect x="0" y="0" width="118" height="84" rx="8" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <path d="M14 18 H62" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 68 H102" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="22" y="48" width="12" height="20" stroke="#111111" strokeWidth="1.6" />
      <rect x="42" y="36" width="12" height="32" fill="#111111" />
      <rect x="62" y="42" width="12" height="26" stroke="#111111" strokeWidth="1.6" />
      <rect x="82" y="28" width="12" height="40" stroke="#111111" strokeWidth="1.6" />
    </g>

    {/* Mid-Right: Glowing Lightbulb Idea Icon */}
    <g transform="translate(454 152)">
      <path d="M26 8 V2 M44 15 L49 10 M8 15 L3 10 M50 32 H56 M-4 32 H2" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 38 C12 34, 11 26, 15 20 C19 15, 33 15, 37 20 C41 26, 40 34, 36 38 C34 40, 33 43, 33 46 H19 C19 43, 18 40, 16 38 Z" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M20 52 H32 M22 57 H30" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M26 32 V45 M22 31 L26 35 L30 31" stroke="#111111" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </g>

    {/* Bottom-Right: Connected Nodes & Bookmark Card */}
    <g transform="translate(422 248)">
      <rect x="0" y="0" width="104" height="76" rx="8" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <path d="M78 0 V26 L86 20 L94 26 V0" fill="#111111" />
      <circle cx="24" cy="48" r="6" stroke="#111111" strokeWidth="1.8" />
      <circle cx="52" cy="30" r="6" fill="#111111" />
      <circle cx="72" cy="54" r="6" stroke="#111111" strokeWidth="1.8" />
      <path d="M29 44 L47 33 M57 34 L67 49 M30 50 L66 53" stroke="#111111" strokeWidth="1.6" />
    </g>

    {/* === CENTER: OPEN SPIRAL-BOUND NOTEBOOK WITH INDEX TABS === */}
    <g transform="translate(154 176)">
      {/* Side index tabs sticking out on right */}
      <path d="M250 18 H266 C269 18 271 20 271 23 V44 C271 47 269 49 266 49 H250" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />
      <path d="M250 56 H266 C269 56 271 58 271 61 V82 C271 85 269 87 266 87 H250" fill="#111111" stroke="#111111" strokeWidth="1.8" />
      <path d="M250 94 H266 C269 94 271 96 271 99 V120 C271 123 269 125 266 125 H250" fill="#F7F6F2" stroke="#111111" strokeWidth="1.8" />

      {/* Outer notebook board */}
      <rect x="0" y="0" width="252" height="172" rx="10" fill="#F7F6F2" stroke="#111111" strokeWidth="2.2" />

      {/* Center spine line & spiral wire rings */}
      <path d="M126 0 V172" stroke="#111111" strokeWidth="1.8" />
      {[20, 44, 68, 92, 116, 140, 158].map(ry => (
        <g key={ry}>
          <circle cx="117" cy={ry} r="3" fill="#111111" />
          <circle cx="135" cy={ry} r="3" fill="#111111" />
          <path d={`M117 ${ry} C121 ${ry - 6}, 131 ${ry - 6}, 135 ${ry}`} stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      ))}

      {/* Left page margin line & checklist wireframe */}
      <path d="M24 12 V160" stroke="#111111" strokeWidth="1.1" strokeDasharray="2 3" />
      <rect x="34" y="24" width="12" height="12" rx="2" stroke="#111111" strokeWidth="1.6" />
      <path d="M37 30 L40 33 L44 27" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M54 30 H102" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />

      <rect x="34" y="48" width="12" height="12" rx="2" stroke="#111111" strokeWidth="1.6" />
      <path d="M54 54 H94" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />

      <rect x="34" y="72" width="12" height="12" rx="2" stroke="#111111" strokeWidth="1.6" />
      <path d="M54 78 H100" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />

      {/* Left page mini Gantt bars */}
      <rect x="34" y="102" width="44" height="10" rx="5" fill="#111111" />
      <rect x="52" y="119" width="52" height="10" rx="5" stroke="#111111" strokeWidth="1.6" />
      <rect x="34" y="136" width="60" height="10" rx="5" stroke="#111111" strokeWidth="1.6" />

      {/* Right page wireframe cards & notes */}
      <rect x="148" y="22" width="84" height="44" rx="6" stroke="#111111" strokeWidth="1.6" />
      <path d="M158 36 H204 M158 49 H220" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="148" y="78" width="38" height="38" rx="6" stroke="#111111" strokeWidth="1.6" />
      <rect x="194" y="78" width="38" height="38" rx="6" stroke="#111111" strokeWidth="1.6" />
      <path d="M156 97 H178 M202 97 H224" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M148 136 H228 M148 150 H200" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
    </g>

    {/* === STYLIZED CHARACTER (SOLID BLACK HAIR + POLKA-DOT SWEATER) ORGANIZING IDEAS === */}
    <g transform="translate(232 48)">
      {/* Solid black hair silhouette */}
      <path
        d="M32 34 C32 14, 68 12, 74 32 C80 46, 78 66, 70 72 C64 60, 62 44, 58 38 C46 38, 40 44, 34 52 C28 52, 26 42, 32 34 Z"
        fill="#111111"
      />
      {/* Head & serene minimalist profile */}
      <circle cx="52" cy="48" r="17" fill="#F7F6F2" stroke="#111111" strokeWidth="2" />
      {/* Fringe / bangs in solid black */}
      <path d="M35 44 C38 28, 66 28, 69 44 C61 39, 44 39, 35 44 Z" fill="#111111" />
      {/* Eyes & gentle smile */}
      <circle cx="46" cy="49" r="1.6" fill="#111111" />
      <circle cx="58" cy="49" r="1.6" fill="#111111" />
      <path d="M48 56 C50 58.5, 54 58.5, 56 56" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />

      {/* Neck & Polka-dot Sweater torso leaning over the notebook */}
      <path d="M48 65 V74 M56 65 V74" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M20 128 C22 92, 34 74, 52 74 C70 74, 82 92, 84 128 Z"
        fill="#F7F6F2"
        stroke="#111111"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Polka dots on sweater */}
      {[
        [40, 89],
        [54, 86],
        [66, 92],
        [34, 104],
        [48, 102],
        [62, 106],
        [74, 104],
        [30, 118],
        [44, 116],
        [58, 119],
        [72, 118],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.6" fill="#111111" />
      ))}

      {/* Arms reaching to arrange the notebook & floating idea */}
      <path d="M24 108 C10 116, 8 134, 24 140" stroke="#111111" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="M80 106 C98 112, 106 128, 92 140" stroke="#111111" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      {/* Tiny sparkling idea stars beside hands */}
      <path d="M104 94 V106 M98 100 H110" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 96 V104 M0 100 H8" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  </svg>
);
