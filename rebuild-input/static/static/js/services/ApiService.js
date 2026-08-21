class ApiService {

  // ── Core request ─────────────────────────────────────────────────────────────
  static async request(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });

    if (res.status === 401) {
      window.location.href = '/login.html';
      throw new Error('401');
    }

    if (!res.ok) {
      throw new Error(`${options.method || 'GET'} ${url}: ${res.status}`);
    }

    // Some endpoints return an empty body
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // ── Collections (PUT = full sync) ────────────────────────────────────────────
  static async syncCollection(field, items) {
    return ApiService.request(`/api/${field}`, {
      method: 'PUT',
      body: JSON.stringify(items)
    });
  }

  // ── Single item (PATCH) ───────────────────────────────────────────────────────
  static async patchItem(field, id, patch) {
    const body = { ...patch };
    delete body.id; // backend never allows changing the id
    return ApiService.request(`/api/${field}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
  }

  // ── Single item (POST — create, no full-collection overwrite) ─────────────────
  // Uses POST /api/{field} which does INSERT OR REPLACE for the single item.
  // Safe to call concurrently from multiple tabs — never touches other items.
  static async createItem(field, item) {
    return ApiService.request(`/api/${field}`, {
      method: 'POST',
      body: JSON.stringify(item)
    });
  }

  // ── Single item (DELETE) ──────────────────────────────────────────────────────
  // DELETE /api/{field}/{id} — removes one item without touching the rest.
  static async deleteItem(field, id) {
    return ApiService.request(`/api/${field}/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  // ── Review (special POST) ────────────────────────────────────────────────────
  // payload: { wordId, box, nextReview, lastReviewedAt }
  // response: { totalWordsReviewed, wordsReviewedToday, wordsReviewedThisWeek,
  //             streakCount, lastReviewDate }
  static async submitReview(payload) {
    return ApiService.request('/api/review', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // ── Loaders ───────────────────────────────────────────────────────────────────
  static async loadWords()   { return (await ApiService.request('/api/words'))   || []; }
  static async loadTexts()   { return (await ApiService.request('/api/texts'))   || []; }
  static async loadPending() { return (await ApiService.request('/api/pending')) || []; }
  static async loadStats()   { return (await ApiService.request('/api/stats'))   || {}; }
  static async loadMe()      { return ApiService.request('/api/me'); }

  // ── Auth ──────────────────────────────────────────────────────────────────────
  static async logout() {
    return ApiService.request('/api/auth/logout', { method: 'POST' });
  }
}
