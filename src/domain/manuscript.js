import { pad, parseChapterName, toRoman } from './words.js';

// Livro = pasta direta de root; capítulos = .md em <livro>/<chaptersDir>/ (ou soltos na pasta do livro).
export function buildBooks(files, root, chaptersDir, meta = () => ({})) {
  const books = new Map();
  const prefix = root.replace(/\/+$/, '') + '/';
  for (const f of files) {
    if (!f.path.startsWith(prefix) || f.extension !== 'md') continue;
    const parts = f.path.slice(prefix.length).split('/');
    if (parts.length < 2) continue;
    const name = parts[0];
    if (!books.has(name)) books.set(name, { name, folder: prefix + name, note: null, chapters: [] });
    const b = books.get(name);
    const inDir = parts.length === 3 && parts[1] === chaptersDir;
    if (parts.length === 2 && f.basename === name) b.note = f;
    else if (inDir || (parts.length === 2 && /^\d+\s*[-–—.]/.test(f.basename))) b.chapters.push(Object.assign({ file: f }, parseChapterName(f.basename), meta(f)));
  }
  for (const b of books.values()) b.chapters.sort((x, y) => (x.order ?? 1e9) - (y.order ?? 1e9) || x.file.basename.localeCompare(y.file.basename, 'pt-BR'));
  return [...books.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function prefixWidth(chapters) { return Math.max(2, ...chapters.map((c) => (c.order != null ? String(c.order).length : 0))); }

// Nome do próximo capítulo seguindo o padrão do livro: "NN - Capítulo <romano> - Título".
export function nextChapterName(chapters, title) {
  const order = chapters.reduce((m, c) => Math.max(m, c.order ?? -1), -1) + 1;
  const number = chapters.reduce((m, c) => Math.max(m, c.number || 0), 0) + 1;
  const label = 'Capítulo ' + toRoman(number);
  return { base: `${pad(order, prefixWidth(chapters))} - ${label}${title ? ' - ' + title : ''}`, heading: `${label}${title ? ' — ' + title : ''}` };
}

// Novos nomes para mover o capítulo i para a posição j: só o prefixo numérico muda.
export function reorderNames(chapters, i, j) {
  const list = chapters.slice();
  const [c] = list.splice(i, 1);
  list.splice(j, 0, c);
  const w = prefixWidth(chapters);
  return list.map((ch, k) => {
    const rest = ch.file.basename.replace(/^\d+\s*[-–—.]\s*/, '');
    return { file: ch.file, base: pad(k, w) + ' - ' + rest };
  }).filter((x) => x.base !== x.file.basename);
}

// Meta diária: palavras escritas hoje = total atual − total no primeiro registro do dia.
export function trackDay(history, day, total) {
  const h = Object.assign({}, history);
  if (!h[day]) h[day] = { start: total, end: total };
  else h[day] = { start: h[day].start, end: total };
  const days = Object.keys(h).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 120))) delete h[d];
  return h;
}

export function written(h) { return h ? Math.max(0, h.end - h.start) : 0; }

export function streak(history, today, goal) {
  let n = 0;
  const d = new Date(today + 'T12:00:00Z');
  if (written(history[today]) < goal) d.setUTCDate(d.getUTCDate() - 1);
  for (;;) {
    const k = d.toISOString().slice(0, 10);
    if (written(history[k]) >= goal) { n++; d.setUTCDate(d.getUTCDate() - 1); } else return n;
  }
}

// Texto compilado: capítulos em ordem, sem frontmatter, blocos de plugin, comentários e callouts de trabalho.
export function compileText(parts) {
  return parts.map(({ text }) => String(text)
    .replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '')
    .replace(/```novel-[\s\S]*?```/g, '')
    .replace(/%%[\s\S]*?%%/g, '')
    .replace(/^\s*>\s*\[![^\n]*(\n\s*>[^\n]*)*/gm, '')
    .replace(/\n{3,}/g, '\n\n').trim()).join('\n\n\\newpage\n\n') + '\n';
}
