class DashboardView {
  constructor(state) {
    this._state = state;
  }

  renderStreak() {
    const el = AppHelper.$('#dash-streak');
    if (!el) return;

    const s = this._state.streakCount || 0;
    const icon = s > 0 ? '🔥' : '❄️';
    const label = s === 1 ? '1 dia seguido' : `${s} dias seguidos`;

    el.innerHTML = `
      <div class="dash-streak-card">
        <div class="dsc-icon">${icon}</div>
        <div class="dsc-body">
          <div class="dsc-count">${label}</div>
          <div class="dsc-sub">Complete uma revisão para começar.</div>
        </div>
      </div>
      <div class="dash-review-line">
        Hoje: <strong>${this._state.stats.wordsReviewedToday}</strong> pal. revisadas ·
        Semana: <strong>${this._state.stats.wordsReviewedThisWeek}</strong>
      </div>`;
  }

  renderToday() {
    const el = AppHelper.$('#dash-today');
    if (!el) return;

    const due = this._state.words.filter(w => (w.nextReview || 0) <= AppHelper.now());
    let html;

    if (due.length > 0) {
      const label = due.length === 1
        ? '1 palavra para revisar'
        : `${due.length} palavras para revisar`;

      html = `
        <div class="dash-today dash-today--review">
          <div class="dt-body">
            <div class="dt-eyebrow">HOJE</div>
            <div class="dt-title">${label}</div>
            <div class="dt-sub">Uma sessão curta para manter o ritmo.</div>
          </div>
          <button class="btn seal dt-cta" id="dt-start-review">Começar revisão</button>
        </div>`;
    } else if (this._state.words.length === 0) {
      html = `
        <div class="dash-today dash-today--first">
          <div class="dt-body">
            <div class="dt-eyebrow">COMEÇANDO</div>
            <div class="dt-title">Seu caderno começa aqui</div>
            <div class="dt-sub">Salve um texto em chinês, leia com pinyin e capture as palavras que você quer aprender.</div>
          </div>
          <button class="btn seal dt-cta" id="dt-new-text">Novo texto</button>
        </div>`;
    } else {
      html = `
        <div class="dash-today dash-today--done">
          <div class="dt-body">
            <div class="dt-eyebrow">HOJE</div>
            <div class="dt-title">Tudo revisado por hoje</div>
            <div class="dt-sub">Volte amanhã para a próxima sessão.</div>
          </div>
        </div>`;
    }

    el.innerHTML = html;

    // Eventos dos botões
    AppHelper.$('#dt-start-review')?.addEventListener('click', () => {
      // TODO: navegar para a aba Revisão
    });

    AppHelper.$('#dt-new-text')?.addEventListener('click', () => {
      // TODO: abrir o modal de novo texto
    });
  }

  renderBoxDist() {
    const el = AppHelper.$('#dash-box-dist');
    if (!el) return;

    if (!this._state.words.length) {
      el.innerHTML = '<div class="vocab-progress-empty">Nenhuma palavra cadastrada ainda.</div>';
      return;
    }

    const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    this._state.words.forEach(w => {
      dist[w.box || 1]++;
    });

    const total = this._state.words.length;
    const aprendendo = dist[1] + dist[2];
    const emProgresso = dist[3] + dist[4];
    const dominadas = dist[5];

    const pontos = 0 * aprendendo + 0.5 * emProgresso + 1 * dominadas;
    const pct = Math.round((pontos / total) * 100);

    el.innerHTML = `
      <div class="vocab-progress">
        <div class="vp-rows">
          <div class="vp-row">
            <span class="vp-label vp-learning">Aprendendo</span>
            <span class="vp-count">${aprendendo}</span>
          </div>
          <div class="vp-row">
            <span class="vp-label vp-progress">Em progresso</span>
            <span class="vp-count">${emProgresso}</span>
          </div>
          <div class="vp-row">
            <span class="vp-label vp-mastered">Dominadas</span>
            <span class="vp-count">${dominadas}</span>
          </div>
        </div>
        <div class="vp-bar-wrap">
          <div class="vp-bar-track">
            <div class="vp-bar-fill" style="width:${pct}%;"></div>
          </div>
          <span class="vp-pct">${pct}%</span>
        </div>
      </div>`;
  }

  renderRecent() {
    const el = AppHelper.$('#dash-recent');
    if (!el) return;

    const recent = [...this._state.words]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 4);

    el.innerHTML = recent.length
      ? recent.map(w => `
          <div class="word-card" data-id="${w.id}">
            <div class="box">
              <span class="py">${AppHelper.escapeHtml(w.pinyin)}</span>
              <span class="hz">${AppHelper.escapeHtml(w.hanzi)}</span>
            </div>
            <div class="meta">
              <div class="meaning">${AppHelper.escapeHtml(w.meaning)}</div>
              <div class="tags">
                ${(w.tags || []).map(t => `<span class="chip">${AppHelper.escapeHtml(t)}</span>`).join('')}
              </div>
            </div>
          </div>`).join('')
      : `<div class="empty-state" style="grid-column:1/-1;">
           <strong>Nenhuma palavra ainda</strong>
           Adicione sua primeira palavra na aba Palavras.
         </div>`;
  }

  renderReadingCard() {
    const el = AppHelper.$('#dash-reading-card');
    if (!el) return;

    const withPos = [...this._state.texts]
      .filter(t => t.readingStatus === 'in-progress')
      .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));

    const t = withPos[0] || (this._state.texts.length ? this._state.texts[0] : null);

    if (!t) {
      el.innerHTML = '';
      return;
    }

    const label = t.readingStatus === 'in-progress' ? 'Continuar leitura' : 'Começar leitura';
    const posPct = t.readingStatus === 'in-progress'
      ? Math.round((t.lastPosition || 0) * 100)
      : null;

    el.innerHTML = `
      <div class="dash-reading-card">
        <div class="drc-body">
          <div class="drc-label">${t.readingStatus === 'in-progress' ? 'CONTINUAR LEITURA' : 'COMEÇAR LEITURA'}</div>
          <div class="drc-title">${AppHelper.escapeHtml(t.title)}</div>
          <div class="drc-context">
            ${posPct !== null
              ? `Você parou no meio do texto · ${posPct}%`
              : 'Texto salvo, ainda não iniciado'}
          </div>
        </div>
        <button class="btn secondary drc-btn">${label}</button>
      </div>`;

    el.querySelector('.dash-reading-card').addEventListener('click', () => {
      window.location.href = 'leitor.html?id=' + encodeURIComponent(t.id);
    });
  }

  updateSidebarStats() {
    AppHelper.$('#stat-words').textContent = this._state.words.length;
    AppHelper.$('#stat-texts').textContent = this._state.texts.length;

    const due = this._state.words.filter(w => (w.nextReview || 0) <= AppHelper.now()).length;
    AppHelper.$('#stat-due').textContent = due;
  }

  // Método principal que renderiza tudo
  renderAll() {
    this.renderStreak();
    this.renderToday();
    this.renderReadingCard();
    this.renderBoxDist();
    this.renderRecent();
    this.updateSidebarStats();
  }
}