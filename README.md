# Novel (plugin Obsidian)

Editor de novels sobre notas comuns: o texto dos capítulos não é alterado pelo plugin.

## Estrutura
```
Livros/                      (configurável)
  Livro Um/
    Livro Um.md              nota do livro: ordem, status, meta_palavras + bloco ```novel-livro```
    Capítulos/
      00 - Prólogo - Título.md
      01 - Capítulo I - Título.md
```
O livro é a pasta; a ordem vem do prefixo numérico; rótulo e título vêm do nome do arquivo. Frontmatter opcional no capítulo: `status` (ideia, rascunho, revisar, revisado, final), `sinopse`, `pov`.

## Recursos
- **Manuscrito** (barra lateral): livros e capítulos com status e palavras; arrastar para reordenar (renomeia o prefixo pelo Obsidian, links atualizados); clique direito para status e mover.
- Novo capítulo com numeração automática (`NN - Capítulo <romano> - Título`).
- Meta diária com sequência de dias e contagem na barra de status.
- Painel do livro: palavras/meta, capítulos, tempo de leitura, páginas estimadas, status.
- Compilar: `<Livro> - compilado.md` sem frontmatter, comentários `%%` e callouts; no desktop com [pandoc](https://pandoc.org) gera `.docx` usando um modelo de referência.
- Modo foco.
- Pastas de apoio (cânone, personagens, planejamento...) listadas no Manuscrito, configuráveis.
- Compilar direto pelo Manuscrito (botão no topo e em cada livro) ou pelo comando "Compilar livro...".

## Desenvolvimento
```
npm install
npm run lint && npm run build && npm test
```
Helpers compartilhados: [`obsidian-kit`](https://github.com/crowrvo/obsidian-kit). Release: `git tag <versão> && git push --tags`.
