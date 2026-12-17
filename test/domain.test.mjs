import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countWords, parseChapterName, toRoman, fromRoman } from '../src/domain/words.js';
import { buildBooks, nextChapterName, reorderNames, trackDay, written, streak, compileText } from '../src/domain/manuscript.js';

const f = (path) => { const name = path.split('/').pop(); return { path, name, extension: 'md', basename: name.replace(/\.md$/, '') }; };

test('contagem de palavras ignora marcação e notas de trabalho', () => {
  const t = '---\nstatus: x\n---\n# Capítulo I — O rio\n\n> [!warning] Versão anterior\n> não conta\n\nAs águas desciam pela velha ponte. %%nota%% Ninguém **sabia**.\n```novel-livro\n```';
  assert.equal(countWords(t), 4 + 8);
});

test('nomes de capítulo', () => {
  assert.deepEqual(parseChapterName('03 - Capítulo III - A ponte'), { order: 3, label: 'Capítulo III', title: 'A ponte', number: 3 });
  assert.deepEqual(parseChapterName('00 - Prólogo — Antes do rio'), { order: 0, label: 'Prólogo', title: 'Antes do rio', number: 0 });
  assert.equal(toRoman(14), 'XIV');
  assert.equal(fromRoman('XIV'), 14);
});

test('livros, próximo capítulo e reordenação', () => {
  const files = ['L/Livro A/Livro A.md', 'L/Livro A/Capítulos/01 - Capítulo I - A.md', 'L/Livro A/Capítulos/00 - Prólogo — P.md', 'L/Livro A/Capítulos/02 - Capítulo II - B.md', 'L/solto.md', 'X/outro.md'].map(f);
  const [b] = buildBooks(files, 'L', 'Capítulos');
  assert.equal(b.note.basename, 'Livro A');
  assert.deepEqual(b.chapters.map((c) => c.order), [0, 1, 2]);
  assert.deepEqual(nextChapterName(b.chapters, 'O porto'), { base: '03 - Capítulo III - O porto', heading: 'Capítulo III — O porto' });
  assert.deepEqual(reorderNames(b.chapters, 2, 1).map((x) => x.base), ['01 - Capítulo II - B', '02 - Capítulo I - A']);
});

test('meta diária e sequência', () => {
  let h = trackDay({}, '2026-12-15', 1000);
  h = trackDay(h, '2026-12-15', 1600);
  h = trackDay(h, '2026-12-16', 1600);
  h = trackDay(h, '2026-12-16', 2200);
  assert.equal(written(h['2026-12-16']), 600);
  assert.equal(streak(h, '2026-12-16', 500), 2);
  assert.equal(streak(h, '2026-12-17', 500), 2);
});

test('compilação limpa notas de trabalho e mantém citações', () => {
  const out = compileText([{ text: '---\na: 1\n---\n# I\n\n> [!warning] Rever\n> x\n\nTexto.\n\n> citação real' }, { text: '# II\n\nMais.' }]);
  assert.equal(out, '# I\n\nTexto.\n\n> citação real\n\n\\newpage\n\n# II\n\nMais.\n');
});
