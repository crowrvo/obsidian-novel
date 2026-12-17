import * as obsidian from 'obsidian';
import { buildBooks, nextChapterName, reorderNames } from './domain/manuscript.js';
import { countWords } from './domain/words.js';

// Estado do manuscrito em memória; as notas continuam sendo a fonte de verdade.
export class Library {
  constructor(plugin) {
    this.plugin = plugin;
    this.app = plugin.app;
    this.words = new Map();
    this.books = [];
  }

  get s() { return this.plugin.settings; }

  owns(path) { return path.startsWith(this.s.root.replace(/\/+$/, '') + '/'); }

  fm(f) { return (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {}; }

  async load() {
    const files = this.app.vault.getMarkdownFiles();
    this.books = buildBooks(files, this.s.root, this.s.chaptersDir, (f) => {
      const fm = this.fm(f);
      return { status: fm.status || '', synopsis: fm.sinopse || '', pov: fm.pov || '' };
    });
    for (const b of this.books) {
      const fm = b.note ? this.fm(b.note) : {};
      b.goal = Number(fm.meta_palavras) || 0;
      b.order = Number(fm.ordem);
      for (const c of b.chapters) if (!this.words.has(c.file.path)) this.words.set(c.file.path, countWords(await this.app.vault.cachedRead(c.file)));
    }
    this.books.sort((a, b) => (isNaN(a.order) ? 1e9 : a.order) - (isNaN(b.order) ? 1e9 : b.order) || a.name.localeCompare(b.name, 'pt-BR'));
  }

  async recount(f) {
    if (f instanceof obsidian.TFile && f.extension === 'md') this.words.set(f.path, countWords(await this.app.vault.cachedRead(f)));
  }

  forget(path) { this.words.delete(path); }

  bookWords(b) { return b.chapters.reduce((s, c) => s + (this.words.get(c.file.path) || 0), 0); }

  total() { return this.books.reduce((s, b) => s + this.bookWords(b), 0); }

  chapterOf(file) {
    for (const b of this.books) {
      const i = b.chapters.findIndex((c) => c.file.path === file.path);
      if (i >= 0) return { book: b, chapter: b.chapters[i], index: i };
    }
    return null;
  }

  async ensureFolder(path) {
    const parts = path.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const p = parts.slice(0, i).join('/');
      if (!this.app.vault.getAbstractFileByPath(p)) await this.app.vault.createFolder(p);
    }
  }

  async createBook(name) {
    const folder = this.s.root.replace(/\/+$/, '') + '/' + name;
    if (this.app.vault.getAbstractFileByPath(folder)) throw new Error('Já existe um livro com esse nome.');
    await this.ensureFolder(folder + '/' + this.s.chaptersDir);
    const order = this.books.length;
    const f = await this.app.vault.create(folder + '/' + name + '.md', ['---', 'type: novel-livro', 'ordem: ' + order, 'status: rascunho', 'meta_palavras: 80000', 'cssclasses: [novel-livro]', '---', '', '```novel-livro', '```', '', '## Sinopse', '', ''].join('\n'));
    await this.load();
    return f;
  }

  async createChapter(book, title) {
    const { base, heading } = nextChapterName(book.chapters, title.trim());
    const dir = book.folder + '/' + this.s.chaptersDir;
    await this.ensureFolder(dir);
    const f = await this.app.vault.create(dir + '/' + base.replace(/[\\/:*?"<>|#^[\]]/g, ' ').trim() + '.md', ['---', 'status: rascunho', '---', '', '# ' + heading, '', ''].join('\n'));
    await this.load();
    return f;
  }

  // Renomeia pelo fileManager para o Obsidian atualizar os links; passa por nome temporário para evitar colisão.
  async move(book, i, j) {
    if (j < 0 || j >= book.chapters.length || i === j) return;
    const plan = reorderNames(book.chapters, i, j);
    const fm = this.app.fileManager;
    const tmp = [];
    for (const p of plan) {
      const t = p.file.parent.path + '/~novel-tmp-' + tmp.length + '-' + p.file.name;
      await fm.renameFile(p.file, t);
      tmp.push({ file: p.file, base: p.base });
    }
    for (const p of tmp) await fm.renameFile(p.file, p.file.parent.path + '/' + p.base + '.md');
    this.words.clear();
    await this.load();
  }

  async setStatus(file, status) {
    await this.app.fileManager.processFrontMatter(file, (x) => { x.status = status; });
  }
}
