class ReaderState {
  constructor() {
    this._text        = null;
    this._words       = [];
    this._pinyinVisible = localStorage.getItem('reader-pref-pinyin') !== '0';
    this._readerMode  = 'reading'; // 'reading' | 'capture'
    this._selectMode  = false;
    this._selectAnchor = null;
    this._selContext  = null;
  }

  // ── Getters ─────────────────────────────────────────────────────────────────
  get text()           { return this._text; }
  get words()          { return this._words; }
  get pinyinVisible()  { return this._pinyinVisible; }
  get readerMode()     { return this._readerMode; }
  get selectMode()     { return this._selectMode; }
  get selectAnchor()   { return this._selectAnchor; }
  get selContext()     { return this._selContext; }

  // ── Setters ─────────────────────────────────────────────────────────────────
  setText(t)           { this._text = t; }
  setWords(w)          { this._words = w; }
  setPinyinVisible(v)  { this._pinyinVisible = v; localStorage.setItem('reader-pref-pinyin', v ? '1' : '0'); }
  setReaderMode(m)     { this._readerMode = m; }
  setSelectMode(v)     { this._selectMode = v; }
  setSelectAnchor(a)   { this._selectAnchor = a; }
  setSelContext(c)     { this._selContext = c; }

  // ── Persistence ──────────────────────────────────────────────────────────────
  loadFromStorage() {
    this._words = JSON.parse(localStorage.getItem('leitor-words') || '[]');
  }

  persistWords() {
    localStorage.setItem('leitor-words', JSON.stringify(this._words));
  }

  persistText(t) {
    const texts = JSON.parse(localStorage.getItem('leitor-texts') || '[]');
    const i = texts.findIndex(x => String(x.id) === String(t.id));
    if (i >= 0) texts[i] = t;
    localStorage.setItem('leitor-texts', JSON.stringify(texts));
  }
}
