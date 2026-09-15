// Shared visual assets: the Uprise Labs logomark and a code-rendered peptide vial graphic.
// Used by both script.js (storefront) and admin.js (admin console).

// Raw shapes only (no wrapping <svg>) so this can be nested inside another SVG's
// coordinate system via <g transform="..."> without the 100%-viewport sizing trap.
const LOGO_MARK_SHAPES = `
  <polyline points="3,26 11,17 16,20 22,10" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M20 6 L29 6.5 L23.5 14 Z" fill="#ff2438"/>
`;

const LOGO_SVG = `<svg viewBox="0 0 32 32" class="logo-svg" aria-hidden="true">${LOGO_MARK_SHAPES}</svg>`;

// The "U + upward arrow" monogram used on the vial label (a bolder, more literal mark
// than the header's line-chart logo, matching the brand's product-photo reference).
const BOTTLE_LOGO_SHAPES = `
  <path d="M7 5 L7 20 Q7 27 16 27 Q25 27 25 20 L25 15 L19.5 15 L19.5 20 Q19.5 21.5 16 21.5 Q12.5 21.5 12.5 20 L12.5 5 Z" fill="#aab0b8"/>
  <path d="M14.5 15 L19.5 3 L25 3 L25 10.5 L21.5 10.5 L21.5 20 L16.5 20 L16.5 15 Z" fill="#ff2438"/>
`;

const CATEGORY_ACCENTS = {
  Recovery: '#ff2438',
  Growth: '#3f8bff',
  Longevity: '#a855f7',
};

function accentFor(category) {
  return CATEGORY_ACCENTS[category] || '#ff2438';
}

// Renders a studio-style research-peptide vial as an inline SVG string: clear glass body
// with a lyophilized powder plug, a brushed-metal flip cap, and a black printed label
// (monogram + wordmark, product name, mg badge, purity/research-use lines) on a plain
// white ground — matching the brand's reference product photography.
function renderVialSVG({ name, mgLabel, lotNumber, category }) {
  const accent = accentFor(category);
  const uid = `${lotNumber || 'v'}-${mgLabel || ''}`.replace(/[^a-zA-Z0-9]/g, '');
  const nameSize = name.length > 9 ? 15 : 18;

  return `
  <svg viewBox="0 0 200 400" class="vial-svg" role="img" aria-label="${escapeXml(name)} vial, ${escapeXml(mgLabel)}">
    <defs>
      <linearGradient id="glass-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#b7c0c9" stop-opacity="0.45"/>
        <stop offset="14%" stop-color="#ffffff" stop-opacity="0.9"/>
        <stop offset="30%" stop-color="#e4e9ed" stop-opacity="0.35"/>
        <stop offset="55%" stop-color="#c4cbd2" stop-opacity="0.25"/>
        <stop offset="82%" stop-color="#eef1f3" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#96a0aa" stop-opacity="0.4"/>
      </linearGradient>
      <linearGradient id="metalcap-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#6c7278"/>
        <stop offset="10%" stop-color="#d8dce0"/>
        <stop offset="22%" stop-color="#9aa0a6"/>
        <stop offset="38%" stop-color="#f4f6f8"/>
        <stop offset="50%" stop-color="#b9bec3"/>
        <stop offset="64%" stop-color="#eef0f2"/>
        <stop offset="80%" stop-color="#8b9096"/>
        <stop offset="100%" stop-color="#585d62"/>
      </linearGradient>
      <radialGradient id="capTop-${uid}" cx="38%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#f4f6f8"/>
        <stop offset="55%" stop-color="#aeb4ba"/>
        <stop offset="100%" stop-color="#6c7278"/>
      </radialGradient>
      <linearGradient id="powder-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#eeece4"/>
      </linearGradient>
    </defs>

    <ellipse cx="100" cy="378" rx="52" ry="10" fill="#1a1a1a" opacity="0.13"/>

    <!-- brushed-metal flip cap -->
    <path d="M64 18 Q64 8 76 8 L124 8 Q136 8 136 18 L136 98 L64 98 Z" fill="url(#metalcap-${uid})" stroke="#6c7278" stroke-width="0.75"/>
    <ellipse cx="100" cy="10" rx="36" ry="8" fill="url(#capTop-${uid})"/>
    <line x1="70" y1="90" x2="130" y2="90" stroke="#6c7278" stroke-width="1" opacity="0.6"/>
    <ellipse cx="88" cy="9" rx="10" ry="2.6" fill="#ffffff" opacity="0.4"/>

    <!-- glass neck -->
    <rect x="82" y="98" width="36" height="24" fill="url(#glass-${uid})" stroke="#aab3bd" stroke-width="1"/>

    <!-- body -->
    <path d="M74 112 Q100 120 126 112 L134 178 Q138 186 138 196 L138 360 Q138 378 120 378 L80 378 Q62 378 62 360 L62 196 Q62 186 66 178 Z"
      fill="url(#glass-${uid})" stroke="#a4adb6" stroke-width="1.25"/>

    <!-- lyophilized powder plug -->
    <path d="M64 268 Q100 250 136 268 L137 358 Q137 372 122 372 L78 372 Q63 372 63 358 Z" fill="url(#powder-${uid})"/>
    <path d="M64 268 Q100 250 136 268 Q100 282 64 268 Z" fill="#ffffff" opacity="0.85"/>

    <!-- label -->
    <path d="M58 214 Q100 200 142 214 L142 356 Q142 368 130 368 L70 368 Q58 368 58 356 Z" fill="#131316" stroke="#2c2c30" stroke-width="0.75"/>

    <g transform="translate(84, 220) scale(0.68)">${BOTTLE_LOGO_SHAPES}</g>
    <text x="100" y="257" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1.5" fill="#c3c8cd">UPRISE</text>
    <line x1="70" y1="264" x2="86" y2="264" stroke="${accent}" stroke-width="1"/>
    <text x="100" y="267" text-anchor="middle" font-family="Arial, sans-serif" font-size="8" font-weight="800" letter-spacing="2" fill="${accent}">LABS</text>
    <line x1="114" y1="264" x2="130" y2="264" stroke="${accent}" stroke-width="1"/>

    <text x="100" y="294" text-anchor="middle" font-family="Arial, sans-serif" font-size="${nameSize}" font-weight="800" letter-spacing="0.3" fill="#ffffff">${escapeXml(name.toUpperCase())}</text>

    <rect x="82" y="302" width="36" height="16" rx="8" fill="${accent}"/>
    <text x="100" y="313.5" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="800" fill="#ffffff">${escapeXml(mgLabel.toUpperCase())}</text>

    <line x1="70" y1="330" x2="130" y2="330" stroke="${accent}" stroke-width="1" opacity="0.85"/>
    <text x="100" y="343" text-anchor="middle" font-family="Arial, sans-serif" font-size="8" font-weight="800" letter-spacing="0.6" fill="#e6e6e9">99% PURITY</text>
    <text x="100" y="354" text-anchor="middle" font-family="Arial, sans-serif" font-size="6.5" letter-spacing="0.4" fill="#8a8a90">RESEARCH USE ONLY</text>
    <text x="100" y="363" text-anchor="middle" font-family="Arial, sans-serif" font-size="5.4" letter-spacing="0.3" fill="#5c5c62">LOT ${escapeXml(lotNumber)}</text>
  </svg>`;
}

function escapeXml(str) {
  return String(str ?? '').replace(/[<>&"']/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
