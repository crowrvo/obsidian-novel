import * as obsidian from 'obsidian';
import { STATUSES, VIEW_TYPE } from '../constants.js';
import { streak, written } from '../domain/manuscript.js';

const fmtN = (n) => n.toLocaleString('pt-BR');

export class ManuscriptView extends obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.collapsed = new Set();
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Manuscrito'; }
  getIcon() { return 'book-open'; }

  async onOpen() { this.render(); }

  render() {
    const { lib, settings } = this.plugin;
    const el = this.contentEl;
    el.empty();
    el.addClass('novel-view');
    const active = this.app.workspace.getActiveFile();

    const today = window.moment().format('YYYY-MM-DD');
    const done = written(settings.history[today]);
    const goal = settings.dailyGoal || 0;
    const g = el.createDiv({ cls: 'novel-goal' });
    const top = g.createDiv({ cls: 'novel-row' });
    top.createSpan({ text: 'Hoje' });
    top.createSpan({ cls: 'novel-muted', text: fmtN(done) + (goal ? ' / ' + fmtN(goal) : '') + ' palavras' });
    if (goal) {
      g.createDiv({ cls: 'novel-bar' }).createDiv({ cls: 'novel-bar-fill' + (done >= goal ? ' is-done' : '') }).style.width = Math.min(100, Math.round((done / goal) * 100)) + '%';
      const st = streak(settings.history, today, goal);
      if (st) g.createDiv({ cls: 'novel-muted', text: '🔥 ' + st + (st === 1 ? ' dia seguido' : ' dias seguidos') });
    }

    const tools = el.createDiv({ cls: 'novel-tools' });
    const tool = (icon, label, fn) => {
      const b = tools.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': label } });
      obsidian.setIcon(b, icon);
      b.addEventListener('click', fn);
    };
    tool('book-plus', 'Novo livro', () => this.plugin.newBook());
    tool('maximize', 'Modo foco', () => this.plugin.toggleFocus());
    tool('refresh-cw', 'Recarregar', () => this.plugin.reload(true));

    if (!lib.books.length) {
      el.createDiv({ cls: 'novel-empty', text: 'Nenhum livro em "' + settings.root + '". Crie um livro ou mude a pasta nas configurações.' });
      return;
    }
    for (const b of lib.books) {
      const box = el.createDiv({ cls: 'novel-book' });
      const head = box.createDiv({ cls: 'novel-book-head' });
      const caret = head.createSpan({ cls: 'novel-caret' });
      obsidian.setIcon(caret, this.collapsed.has(b.name) ? 'chevron-right' : 'chevron-down');
      head.createSpan({ cls: 'novel-book-name', text: b.name });
      const words = lib.bookWords(b);
      head.createSpan({ cls: 'novel-muted', text: fmtN(words) + (b.goal ? ' / ' + fmtN(b.goal) : '') });
      head.addEventListener('click', () => { if (this.collapsed.has(b.name)) this.collapsed.delete(b.name); else this.collapsed.add(b.name); this.render(); });
      if (b.note) {
        const open = head.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': 'Abrir nota do livro' } });
        obsidian.setIcon(open, 'info');
        open.addEventListener('click', (e) => { e.stopPropagation(); this.plugin.open(b.note); });
      }
      const add = head.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': 'Novo capítulo' } });
      obsidian.setIcon(add, 'plus');
      add.addEventListener('click', (e) => { e.stopPropagation(); this.plugin.newChapter(b); });
      if (b.goal) box.createDiv({ cls: 'novel-bar is-thin' }).createDiv({ cls: 'novel-bar-fill' }).style.width = Math.min(100, Math.round((words / b.goal) * 100)) + '%';
      if (this.collapsed.has(b.name)) continue;

      const list = box.createDiv({ cls: 'novel-chapters' });
      b.chapters.forEach((c, i) => {
        const row = list.createDiv({ cls: 'novel-ch' + (active && active.path === c.file.path ? ' is-active' : ''), attr: { draggable: 'true' } });
        row.createSpan({ cls: 'novel-dot is-' + (c.status || 'none'), attr: { 'aria-label': STATUSES[c.status] || 'Sem status' } });
        const name = row.createDiv({ cls: 'novel-ch-name' });
        name.createDiv({ text: c.title || c.file.basename });
        if (c.label) name.createDiv({ cls: 'novel-muted', text: c.label });
        row.createSpan({ cls: 'novel-muted novel-ch-words', text: fmtN(lib.words.get(c.file.path) || 0) });
        row.addEventListener('click', () => this.plugin.open(c.file));
        row.addEventListener('contextmenu', (e) => this.menu(e, b, c, i));
        row.addEventListener('dragstart', (e) => { this.drag = { book: b, i }; e.dataTransfer.effectAllowed = 'move'; });
        row.addEventListener('dragover', (e) => { if (this.drag && this.drag.book === b) { e.preventDefault(); row.addClass('is-over'); } });
        row.addEventListener('dragleave', () => row.removeClass('is-over'));
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          row.removeClass('is-over');
          const d = this.drag;
          this.drag = null;
          if (d && d.book === b && d.i !== i) this.plugin.move(b, d.i, i);
        });
      });
      if (!b.chapters.length) list.createDiv({ cls: 'novel-empty', text: 'Sem capítulos.' });
    }
  }

  menu(e, b, c, i) {
    const m = new obsidian.Menu();
    m.addItem((it) => it.setTitle('Mover para cima').setIcon('arrow-up').setDisabled(i === 0).onClick(() => this.plugin.move(b, i, i - 1)));
    m.addItem((it) => it.setTitle('Mover para baixo').setIcon('arrow-down').setDisabled(i === b.chapters.length - 1).onClick(() => this.plugin.move(b, i, i + 1)));
    m.addSeparator();
    for (const [k, label] of Object.entries(STATUSES)) m.addItem((it) => it.setTitle(label).setChecked(c.status === k).onClick(() => this.plugin.lib.setStatus(c.file, k)));
    m.showAtMouseEvent(e);
  }
}
