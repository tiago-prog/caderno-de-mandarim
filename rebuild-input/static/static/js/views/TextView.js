class TextsView {
  constructor(state) {
    this._state = state;
  }

  textCardHtml(t) {
    const snippet = (t.original || '').slice(0, 60);
    const pct = AppHelper.textCoverage(t, this._state.words);
    const st = AppHelper.normalizeReadingState(t);
    const posPct = Math.round((t.lastPosition || 0) * 100);

    let stateLabel;
    if (st === 'completed') {
      stateLabel = t.completedAt
        ? `Leitura concluída · ${AppHelper.fmtDate(t.completedAt)}`
        : 'Leitura concluída';
    } else if (st === 'in-progress') {
      stateLabel = posPct > 0 ? `Em andamento · ${posPct}% lido` : 'Em andamento';
    } else {
      stateLabel = 'Ainda não iniciado';
    }

    const btnLabel = st === 'completed' ? 'Abrir' : st === 'in-progress' ? 'Continuar' : 'Começar';

    const openedAt = t.lastOpenedAt || (t.updatedAt ? new Date(t.updatedAt).getTime() : null);
    const metaParts = [`criado em ${AppHelper.fmtDate(t.createdAt)}`];
    if (openedAt && Math.abs(openedAt - t.createdAt) > 60000) {
      metaParts.push(`aberto em ${AppHelper.fmtDate(openedAt)}`);
    }

    const covHtml = pct !== null
      ? `<div class="tc-coverage">Hanzi conhecidos · ${pct}%</div>`
      : '';

    return `
      <div class="text-card" data-id="${t.id}">
        <div class="tc-top">
          <div class="tc-title">${AppHelper.escapeHtml(t.title || 'Sem título')}</div>
          <button class="tc-menu-btn" data-id="${t.id}" title="Opções">⋯</button>
          <div class="tc-menu" id="tc-menu-${t.id}">
            <button class="tc-menu-edit" data-id="${t.id}">✎ Editar</button>
            <button class="tc-menu-del" data-id="${t.id}">✕ Excluir</button>
          </div>
        </div>
        ${snippet ? `<div class="tc-snip hanzi">${AppHelper.escapeHtml(snippet)}${(t.original || '').length > 60 ? '…' : ''}</div>` : ''}
        <div class="tc-state tc-state--${st}">
          <span class="tc-state-dot"></span>
          <span class="tc-state-label">${stateLabel}</span>
        </div>
        ${covHtml}
        <div class="tc-footer">
          <span class="tc-meta">${metaParts.join(' · ')}</span>
          <button class="btn seal tc-action-btn tc-open" data-id="${t.id}">${btnLabel}</button>
        </div>
      </div>`;
  }

  renderTextSubtitle() {
    const el = AppHelper.$('#texts-subtitle');
    if (!el) return;

    const total = (this._state.texts || []).length;
    if (total === 0) {
      el.textContent = 'Nenhum texto ainda.';
      return;
    }

    const done = (this._state.texts || []).filter(t => AppHelper.normalizeReadingState(t) === 'completed').length;
    const pct = Math.round(done / total * 100);

    el.textContent = done > 0
      ? `${total} ${total === 1 ? 'texto' : 'textos'} · ${done} ${done === 1 ? 'concluído' : 'concluídos'} (${pct}%)`
      : `${total} ${total === 1 ? 'texto' : 'textos'}`;
  }

  renderTextList() {
    this.renderTextSubtitle();

    const q = (AppHelper.$('#text-search')?.value || '').trim().toLowerCase();
    const el = AppHelper.$('#text-list');
    if (!el) return;

    if (!(this._state.texts || []).length) {
      el.innerHTML = `
        <div class="empty-state">
          <strong>Nenhum texto ainda</strong>
          Adicione um texto em chinês para praticar a leitura com pinyin.
          <div style="margin-top:14px;">
            <button class="btn seal" id="tl-empty-add">+ Novo texto</button>
          </div>
        </div>`;
      el.querySelector('#tl-empty-add')?.addEventListener('click', () => this._controller.openTextModal(null));
      return;
    }

    let filtered = this._state.texts;
    if (q) {
      filtered = filtered.filter(t =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.original || '').toLowerCase().includes(q) ||
        (t.translation || '').toLowerCase().includes(q)
      );
    }

    if (!filtered.length) {
      el.innerHTML = `
        <div class="empty-state">
          <strong>Nenhum resultado para "${AppHelper.escapeHtml(q)}"</strong>
          <div style="margin-top:12px;">
            <button class="btn secondary" id="tl-clear-search">Limpar busca</button>
          </div>
        </div>`;
      el.querySelector('#tl-clear-search')?.addEventListener('click', () => {
        AppHelper.$('#text-search').value = '';
        this.renderTextList();
      });
      return;
    }

    const sortKey = t => t.lastOpenedAt || (t.updatedAt ? new Date(t.updatedAt).getTime() : 0) || t.createdAt;
    const inProg = filtered
      .filter(t => AppHelper.normalizeReadingState(t) === 'in-progress')
      .sort((a, b) => sortKey(b) - sortKey(a));
    const others = filtered
      .filter(t => AppHelper.normalizeReadingState(t) !== 'in-progress')
      .sort((a, b) => b.createdAt - a.createdAt);

    const showContinue = (this._state.texts || []).length >= 2 && inProg.length > 0 && !q;

    let html = '';
    if (showContinue) {
      html += `
        <div class="tl-section">
          <div class="tl-section-title">Continuar estudando</div>
          ${inProg.map(t => this.textCardHtml(t)).join('')}
        </div>`;
    }

    html += `
      <div class="tl-section">
        ${showContinue ? '<div class="tl-section-title">Todos os textos</div>' : ''}
        ${[...inProg, ...others].map(t => this.textCardHtml(t)).join('')}
      </div>`;

    el.innerHTML = html;
  }

  // usado pelo Controller para ter referência
  setController(controller) {
    this._controller = controller;
  }
}