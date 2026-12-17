import * as obsidian from 'obsidian';
import { PromptModal } from 'obsidian-kit';
import { compileBook } from './compile.js';
import { DEFAULT_SETTINGS, VIEW_TYPE } from './constants.js';
import { trackDay, written } from './domain/manuscript.js';
import { Library } from './library.js';
import { BookPanel } from './panels/book.js';
import { NovelSettingTab } from './settings.js';
import { ManuscriptView } from './views/manuscript.js';

export default class NovelPlugin extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.settings.history = this.settings.history || {};
    this.lib = new Library(this);
    this.panels = new Set();

    this.registerView(VIEW_TYPE, (leaf) => new ManuscriptView(leaf, this));
    this.registerMarkdownCodeBlockProcessor('novel-livro', (src, el, ctx) => ctx.addChild(new BookPanel(el, this, ctx.sourcePath)));
    this.addRibbonIcon('book-open', 'Abrir manuscrito', () => this.activateView());
    this.addCommand({ id: 'open', name: 'Abrir manuscrito', callback: () => this.activateView() });
    this.addCommand({ id: 'new-book', name: 'Novo livro', callback: () => this.newBook() });
    this.addCommand({ id: 'new-chapter', name: 'Novo capítulo no livro atual', checkCallback: (chk) => {
      const b = this.currentBook();
      if (!b) return false;
      if (!chk) this.newChapter(b);
      return true;
    } });
    this.addCommand({ id: 'compile', name: 'Compilar livro atual', checkCallback: (chk) => {
      const b = this.currentBook();
      if (!b) return false;
      if (!chk) this.compile(b);
      return true;
    } });
    this.addCommand({ id: 'compile-pick', name: 'Compilar livro...', callback: () => this.pickBook((b) => this.compile(b)) });
    this.addCommand({ id: 'focus', name: 'Alternar modo foco', callback: () => this.toggleFocus() });
    this.addCommand({ id: 'chapter-up', name: 'Mover capítulo atual para cima', checkCallback: (chk) => this.moveActive(-1, chk) });
    this.addCommand({ id: 'chapter-down', name: 'Mover capítulo atual para baixo', checkCallback: (chk) => this.moveActive(1, chk) });
    this.addSettingTab(new NovelSettingTab(this.app, this));

    this.status = this.addStatusBarItem();
    this.status.addClass('novel-status');

    const refresh = obsidian.debounce(() => this.reload(false), 600, true);
    const structural = obsidian.debounce(() => this.reload(true), 400, true);
    this.registerEvent(this.app.vault.on('modify', async (f) => { if (this.lib.owns(f.path)) { await this.lib.recount(f); refresh(); } }));
    const isRef = (p) => (this.settings.refs || []).some((r) => p.startsWith(r + '/'));
    this.registerEvent(this.app.vault.on('create', (f) => { if (this.lib.owns(f.path) || isRef(f.path)) structural(); }));
    this.registerEvent(this.app.vault.on('delete', (f) => { if (this.lib.owns(f.path) || isRef(f.path)) { this.lib.forget(f.path); structural(); } }));
    this.registerEvent(this.app.vault.on('rename', (f, old) => { if (this.lib.owns(f.path) || this.lib.owns(old) || isRef(f.path) || isRef(old)) { this.lib.forget(old); structural(); } }));
    this.registerEvent(this.app.metadataCache.on('changed', (f) => { if (this.lib.owns(f.path)) structural(); }));
    const follow = (f) => { if (f) this.current = f; this.updateStatus(); this.highlightAll(); };
    this.registerEvent(this.app.workspace.on('file-open', follow));
    this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => { if (leaf && leaf.view instanceof obsidian.FileView && leaf.view.file) follow(leaf.view.file); }));

    this.app.workspace.onLayoutReady(() => this.reload(true));
  }

  onunload() { document.body.removeClass('novel-focus'); }

  async saveSettings() { await this.saveData(this.settings); }

  async reload(full) {
    if (full) await this.lib.load();
    const today = window.moment().format('YYYY-MM-DD');
    const total = this.lib.total();
    const prev = this.settings.history[today];
    this.settings.history = trackDay(this.settings.history, today, total);
    if (!prev || prev.end !== total) await this.saveSettings();
    this.updateStatus();
    this.renderAll();
  }

  highlightAll() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof ManuscriptView) leaf.view.highlight();
  }

  renderAll() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof ManuscriptView) leaf.view.render();
    for (const p of this.panels) p.render();
  }

  updateStatus() {
    const f = this.activeFile();
    const hit = f && this.lib.chapterOf(f);
    const today = written(this.settings.history[window.moment().format('YYYY-MM-DD')]);
    const parts = [];
    if (hit) parts.push((this.lib.words.get(f.path) || 0).toLocaleString('pt-BR') + ' palavras no capítulo');
    if (hit || today) parts.push('hoje ' + today.toLocaleString('pt-BR') + (this.settings.dailyGoal ? '/' + this.settings.dailyGoal.toLocaleString('pt-BR') : ''));
    this.status.setText(parts.join(' · '));
  }

  refFolders() {
    return (this.settings.refs || []).map((p) => this.app.vault.getAbstractFileByPath(p)).filter((f) => f instanceof obsidian.TFolder);
  }

  currentBook() {
    const f = this.activeFile();
    if (!f) return null;
    return this.lib.books.find((b) => f.path.startsWith(b.folder + '/')) || null;
  }

  async activateView() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = ws.getLeftLeaf(false);
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    ws.revealLeaf(leaf);
  }

  // Com o foco na barra lateral, getActiveFile() pode não apontar para o capítulo aberto; guarda o último aberto.
  activeFile() {
    const f = this.current;
    return f && this.app.vault.getAbstractFileByPath(f.path) ? f : this.app.workspace.getActiveFile();
  }

  async open(file) {
    this.current = file;
    this.highlightAll();
    const leaf = this.app.workspace.getMostRecentLeaf() || this.app.workspace.getLeaf(false);
    await leaf.openFile(file);
  }

  newBook() {
    new PromptModal(this.app, 'Novo livro', 'Nome do livro', async (name) => {
      try { await this.open(await this.lib.createBook(name.trim())); return true; } catch (e) { new obsidian.Notice(e.message); return false; }
    }, { cls: 'novel-modal', okText: 'Criar' }).open();
  }

  newChapter(book) {
    new PromptModal(this.app, 'Novo capítulo em ' + book.name, 'Título do capítulo', async (title) => {
      await this.open(await this.lib.createChapter(book, title));
      return true;
    }, { cls: 'novel-modal', okText: 'Criar' }).open();
  }

  async move(book, i, j) {
    try { await this.lib.move(book, i, j); } catch (e) { new obsidian.Notice('Não foi possível reordenar: ' + e.message); await this.reload(true); }
  }

  moveActive(dir, checking) {
    const f = this.activeFile();
    const hit = f && this.lib.chapterOf(f);
    if (!hit) return false;
    const j = hit.index + dir;
    if (j < 0 || j >= hit.book.chapters.length) return false;
    if (!checking) this.move(hit.book, hit.index, j);
    return true;
  }

  async compile(book) {
    const n = new obsidian.Notice('Compilando ' + book.name + '...', 0);
    try {
      const r = await compileBook(this, book);
      n.setMessage(r.docx ? 'Compilado em .md e .docx.' : 'Compilado em ' + r.md + (obsidian.Platform.isDesktopApp ? ' (instale o pandoc para gerar .docx).' : '.'));
    } catch (e) { n.setMessage('Falha ao compilar: ' + e.message); }
    window.setTimeout(() => n.hide(), 5000);
  }

  pickBook(fn) {
    const books = this.lib.books;
    if (books.length === 1) return fn(books[0]);
    const plugin = this;
    new (class extends obsidian.FuzzySuggestModal {
      getItems() { return books; }
      getItemText(b) { return b.name; }
      onChooseItem(b) { fn(b); }
    })(plugin.app).open();
  }

  toggleFocus() {
    const on = !document.body.hasClass('novel-focus');
    document.body.toggleClass('novel-focus', on);
    const ws = this.app.workspace;
    if (on) { ws.leftSplit.collapse(); ws.rightSplit.collapse(); }
  }
}
