export const VIEW_TYPE = 'novel-manuscript';

export const STATUSES = { ideia: 'Ideia', rascunho: 'Rascunho', revisar: 'Revisar', revisado: 'Revisado', final: 'Final' };

export const DEFAULT_SETTINGS = {
  root: 'Livros',
  chaptersDir: 'Capítulos',
  dailyGoal: 500,
  referenceDocx: 'modelo.docx',
  refs: [], // pastas de apoio (cânone, personagens...) mostradas no Manuscrito
  history: {}, // AAAA-MM-DD -> { start, end } total de palavras do manuscrito
};
