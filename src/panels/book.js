import * as obsidian from 'obsidian';
import { STATUSES } from '../constants.js';

const fmtN = (n) => n.toLocaleString('pt-BR');

// Bloco ```novel-livro``` na nota do livro: progresso, status por capítulo e tempo de leitura.
export class BookPanel extends obsidian.MarkdownRenderChild {
  constructor(el, plugin, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
  }

  onload() { this.plugin.panels.add(this); this.render(); }
  onunload() { this.plugin.panels.delete(this); }

  render() {
    const { lib } = this.plugin;
    const el = this.containerEl;
    el.empty();
    el.addClass('novel-panel');
    const b = lib.books.find((x) => x.note && x.note.path === this.sourcePath);
    if (!b) { el.createDiv({ cls: 'novel-muted', text: 'Esta nota não é a nota de um livro (pasta do livro com nota de mesmo nome).' }); return; }
    const words = lib.bookWords(b);
    const kpis = el.createDiv({ cls: 'novel-kpis' });
    const kpi = (label, v) => { const k = kpis.createDiv({ cls: 'novel-kpi' }); k.createDiv({ cls: 'novel-muted', text: label }); k.createDiv({ cls: 'novel-kpi-v', text: v }); };
    kpi('Palavras', fmtN(words) + (b.goal ? ' / ' + fmtN(b.goal) : ''));
    kpi('Capítulos', String(b.chapters.length));
    kpi('Leitura', Math.max(1, Math.round(words / 230)) + ' min');
    kpi('Páginas', '≈ ' + Math.max(1, Math.round(words / 300)));
    if (b.goal) el.createDiv({ cls: 'novel-bar' }).createDiv({ cls: 'novel-bar-fill' }).style.width = Math.min(100, Math.round((words / b.goal) * 100)) + '%';

    const counts = {};
    for (const c of b.chapters) counts[c.status || 'none'] = (counts[c.status || 'none'] || 0) + 1;
    const st = el.createDiv({ cls: 'novel-status-row' });
    for (const [k, label] of Object.entries(Object.assign({ none: 'Sem status' }, STATUSES))) if (counts[k]) { const s = st.createSpan({ cls: 'novel-chip' }); s.createSpan({ cls: 'novel-dot is-' + k }); s.createSpan({ text: label + ' ' + counts[k] }); }

    const table = el.createDiv({ cls: 'novel-table' });
    for (const c of b.chapters) {
      const row = table.createDiv({ cls: 'novel-ch' });
      row.createSpan({ cls: 'novel-dot is-' + (c.status || 'none') });
      const name = row.createDiv({ cls: 'novel-ch-name' });
      name.createDiv({ text: (c.label ? c.label + ' — ' : '') + (c.title || c.file.basename) });
      if (c.synopsis) name.createDiv({ cls: 'novel-muted', text: c.synopsis });
      row.createSpan({ cls: 'novel-muted novel-ch-words', text: fmtN(lib.words.get(c.file.path) || 0) });
      row.addEventListener('click', () => this.plugin.open(c.file));
    }
    const actions = el.createDiv({ cls: 'novel-actions' });
    actions.createEl('button', { text: 'Novo capítulo', cls: 'mod-cta' }).addEventListener('click', () => this.plugin.newChapter(b));
    actions.createEl('button', { text: 'Compilar' }).addEventListener('click', () => this.plugin.compile(b));
  }
}
