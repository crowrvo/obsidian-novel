// Conta só a prosa: ignora frontmatter, blocos de código, comentários %%, callouts e marcação.
export function countWords(text) {
  let s = String(text || '').replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '');
  s = s.replace(/```[\s\S]*?```/g, ' ').replace(/%%[\s\S]*?%%/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/^\s*>\s*\[![^\n]*(\n\s*>[^\n]*)*/gm, ' ');
  s = s.replace(/!?\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`~=>|-]/g, ' ');
  const m = s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return m ? m.length : 0;
}

const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(n) {
  let out = '';
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}
export function fromRoman(s) {
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  const u = String(s).toUpperCase();
  for (let i = 0; i < u.length; i++) {
    const v = map[u[i]];
    if (!v) return 0;
    total += map[u[i + 1]] > v ? -v : v;
  }
  return total;
}

// "03 - Capítulo III - Entre dois mundos" -> { order: 3, label: 'Capítulo III', title: 'Entre dois mundos', number: 3 }
export function parseChapterName(base) {
  const m = /^(\d+)\s*[-–—.]\s*(.*)$/.exec(base);
  const order = m ? Number(m[1]) : null;
  const rest = (m ? m[2] : base).trim();
  const c = /^(Cap[ií]tulo\s+([IVXLCDM]+|\d+))\s*[-–—:]\s*(.*)$/i.exec(rest);
  if (c) return { order, label: c[1], title: c[3].trim(), number: /^\d+$/.test(c[2]) ? Number(c[2]) : fromRoman(c[2]) };
  const p = /^([^-–—:]+?)\s*[-–—:]\s*(.+)$/.exec(rest);
  return p ? { order, label: p[1].trim(), title: p[2].trim(), number: 0 } : { order, label: '', title: rest, number: 0 };
}

export function pad(n, width) { return String(n).padStart(width, '0'); }
