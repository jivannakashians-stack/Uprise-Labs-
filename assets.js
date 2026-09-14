// Shared visual assets: the Uprise Labs logomark and a code-rendered peptide vial graphic.
// Used by both script.js (storefront) and admin.js (admin console).

// Raw shapes only (no wrapping <svg>) so this can be nested inside another SVG's
// coordinate system via <g transform="..."> without the 100%-viewport sizing trap.
const LOGO_MARK_SHAPES = `
  <polyline points="3,26 11,17 16,20 22,10" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M20 6 L29 6.5 L23.5 14 Z" fill="#ff2438"/>
`;

const LOGO_SVG = `<svg viewBox="0 0 32 32" class="logo-svg" aria-hidden="true">${LOGO_MARK_SHAPES}</svg>`;

const CATEGORY_CAP_COLORS = {
  Recovery: '#e0192b',
  Growth: '#2f6fe0',
  Longevity: '#8a3fe0',
};

function capColorFor(category) {
  return CATEGORY_CAP_COLORS[category] || '#e0192b';
}

// Renders a labeled research-peptide vial as an inline SVG string.
// Glass body + lyophilized powder plug + rubber stopper + color-coded crimp cap + printed label.
function renderVialSVG({ name, mgLabel, lotNumber, category }) {
  const capColor = capColorFor(category);
  const uid = `${lotNumber || 'v'}-${mgLabel || ''}`.replace(/[^a-zA-Z0-9]/g, '');

  return `
  <svg viewBox="0 0 160 320" class="vial-svg" role="img" aria-label="${name} vial, ${mgLabel}">
    <defs>
      <linearGradient id="glass-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#cfd6de" stop-opacity="0.35"/>
        <stop offset="18%" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="35%" stop-color="#b9c2cc" stop-opacity="0.25"/>
        <stop offset="70%" stop-color="#9aa3ad" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#7d8790" stop-opacity="0.3"/>
      </linearGradient>
      <linearGradient id="cap-${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${capColor}" stop-opacity="0.7"/>
        <stop offset="45%" stop-color="${capColor}"/>
        <stop offset="100%" stop-color="#00000055"/>
      </linearGradient>
      <radialGradient id="capTop-${uid}" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="${capColor}"/>
      </radialGradient>
    </defs>

    <ellipse cx="80" cy="300" rx="34" ry="7" fill="#000" opacity="0.28"/>

    <rect x="46" y="80" width="68" height="205" rx="14" fill="url(#glass-${uid})" stroke="#aab3bd" stroke-width="1.5"/>
    <rect x="63" y="40" width="34" height="46" fill="url(#glass-${uid})" stroke="#aab3bd" stroke-width="1.5"/>

    <path d="M50 240 Q80 224 110 240 L110 279 Q80 289 50 279 Z" fill="#f3efe6" stroke="#ded6c4" stroke-width="1"/>
    <path d="M50 240 Q80 224 110 240 Q80 252 50 240 Z" fill="#fbf8f1" opacity="0.9"/>

    <rect x="60" y="24" width="40" height="20" rx="3" fill="#38383c"/>
    <rect x="60" y="24" width="40" height="7" rx="3" fill="#4c4c51"/>

    <rect x="56" y="4" width="48" height="26" rx="6" fill="url(#cap-${uid})"/>
    <ellipse cx="80" cy="6" rx="24" ry="6" fill="url(#capTop-${uid})"/>
    <rect x="76" y="0" width="8" height="10" rx="2" fill="${capColor}" stroke="#00000030" stroke-width="0.5"/>

    <rect x="38" y="150" width="84" height="96" rx="6" fill="#f7f5ef" stroke="#d8d3c4" stroke-width="1"/>
    <g transform="translate(46, 155) scale(0.34)" color="#16161a">${LOGO_MARK_SHAPES}</g>
    <text x="61" y="163" text-anchor="start" font-family="Arial, sans-serif" font-size="5.5" font-weight="700" letter-spacing="0.6" fill="#16161a">UPRISE LABS</text>
    <text x="80" y="180" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="800" fill="#16161a">${escapeXml(name)}</text>
    <text x="80" y="193" text-anchor="middle" font-family="Arial, sans-serif" font-size="8" font-weight="700" fill="${capColor}">${escapeXml(mgLabel)} / VIAL</text>
    <text x="80" y="204" text-anchor="middle" font-family="Arial, sans-serif" font-size="6" fill="#5c5c63">LOT ${escapeXml(lotNumber)} &#183; LYOPHILIZED</text>
    <text x="80" y="215" text-anchor="middle" font-family="Arial, sans-serif" font-size="5.2" font-weight="700" letter-spacing="0.5" fill="#b3111f">FOR RESEARCH USE ONLY</text>

    <g transform="translate(50, 222)">
      ${barcodeBars(uid)}
    </g>
  </svg>`;
}

function barcodeBars(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  let x = 0;
  const bars = [];
  for (let i = 0; i < 22; i++) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    const w = 0.8 + (hash % 100) / 100;
    if ((hash >> 8) % 3 !== 0) {
      bars.push(`<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="6" fill="#16161a"/>`);
    }
    x += w + 0.6;
  }
  return bars.join('');
}

function escapeXml(str) {
  return String(str ?? '').replace(/[<>&"']/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
