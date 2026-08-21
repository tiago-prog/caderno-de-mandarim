class ReaderView {
  constructor(state) {
    this._state = state;
  }

  // ── Highlight known words inside a plain-text sentence ──────────────────────
  highlightKnownWords(sentenceText, lineIdx) {
    let html = AppHelper.escapeHtml(sentenceText);
    if (!html) return html;

    const words = [...this._state.words].sort((a, b) => b.hanzi.length - a.hanzi.length);
    for (const w of words) {
      if (!w.hanzi) continue;
      const re = new RegExp(AppHelper.escapeRegex(w.hanzi), 'g');
      html = html.replace(re, m =>
        `<span class="vocab-hit" data-hanzi="${AppHelper.escapeHtml(w.hanzi)}" data-line="${lineIdx}">${m}</span>`
      );
    }
    return html;
  }

  // ── Flush non-CJK buffer into ruby-punct spans ───────────────────────────────
  flushPunct(buffer) {
    let html = '', run = '';
    for (const ch of buffer) {
      const isPunct = /[\s，。！？、；：""''（）《》〈〉【】…—~·]/.test(ch);
      if (run && !isPunct) {
        html += `<span class="ruby-punct">${AppHelper.escapeHtml(run)}</span>`;
        run = '';
      }
      if (isPunct) {
        run += ch;
      } else {
        html += `<span class="ruby-punct">${AppHelper.escapeHtml(run + ch)}</span>`;
        run = '';
      }
    }
    if (run) html += `<span class="ruby-punct">${AppHelper.escapeHtml(run)}</span>`;
    return html;
  }

  // ── Build ruby html for one sentence ────────────────────────────────────────
  buildRubyHtml(sentenceText, sentencePinyin, lineIdx) {
    const chars = Array.from(sentenceText);
    const syllables = AppHelper.splitPinyinTokens(sentencePinyin);
    let sylIdx = 0, charIdx = 0, out = '';
    let buffer = [];

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (AppHelper.isCJK(ch)) {
        if (buffer.length) {
          out += this.flushPunct(buffer);
          buffer = [];
        }
        const py = sylIdx < syllables.length ? syllables[sylIdx++] : '';
        const marked = this.highlightKnownWords(ch, lineIdx);
        out += `<ruby class="ruby-char" data-ch="${AppHelper.escapeHtml(ch)}" data-line-idx="${lineIdx}" data-char-idx="${charIdx}">` +
               `${marked}<rt>${AppHelper.escapeHtml(py)}</rt></ruby>`;
        charIdx++;
      } else {
        buffer.push(ch);
      }
    }
    if (buffer.length) out += this.flushPunct(buffer);
    return out;
  }

  // ── Main render ──────────────────────────────────────────────────────────────
  renderTextReader(t) {
    AppHelper.$('#reader-title').textContent = t.title || 'Sem título';

    const tagsHtml = (t.tags || []).map(tag =>
      `<span class="chip">${AppHelper.escapeHtml(tag)}</span>`
    ).join('');
    AppHelper.$('#reader-meta').innerHTML =
      `<span style="font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--ink-faint);">${AppHelper.fmtDate(t.createdAt)}</span>${tagsHtml}`;

    AppHelper.$('#reader-edit-btn').href = `index.html?editar-texto=${encodeURIComponent(t.id)}`;

    this.renderVocabProgressBar(t);
    this.renderStatusBar(t);

    const origSentences = AppHelper.splitSentences(t.original || '', 'zh');
    const allSyllables = t.pinyin ? AppHelper.splitPinyinTokens(t.pinyin) : [];
    let sylCursor = 0;

    const linesHtml = origSentences.map((sentence, idx) => {
      const chars = Array.from(sentence);
      const cjkCount = chars.filter(AppHelper.isCJK).length;
      const sentenceSyllables = allSyllables.slice(sylCursor, sylCursor + cjkCount);
      sylCursor += cjkCount;
      const translation = AppHelper.splitSentences(t.translation || '', 'tr')[idx] || '';
      return `<div class="reader-line reading-block" data-idx="${idx}">` +
               `<div class="paragraph-index">${String(idx + 1).padStart(2, '0')}</div>` +
               `<div class="paragraph-copy"><div class="hanzi-line">` +
               this.buildRubyHtml(sentence, sentenceSyllables.join(' '), idx) +
               `</div>${translation ? `<p class="translation-line">${AppHelper.escapeHtml(translation)}</p>` : ''}</div>` +
               `<button class="line-speak" data-text="${AppHelper.escapeHtml(sentence)}" title="Ouvir esta frase">🔊</button>` +
             `</div>`;
    }).join('');

    AppHelper.$('#reader-body').innerHTML =
      `<div class="reading-kicker"><span>01</span><span class="line"></span><span>LEITURA</span></div>` +
      `<h1>${AppHelper.escapeHtml(t.title || 'Sem título')}</h1>` +
      `<div class="reading-rule"></div>` +
      `<div class="reader-section">${linesHtml}</div>`;

    this.renderTranslationTab(t);
    this.renderProgressTab(t);
  }

  // ── Vocab progress bar ───────────────────────────────────────────────────────
  renderVocabProgressBar(t) {
    const bar = AppHelper.$('#rp-vocab-bar');
    if (!bar || !t) return;

    const uniqueChars = Array.from(new Set(Array.from(t.original || '').filter(AppHelper.isCJK)));
    if (!uniqueChars.length) { bar.innerHTML = ''; return; }

    const map = this._charBoxMap();
    let mastered = 0, learning = 0, unknown = 0;
    uniqueChars.forEach(ch => {
      const box = map.get(ch);
      if (box === undefined) unknown++;
      else if (box >= 4) mastered++;
      else learning++;
    });

    const dot = cls => `<span class="rpvb-dot rpvb-dot--${cls}"></span>`;
    const sep = `<span class="rpvb-sep" aria-hidden="true">|</span>`;
    bar.innerHTML = [
      `<span class="rpvb-group">${dot('mastered')}<span class="rpvb-count">${mastered}</span></span>`,
      sep,
      `<span class="rpvb-group">${dot('learning')}<span class="rpvb-count">${learning}</span></span>`,
      sep,
      `<span class="rpvb-group">${dot('unknown')}<span class="rpvb-count">${unknown}</span></span>`
    ].join('');
  }

  _charBoxMap() {
    const map = new Map();
    this._state.words.forEach(w => {
      const box = w.box || 1;
      Array.from(w.hanzi || '').filter(AppHelper.isCJK).forEach(ch => {
        if (!map.has(ch) || map.get(ch) < box) map.set(ch, box);
      });
    });
    return map;
  }

  // ── Status bar (concluir / em andamento) ────────────────────────────────────
  renderStatusBar(t) {
    const bar = AppHelper.$('#rp-reading-status-bar');
    if (!bar) return;

    if (t.readingStatus === 'completed') {
      bar.innerHTML =
        `<span class="rp-status-label rp-status--completed">Leitura concluída ✓</span>` +
        `<button class="rp-action-btn rp-status-secondary" id="reader-mark-inprogress-btn">Marcar como em andamento</button>`;
      AppHelper.$('#reader-mark-inprogress-btn')?.addEventListener('click', () => {
        t.readingStatus = 'in-progress';
        delete t.completedAt;
        ApiService.patchItem('texts', t.id, { readingStatus: t.readingStatus }).then(() => this._state.persistText(t)).catch(() => {});
        this.renderStatusBar(t);
        AppHelper.showToast('Marcado como em andamento.');
      });
      return;
    }

    bar.innerHTML =
      `<button class="rp-action-btn rp-action-complete" id="reader-complete-btn" title="Concluir leitura">Concluir leitura</button>`;
    AppHelper.$('#reader-complete-btn')?.addEventListener('click', () => {
      t.readingStatus = 'completed';
      t.completedAt = AppHelper.now();
      ApiService.patchItem('texts', t.id, { readingStatus: t.readingStatus, completedAt: t.completedAt }).then(() => this._state.persistText(t)).catch(() => {});
      this.renderStatusBar(t);
      AppHelper.showToast('Leitura concluída ✓');
    });
  }

  // ── Translation tab ──────────────────────────────────────────────────────────
  renderTranslationTab(t) {
    const div = AppHelper.$('#rp-tab-translation');
    if (!div) return;

    if (t.translation) {
      const origSentences = AppHelper.splitSentences(t.original || '', 'zh');
      const trSentences = AppHelper.splitSentences(t.translation, 'tr');
      const trHtml = trSentences.map((s, idx) => {
        const hasOrig = idx < origSentences.length;
        return `<div class="tr-sentence${hasOrig ? '' : ' tr-ungrouped'}"${hasOrig ? ` data-idx="${idx}"` : ''}>${AppHelper.escapeHtml(s)}</div>`;
      }).join('');
      div.innerHTML =
        `<div class="translation-support"><span class="support-kicker">TRADUÇÃO DE APOIO</span>` +
        `<p>Passe o cursor sobre uma linha para ver apenas a sentença correspondente.</p></div>` +
        `<div class="tr-sentences">${trHtml}</div>`;
    } else {
      div.innerHTML =
        `<div style="color:var(--ink-faint);font-size:13px;margin-bottom:10px;">Ainda sem tradução.</div>` +
        `<a class="btn secondary" style="font-size:12px;display:inline-flex;" ` +
        `href="https://translate.google.com/?sl=zh-CN&tl=pt&text=${encodeURIComponent(t.original)}&op=translate" ` +
        `target="_blank" rel="noopener">🌐 Traduzir no Google Tradutor</a>`;
    }
  }

  // ── Progress tab ─────────────────────────────────────────────────────────────
  renderProgressTab(t) {
    const div = AppHelper.$('#rp-tab-progress');
    if (!div) return;

    const original   = t.original || '';
    const cjkChars   = Array.from(original).filter(AppHelper.isCJK);
    const totalChars = cjkChars.length;
    const charMap    = this._charBoxMap();

    // ── 1. Vocabulário no texto ──────────────────────────────────────────────
    // Palavras do vocab que têm pelo menos um caractere presente no texto
    const wordsInText = this._state.words.filter(w =>
      Array.from(w.hanzi || '').some(ch => AppHelper.isCJK(ch) && original.includes(ch))
    );

    // ── 2. Cobertura de caracteres únicos ────────────────────────────────────
    const uniqueCJK  = [...new Set(cjkChars)];
    let mastered = 0, learning = 0, unknown = 0;
    uniqueCJK.forEach(ch => {
      const box = charMap.get(ch);
      if (box === undefined) unknown++;
      else if (box >= 4)     mastered++;
      else                   learning++;
    });
    const total = uniqueCJK.length || 1;
    const pMastered = Math.round(mastered / total * 100);
    const pLearning = Math.round(learning / total * 100);
    const pUnknown  = 100 - pMastered - pLearning;

    // ── 3. Tempo estimado de leitura ─────────────────────────────────────────
    // ~200 chars CJK/min para aprendiz intermediário
    const CHARS_PER_MIN = 200;
    const mins = Math.ceil(totalChars / CHARS_PER_MIN);
    const readingTime = mins < 60
      ? `~${mins} min`
      : `~${Math.floor(mins / 60)}h ${mins % 60}min`;

    // ── 4. Status ────────────────────────────────────────────────────────────
    const status = t.readingStatus || 'not-started';
    const statusLabel = { 'not-started': 'Não iniciado', 'in-progress': 'Em andamento', 'completed': 'Concluído' }[status] ?? 'Não iniciado';
    const statusDotClass = { 'not-started': 'not-started', 'in-progress': 'in-progress', 'completed': 'completed' }[status] ?? 'not-started';
    let statusDate = '';
    if (status === 'completed' && t.completedAt) {
      statusDate = `Concluído em ${AppHelper.fmtDate(t.completedAt)}`;
    } else if (status === 'in-progress' && t.startedAt) {
      statusDate = `Iniciado em ${AppHelper.fmtDate(t.startedAt)}`;
    } else if (t.lastOpenedAt) {
      statusDate = `Aberto em ${AppHelper.fmtDate(t.lastOpenedAt)}`;
    }

    // ── 5. Listas de palavras conhecidas / desconhecidas ─────────────────────
    const knownInText = wordsInText
      .sort((a, b) => (b.box || 1) - (a.box || 1))
      .slice(0, 30);

    const unknownChars = uniqueCJK
      .filter(ch => !charMap.has(ch))
      .slice(0, 30);

    // ── Render ───────────────────────────────────────────────────────────────
    const seg = (cls, pct) => pct > 0
      ? `<div class="rp-prog-bar-seg rp-prog-bar-seg--${cls}" style="width:${pct}%" title="${pct}%"></div>`
      : '';

    const legendItem = (dotCls, color, label, count) =>
      `<span class="rp-prog-legend-item">
         <span class="rp-prog-legend-dot" style="background:${color}"></span>
         ${count} ${label}
       </span>`;

    const boxLabel = box => box >= 4 ? 'consolidado' : 'aprendendo';
    const boxCls   = box => box >= 4 ? 'mastered' : 'learning';

    const knownRows = knownInText.map(w =>
      `<div class="rp-known-row">
         <span class="rp-known-hz">${AppHelper.escapeHtml(w.hanzi)}</span>
         <span class="rp-known-py">${AppHelper.escapeHtml(w.pinyin || '')}</span>
         <span class="rp-known-box rp-known-box--${boxCls(w.box || 1)}">${boxLabel(w.box || 1)}</span>
       </div>`
    ).join('');

    const unknownRows = unknownChars.map(ch =>
      `<div class="rp-unknown-row">
         <span class="rp-unknown-hz">${AppHelper.escapeHtml(ch)}</span>
         <span class="rp-unknown-py">—</span>
       </div>`
    ).join('');

    div.innerHTML = `
      <!-- Visão geral -->
      <div class="rp-progress-section">
        <div class="rp-progress-label">Visão geral</div>
        <div class="rp-overview-total">
          <strong>${totalChars}</strong> caracteres · ${readingTime} de leitura
        </div>
        <div class="rp-prog-bar" title="Cobertura de vocabulário">
          ${seg('mastered', pMastered)}${seg('learning', pLearning)}${seg('unknown', pUnknown)}
        </div>
        <div class="rp-prog-legend">
          ${legendItem('mastered', '#52795c', 'consolidados', mastered)}
          ${legendItem('learning', '#c29a53', 'aprendendo',   learning)}
          ${legendItem('unknown',  '#b5b0a1', 'desconhecidos', unknown)}
        </div>
      </div>

      <!-- Status de leitura -->
      <div class="rp-progress-section">
        <div class="rp-progress-label">Status</div>
        <div class="rp-reading-status-block">
          <div class="rp-reading-status-state">
            <span class="rp-reading-status-dot rp-reading-status-dot--${statusDotClass}"></span>
            ${AppHelper.escapeHtml(statusLabel)}
          </div>
          ${statusDate ? `<div class="rp-reading-status-date">${AppHelper.escapeHtml(statusDate)}</div>` : ''}
        </div>
      </div>

      <!-- Palavras conhecidas no texto -->
      ${knownInText.length ? `
      <div class="rp-progress-section">
        <div class="rp-progress-label">No seu vocabulário (${knownInText.length})</div>
        <div class="rp-known-list">${knownRows}</div>
      </div>` : ''}

      <!-- Caracteres desconhecidos -->
      ${unknownChars.length ? `
      <div class="rp-progress-section">
        <div class="rp-progress-label">Desconhecidos (${unknownChars.length}${unknownChars.length === 30 ? '+' : ''})</div>
        <div class="rp-unknown-list">${unknownRows}</div>
      </div>` : ''}
    `;
  }

  // ── Pinyin toggle ────────────────────────────────────────────────────────────
  applyPinyinVisibility() {
    const page          = AppHelper.$('#reader-page') || AppHelper.$('.rp-body');
    const toggle        = AppHelper.$('#reader-pinyin-toggle');
    const settingsBtn   = AppHelper.$('#settings-pinyin-toggle');
    if (this._state.pinyinVisible) {
      page?.classList.remove('pinyin-hidden');
      if (toggle) {
        toggle.textContent = 'ligado';
        toggle.classList.remove('rp-toggle-off');
        toggle.classList.add('rp-toggle-on');
      }
      if (settingsBtn) {
        settingsBtn.textContent = 'ligado';
        settingsBtn.setAttribute('aria-checked', 'true');
      }
    } else {
      page?.classList.add('pinyin-hidden');
      if (toggle) {
        toggle.textContent = 'desligado';
        toggle.classList.remove('rp-toggle-on');
        toggle.classList.add('rp-toggle-off');
      }
      if (settingsBtn) {
        settingsBtn.textContent = 'desligado';
        settingsBtn.setAttribute('aria-checked', 'false');
      }
    }
  }

  // ── Selection popup ──────────────────────────────────────────────────────────
  // On desktop (> 780px): renders an anchored inline popup inside the .reader-line
  // that contains the first selected ruby. Scrolls with the text.
  // On mobile (≤ 780px): activates the #sel-sheet bottom sheet.
  showSelSheet(ctx) {
    const isMobile = window.matchMedia('(max-width: 780px)').matches;

    if (isMobile) {
      // ── Mobile: bottom sheet com overlay ────────────────────────────────
      AppHelper.$('#sel-sheet-hanzi').textContent = ctx.hanzi;

      // Ativar overlay primeiro (fica abaixo do sheet visualmente)
      AppHelper.$('#sel-sheet-overlay')?.classList.add('active');

      // Bloquear scroll da página enquanto o sheet estiver aberto
      document.body.style.overflow = 'hidden';

      AppHelper.$('#sel-sheet').classList.add('active');
    } else {
      // ── Desktop: anchored popup injected into the reader line ────────────
      this._removeAnchorPopup();

      // Find the .reader-line that contains the first selected ruby
      const firstSelected = AppHelper.$('ruby.ruby-char.selected') ||
                            AppHelper.$('ruby.ruby-char.anchor');
      const lineEl = firstSelected?.closest('.reader-line') ||
                     AppHelper.$('.reader-line');
      if (!lineEl) return;

      const popup = document.createElement('div');
      popup.className = 'sel-anchor-popup';
      popup.dataset.selPopup = '1';

      popup.innerHTML =
        `<span class="sel-anchor-hanzi">${AppHelper.escapeHtml(ctx.hanzi)}</span>` +
        `<button class="sel-anchor-btn sel-anchor-btn--secondary" data-action="speak" title="Ouvir">🔊</button>` +
        `<button class="sel-anchor-btn sel-anchor-btn--secondary" data-action="copy" title="Copiar">⎘ Copiar</button>` +
        `<button class="sel-anchor-btn sel-anchor-btn--mark"     data-action="mark">📌 Marcar</button>` +
        `<button class="sel-anchor-btn sel-anchor-btn--register" data-action="register">✚ Cadastrar</button>` +
        `<button class="sel-anchor-btn sel-anchor-btn--close"    data-action="close" title="Fechar">✕</button>`;

      // Position the popup's arrow pointer near the first selected ruby
      const rubyRect  = firstSelected?.getBoundingClientRect();
      const lineRect  = lineEl.getBoundingClientRect();
      if (rubyRect && lineRect) {
        const relLeft = rubyRect.left - lineRect.left + rubyRect.width / 2 - 14; // 14 = half arrow width
        popup.style.setProperty('--popup-arrow-left', `${Math.max(6, relLeft)}px`);
      }

      lineEl.appendChild(popup);
      popup.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  hideSelSheet() {
    // Hide mobile bottom sheet + overlay, restore page scroll
    AppHelper.$('#sel-sheet')?.classList.remove('active');
    AppHelper.$('#sel-sheet-overlay')?.classList.remove('active');
    document.body.style.overflow = '';

    // Remove desktop anchored popup
    this._removeAnchorPopup();
  }

  _removeAnchorPopup() {
    AppHelper.$$('.sel-anchor-popup[data-sel-popup="1"]').forEach(el => el.remove());
  }

  // ── Highlight selected rubies ────────────────────────────────────────────────
  clearSelection() {
    AppHelper.$$('ruby.ruby-char.selected').forEach(r => r.classList.remove('selected'));
    AppHelper.$$('ruby.ruby-char.anchor').forEach(r => r.classList.remove('anchor'));
  }

  markSelected(rubies) {
    rubies.forEach(r => r.classList.add('selected'));
  }

  markAnchor(ruby) {
    ruby?.classList.add('anchor');
  }

  // ── Surgical vocab-hit injection (after quick-add, without full re-render) ───
  // Walks every ruby.ruby-char whose data-ch appears in word.hanzi and wraps
  // its text node in a .vocab-hit span — matching what buildRubyHtml produces.
  // Rubies that already have a .vocab-hit child are skipped (idempotent).
  injectVocabHits(word) {
    if (!word?.hanzi) return;
    const chars = new Set(Array.from(word.hanzi).filter(AppHelper.isCJK));
    if (!chars.size) return;

    AppHelper.$$('ruby.ruby-char').forEach(ruby => {
      const ch = ruby.dataset.ch;
      if (!chars.has(ch)) return;
      // Already wrapped — nothing to do
      if (ruby.querySelector('.vocab-hit')) return;

      // The text node is the first child (before the <rt>)
      const textNode = Array.from(ruby.childNodes)
        .find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (!textNode) return;

      const span = document.createElement('span');
      span.className = 'vocab-hit';
      span.dataset.hanzi = ch;
      span.dataset.line  = ruby.dataset.lineIdx || '';
      span.textContent   = textNode.textContent;
      ruby.replaceChild(span, textNode);
    });
  }

  // ── Flash animation for newly added word ─────────────────────────────────────
  // Adds .vocab-hit--new to every .vocab-hit whose data-hanzi char is in hanzi.
  // The CSS class drives: bright highlight → fade out over ~2 s.
  // The class is removed after the animation so it can be re-triggered.
  flashNewWord(hanzi) {
    if (!hanzi) return;
    const chars = new Set(Array.from(hanzi).filter(AppHelper.isCJK));
    if (!chars.size) return;

    const targets = AppHelper.$$('.vocab-hit').filter(
      el => chars.has(el.dataset.hanzi)
    );
    if (!targets.length) return;

    // Force a reflow if a previous flash is still running
    targets.forEach(el => {
      el.classList.remove('vocab-hit--new');
      void el.offsetWidth; // trigger reflow to restart animation
      el.classList.add('vocab-hit--new');
    });

    // Clean up class after animation ends (~2.4 s total: 0.4 s flash + 2 s fade)
    const FLASH_DURATION_MS = 2600;
    setTimeout(() => {
      targets.forEach(el => el.classList.remove('vocab-hit--new'));
    }, FLASH_DURATION_MS);
  }
}
