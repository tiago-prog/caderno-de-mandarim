class PendingView {
  constructor(state) {
    this._state = state;
  }

  renderPendingBadge() {
    const n = this._state.pending.length;
    const badge = AppHelper.$('#nav-pending-badge');
    const fab = AppHelper.$('#fab-pending');
    const fabBadge = AppHelper.$('#fab-pending-badge');

    if (n > 0) {
      if (badge) {
        badge.textContent = n;
        badge.style.display = '';
      }
      if (fabBadge) fabBadge.textContent = n;
      if (fab) fab.style.display = this._state.view === 'words' ? '' : 'none';
    } else {
      if (badge) badge.style.display = 'none';
      if (fab) fab.style.display = 'none';
    }
  }

  renderPendingPanel() {
    this.renderPendingBadge();

    const panel = AppHelper.$('#pending-panel');
    if (!panel) return;

    if (!this._state.pending.length) {
      panel.style.display = 'none';
      return;
    }

    // O painel inteiro sempre visível quando há pendentes — só a lista colapsa
    panel.style.display = '';
    AppHelper.$('#pending-count').textContent = this._state.pending.length;

    const list = AppHelper.$('#pending-list');
    const toggleBtn = AppHelper.$('#pending-toggle-btn');

    if (!this._state.pendingPanelVisible) {
      if (list) list.style.display = 'none';
      if (toggleBtn) toggleBtn.textContent = 'Mostrar';
      return;
    }

    if (list) list.style.display = '';
    if (toggleBtn) toggleBtn.textContent = 'Ocultar';

    list.innerHTML = this._state.pending.map(p => {
      const py = AppHelper.escapeHtml(p.pinyin || '');
      const exRaw = p.example || '';
      const ex = AppHelper.escapeHtml(exRaw.slice(0, 60) + (exRaw.length > 60 ? '…' : ''));
      const from = p.textTitle ? `de: ${AppHelper.escapeHtml(p.textTitle)}` : '';

      return `
        <div class="pending-card" data-pid="${AppHelper.escapeHtml(p.id)}">
          <div class="pc-hanzi">${AppHelper.escapeHtml(p.hanzi)}</div>
          <div class="pc-body">
            <div class="pc-pinyin">${py}</div>
            ${ex ? `<div class="pc-example">${ex}</div>` : ''}
            ${from ? `<div class="pc-from">${from}</div>` : ''}
            <input type="text" class="pc-meaning" placeholder="Significado…" data-pid="${AppHelper.escapeHtml(p.id)}" value="">
          </div>
          <div class="pc-actions">
            <button class="btn seal pc-confirm" data-pid="${AppHelper.escapeHtml(p.id)}">✓ Confirmar</button>
            <button class="btn secondary pc-discard" data-pid="${AppHelper.escapeHtml(p.id)}">✕</button>
          </div>
        </div>`;
    }).join('');
  }
}