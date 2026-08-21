class NavigationView {
  constructor() {
    this._navItems = AppHelper.$$('.navitem');
    this._views = AppHelper.$$('.view');
  }

  setActive(view) {
    this._navItems.forEach(item => {
      item.classList.toggle('active', item.dataset.view === view);
    });

    this._views.forEach(v => {
      v.classList.toggle('active', v.id === `view-${view}`);
    });
  }
}