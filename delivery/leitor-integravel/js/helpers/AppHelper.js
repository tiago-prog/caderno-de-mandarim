class AppHelper {
  static fmtDate(ts) {
    const d = new Date(typeof ts === 'number' ? ts : ts);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  static normalizeReadingState(t) {
    if (!t) return 'not-started';
    const rs = t.readingStatus;
    if (rs === 'completed' || rs === 'in-progress' || rs === 'not-started') return rs;

    const pos = t.lastPosition || 0;
    if (pos >= 0.98) return 'completed';
    if (pos > 0.01) return 'in-progress';
    return 'not-started';
  }

  static textCoverage(t, words) {
    const original = t.original || '';
    const isCJK = ch => {
      if (!ch) return false;
      const cp = ch.codePointAt(0);
      return (cp >= 0x4E00 && cp <= 0x9FFF) ||
        (cp >= 0x3400 && cp <= 0x4DBF) ||
        (cp >= 0x20000 && cp <= 0x2A6DF);
    };

    const textChars = new Set(Array.from(original).filter(isCJK));
    if (textChars.size === 0) return null;

    const knownChars = new Set();
    (words || []).forEach(w => {
      Array.from(w.hanzi || '').filter(isCJK).forEach(c => knownChars.add(c));
    });

    let covered = 0;
    textChars.forEach(c => { if (knownChars.has(c)) covered++; });
    return Math.round(covered / textChars.size * 100);
  }

  static sanitizeHanzi(raw) {
    if (!raw) return '';
    let s = raw.normalize('NFC');
    const punctMap = { ',': '，', '.': '。', '!': '！', '?': '？', ':': '：', ';': '；', '(': '（', ')': '）' };
    s = s.replace(/[,.!?:;()"']/g, c => punctMap[c] || c);
    s = s.replace(/[^\u4E00-\u9FFF\u3400-\u4DBF\u3000-\u303F\uFF00-\uFFEF\u2018-\u201F\n]/g, c => {
      const cp = c.codePointAt(0);
      if (cp >= 0x20000 && cp <= 0x2A6DF) return c;
      return '';
    });
    return s.replace(/\n{2,}/g, '\n').trim();
  }

  static countCJK(str) {
    return Array.from(str || '').filter(c => {
      const cp = c.codePointAt(0);
      return (cp >= 0x4E00 && cp <= 0x9FFF) ||
        (cp >= 0x3400 && cp <= 0x4DBF) ||
        (cp >= 0x20000 && cp <= 0x2A6DF);
    }).length;
  }

  static countPinyinSyllables(pinyinStr) {
    return (pinyinStr || '').trim().split(/\s+/)
      .filter(t => /[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/i.test(t)).length;
  }

  static $(sel) {
  return document.querySelector(sel);
}

  static $$(sel) {
  return Array.from(document.querySelectorAll(sel));
}

  static getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

  static now() {
  return Date.now();
}

  static uid() {
  return crypto.randomUUID();
}

  static escapeHtml(s) {
  return (s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

  static showToast(msg) {
  const t = AppHelper.$('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(AppHelper.showToast._h);
  AppHelper.showToast._h = setTimeout(() => t.classList.remove('show'), 2600);
}

  static askConfirm(title, msg, onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay active';
  overlay.innerHTML = `
      <div class="modal" style="max-width:380px;">
        <div style="margin-bottom:18px;">
          <strong style="display:block; font-size:15px; margin-bottom:6px;">${title}</strong>
          <p style="font-size:13.5px; color:var(--ink-soft); margin:0;">${msg}</p>
        </div>
        <div class="modal-actions">
          <button class="btn secondary" id="ac-cancel">Cancelar</button>
          <button class="btn seal" id="ac-ok">Excluir</button>
        </div>
      </div>`;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.remove();
  });
  overlay.querySelector('#ac-cancel').addEventListener('click', () => overlay.remove());
  overlay.querySelector('#ac-ok').addEventListener('click', () => {
    overlay.remove();
    onConfirm();
  });
}

  // ===== TTS =====
  static _ttsVoice = null;

  static getTTSVoice() {
  if (AppHelper._ttsVoice) return AppHelper._ttsVoice;
  const voices = speechSynthesis.getVoices();
  AppHelper._ttsVoice =
    voices.find(v => v.lang === 'zh-CN') ||
    voices.find(v => v.lang.startsWith('zh')) ||
    null;
  return AppHelper._ttsVoice;
}

  static speakHanzi(text, retry = false) {
  if (!text || !window.speechSynthesis) return;

  const voice = AppHelper.getTTSVoice();
  if (!voice) {
    if (!retry) {
      setTimeout(() => AppHelper.speakHanzi(text, true), 500);
      return;
    }
    AppHelper.showToast('Voz em chinês não disponível neste navegador.');
    return;
  }

  speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'zh-CN';
  utt.rate = 0.85;
  utt.voice = voice;
  speechSynthesis.speak(utt);
}

  // ===== Pinyin =====
  static generatePinyin(hanziText) {
  if (!window.pinyinPro || !window.pinyinPro.pinyin) return null;
  return window.pinyinPro.pinyin(hanziText, {
    toneType: 'symbol',
    separator: ' ',
    nonZh: 'removed'
  });
}

  // ===== CJK / text helpers =====
  static isCJK(ch) {
    if (!ch) return false;
    const cp = ch.codePointAt(0);
    return (cp >= 0x4E00 && cp <= 0x9FFF) ||
           (cp >= 0x3400 && cp <= 0x4DBF) ||
           (cp >= 0x20000 && cp <= 0x2A6DF);
  }

  static escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  static splitSentences(text, lang) {
    if (!text) return [];
    let s = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    s = s.replace(/\n{2,}/g, '\n').replace(/\n/g, '。');
    const parts = [];
    let cur = '';
    const enders = lang === 'zh'
      ? ['。', '！', '？', '；', '…', '\u201D']
      : ['.', '!', '?'];
    for (const ch of s) {
      cur += ch;
      if (enders.includes(ch) || cur.length > 200) {
        const trimmed = cur.trim();
        if (trimmed) parts.push(trimmed);
        cur = '';
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts;
  }

  static splitPinyinTokens(pinyinStr) {
    return (pinyinStr || '').trim().split(/\s+/).filter(Boolean);
  }

  // ===== SRS engine =====
  static DAILY_LIMIT = 20;

  static daysToBox(days) {
    if (days <= 1)  return 1;
    if (days <= 2)  return 2;
    if (days <= 5)  return 3;
    if (days <= 13) return 4;
    return 5;
  }

  static daysToTimestamp(days) {
    return AppHelper.now() + days * 24 * 60 * 60 * 1000;
  }

  static currentIntervalDays(w) {
    const prev = w.lastReviewedAt;
    const next = w.nextReview;
    if (!prev || !next || next <= prev) return 1;
    return Math.max(1, Math.round((next - prev) / (24 * 60 * 60 * 1000)));
  }

  static computeNextIntervals(w) {
    const cur = AppHelper.currentIntervalDays(w);
    return {
      forgot: 1,
      hard:   Math.max(1, Math.floor(cur / 2)),
      easy:   Math.max(3, Math.min(180, cur * 2))
    };
  }

  static fmtDays(days) {
    return `${days}d`;
  }

  static createSession(mode, updateSRS, queue) {
    return {
      mode,
      updateSRS,
      queue: [...queue],
      index: 0,
      originalCount: queue.length,
      repeatedIds: new Set()
    };
  }

  // ===== Auth =====
  static async authGuard() {
    try {
      const res = await fetch('/api/me', { credentials: 'include' });
      if (!res.ok) {
        window.location.href = '/login.html';
        return null;
      }
      return await res.json(); // { id, email, display_name, avatar_url }
    } catch (e) {
      console.error('[auth] falha na verificação:', e);
      window.location.href = '/login.html';
      return null;
    }
  }
}

// Pré-carrega vozes
if (window.speechSynthesis) {
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => {
    AppHelper._ttsVoice = null;
  };
}