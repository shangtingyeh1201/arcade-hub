/** 介面共用的小工具 */
export function el(tag, className = '', text = null, attrs = null) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== null) e.textContent = text;
  if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

export function add(parent, ...kids) {
  for (const k of kids) if (k) parent.appendChild(k);
  return parent;
}

export function button(className, text, onClick, attrs = {}) {
  const b = el('button', className, text, { type: 'button', ...attrs });
  b.addEventListener('click', onClick);
  return b;
}

/** 有變才寫入，避免每格都觸發重新排版 */
export function text(node, value) {
  if (node.shown === value) return;
  node.shown = value;
  node.textContent = value;
}

/** 省道盾牌：台灣公路最好認的符號，用來標示路線 */
export function shield(meta, className = '') {
  const s = el('span', `tr-shield ${className}`, null, { 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 60 60"><path d="M30 57C17 49 4 42 4 24 4 15 7 9 9 5c7 3 14 1 21-3 7 4 14 6 21 3 2 4 5 10 5 19 0 18-13 25-26 33Z" fill="#1657b8" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/><text x="30" y="${meta.shield.length > 2 ? 34 : 38}" text-anchor="middle" fill="#fff" font-size="${meta.shield.length > 3 ? 17 : meta.shield.length > 2 ? 19 : 27}" font-weight="700">${meta.shield}</text></svg>`;
  return s;
}
