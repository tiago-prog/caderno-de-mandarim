class AppState {
  constructor() {
    this._words = [];
    this._texts = [];
    this._pending = [];
    this._pendingPanelVisible = false;
    this._view = 'dashboard';
    this._streakCount = 0;
    this._wordPage = 1;
    this._reviewSession = null;
    this._lastReviewDate = null;
    this._user = null;

    // Stats — persisted across page reloads
    const savedStats = JSON.parse(localStorage.getItem('leitor-stats') || '{}');
    this._stats = Object.assign({
      totalWordsReviewed: 0,
      wordsReviewedToday: 0,
      wordsReviewedThisWeek: 0
    }, savedStats);
  }

  get words()          { return this._words; }
  get texts()          { return this._texts; }
  get pending()        { return this._pending; }
  get pendingPanelVisible() { return this._pendingPanelVisible; }
  get view()           { return this._view; }
  get streakCount()    { return this._streakCount; }
  get stats()          { return this._stats; }
  get wordPage()       { return this._wordPage; }
  get reviewSession()  { return this._reviewSession; }
  get lastReviewDate() { return this._lastReviewDate; }
  get user()           { return this._user; }

  setView(view)                    { this._view = view; }
  setWordPage(page)                { this._wordPage = page; }
  setPendingPanelVisible(value)    { this._pendingPanelVisible = value; }
  setReviewSession(session)        { this._reviewSession = session; }
  setLastReviewDate(date)          { this._lastReviewDate = date; }
  setStreakCount(n)                { this._streakCount = n; }
  setUser(user)                    { this._user = user; }
  setWords(words)                  { this._words = words; }
  setTexts(texts)                  { this._texts = texts; }
  setPending(pending)              { this._pending = pending; }

  // ── Backend loader ────────────────────────────────────────────────────────────
  async loadFromBackend() {
    const [words, texts, pending, statsData] = await Promise.all([
      ApiService.loadWords(),
      ApiService.loadTexts(),
      ApiService.loadPending(),
      ApiService.loadStats()
    ]);

    this._words   = words;
    this._texts   = texts;
    this._pending = pending;

    this._stats = {
      totalWordsReviewed:    statsData.totalWordsReviewed    || 0,
      wordsReviewedToday:    statsData.wordsReviewedToday    || 0,
      wordsReviewedThisWeek: statsData.wordsReviewedThisWeek || 0
    };

    this._streakCount    = statsData.streakCount    || 0;
    this._lastReviewDate = statsData.lastReviewDate || '';
  }

  loadMockData() {
    const agora = AppHelper.now();

    this._words = [
      {
        id: '1',
        hanzi: '学习',
        pinyin: 'xuéxí',
        meaning: 'estudar',
        tags: ['verbos', 'hsk1'],
        box: 1,
        nextReview: agora - 1000,
        createdAt: agora - 300000
      },
      {
        id: '2',
        hanzi: '明天',
        pinyin: 'míngtiān',
        meaning: 'amanhã',
        tags: ['hsk1'],
        box: 3,
        nextReview: agora + 86400000,
        createdAt: agora - 200000
      },
      {
        id: '3',
        hanzi: '老师',
        pinyin: 'lǎoshī',
        meaning: 'professor(a)',
        tags: ['hsk1'],
        box: 5,
        nextReview: agora + 86400000,
        createdAt: agora - 100000
      },
      {
        id: '4',
        hanzi: '吃饭',
        pinyin: 'chīfàn',
        meaning: 'comer',
        tags: ['verbos'],
        box: 2,
        nextReview: agora - 5000,
        createdAt: agora - 50000
      }
    ];

    this._texts = [
      {
        id: AppHelper.uid(),
        title: 'Diálogo do dia 1',
        original: '你好！我叫安娜。你是学生吗？是的，我是学生。我正在学习中文。',
        pinyin: 'nǐ hǎo wǒ jiào ān nà nǐ shì xué shēng ma shì de wǒ shì xué shēng wǒ zhèng zài xué xí zhōng wén',
        translation: 'Olá! Meu nome é Anna. Você é estudante? Sim, sou estudante. Estou estudando chinês.',
        tags: ['diálogo', 'hsk1'],
        createdAt: agora - 5 * 86400000,
        readingStatus: 'in-progress',
        startedAt: agora - 3 * 86400000,
        lastOpenedAt: agora - 1 * 86400000,
        lastPosition: 0.45
      },
      {
        id: AppHelper.uid(),
        title: 'Receita simples',
        original: '先洗米，然后加水煮。等水开了，再煮二十分钟。',
        translation: 'Primeiro lave o arroz, depois adicione água e cozinhe. Quando a água ferver, cozinhe mais vinte minutos.',
        tags: ['receita'],
        createdAt: agora - 10 * 86400000,
        readingStatus: 'completed',
        completedAt: agora - 2 * 86400000
      },
      {
        id: AppHelper.uid(),
        title: 'Notícia curta',
        original: '今天天气很好。我们去公园散步吧。',
        translation: 'O tempo está bom hoje. Vamos passear no parque.',
        tags: ['hsk1'],
        createdAt: agora - 1 * 86400000
        // sem readingStatus → "Ainda não iniciado"
      }
    ];

    // ===== NOVO: Pending =====
    this._pending = [
      {
        id: '90',
        hanzi: '银行',
        pinyin: 'yínháng',
        example: '我要去银行。',
        textTitle: 'Diálogo do dia 1'
      }
    ];

    this._pendingPanelVisible = true;

    this._streakCount = 3;
    this._stats = {
      totalWordsReviewed: 47,
      wordsReviewedToday: 5,
      wordsReviewedThisWeek: 22
    };
  }
}