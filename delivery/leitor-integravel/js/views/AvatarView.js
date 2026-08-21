class AvatarView {
  constructor() {
    this._btn      = AppHelper.$('#avatar-btn');
    this._dropdown = AppHelper.$('#avatar-dropdown');
  }

  render(user) {
    if (!user) return;

    const container    = AppHelper.$('#avatar-btn');
    const img          = AppHelper.$('#avatar-img');
    const dropdownName  = AppHelper.$('#dropdown-name');
    const dropdownEmail = AppHelper.$('#dropdown-email');

    if (dropdownName)  dropdownName.textContent  = user.display_name || '';
    if (dropdownEmail) dropdownEmail.textContent = user.email        || '';

    if (img) {
      if (user.avatar_url) {
        img.src = user.avatar_url;
        img.alt = user.display_name || 'Avatar';
        // If the image fails to load, show a text-initial fallback
        img.onerror = () => {
          img.style.display = 'none';
          const fallback = document.createElement('span');
          fallback.className = 'user-avatar user-avatar-fallback';
          fallback.setAttribute('aria-hidden', 'true');
          fallback.textContent = (user.display_name || user.email || '?')[0].toUpperCase();
          container?.insertBefore(fallback, img);
        };
      } else {
        // No photo — show initial right away
        img.style.display = 'none';
        const fallback = document.createElement('span');
        fallback.className = 'user-avatar user-avatar-fallback';
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = (user.display_name || user.email || '?')[0].toUpperCase();
        container?.insertBefore(fallback, img);
      }
    }

    // Reveal the container now that it's populated
    container?.classList.add('avatar-ready');
  }

  bindEvents() {
    if (!this._btn || !this._dropdown) return;

    // Toggle dropdown
    this._btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._dropdown.classList.toggle('open');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (
        !this._dropdown.contains(e.target) &&
        !this._btn.contains(e.target)
      ) {
        this._dropdown.classList.remove('open');
      }
    });

    // Logout
    AppHelper.$('#logout-btn')?.addEventListener('click', async () => {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'include'
        });
      } catch (_) {
        // cookie will be cleared regardless
      }
      window.location.href = '/login.html';
    });
  }
}
