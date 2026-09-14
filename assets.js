// Shared visual assets: the Uprise Labs logomark and a code-rendered peptide vial graphic.
// Used by both script.js (storefront) and admin.js (admin console).

// Raw shapes only (no wrapping <svg>) so this can be nested inside another SVG's
// coordinate system via <g transform="..."> without the 100%-viewport sizing trap.
const LOGO_MARK_SHAPES = `
  <polyline points="3,26 11,17 16,20 22,10" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M20 6 L29 6.5 L23.5 14 Z" fill="#ff2438"/>
`;

const LOGO_SVG = `<svg viewBox="0 0 32 32" class="logo-svg" aria-hidden="true">${LOGO_MARK_SHAPES}</svg>`;

const CATEGORY_BAND_COLORS = {
  Recovery: '#c81325',
  Growth: '#1f5fc4',
  Longevity: '#6f2fc4',
};

function bandColorFor(category) {
  return CATEGORY_BAND_COLORS[category] || '#c81325';
}

// Renders a studio-style research-peptide vial as an inline SVG string: clear glass body
// with a lyophilized powder plug, a black ridged flip cap over a silver crimp collar, and a
// printed label (brand row + colored name band + mg/purity row), on a plain white ground —
// matching real research-peptide product photography rather than a stylized icon.
function renderVialSVG({ name, mgLabel, lotNumber, category }) {
  const bandColor = bandColorFor(category);
  const uid = `${lotNumber || 'v'}-${mgLabel || ''}`.replace(/[^a-zA-Z0-9]/g, '');
  const nameSize = name.length > 9 ? 12.5 : 15;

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
      <linearGradient id="cap-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0c0c0e"/>
        <stop offset="12%" stop-color="#2c2c30"/>
        <stop offset="30%" stop-color="#4a4a4f"/>
        <stop offset="48%" stop-color="#232326"/>
        <stop offset="70%" stop-color="#38383c"/>
        <stop offset="100%" stop-color="#0a0a0c"/>
      </linearGradient>
      <linearGradient id="crimp-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#6b7178"/>
        <stop offset="20%" stop-color="#e7ebee"/>
        <stop offset="38%" stop-color="#9aa1a8"/>
        <stop offset="55%" stop-color="#f2f4f6"/>
        <stop offset="75%" stop-color="#8b9198"/>
        <stop offset="100%" stop-color="#4d5257"/>
      </linearGradient>
      <radialGradient id="capTop-${uid}" cx="38%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#5a5a5f"/>
        <stop offset="55%" stop-color="#1c1c1f"/>
        <stop offset="100%" stop-color="#000000"/>
      </radialGradient>
      <linearGradient id="powder-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#eeece4"/>
      </linearGradient>
    </defs>

    <ellipse cx="100" cy="378" rx="52" ry="10" fill="#1a1a1a" opacity="0.13"/>

    <!-- crimp collar -->
    <path d="M78 92 L122 92 L128 132 Q100 140 72 132 Z" fill="url(#crimp-${uid})" stroke="#5b6167" stroke-width="0.75"/>
    <line x1="76" y1="106" x2="124" y2="106" stroke="#5b6167" stroke-width="1" opacity="0.5"/>
    <line x1="74" y1="118" x2="126" y2="118" stroke="#5b6167" stroke-width="1" opacity="0.5"/>

    <!-- glass neck -->
    <rect x="80" y="118" width="40" height="26" fill="url(#glass-${uid})" stroke="#aab3bd" stroke-width="1"/>

    <!-- body -->
    <path d="M72 132 Q100 142 128 132 L138 182 Q142 190 142 200 L142 360 Q142 378 124 378 L76 378 Q58 378 58 360 L58 200 Q58 190 62 182 Z"
      fill="url(#glass-${uid})" stroke="#a4adb6" stroke-width="1.25"/>

    <!-- lyophilized powder plug -->
    <path d="M63 272 Q100 256 137 272 L138 358 Q138 372 124 372 L76 372 Q62 372 62 358 Z" fill="url(#powder-${uid})"/>
    <path d="M63 272 Q100 256 137 272 Q100 284 63 272 Z" fill="#ffffff" opacity="0.85"/>

    <!-- cap -->
    <path d="M74 16 Q74 8 84 8 L116 8 Q126 8 126 16 L126 92 L74 92 Z" fill="url(#cap-${uid})"/>
    ${capRidges()}
    <ellipse cx="100" cy="10" rx="26" ry="7" fill="url(#capTop-${uid})"/>
    <ellipse cx="94" cy="8" rx="8" ry="2.4" fill="#ffffff" opacity="0.25"/>

    <!-- label -->
    <path d="M60 232 Q100 220 140 232 L140 340 Q140 352 128 352 L72 352 Q60 352 60 340 Z" fill="#fafaf8" stroke="#e2ded2" stroke-width="0.75"/>

    <g transform="translate(72, 236) scale(0.3)" color="#181818">${LOGO_MARK_SHAPES}</g>
    <text x="86" y="246" text-anchor="start" font-family="Arial, sans-serif" font-size="6.5" font-weight="700" letter-spacing="0.7" fill="#181818">UPRISE LABS</text>
    <line x1="66" y1="253" x2="134" y2="253" stroke="#e2ded2" stroke-width="0.75"/>

    <path d="M64 257 L136 257 L136 292 L64 292 Z" fill="${bandColor}"/>
    <text x="100" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="${nameSize}" font-weight="800" letter-spacing="0.2" fill="#ffffff">${escapeXml(name.toUpperCase())}</text>

    <text x="100" y="307" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="800" fill="#181818">${escapeXml(mgLabel)} <tspan font-size="6.5" font-weight="700" fill="#6b6b6b">/ VIAL &#183; 99%+ PURITY</tspan></text>
    <text x="100" y="319" text-anchor="middle" font-family="Arial, sans-serif" font-size="6" font-weight="800" letter-spacing="0.4" fill="${bandColor}">FOR RESEARCH USE ONLY</text>
    <line x1="66" y1="325" x2="134" y2="325" stroke="#e2ded2" stroke-width="0.75"/>
    <text x="100" y="337" text-anchor="middle" font-family="Arial, sans-serif" font-size="5.6" fill="#6b6b6b">LOT ${escapeXml(lotNumber)}</text>
    <text x="100" y="346" text-anchor="middle" font-family="Arial, sans-serif" font-size="5.6" fill="#6b6b6b">LYOPHILIZED POWDER</text>
  </svg>`;
}

function capRidges() {
  const bars = [];
  for (let x = 76; x <= 124; x += 3.2) {
    bars.push(`<line x1="${x.toFixed(1)}" y1="14" x2="${x.toFixed(1)}" y2="90" stroke="#000000" stroke-width="0.6" opacity="0.35"/>`);
  }
  return bars.join('');
}

function escapeXml(str) {
  return String(str ?? '').replace(/[<>&"']/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
