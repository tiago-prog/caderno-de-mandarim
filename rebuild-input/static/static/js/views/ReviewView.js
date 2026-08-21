class ReviewView {
  constructor(state) {
    this._state = state;
    this._controller = null;
  }

  setController(controller) {
    this._controller = controller;
  }

  // ── Entrance screen ───────────────────────────────────────────────────────────
  renderReviewEntrance() {
    const wrap = AppHelper.$('#review-wrap');
    if (!wrap) return;

    const allDue = this._state.words
      .filter(w => (w.nextReview || 0) <= AppHelper.now())
      .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0));

    const due      = allDue.slice(0, AppHelper.DAILY_LIMIT);
    const deferred = allDue.length - due.length;
    const dueCount = due.length;

    if (!this._state.words.length) {
      wrap.innerHTML = `
        <div class="empty-state" style="max-width:420px;">
          <strong>Nenhuma palavra cadastrada</strong>
          Adicione palavras na aba Palavras para poder revisar.
        </div>`;
      return;
    }

    const dueLabel = dueCount === 0 ? 'Nenhuma palavra'
                   : dueCount === 1 ? '1 palavra'
                   : `${dueCount} palavras`;

    const dueMsg = dueCount === 0 ? 'Nenhuma palavra pronta para revisão hoje'
                 : dueCount === 1 ? '1 palavra pronta para revisão hoje'
                 : `${dueCount} palavras para hoje`;

    const deferredMsg = deferred > 0
      ? `<div class="re-deferred-msg">${deferred} ${deferred === 1 ? 'ficou' : 'ficaram'} para amanhã — as mais antigas entram primeiro.</div>`
      : '';

    wrap.innerHTML = `
      <div class="review-stats-header">
        <div class="rsh-due">${dueLabel} para hoje</div>
        <div class="rsh-sub">${this._state.stats.totalWordsReviewed} pal. revisadas no total · ${this._state.stats.wordsReviewedThisWeek} esta semana</div>
      </div>
      <div class="review-entrance">
        <div class="re-count-badge">${dueCount}</div>
        <div class="re-count-label">${dueMsg}</div>
        ${deferredMsg}
        <div class="re-actions">
          <button class="btn seal re-btn-start" id="re-start" ${dueCount === 0 ? 'disabled' : ''}>Começar revisão</button>
          <button class="btn secondary re-btn-practice" id="re-practice">Praticar palavras</button>
        </div>
        <div id="re-practice-modal" class="re-practice-modal" style="display:none;">
          <p class="re-modal-question">Deseja que as respostas alterem sua agenda de revisão?</p>
          <div class="re-modal-actions">
            <button class="btn seal" id="re-practice-yes">Sim, atualizar agenda</button>
            <button class="btn secondary" id="re-practice-no">Não, só praticar</button>
          </div>
        </div>
      </div>`;

    AppHelper.$('#re-start')?.addEventListener('click', () => {
      const session = AppHelper.createSession('scheduled', true, due);
      this._state.setReviewSession(session);
      this.renderSessionCard();
    });

    AppHelper.$('#re-practice')?.addEventListener('click', () => {
      const modal = AppHelper.$('#re-practice-modal');
      modal.style.display = modal.style.display === 'none' ? 'block' : 'none';
    });

    AppHelper.$('#re-practice-yes')?.addEventListener('click', () => {
      const shuffled = [...this._state.words].sort(() => Math.random() - 0.5);
      this._state.setReviewSession(AppHelper.createSession('practice', true, shuffled));
      this.renderSessionCard();
    });

    AppHelper.$('#re-practice-no')?.addEventListener('click', () => {
      const shuffled = [...this._state.words].sort(() => Math.random() - 0.5);
      this._state.setReviewSession(AppHelper.createSession('practice', false, shuffled));
      this.renderSessionCard();
    });
  }

  // ── Flashcard ─────────────────────────────────────────────────────────────────
  renderSessionCard() {
    const session = this._state.reviewSession;
    const wrap    = AppHelper.$('#review-wrap');
    if (!wrap || !session) return;

    if (session.index >= session.queue.length) {
      this.renderSessionEnd();
      return;
    }

    const w         = session.queue[session.index];
    const intervals = AppHelper.computeNextIntervals(w);
    const noEffect  = !session.updateSRS;

    wrap.innerHTML = `
      <div class="progress-line">
        ${session.index + 1} / ${session.queue.length}
        ${session.mode === 'practice' && !session.updateSRS ? '<span class="progress-mode-tag">prática livre</span>' : ''}
      </div>
      <div class="flashcard" id="flashcard">
        <div class="flashcard-inner">
          <div class="flashcard-face front">
            <span class="hz">${AppHelper.escapeHtml(w.hanzi)}</span>
            <button class="audio-btn flash-speak" title="Ouvir pronúncia">🔊</button>
          </div>
          <div class="flashcard-face back">
            <span class="py">${AppHelper.escapeHtml(w.pinyin || '')}</span>
            <span class="mn">${AppHelper.escapeHtml(w.meaning || '')}</span>
            ${w.notes ? `<span class="nt">${AppHelper.escapeHtml(w.notes)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="hint" id="flip-hint">clique no cartão para virar</div>
      <div class="rate-row" id="rate-row" style="display:none;">
        <button class="rate-btn again" data-rate="forgot">
          Não lembrei <span class="rate-preview">${noEffect ? 'sem efeito' : AppHelper.fmtDays(intervals.forgot)}</span>
        </button>
        <button class="rate-btn hard" data-rate="hard">
          Lembrei difícil <span class="rate-preview">${noEffect ? 'sem efeito' : AppHelper.fmtDays(intervals.hard)}</span>
        </button>
        <button class="rate-btn easy" data-rate="easy">
          Lembrei fácil <span class="rate-preview">${noEffect ? 'sem efeito' : AppHelper.fmtDays(intervals.easy)}</span>
        </button>
      </div>`;

    const card = AppHelper.$('#flashcard');
    card.addEventListener('click', (e) => {
      if (e.target.closest('.flash-speak')) return;
      card.classList.toggle('flipped');
      const flipped = card.classList.contains('flipped');
      AppHelper.$('#flip-hint').style.display  = flipped ? 'none'  : 'block';
      AppHelper.$('#rate-row').style.display   = flipped ? 'flex'  : 'none';
    });

    card.querySelector('.flash-speak')?.addEventListener('click', (e) => {
      e.stopPropagation();
      AppHelper.speakHanzi(w.hanzi);
    });

    AppHelper.$$('.rate-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._controller.rateWord(w, btn.dataset.rate);
      });
    });
  }

  // ── Conclusion screen ─────────────────────────────────────────────────────────
  renderSessionEnd() {
    const session  = this._state.reviewSession;
    const wrap     = AppHelper.$('#review-wrap');
    if (!wrap) return;

    const reviewed = session ? session.originalCount : 0;
    this._state.setReviewSession(null);

    const deg = (Math.random() * 6 - 3).toFixed(2) + 'deg';

    wrap.innerHTML = `
      <div class="review-end">
        <div class="re-end-stamp" style="--rot:${deg}">完</div>
        <h2 class="re-end-title">Revisão concluída ✓</h2>
        <div class="re-end-count">${reviewed} palavra${reviewed !== 1 ? 's' : ''} revisada${reviewed !== 1 ? 's' : ''}</div>
        <p class="re-end-incentive">Quer praticar mais? Use a prática livre para revisar sem afetar sua agenda.</p>
        <div class="re-end-actions">
          <button class="re-end-btn-practice" id="re-end-practice">Ir para prática livre</button>
          <button class="re-end-btn-back"    id="re-end-back">Voltar</button>
        </div>
      </div>`;

    // Stamp sound effect
    const sfx = document.getElementById('stamp-sound');
    if (sfx) {
      sfx.volume = 0.8;
      sfx.currentTime = 0;
      sfx.play().catch(err => console.warn('[stamp-sound]', err));
    }

    AppHelper.$('#re-end-back')?.addEventListener('click', () => {
      this._controller.startReview();
    });

    AppHelper.$('#re-end-practice')?.addEventListener('click', () => {
      const shuffled = [...this._state.words].sort(() => Math.random() - 0.5);
      this._state.setReviewSession(AppHelper.createSession('practice', false, shuffled));
      this.renderSessionCard();
    });
  }
}
