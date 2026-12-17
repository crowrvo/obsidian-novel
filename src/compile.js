import * as obsidian from 'obsidian';
import { compileText } from './domain/manuscript.js';

// Gera "<Livro> - compilado.md"; no desktop, com pandoc instalado, também o .docx (usando o modelo de referência).
export async function compileBook(plugin, book) {
  const { app } = plugin;
  const parts = [];
  for (const c of book.chapters) parts.push({ text: await app.vault.cachedRead(c.file) });
  const md = '# ' + book.name + '\n\n\\newpage\n\n' + compileText(parts);
  const path = book.folder + '/' + book.name + ' - compilado.md';
  const f = app.vault.getAbstractFileByPath(path);
  if (f instanceof obsidian.TFile) await app.vault.modify(f, md);
  else await app.vault.create(path, md);
  if (!obsidian.Platform.isDesktopApp) return { md: path };
  const docx = await toDocx(plugin, path, book.folder + '/' + book.name + '.docx');
  return { md: path, docx };
}

function toDocx(plugin, mdPath, outPath) {
  const adapter = plugin.app.vault.adapter;
  if (!adapter.getBasePath) return Promise.resolve(null);
  const base = adapter.getBasePath();
  const { execFile } = require('child_process');
  const { join } = require('path');
  const args = [join(base, mdPath), '-o', join(base, outPath), '--from', 'markdown-yaml_metadata_block'];
  const ref = plugin.settings.referenceDocx && plugin.app.vault.getAbstractFileByPath(plugin.settings.referenceDocx);
  if (ref) args.push('--reference-doc=' + join(base, ref.path));
  return new Promise((resolve) => execFile('pandoc', args, (err) => resolve(err ? null : outPath)));
}
