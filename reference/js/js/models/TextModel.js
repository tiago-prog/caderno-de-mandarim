class TextModel {
  constructor(data = {}) {
    this._id = data.id || null;
    this._title = data.title || '';
    this._original = data.original || '';
    this._pinyin = data.pinyin || '';
  }

  get id() { return this._id; }
  get title() { return this._title; }
  get original() { return this._original; }
  get pinyin() { return this._pinyin; }

  static findById(id, list) {
    const found = list.find(item => item.id === id);
    return found ? new TextModel(found) : null;
  }
}