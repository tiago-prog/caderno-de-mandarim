class ReaderController {
  constructor() {
    this._state = new ReaderState();
    this._view  = new ReaderView(this._state);
    this._init();
  }

  // ── Boot (async — auth guard first) ─────────────────────────────────────────
  async _init() {
    const user = await AppHelper.authGuard();
    if (!user) return; // redirect already triggered

    this._boot();
  }

  // ── Reader boot ──────────────────────────────────────────────────────────────
  async _boot() {
    const id = AppHelper.getQueryParam('id');
    if (!id) {
      alert('Texto não encontrado. Volte para a lista de textos.');
      window.location.href = 'index.html';
      return;
    }

    let t;
    try {
      const texts = await ApiService.loadTexts();
      t = texts.find(x => String(x.id) === String(id));
    } catch (e) {
      console.error('[reader] falha ao carregar textos:', e);
    }

    if (!t) {
      alert('Texto não encontrado.');
      window.location.href = 'index.html';
      return;
    }

    // Also load the user's word list so known-word highlighting works
    try {
      const words = await ApiService.loadWords();
      this._state.setWords(words);
    } catch (e) {
      console.warn('[reader] falha ao carregar palavras:', e);
    }

    this._state.setText(t);
    this._view.renderTextReader(t);
    this._view.applyPinyinVisibility();

    this._bindEvents();
  }

  // ── Event binding ────────────────────────────────────────────────────────────
  _bindEvents() {
    const body = AppHelper.$('#reader-body');

    // Touch (mobile)
    body?.addEventListener('touchend', (e) => {
      if (!this._state.selectMode || this._state.readerMode !== 'capture') return;
      const ruby = e.target.closest('ruby.ruby-char');
      if (!ruby) return;
      e.preventDefault();
      e.stopPropagation();
      this._handleRubyTap(ruby);
    }, { passive: false });

    // Click (desktop) — capture phase so it fires before child handlers
    body?.addEventListener('click', (e) => {
      if (!this._state.selectMode || this._state.readerMode !== 'capture') return;
      if (e.sourceCapabilities?.firesTouchEvents) return;
      const ruby = e.target.closest('ruby.ruby-char');
      if (!ruby) return;
      e.stopPropagation();
      this._handleRubyTap(ruby);
    }, true);

    // Line-level speak buttons
    body?.addEventListener('click', (e) => {
      const btn = e.target.closest('.line-speak');
      if (!btn) return;
      e.stopPropagation();
      AppHelper.speakHanzi(btn.dataset.text);
    });

    // Pinyin toggle (secondary bar)
    AppHelper.$('#reader-pinyin-toggle')?.addEventListener('click', () => {
      this._state.setPinyinVisible(!this._state.pinyinVisible);
      this._view.applyPinyinVisibility();
    });

    // Pinyin toggle (settings panel)
    AppHelper.$('#settings-pinyin-toggle')?.addEventListener('click', (e) => {
      this._state.setPinyinVisible(!this._state.pinyinVisible);
      this._view.applyPinyinVisibility();
      e.currentTarget.textContent = this._state.pinyinVisible ? 'ligado' : 'desligado';
      e.currentTarget.setAttribute('aria-checked', String(this._state.pinyinVisible));
    });

    // Tab switching (Tradução / Progresso) + mobile drawer toggle
    AppHelper.$$('.rp-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const panel = AppHelper.$('#reader-panel');
        const isMobile = window.matchMedia('(max-width: 780px)').matches;

        if (isMobile) {
          const isAlreadyOpen  = panel?.classList.contains('mobile-open');
          const isActiveTab    = btn.classList.contains('active');

          if (isAlreadyOpen && isActiveTab) {
            // Tap on active tab while open → close drawer
            panel.classList.remove('mobile-open');
            return;
          }
          // Open drawer (or switch tab while open)
          panel?.classList.add('mobile-open');
        }

        AppHelper.$$('.rp-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.tab;
        AppHelper.$('#rp-tab-translation').style.display = target === 'translation' ? '' : 'none';
        AppHelper.$('#rp-tab-progress').style.display    = target === 'progress'    ? '' : 'none';
        AppHelper.$('#rp-tab-settings').style.display    = target === 'settings'    ? '' : 'none';
      });
    });

    // Font-size controls
    this._bindFontSize('rfs-hz-down', 'rfs-hz-up', 'rfs-hz-label', '--rfs-hz', 26, 14, 36);
    this._bindFontSize('rfs-py-down', 'rfs-py-up', 'rfs-py-label', '--rfs-py', 11,  8, 20);
    AppHelper.$('#rfs-restore')?.addEventListener('click', () => this._restoreFontDefaults());

    // Bottom sheet actions (mobile)
    AppHelper.$('#sel-sheet-speak')   ?.addEventListener('click', () => this._actionSpeak());
    AppHelper.$('#sel-sheet-copy')    ?.addEventListener('click', () => this._actionCopy());
    AppHelper.$('#sel-sheet-mark')    ?.addEventListener('click', () => this._actionMark());
    AppHelper.$('#sel-sheet-register')?.addEventListener('click', () => this._actionRegister());
    AppHelper.$('#sel-sheet-close')   ?.addEventListener('click', () => this._hideSelSheet());

    // Fechar o sheet ao tocar no overlay (fora do sheet)
    AppHelper.$('#sel-sheet-overlay')?.addEventListener('click', () => this._hideSelSheet());

    // Desktop anchored popup actions — delegated from #reader-body since the
    // popup is injected dynamically into .reader-line elements
    AppHelper.$('#reader-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.sel-anchor-popup[data-sel-popup] button[data-action]');
      if (!btn) return;
      e.stopPropagation();
      const action = btn.dataset.action;
      if      (action === 'speak')    this._actionSpeak();
      else if (action === 'copy')     this._actionCopy();
      else if (action === 'mark')     this._actionMark();
      else if (action === 'register') this._actionRegister();
      else if (action === 'close')    this._hideSelSheet();
    });

    // Quick-add modal
    AppHelper.$('#qa-close') ?.addEventListener('click', () => this._closeQuickAdd());
    AppHelper.$('#qa-cancel')?.addEventListener('click', () => this._closeQuickAdd());
    AppHelper.$('#qa-save')  ?.addEventListener('click', () => this._saveQuickAdd());

    // Capture mode toggle
    AppHelper.$('#reader-capture-btn')?.addEventListener('click', () => {
      this._state.readerMode === 'capture' ? this.exitCaptureMode() : this.enterCaptureMode();
    });

    // Overflow menu toggle
    AppHelper.$('#rp-overflow-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      AppHelper.$('#rp-overflow-group')?.classList.toggle('open');
    });
    document.addEventListener('click', () => {
      AppHelper.$('#rp-overflow-group')?.classList.remove('open');
    });

    // ── Bidirectional sentence highlight on hover ────────────────────────────
    const trContainer = AppHelper.$('#rp-tab-translation');

    const clearHl = () => {
      AppHelper.$$('.reader-line.hl').forEach(el => el.classList.remove('hl'));
      AppHelper.$$('.tr-sentence.hl').forEach(el => el.classList.remove('hl'));
      AppHelper.$('.tr-sentences')?.classList.remove('has-hl');
    };

    // Hover sobre linha chinesa → destaca sentença de tradução correspondente
    body?.addEventListener('mouseenter', (e) => {
      const line = e.target.closest('.reader-line[data-idx]');
      if (!line) return;
      clearHl();
      const idx = line.dataset.idx;
      line.classList.add('hl');
      const trEl = trContainer?.querySelector(`.tr-sentence[data-idx="${idx}"]`);
      if (trEl) {
        trEl.classList.add('hl');
        trContainer.querySelector('.tr-sentences')?.classList.add('has-hl');
        trEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, true);

    body?.addEventListener('mouseleave', (e) => {
      if (e.target.closest('.reader-line[data-idx]')) clearHl();
    }, true);

    // Hover sobre sentença de tradução → destaca linha chinesa correspondente
    trContainer?.addEventListener('mouseenter', (e) => {
      const trEl = e.target.closest('.tr-sentence[data-idx]');
      if (!trEl) return;
      clearHl();
      const idx = trEl.dataset.idx;
      trEl.classList.add('hl');
      trContainer.querySelector('.tr-sentences')?.classList.add('has-hl');
      body?.querySelector(`.reader-line[data-idx="${idx}"]`)?.classList.add('hl');
    }, true);

    trContainer?.addEventListener('mouseleave', (e) => {
      if (e.target.closest('.tr-sentence[data-idx]')) clearHl();
    }, true);

    // Escape key hierarchy
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (AppHelper.$('#quick-add-overlay')?.classList.contains('active')) {
        this._closeQuickAdd(); return;
      }
      if (AppHelper.$('#sel-sheet')?.classList.contains('active')) {
        this._hideSelSheet(); return;
      }
      if (this._state.readerMode === 'capture') {
        this.exitCaptureMode();
      }
      // Fechar painel mobile se estiver aberto
      if (AppHelper.$('#reader-panel')?.classList.contains('mobile-open')) {
        this._closeMobilePanel();
      }
    });

    // Controle do painel mobile
    const panelOverlay = AppHelper.$('#reader-panel-overlay');
    const panelTab = AppHelper.$('#rp-panel-tab');
    
    // Bind dos eventos
    if (panelTab) {
      panelTab.addEventListener('click', () => this._openMobilePanel());
    }
    
    if (panelOverlay) {
      panelOverlay.addEventListener('click', () => this._closeMobilePanel());
    }
  }

  // ── Capture bar hint ─────────────────────────────────────────────────────────
  _setCaptureHint(hasAnchor) {
    const barText = AppHelper.$('#rp-capture-bar-text');
    if (!barText) return;
    barText.textContent = hasAnchor
      ? 'Selecione outro caractere para confirmar o intervalo — ou toque no mesmo para confirmar só ele'
      : 'Selecione um hanzi — Esc para sair';
  }

  // ── Capture mode ─────────────────────────────────────────────────────────────
  enterCaptureMode() {
    this._state.setReaderMode('capture');
    document.body.classList.add('capture-mode');
    const btn = AppHelper.$('#reader-capture-btn');
    if (btn) { btn.textContent = 'Cancelar'; btn.classList.add('rp-action-seal'); }
    this._state.setSelectMode(true);
    this._state.setSelectAnchor(null);
    document.body.classList.add('char-selecting');
    this._setCaptureHint(false);
  }

  exitCaptureMode() {
    this._hideSelSheet();
    this._state.setReaderMode('reading');
    document.body.classList.remove('capture-mode');
    const btn = AppHelper.$('#reader-capture-btn');
    if (btn) { btn.textContent = 'Capturar'; btn.classList.remove('rp-action-seal'); }
    this._state.setSelectMode(false);
    this._state.setSelectAnchor(null);
    document.body.classList.remove('char-selecting');
    // limpar destaques de seleção residuais
    AppHelper.$$('.sel-start, .sel-range').forEach(el => {
      el.classList.remove('sel-start', 'sel-range');
    });
    this._view.clearSelection();
    this._setCaptureHint(false);
    const barText = AppHelper.$('#rp-capture-bar-text');
    if (barText) barText.textContent = '';
  }

  // ── Font-size helpers ────────────────────────────────────────────────────────
  _bindFontSize(downId, upId, labelId, cssVar, def, min, max) {
    const label = AppHelper.$(`#${labelId}`);
    const stored = parseInt(localStorage.getItem(`reader-pref-${cssVar}`), 10);
    let current = (stored >= min && stored <= max) ? stored : def;
    const apply = () => {
      document.documentElement.style.setProperty(cssVar, `${current}px`);
      if (label) label.textContent = current;
      localStorage.setItem(`reader-pref-${cssVar}`, current);
    };
    apply();
    AppHelper.$(`#${downId}`)?.addEventListener('click', () => { if (current > min) { current--; apply(); } });
    AppHelper.$(`#${upId}`)  ?.addEventListener('click', () => { if (current < max) { current++; apply(); } });
  }

  _restoreFontDefaults() {
    localStorage.removeItem('reader-pref---rfs-hz');
    localStorage.removeItem('reader-pref---rfs-py');
    document.documentElement.style.removeProperty('--rfs-hz');
    document.documentElement.style.removeProperty('--rfs-py');
    const hzLabel = AppHelper.$('#rfs-hz-label');
    const pyLabel = AppHelper.$('#rfs-py-label');
    if (hzLabel) hzLabel.textContent = '26';
    if (pyLabel) pyLabel.textContent = '11';
    this._bindFontSize('rfs-hz-down', 'rfs-hz-up', 'rfs-hz-label', '--rfs-hz', 26, 14, 36);
    this._bindFontSize('rfs-py-down', 'rfs-py-up', 'rfs-py-label', '--rfs-py', 11,  8, 20);
  }

  // ── Ruby tap (two-tap range selection) ───────────────────────────────────────
  _handleRubyTap(ruby) {
    const anchor = this._state.selectAnchor;

    if (!anchor) {
      this._view.clearSelection();
      this._state.setSelectAnchor(ruby);
      this._view.markAnchor(ruby);
      this._view.markSelected([ruby]);
      if (this._state.readerMode === 'capture') this._setCaptureHint(true);
      return;
    }

    if (anchor === ruby) {
      this._confirmSelection([ruby]);
      if (this._state.readerMode === 'capture') this._setCaptureHint(false);
      return;
    }

    const allRubies = AppHelper.$$('ruby.ruby-char');
    const ai = allRubies.indexOf(anchor);
    const bi = allRubies.indexOf(ruby);
    const [from, to] = ai <= bi ? [ai, bi] : [bi, ai];
    const selected = allRubies.slice(from, to + 1);

    this._view.clearSelection();
    this._view.markSelected(selected);
    this._confirmSelection(selected);
    if (this._state.readerMode === 'capture') this._setCaptureHint(false);
  }

  _confirmSelection(rubies) {
    const hanzi   = rubies.map(r => r.dataset.ch).join('');
    const lineEl  = rubies[0]?.closest('.reader-line');
    const example = lineEl
      ? Array.from(lineEl.querySelectorAll('ruby.ruby-char')).map(r => r.dataset.ch).join('')
      : '';

    const ctx = {
      hanzi,
      example,
      textId:    this._state.text?.id    || '',
      textTitle: this._state.text?.title || ''
    };
    this._state.setSelContext(ctx);
    this._state.setSelectAnchor(null);

    // On mobile, close the panel drawer before showing the selection sheet
    // so the two overlapping bottom elements don't fight for space.
    if (window.matchMedia('(max-width: 780px)').matches) {
      AppHelper.$('#reader-panel')?.classList.remove('mobile-open');
    }

    this._view.showSelSheet(ctx);
  }

  // ── Sheet actions ─────────────────────────────────────────────────────────────
  _actionMark() {
    const ctx = this._state.selContext;
    if (!ctx) return;

    const py   = AppHelper.generatePinyin(ctx.hanzi) || '';
    const item = {
      id:        AppHelper.uid(),
      hanzi:     ctx.hanzi,
      pinyin:    py,
      example:   ctx.example || '',
      textId:    ctx.textId,
      textTitle: ctx.textTitle,
      createdAt: AppHelper.now()
    };

    // Load current pending list, append, and sync
    ApiService.loadPending()
      .then(current => {
        current.push(item);
        return ApiService.syncCollection('pending', current);
      })
      .then(() => AppHelper.showToast(`"${ctx.hanzi}" marcado para estudo.`))
      .catch(() => AppHelper.showToast('Erro ao marcar palavra.'));

    this._hideSelSheet();
  }

  _actionRegister() {
    const ctx = this._state.selContext;
    if (!ctx) return;
    this._hideSelSheet();
    this._openQuickAdd(ctx.hanzi, ctx.example);
  }

  _actionCopy() {
    const ctx = this._state.selContext;
    if (!ctx) return;
    navigator.clipboard?.writeText(ctx.hanzi).catch(() => {});
    this._hideSelSheet();
    AppHelper.showToast(`"${ctx.hanzi}" copiado.`);
  }

  _actionSpeak() {
    const ctx = this._state.selContext;
    if (!ctx) return;
    AppHelper.speakHanzi(ctx.hanzi);
    this._hideSelSheet();
  }

  _hideSelSheet() {
    this._view.hideSelSheet();
    this._view.clearSelection();
    this._state.setSelContext(null);
    this._state.setSelectAnchor(null);
  }

  // ── Quick-add modal ───────────────────────────────────────────────────────────
  _openQuickAdd(hanzi, example) {
    const py = AppHelper.generatePinyin(hanzi) || '';
    AppHelper.$('#qa-hanzi').value   = hanzi;
    AppHelper.$('#qa-pinyin').value  = py;
    AppHelper.$('#qa-example').value = example || '';
    AppHelper.$('#qa-meaning').value = '';
    AppHelper.$('#quick-add-overlay').classList.add('active');
    AppHelper.$('#qa-meaning').focus();
  }

  _closeQuickAdd() {
    AppHelper.$('#quick-add-overlay').classList.remove('active');
  }

  _saveQuickAdd() {
    const hanzi   = AppHelper.$('#qa-hanzi').value.trim();
    const pinyin  = AppHelper.$('#qa-pinyin').value.trim();
    const meaning = AppHelper.$('#qa-meaning').value.trim();
    const example = AppHelper.$('#qa-example').value.trim();

    if (!meaning) {
      AppHelper.showToast('Preencha o significado.');
      AppHelper.$('#qa-meaning').focus();
      return;
    }

    const newWord = {
      id: AppHelper.uid(), hanzi, pinyin, meaning, example,
      tags: [], box: 1, nextReview: AppHelper.now(), createdAt: AppHelper.now()
    };

    // POST single item — never overwrites the full collection, safe across tabs.
    ApiService.createItem('words', newWord)
      .then(() => {
        // Update local state with the new word
        this._state.setWords([...this._state.words, newWord]);

        // Surgical DOM update: inject vocab-hit spans for the new word's chars
        // without re-rendering the whole text (preserves scroll position).
        this._view.injectVocabHits(newWord);

        // Flash the newly highlighted characters so the user sees what changed
        this._view.flashNewWord(hanzi);

        AppHelper.showToast(`"${hanzi}" cadastrado!`);
      })
      .catch(() => AppHelper.showToast('Erro ao cadastrar palavra.'));

    this._closeQuickAdd();
  }

  // ── Painel mobile ────────────────────────────────────────────────────────────
  _openMobilePanel() {
    const panel = AppHelper.$('#reader-panel');
    const overlay = AppHelper.$('#reader-panel-overlay');
    if (panel) panel.classList.add('mobile-open');
    if (overlay) overlay.classList.add('active');
    document.body.classList.add('panel-open');
  }

  _closeMobilePanel() {
    const panel = AppHelper.$('#reader-panel');
    const overlay = AppHelper.$('#reader-panel-overlay');
    if (panel) panel.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    document.body.classList.remove('panel-open');
  }
}
