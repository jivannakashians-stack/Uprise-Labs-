// Paste this whole file into the hPanel File Manager tab (Editor view) with javascript_tool. Safe to run again.
// Tested Dec 23 2026. The javascript_tool refuses to return text that looks like URLs, so helpers return counts only.
window.__sleep = ms => new Promise(r => setTimeout(r, ms));
// Copy hook: after cmd+a, cmd+c in the editor, window.__cap holds the whole file.
if (!window.__hooked) { document.addEventListener('copy', e => { window.__cap = e.clipboardData && e.clipboardData.getData('text/plain'); }); window.__hooked = true; }
window.__sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
// Open a file in the editor by its path under public_html, e.g. 'research/index.html'.
window.__open = async path => {
  document.querySelector('[data-qa="famulus-side-panel-files-button"]').click(); await __sleep(800);
  const P = 'famulus-tree-item-/domains/upriselabs.pro/public_html/', parts = path.split('/');
  for (let i = 1; i < parts.length; i++) {
    const folder = parts.slice(0, i).join('/'), child = parts.slice(0, i + 1).join('/');
    if (!document.getElementById(P + child)) { const f = document.getElementById(P + folder); if (!f) throw Error('no folder ' + folder); f.scrollIntoView({block: 'center'}); f.click(); await __sleep(1100); }
  }
  const el = document.getElementById(P + path); if (!el) throw Error('no file ' + path);
  el.scrollIntoView({block: 'center'}); el.click(); await __sleep(2000);
  // Check the editor's path bar names this file, so nothing is pasted into the wrong file.
  const crumb = [...document.querySelectorAll('nav,ol,div')].find(n => /public_html/.test(n.textContent || '') && n.textContent.length < 200);
  const t = crumb ? crumb.textContent.replace(/\s+/g, '') : '';
  if (!t.endsWith('public_html' + parts.join(''))) throw Error('editor shows another file');  // path bar reads e.g. upriselabs.propublic_htmlresearchsemaxindex.html
  return 'opened';
};
// Click "New folder in X" / "New file in X" for a folder path; then type the name with the keyboard and press Enter.
window.__newItem = async (kind, folderPath) => {
  document.querySelector('[data-qa="famulus-side-panel-files-button"]').click(); await __sleep(900);
  const el = document.getElementById('famulus-tree-item-/domains/upriselabs.pro/public_html/' + folderPath); if (!el) throw Error('no folder');
  el.scrollIntoView({block: 'center'}); await __sleep(300);
  const b = document.querySelector('[aria-label="New ' + kind + ' in ' + folderPath.split('/').pop() + '"]'); if (!b) throw Error('no button');
  b.click(); await __sleep(700); if (document.activeElement.tagName !== 'INPUT') throw Error('no name box'); return 'type the name now';
};
window.__norm = s => s.split(/(<script[\s\S]*?<\/script>)/).map((p, i) => i % 2 ? p : p.replace(/(\s(?:href|src)=")(?!\/|[a-zA-Z][a-zA-Z0-9+.-]*:|#)([^"]+)"/g, '$1/$2"')).join('');
window.__paste = s => { window.__want = s; const dt = new DataTransfer(); dt.setData('text/plain', s); document.activeElement.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); };
// Apply the payload for one file to the text just copied (__cap); paste only if every check passes.
window.__apply3 = async path => { const P = (window.__E3 || {})[path]; let s = window.__cap;
  if (!P) throw Error('no payload'); if (typeof s !== 'string' || s.length < 100) throw Error('no capture');
  if (P.BL && s.length !== P.BL) throw Error('base length ' + s.length + ' vs ' + P.BL);
  if (P.B && (await __sha(s)) !== P.B) throw Error('base hash mismatch: file changed since it was read');
  if (P.D) { if (!P.B) throw Error('no base hash'); s = P.D.map(x => typeof x === 'string' ? x : s.slice(x[0], x[1])).join(''); }  // [a, b] copies that part of the open file, a string is new text
  if (P.d) { const m = s.match(/<meta name="description" content="([^"]*)"/); if (!m) throw Error('no description'); const k = s.split(m[1]).length - 1; if (k !== P.d[1]) throw Error('desc count ' + k); s = s.split(m[1]).join(P.d[0]); }
  (P.e || []).forEach(([o, n, c], i) => { const k = s.split(o).length - 1; if (k !== c) throw Error('edit ' + i + ' count ' + k + ' vs ' + c); s = s.split(o).join(n); });
  if (P.N) s = __norm(s);
  if (s.length !== P.L) throw Error('length ' + s.length + ' vs ' + P.L);
  if (P.F && (await __sha(s)) !== P.F) throw Error('final hash mismatch');
  __paste(s); return 'pasted ' + s.length; };
// For a NEW empty file only: refuses unless the editor copy just taken (__cap) was empty.
window.__pasteNew = async path => { const P = (window.__E3 || {})[path]; if (!P || !P.c) throw Error('no payload');
  if (typeof window.__cap !== 'string' || window.__cap.length > 1) throw Error('editor is not an empty new file'); if (P.c.length !== P.L || (await __sha(P.c)) !== P.F) throw Error('payload hash mismatch'); __paste(P.c); return 'pasted new ' + P.c.length; };
window.__verify2 = () => { if (window.__cap !== window.__want) throw Error('verify mismatch ' + (window.__cap || '').length + ' vs ' + (window.__want || '').length); return 'verified ' + window.__want.length; };
'helpers ready';
