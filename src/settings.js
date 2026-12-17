import * as obsidian from 'obsidian';

export class NovelSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

  display() {
    const el = this.containerEl;
    const p = this.plugin;
    const save = async () => { await p.saveSettings(); await p.reload(true); };
    el.empty();
    new obsidian.Setting(el).setName('Pasta dos livros').setDesc('Cada subpasta é um livro.')
      .addText((t) => t.setValue(p.settings.root).onChange(async (v) => { p.settings.root = v.trim() || 'Livros'; await save(); }));
    new obsidian.Setting(el).setName('Pasta de capítulos').setDesc('Dentro de cada livro.')
      .addText((t) => t.setValue(p.settings.chaptersDir).onChange(async (v) => { p.settings.chaptersDir = v.trim() || 'Capítulos'; await save(); }));
    new obsidian.Setting(el).setName('Meta diária de palavras').setDesc('0 desativa.')
      .addText((t) => t.setValue(String(p.settings.dailyGoal)).onChange(async (v) => { p.settings.dailyGoal = Math.max(0, parseInt(v, 10) || 0); await save(); }));
    new obsidian.Setting(el).setName('Pastas de apoio').setDesc('Uma por linha (cânone, personagens, planejamento...). Aparecem no Manuscrito.')
      .addTextArea((t) => { t.setValue((p.settings.refs || []).join('\n')).onChange(async (v) => { p.settings.refs = v.split(/\r?\n/).map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean); await save(); }); t.inputEl.rows = 5; });
    new obsidian.Setting(el).setName('Modelo .docx (pandoc)').setDesc('Caminho no vault do documento de referência para estilos da compilação.')
      .addText((t) => t.setValue(p.settings.referenceDocx).onChange(async (v) => { p.settings.referenceDocx = v.trim(); await save(); }));
  }
}
