class WordsView {
  constructor(state) {
    this._state = state;
    this._WORDS_PER_PAGE = 30;
  }

  wordCardHtml(w) {
    const tags = (w.tags || [])
      .map(t => `<span class="chip">${AppHelper.escapeHtml(t)}</span>`)
      .join('');

    return `
      <div class="word-card" data-id="${w.id}">
        <div class="actions">
          <button class="mini-btn edit-word" data-id="${w.id}" title="Editar">✎</button>
          <button class="mini-btn del-word" data-id="${w.id}" title="Excluir">✕</button>
        </div>
        <div class="box">
          <span class="py">${AppHelper.escapeHtml(w.pinyin)}</span>
          <span class="hz">${AppHelper.escapeHtml(w.hanzi)}</span>
        </div>
        <div class="meta">
          <div class="meaning">${AppHelper.escapeHtml(w.meaning)}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
            <div class="tags">${tags}</div>
            <button class="audio-btn play-word-audio" data-id="${w.id}" title="Ouvir pronúncia">🔊</button>
          </div>
        </div>
      </div>`;
  }

  renderWordSubtitle() {
    const el = AppHelper.$('#words-subtitle');
    if (!el) return;

    const due = this._state.words.filter(w => (w.nextReview || 0) <= AppHelper.now()).length;
    const total = this._state.words.length;

    if (total === 0) {
      el.textContent = 'Nenhuma palavra ainda.';
      return;
    }

    el.textContent = due > 0
      ? `${total} ${total === 1 ? 'palavra' : 'palavras'} (${due} para revisar hoje)`
      : `${total} ${total === 1 ? 'palavra' : 'palavras'}`;
  }

  renderPagination(total, totalPages) {
    const el = AppHelper.$('#word-pagination');
    if (!el) return;

    if (total <= this._WORDS_PER_PAGE) {
      el.style.display = 'none';
      return;
    }

    const isFirst = this._state.wordPage === 1;
    const isLast = this._state.wordPage === totalPages;

    el.innerHTML = `
      <button class="btn secondary word-page-btn" data-page="${this._state.wordPage - 1}" ${isFirst ? 'disabled' : ''}>← Anterior</button>
      <span class="word-page-info">Página ${this._state.wordPage} de ${totalPages}</span>
      <button class="btn secondary word-page-btn" data-page="${this._state.wordPage + 1}" ${isLast ? 'disabled' : ''}>Próxima →</button>`;
    el.style.display = '';
  }

  renderWordGrid() {
    this.renderWordSubtitle();

    const q = (AppHelper.$('#word-search')?.value || '').trim().toLowerCase();
    const tagFilter = AppHelper.$('#word-tag-filter')?.value || '';

    let list = this._state.words;

    if (q) {
      list = list.filter(w =>
        w.hanzi.toLowerCase().includes(q) ||
        w.pinyin.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q)
      );
    }

    if (tagFilter) {
      list = list.filter(w => (w.tags || []).includes(tagFilter));
    }

    list = [...list].sort((a, b) => b.createdAt - a.createdAt);

    const totalPages = Math.max(1, Math.ceil(list.length / this._WORDS_PER_PAGE));
    if (this._state.wordPage > totalPages) this._state.setWordPage(totalPages);
    if (this._state.wordPage < 1) this._state.setWordPage(1);

    const start = (this._state.wordPage - 1) * this._WORDS_PER_PAGE;
    const pageItems = list.slice(start, start + this._WORDS_PER_PAGE);

    const grid = AppHelper.$('#word-grid');
    if (grid) {
      grid.innerHTML = list.length
        ? pageItems.map(w => this.wordCardHtml(w)).join('')
        : `<div class="empty-state" style="grid-column:1/-1;">
             <strong>Nada por aqui</strong>Adicione uma palavra ou ajuste sua busca.
           </div>`;
    }

    this.renderPagination(list.length, totalPages);
  }

  renderTagFilter() {
    const sel = AppHelper.$('#word-tag-filter');
    if (!sel) return;

    const current = sel.value;
    const tags = new Set();
    this._state.words.forEach(w => (w.tags || []).forEach(t => tags.add(t)));

    sel.innerHTML =
      '<option value="">Todas as tags</option>' +
      Array.from(tags)
        .sort()
        .map(t => `<option value="${AppHelper.escapeHtml(t)}">${AppHelper.escapeHtml(t)}</option>`)
        .join('');

    if (tags.has(current)) sel.value = current;
  }
}