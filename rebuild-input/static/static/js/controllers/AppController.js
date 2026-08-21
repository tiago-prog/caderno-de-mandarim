class AppController {
  constructor() {
    this._state       = new AppState();
    this._navView     = new NavigationView();
    this._dashboardView = new DashboardView(this._state);
    this._wordsView   = new WordsView(this._state);
    this._pendingView = new PendingView(this._state);
    this._textsView   = new TextsView(this._state);
    this._reviewView  = new ReviewView(this._state);
    this._avatarView  = new AvatarView();

    this._reviewView.setController(this);
    this._textsView.setController(this);

    this._init();
  }

  // ── Boot (async — auth guard first) ─────────────────────────────────────────
  async _init() {
    const user = await AppHelper.authGuard();
    if (!user) return; // redirect already triggered

    this._state.setUser(user);

    // Reveal the app only after auth passes
    const appMain = AppHelper.$('#app-main');
    if (appMain) appMain.style.visibility = 'visible';

    // Load real data from backend
    try {
      await this._state.loadFromBackend();
    } catch (e) {
      console.error('[boot] falha ao carregar dados:', e);
      AppHelper.showToast('Erro ao carregar dados.');
    }

    this.renderAll();
    this._avatarView.render(user);
    this._avatarView.bindEvents();
    this._bindEvents();

    // Handle ?editar-texto=… / ?editar-palavra=… deep-links from leitor.html
    this._handleUrlParams();
  }

  // ── Deep-link params ─────────────────────────────────────────────────────────
  _handleUrlParams() {
    const params = new URLSearchParams(window.location.search);

    if (params.has('editar-texto')) {
      this.openTextModal(params.get('editar-texto'));
    }
    if (params.has('editar-palavra')) {
      this.openWordModal(params.get('editar-palavra'));
    }
    if (params.has('editar-texto') || params.has('editar-palavra')) {
      history.replaceState(null, '', 'index.html');
    }
  }

  // ── Render all views ─────────────────────────────────────────────────────────
  renderAll() {
    this._dashboardView.renderAll();
    this._wordsView.renderWordGrid();
    this._wordsView.renderTagFilter();
    this._pendingView.renderPendingPanel();
    this._textsView.renderTextList();
  }

  // ── Review entry points ──────────────────────────────────────────────────────
  startReview() {
    this._state.setReviewSession(null);
    this._reviewView.renderReviewEntrance();
  }

  startScheduledReview() {
    const due = this._state.words
      .filter(w => (w.nextReview || 0) <= AppHelper.now())
      .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0))
      .slice(0, AppHelper.DAILY_LIMIT);

    const session = AppHelper.createSession('scheduled', true, due);
    this._state.setReviewSession(session);
    this._reviewView.renderSessionCard();
  }

  // ── SRS rating ────────────────────────────────────────────────────────────────
  async rateWord(w, rating) {
    const session = this._state.reviewSession;
    if (!session) return;

    AppHelper.$$('.rate-btn').forEach(b => { b.disabled = true; });

    // Practice mode with no SRS effect — just advance
    if (!session.updateSRS) {
      session.index += 1;
      this._reviewView.renderSessionCard();
      return;
    }

    const intervals  = AppHelper.computeNextIntervals(w);
    const newDays    = rating === 'forgot' ? intervals.forgot
                     : rating === 'hard'   ? intervals.hard
                     :                       intervals.easy;
    const newBox     = AppHelper.daysToBox(newDays);
    const ts         = AppHelper.now();
    const nextRev    = AppHelper.daysToTimestamp(newDays);

    // Optimistic local update
    const prev = { box: w.box, nextReview: w.nextReview, lastReviewedAt: w.lastReviewedAt };
    w.box            = newBox;
    w.nextReview     = nextRev;
    w.lastReviewedAt = ts;

    try {
      const data = await ApiService.submitReview({
        wordId:         w.id,
        box:            newBox,
        nextReview:     nextRev,
        lastReviewedAt: ts
      });

      // Backend returns freshly calculated stats — use them as source of truth
      this._state.stats.totalWordsReviewed    = data.totalWordsReviewed;
      this._state.stats.wordsReviewedToday    = data.wordsReviewedToday;
      this._state.stats.wordsReviewedThisWeek = data.wordsReviewedThisWeek;
      this._state.setStreakCount(data.streakCount);
      this._state.setLastReviewDate(data.lastReviewDate);
    } catch (_) {
      // Rollback optimistic update on failure
      Object.assign(w, prev);
      AppHelper.$$('.rate-btn').forEach(b => { b.disabled = false; });
      AppHelper.showToast('Erro ao salvar. Tente novamente.');
      return;
    }

    // "Forgot" → requeue once per session
    if (rating === 'forgot' && !session.repeatedIds.has(w.id)) {
      session.repeatedIds.add(w.id);
      session.queue.splice(session.index, 1);
      session.queue.push(w);
      // index stays the same — next card moves up
    } else {
      session.index += 1;
    }

    this._dashboardView.updateSidebarStats();
    this._reviewView.renderSessionCard();
  }

  // ── Event binding ─────────────────────────────────────────────────────────────
  _bindEvents() {
    // Navigation tabs
    AppHelper.$$('.navitem').forEach(item => {
      item.addEventListener('click', () => {
        const view = item.dataset.view;
        this._state.setView(view);
        this._navView.setActive(view);
        this._pendingView.renderPendingBadge();

        if (view === 'review') {
          this.startReview();
        }
      });
    });

    // Dashboard "Começar revisão" shortcut
    // (re-bound each time renderToday() is called via event delegation)
    document.addEventListener('click', (e) => {
      if (e.target.closest('#dt-start-review')) {
        this._navView.setActive('review');
        this._state.setView('review');
        this.startScheduledReview();
        return;
      }

      if (e.target.closest('#dt-new-text')) {
        this.openTextModal(null);
        return;
      }
    });

    // Text search
    AppHelper.$('#text-search')?.addEventListener('input', () => {
      this._textsView.renderTextList();
    });

    // Text modal
    AppHelper.$('#btn-add-text')?.addEventListener('click', () => this.openTextModal(null));
    AppHelper.$('#text-cancel')?.addEventListener('click', () => this.closeTextModal());
    AppHelper.$('#text-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'text-overlay') this.closeTextModal();
    });
    AppHelper.$('#text-save')?.addEventListener('click', () => this.saveText());

    // Generate pinyin button
    AppHelper.$('#btn-gen-pinyin')?.addEventListener('click', () => {
      const raw = AppHelper.$('#text-original').value;
      if (!raw.trim()) { AppHelper.showToast('Cole o texto em chinês primeiro.'); return; }
      const clean = AppHelper.sanitizeHanzi(raw);
      if (clean !== raw) AppHelper.$('#text-original').value = clean;
      const result = AppHelper.generatePinyin(clean);
      if (result === null) { AppHelper.showToast('Biblioteca de pinyin não disponível.'); return; }
      AppHelper.$('#text-pinyin').value = result;
      AppHelper.$('#text-pinyin').dataset.autoGenerated = 'true';
      this.updatePinyinStatus();
      AppHelper.showToast('Pinyin gerado.');
    });

    // Auto-pinyin on text input
    let _pyDebounce = null;
    AppHelper.$('#text-original')?.addEventListener('input', () => {
      this.updatePinyinStatus();
      clearTimeout(_pyDebounce);
      _pyDebounce = setTimeout(() => {
        const raw = AppHelper.$('#text-original').value;
        if (!raw.trim()) {
          AppHelper.$('#text-pinyin').value = '';
          this.updatePinyinStatus();
          return;
        }
        const clean = AppHelper.sanitizeHanzi(raw);
        if (clean !== raw) AppHelper.$('#text-original').value = clean;
        if (!AppHelper.$('#text-pinyin').value.trim() ||
            AppHelper.$('#text-pinyin').dataset.autoGenerated === 'true') {
          const result = AppHelper.generatePinyin(clean);
          if (result !== null) {
            AppHelper.$('#text-pinyin').value = result;
            AppHelper.$('#text-pinyin').dataset.autoGenerated = 'true';
            this.updatePinyinStatus();
          }
        }
      }, 600);
    });

    AppHelper.$('#text-pinyin')?.addEventListener('input', () => {
      AppHelper.$('#text-pinyin').dataset.autoGenerated = 'false';
      this.updatePinyinStatus();
    });

    // Text card actions (delegated)
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.tc-menu-btn') && !e.target.closest('.tc-menu')) {
        AppHelper.$$('.tc-menu.open').forEach(m => m.classList.remove('open'));
      }

      const menuBtn = e.target.closest('.tc-menu-btn');
      if (menuBtn) {
        e.stopPropagation();
        const menu = AppHelper.$(`#tc-menu-${menuBtn.dataset.id}`);
        if (!menu) return;
        const wasOpen = menu.classList.contains('open');
        AppHelper.$$('.tc-menu.open').forEach(m => m.classList.remove('open'));
        if (!wasOpen) menu.classList.add('open');
        return;
      }

      const editTextBtn = e.target.closest('.tc-menu-edit');
      if (editTextBtn) { this.openTextModal(editTextBtn.dataset.id); return; }

      const delTextBtn = e.target.closest('.tc-menu-del');
      if (delTextBtn) { this.deleteText(delTextBtn.dataset.id); return; }

      const openBtn = e.target.closest('.tc-open');
      if (openBtn) { this.openTextReader(openBtn.dataset.id); return; }
    });

    // Word search + filter
    AppHelper.$('#word-search')?.addEventListener('input', () => {
      this._state.setWordPage(1);
      this._wordsView.renderWordGrid();
    });
    AppHelper.$('#word-tag-filter')?.addEventListener('change', () => {
      this._state.setWordPage(1);
      this._wordsView.renderWordGrid();
    });

    // Word card actions (delegated)
    document.addEventListener('click', (e) => {
      const pageBtn = e.target.closest('.word-page-btn');
      if (pageBtn && !pageBtn.disabled) {
        this._state.setWordPage(Number(pageBtn.dataset.page));
        this._wordsView.renderWordGrid();
        AppHelper.$('#word-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const editWordBtn = e.target.closest('.edit-word');
      if (editWordBtn) { this.openWordModal(editWordBtn.dataset.id); return; }

      const delWordBtn = e.target.closest('.del-word');
      if (delWordBtn) { this.deleteWord(delWordBtn.dataset.id); return; }

      const playBtn = e.target.closest('.play-word-audio');
      if (playBtn) {
        const w = this._state.words.find(x => x.id === playBtn.dataset.id);
        if (w) AppHelper.speakHanzi(w.hanzi);
        return;
      }

      const confirmBtn = e.target.closest('.pc-confirm');
      if (confirmBtn) { this.confirmPending(confirmBtn.dataset.pid); return; }

      const discardBtn = e.target.closest('.pc-discard');
      if (discardBtn) { this.discardPending(discardBtn.dataset.pid); return; }
    });

    // Word modal
    AppHelper.$('#btn-add-word')?.addEventListener('click', () => this.openWordModal(null));
    AppHelper.$('#btn-dash-add-word')?.addEventListener('click', () => this.openWordModal(null));
    AppHelper.$('#word-cancel')?.addEventListener('click', () => this.closeWordModal());
    AppHelper.$('#word-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'word-overlay') this.closeWordModal();
    });
    AppHelper.$('#word-save')?.addEventListener('click', () => this.saveWord());

    // Auto-pinyin on hanzi input
    let _wordPyDebounce = null;
    AppHelper.$('#word-hanzi')?.addEventListener('input', () => {
      clearTimeout(_wordPyDebounce);
      _wordPyDebounce = setTimeout(() => {
        const hanzi = AppHelper.$('#word-hanzi').value.trim();
        if (!hanzi) return;
        const pyField = AppHelper.$('#word-pinyin');
        if (pyField.value.trim() && pyField.dataset.autoGenerated !== 'true') return;
        const result = AppHelper.generatePinyin(hanzi);
        if (result !== null) {
          pyField.value = result;
          pyField.dataset.autoGenerated = 'true';
        }
      }, 400);
    });
    AppHelper.$('#word-pinyin')?.addEventListener('input', () => {
      AppHelper.$('#word-pinyin').dataset.autoGenerated = 'false';
    });

    // FAB + pending toggle
    AppHelper.$('#fab-pending')?.addEventListener('click', () => {
      const panel = AppHelper.$('#pending-panel');
      if (!panel) return;
      this._state.setPendingPanelVisible(true);
      this._pendingView.renderPendingPanel();
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    AppHelper.$('#pending-toggle-btn')?.addEventListener('click', () => {
      this._state.setPendingPanelVisible(!this._state.pendingPanelVisible);
      AppHelper.$('#pending-toggle-btn').textContent =
        this._state.pendingPanelVisible ? 'Ocultar' : 'Mostrar';
      this._pendingView.renderPendingPanel();
    });

    // Escape — close any open modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      this.closeWordModal();
      this.closeTextModal();
    });
  }

  // ── Word CRUD ─────────────────────────────────────────────────────────────────
  openWordModal(id) {
    const overlay = AppHelper.$('#word-overlay');
    if (!overlay) return;

    if (id) {
      const w = this._state.words.find(x => x.id === id);
      if (!w) return;
      AppHelper.$('#word-modal-title').textContent = 'Editar palavra';
      AppHelper.$('#word-id').value      = w.id;
      AppHelper.$('#word-hanzi').value   = w.hanzi;
      AppHelper.$('#word-pinyin').value  = w.pinyin;
      AppHelper.$('#word-meaning').value = w.meaning;
      AppHelper.$('#word-tags').value    = (w.tags || []).join(', ');
      AppHelper.$('#word-notes').value   = w.notes || '';
    } else {
      AppHelper.$('#word-modal-title').textContent = 'Nova palavra';
      ['word-id','word-hanzi','word-pinyin','word-meaning','word-tags','word-notes']
        .forEach(id => { AppHelper.$(`#${id}`).value = ''; });
    }

    overlay.classList.add('active');
    AppHelper.$('#word-hanzi').focus();
  }

  closeWordModal() {
    AppHelper.$('#word-overlay')?.classList.remove('active');
  }

  saveWord() {
    const id      = AppHelper.$('#word-id').value;
    const hanzi   = AppHelper.$('#word-hanzi').value.trim();
    const pinyin  = AppHelper.$('#word-pinyin').value.trim();
    const meaning = AppHelper.$('#word-meaning').value.trim();

    if (!hanzi || !pinyin || !meaning) {
      AppHelper.showToast('Preencha hanzi, pinyin e significado.');
      return;
    }

    const tags  = AppHelper.$('#word-tags').value.split(',').map(t => t.trim()).filter(Boolean);
    const notes = AppHelper.$('#word-notes').value.trim();

    if (!id) {
      const dup = this._state.words.find(w => w.hanzi === hanzi);
      if (dup) {
        AppHelper.showToast(`"${hanzi}" já está salvo — abrindo para edição.`);
        this.closeWordModal();
        this.openWordModal(dup.id);
        return;
      }
      this._state.words.push({
        id: AppHelper.uid(), hanzi, pinyin, meaning, tags, notes,
        box: 1, nextReview: AppHelper.now(), createdAt: AppHelper.now()
      });
    } else {
      const w = this._state.words.find(x => x.id === id);
      if (w) Object.assign(w, { hanzi, pinyin, meaning, tags, notes });
    }

    this.closeWordModal();

    ApiService.syncCollection('words', this._state.words)
      .then(() => {
        this.renderAll();
        AppHelper.showToast('Palavra salva.');
      })
      .catch(() => AppHelper.showToast('Erro ao salvar palavra.'));
  }

  deleteWord(id) {
    AppHelper.askConfirm('Excluir esta palavra?', 'Esta ação não pode ser desfeita.', () => {
      const prev = [...this._state.words];
      this._state.setWords(this._state.words.filter(w => w.id !== id));

      ApiService.syncCollection('words', this._state.words)
        .then(() => {
          this.renderAll();
          AppHelper.showToast('Palavra excluída.');
        })
        .catch(() => {
          this._state.setWords(prev);
          this.renderAll();
          AppHelper.showToast('Erro ao excluir.');
        });
    });
  }

  confirmPending(pid) {
    const p = this._state.pending.find(x => x.id === pid);
    if (!p) return;

    const card    = AppHelper.$(`.pending-card[data-pid="${pid}"]`);
    const meaning = card ? (card.querySelector('.pc-meaning')?.value || '').trim() : '';

    if (!meaning) {
      AppHelper.showToast('Preencha o significado antes de confirmar.');
      card?.querySelector('.pc-meaning')?.focus();
      return;
    }

    // Snapshot para rollback
    const prevWords   = [...this._state.words];
    const prevPending = [...this._state.pending];

    const newWord = {
      id: AppHelper.uid(), hanzi: p.hanzi, pinyin: p.pinyin || '', meaning,
      tags: [], notes: p.example ? `Frase: ${p.example}` : '',
      box: 1, nextReview: AppHelper.now(), createdAt: AppHelper.now()
    };
    this._state.setWords([...this._state.words, newWord]);
    this._state.setPending(this._state.pending.filter(x => x.id !== pid));

    // Atualização otimista imediata
    this.renderAll();
    AppHelper.showToast(`"${p.hanzi}" adicionado ao vocabulário.`);

    // Operações atômicas independentes — sem risco de conflito no SQLite
    Promise.all([
      ApiService.createItem('words', newWord),
      ApiService.deleteItem('pending', pid)
    ]).catch((err) => {
      console.error('[confirmPending] falha na API:', err);
      // Rollback
      this._state.setWords(prevWords);
      this._state.setPending(prevPending);
      this.renderAll();
      AppHelper.showToast('Erro ao confirmar — alteração revertida.');
    });
  }

  discardPending(pid) {
    const p = this._state.pending.find(x => x.id === pid);
    if (!p) return;

    const prev = [...this._state.pending];
    this._state.setPending(this._state.pending.filter(x => x.id !== pid));

    // Atualização otimista imediata
    this._pendingView.renderPendingPanel();
    AppHelper.showToast(`"${p.hanzi}" descartado.`);

    ApiService.deleteItem('pending', pid)
      .catch((err) => {
        console.error('[discardPending] falha na API:', err);
        // Rollback
        this._state.setPending(prev);
        this._pendingView.renderPendingPanel();
        AppHelper.showToast('Erro ao descartar — alteração revertida.');
      });
  }

  // ── Text CRUD ─────────────────────────────────────────────────────────────────
  updatePinyinStatus() {
    const original = AppHelper.sanitizeHanzi(AppHelper.$('#text-original')?.value || '');
    const pinyin   = (AppHelper.$('#text-pinyin')?.value || '').trim();
    const statusEl = AppHelper.$('#pinyin-status');
    if (!statusEl) return;

    if (!pinyin) { statusEl.textContent = ''; return; }

    const cjk = AppHelper.countCJK(original);
    const syl = AppHelper.countPinyinSyllables(pinyin);

    if (cjk === 0) { statusEl.textContent = ''; return; }

    if (cjk === syl) {
      statusEl.textContent = `✓ ${syl} sílabas sincronizadas`;
      statusEl.style.color = 'var(--jade)';
    } else {
      statusEl.textContent = `⚠ ${syl} sílabas · ${cjk} caracteres CJK`;
      statusEl.style.color = 'var(--seal)';
    }
  }

  openTextModal(id) {
    const overlay = AppHelper.$('#text-overlay');
    if (!overlay) return;

    AppHelper.$('#text-pinyin').dataset.autoGenerated = 'false';
    AppHelper.$('#pinyin-status').textContent = '';

    if (id) {
      const t = this._state.texts.find(x => x.id === id);
      if (!t) return;
      AppHelper.$('#text-modal-title').textContent  = 'Editar texto';
      AppHelper.$('#text-id').value          = t.id;
      AppHelper.$('#text-title').value       = t.title || '';
      AppHelper.$('#text-original').value    = t.original || '';
      AppHelper.$('#text-pinyin').value      = t.pinyin || '';
      AppHelper.$('#text-translation').value = t.translation || '';
      AppHelper.$('#text-tags').value        = (t.tags || []).join(', ');
      this.updatePinyinStatus();
    } else {
      AppHelper.$('#text-modal-title').textContent = 'Novo texto';
      ['text-id','text-title','text-original','text-pinyin','text-translation','text-tags']
        .forEach(id => { AppHelper.$(`#${id}`).value = ''; });
    }

    overlay.classList.add('active');
  }

  closeTextModal() {
    AppHelper.$('#text-overlay')?.classList.remove('active');
  }

  async saveText() {
    const btn = AppHelper.$('#text-save');
    if (btn?.disabled) return;

    const id          = AppHelper.$('#text-id').value;
    const title       = AppHelper.$('#text-title').value.trim();
    const original    = AppHelper.sanitizeHanzi(AppHelper.$('#text-original').value);
    const pinyin      = AppHelper.$('#text-pinyin').value.trim();
    const translation = AppHelper.$('#text-translation').value.trim();

    if (!original) { AppHelper.showToast('Cole o texto original em chinês.'); return; }

    AppHelper.$('#text-original').value = original;

    if (pinyin) {
      const cjk = AppHelper.countCJK(original);
      const syl = AppHelper.countPinyinSyllables(pinyin);
      if (cjk > 0 && cjk !== syl) {
        AppHelper.showToast(`Pinyin dessincronizado: ${syl} sílabas para ${cjk} caracteres.`);
        return;
      }
    }

    const tags = AppHelper.$('#text-tags').value.split(',').map(t => t.trim()).filter(Boolean);

    if (btn) { btn.disabled = true; btn.textContent = 'Salvando…'; }

    if (id) {
      const t = this._state.texts.find(x => x.id === id);
      if (t) Object.assign(t, { title, original, pinyin, translation, tags });
    } else {
      this._state.texts.push({
        id: AppHelper.uid(), title, original, pinyin, translation, tags,
        createdAt: AppHelper.now()
      });
    }

    try {
      await ApiService.syncCollection('texts', this._state.texts);
      this.closeTextModal();
      this.renderAll();
      AppHelper.showToast('Texto salvo.');
    } catch (_) {
      AppHelper.showToast('Erro ao salvar texto.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Salvar'; }
    }
  }

  deleteText(id) {
    AppHelper.askConfirm('Excluir este texto?', 'Esta ação não pode ser desfeita.', () => {
      const prev = [...this._state.texts];
      this._state.setTexts(this._state.texts.filter(t => t.id !== id));

      ApiService.syncCollection('texts', this._state.texts)
        .then(() => {
          this.renderAll();
          AppHelper.showToast('Texto excluído.');
        })
        .catch(() => {
          this._state.setTexts(prev);
          this.renderAll();
          AppHelper.showToast('Erro ao excluir.');
        });
    });
  }

  openTextReader(id) {
    const t = this._state.texts.find(x => x.id === id);
    if (!t) return;

    const ts = AppHelper.now();
    t.lastOpenedAt = ts;
    if (!t.startedAt) t.startedAt = ts;
    if (!t.readingStatus || t.readingStatus === 'not-started') {
      t.readingStatus = 'in-progress';
    }

    // Persist status/timestamps before navigating away
    ApiService.patchItem('texts', id, {
      lastOpenedAt:  t.lastOpenedAt,
      startedAt:     t.startedAt,
      readingStatus: t.readingStatus
    }).catch(() => {}); // fire-and-forget — navigation happens regardless

    window.location.href = `leitor.html?id=${encodeURIComponent(id)}`;
  }
}
