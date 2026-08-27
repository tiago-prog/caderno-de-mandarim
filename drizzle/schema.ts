import { index, int, mediumtext, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 255 }).notNull().unique(),
  googleSubject: varchar("googleSubject", { length: 255 }).unique(),
  name: text("name"),
  profileHandle: varchar("profileHandle", { length: 32 }).unique(),
  profileVisibility: mysqlEnum("profileVisibility", ["private", "searchable", "friends"]).default("private").notNull(),
  profileStatsVisible: int("profileStatsVisible").default(0).notNull(),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  firstRunDone: int("firstRunDone").default(0).notNull(),
  lastReviewDate: varchar("lastReviewDate", { length: 10 }).default("").notNull(),
  streakCount: int("streakCount").default(0).notNull(),
  totalReviews: int("totalReviews").default(0).notNull(),
  reviewsToday: int("reviewsToday").default(0).notNull(),
  reviewsThisWeek: int("reviewsThisWeek").default(0).notNull(),
  pinyinVisible: int("pinyinVisible").default(1).notNull(),
  pinyinMode: varchar("pinyinMode", { length: 16 }).default("always").notNull(),
  inlineTranslationVisible: int("inlineTranslationVisible").default(1).notNull(),
  hanziSize: int("hanziSize").default(30).notNull(),
  pinyinSize: int("pinyinSize").default(13).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const userBadges = mysqlTable("userBadges", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  badgeKey: varchar("badgeKey", { length: 32 }).notNull(),
  threshold: int("threshold").notNull(),
  achievedAt: timestamp("achievedAt").defaultNow().notNull(),
}, table => [uniqueIndex("user_badges_user_key_uq").on(table.userId, table.badgeKey), index("user_badges_user_idx").on(table.userId)]);

export const socialConnections = mysqlTable("socialConnections", {
  id: varchar("id", { length: 64 }).primaryKey(),
  requesterId: int("requesterId").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientId: int("recipientId").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: mysqlEnum("status", ["pending", "accepted", "blocked"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [uniqueIndex("social_connections_pair_uq").on(table.requesterId, table.recipientId), index("social_connections_recipient_idx").on(table.recipientId, table.status), index("social_connections_requester_idx").on(table.requesterId, table.status)]);

export const textShares = mysqlTable("textShares", {
  id: varchar("id", { length: 64 }).primaryKey(),
  textId: varchar("textId", { length: 64 }).notNull().references(() => texts.id, { onDelete: "cascade" }),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientId: int("recipientId").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: mysqlEnum("status", ["pending", "accepted", "revoked"]).default("pending").notNull(),
  allowCopy: int("allowCopy").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  acceptedAt: timestamp("acceptedAt"),
}, table => [uniqueIndex("text_shares_pair_uq").on(table.textId, table.recipientId), index("text_shares_recipient_idx").on(table.recipientId, table.status), index("text_shares_owner_idx").on(table.ownerId, table.status)]);

export const words = mysqlTable("words", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  hanzi: varchar("hanzi", { length: 256 }).notNull(),
  pinyin: varchar("pinyin", { length: 512 }).default("").notNull(),
  meaning: text("meaning").notNull(),
  notes: text("notes").default("").notNull(),
  tags: text("tags").notNull(),
  dictionaryEntryId: varchar("dictionaryEntryId", { length: 64 }),
  dictionaryHskVersion: varchar("dictionaryHskVersion", { length: 16 }),
  dictionaryHskLevel: int("dictionaryHskLevel"),
  dictionarySenseId: varchar("dictionarySenseId", { length: 128 }),
  dictionaryPinyin: varchar("dictionaryPinyin", { length: 512 }),
  dictionaryConfidence: varchar("dictionaryConfidence", { length: 16 }),
  sourceTextId: varchar("sourceTextId", { length: 64 }),
  sourceTextTitle: varchar("sourceTextTitle", { length: 256 }).default("").notNull(),
  sourceSentence: text("sourceSentence").default("").notNull(),
  box: int("box").default(1).notNull(),
  nextReviewAt: timestamp("nextReviewAt").defaultNow().notNull(),
  lastReviewedAt: timestamp("lastReviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("words_user_due_idx").on(table.userId, table.nextReviewAt), uniqueIndex("words_user_hanzi_idx").on(table.userId, table.hanzi)]);

/**
 * Referência compartilhada e imutável do Mini Pleco.
 * A entrada original HSK 2.0 fica em sourceEntry; a tradução pt-BR fica isolada em ptBrLayer.
 */
export const hskDictionaryEntries = mysqlTable("hskDictionaryEntries", {
  id: varchar("id", { length: 64 }).primaryKey(),
  simplified: varchar("simplified", { length: 64 }).notNull(),
  traditional: varchar("traditional", { length: 64 }).notNull(),
  pinyin: varchar("pinyin", { length: 256 }).notNull(),
  pinyinNumbered: varchar("pinyinNumbered", { length: 256 }).notNull(),
  meaningsEn: mediumtext("meaningsEn").notNull(),
  hskVersion: varchar("hskVersion", { length: 16 }).notNull(),
  hskFirstLevel: int("hskFirstLevel").notNull(),
  sourceEntry: mediumtext("sourceEntry").notNull(),
  ptBrLayer: mediumtext("ptBrLayer").notNull(),
  importedAt: timestamp("importedAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("hsk_dictionary_simplified_uq").on(table.simplified, table.hskVersion),
  index("hsk_dictionary_traditional_idx").on(table.traditional, table.hskVersion),
  index("hsk_dictionary_level_idx").on(table.hskVersion, table.hskFirstLevel),
]);

/**
 * Formas, leituras e sentidos alternativos para uma superfície HSK 2.0.
 * A entrada original continua imutável em hskDictionaryEntries.
 */
export const hskLexicalCandidates = mysqlTable("hskLexicalCandidates", {
  id: varchar("id", { length: 128 }).primaryKey(),
  hskEntryId: varchar("hskEntryId", { length: 64 }).notNull(),
  surface: varchar("surface", { length: 64 }).notNull(),
  traditional: varchar("traditional", { length: 64 }).notNull(),
  pinyin: varchar("pinyin", { length: 256 }).notNull(),
  pinyinNumbered: varchar("pinyinNumbered", { length: 256 }).notNull(),
  meaningsEn: mediumtext("meaningsEn").notNull(),
  meaningsPtBr: mediumtext("meaningsPtBr").notNull(),
  partOfSpeechPtBr: text("partOfSpeechPtBr").notNull(),
  labels: text("labels").notNull(),
  sourceName: varchar("sourceName", { length: 64 }).notNull(),
  frequencyRank: int("frequencyRank"),
  hskFirstLevel: int("hskFirstLevel").notNull(),
  preferred: int("preferred").default(0).notNull(),
  importedAt: timestamp("importedAt").defaultNow().notNull(),
}, table => [
  index("hsk_lexical_surface_idx").on(table.surface),
  index("hsk_lexical_hsk_entry_idx").on(table.hskEntryId),
]);

/** Cache privado por usuário para evitar repetir fallback de baixa confiança. */
export const lexicalSentenceCaches = mysqlTable("lexicalSentenceCaches", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  hskVersion: varchar("hskVersion", { length: 16 }).notNull(),
  resolverVersion: varchar("resolverVersion", { length: 32 }).notNull(),
  sentenceHash: varchar("sentenceHash", { length: 64 }).notNull(),
  tokensJson: mediumtext("tokensJson").notNull(),
  usedAiFallback: int("usedAiFallback").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("lexical_cache_user_sentence_uq").on(table.userId, table.hskVersion, table.resolverVersion, table.sentenceHash),
]);

/**
 * Camada editorial própria de tradução. Não altera HSK 2.0 nem CC-CEDICT;
 * cada glossário permanece rastreável ao sentido lexical que o motivou.
 */
export const lexicalEditorialTranslations = mysqlTable("lexicalEditorialTranslations", {
  id: varchar("id", { length: 64 }).primaryKey(),
  candidateId: varchar("candidateId", { length: 128 }).notNull(),
  language: varchar("language", { length: 16 }).default("pt-BR").notNull(),
  meanings: mediumtext("meanings").notNull(),
  status: mysqlEnum("status", ["draft", "reviewed"]).default("draft").notNull(),
  sourceName: varchar("sourceName", { length: 64 }).notNull(),
  sourceDefinitionHash: varchar("sourceDefinitionHash", { length: 64 }).notNull(),
  model: varchar("model", { length: 64 }),
  confidence: varchar("confidence", { length: 16 }).notNull(),
  notes: text("notes").default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("lexical_editorial_candidate_language_uq").on(table.candidateId, table.language),
  index("lexical_editorial_status_idx").on(table.status, table.language),
]);

/** Histórico imutável das alterações manuais na camada editorial PT-BR. */
export const lexicalEditorialRevisionLogs = mysqlTable("lexicalEditorialRevisionLogs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  candidateId: varchar("candidateId", { length: 128 }).notNull(),
  language: varchar("language", { length: 16 }).default("pt-BR").notNull(),
  action: mysqlEnum("action", ["created", "updated"]).notNull(),
  previousMeanings: mediumtext("previousMeanings").default("").notNull(),
  nextMeanings: mediumtext("nextMeanings").notNull(),
  previousStatus: varchar("previousStatus", { length: 16 }).default("").notNull(),
  nextStatus: varchar("nextStatus", { length: 16 }).notNull(),
  previousConfidence: varchar("previousConfidence", { length: 16 }).default("").notNull(),
  nextConfidence: varchar("nextConfidence", { length: 16 }).notNull(),
  previousSourceName: varchar("previousSourceName", { length: 96 }).default("").notNull(),
  nextSourceName: varchar("nextSourceName", { length: 96 }).notNull(),
  previousNotes: text("previousNotes").default("").notNull(),
  nextNotes: text("nextNotes").default("").notNull(),
  changedByUserId: int("changedByUserId").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("lexical_editorial_revision_candidate_idx").on(table.candidateId, table.language, table.createdAt),
  index("lexical_editorial_revision_user_idx").on(table.changedByUserId, table.createdAt),
]);

/**
 * Entrada complementar aprovada após revisão editorial. Ela nunca altera nem
 * recebe um nível da fonte HSK 2.0; serve exclusivamente para cobrir lacunas
 * de formas, partículas, sufixos e nomes encontrados nas leituras.
 */
export const lexicalSupplementEntries = mysqlTable("lexicalSupplementEntries", {
  id: varchar("id", { length: 64 }).primaryKey(),
  simplified: varchar("simplified", { length: 64 }).notNull(),
  traditional: varchar("traditional", { length: 64 }).notNull(),
  pinyin: varchar("pinyin", { length: 256 }).notNull(),
  pinyinNumbered: varchar("pinyinNumbered", { length: 256 }).notNull(),
  meaningsEn: mediumtext("meaningsEn").notNull(),
  meaningsPtBr: mediumtext("meaningsPtBr").notNull(),
  partOfSpeechPtBr: text("partOfSpeechPtBr").notNull(),
  labels: text("labels").notNull(),
  category: mysqlEnum("category", ["suffix", "particle", "proper-noun", "compound", "measure-word", "other"]).notNull(),
  sourceName: varchar("sourceName", { length: 96 }).notNull(),
  sourceReference: text("sourceReference").default("").notNull(),
  createdByUserId: int("createdByUserId").notNull().references(() => users.id, { onDelete: "restrict" }),
  approvedAt: timestamp("approvedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("lexical_supplement_simplified_uq").on(table.simplified),
  index("lexical_supplement_category_idx").on(table.category),
]);

/** Fila agregada e sem frase armazenada para lacunas observadas nas leituras. */
export const lexicalCoverageQueue = mysqlTable("lexicalCoverageQueue", {
  id: varchar("id", { length: 64 }).primaryKey(),
  surface: varchar("surface", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["detected", "approved", "dismissed"]).default("detected").notNull(),
  category: mysqlEnum("category", ["suffix", "particle", "proper-noun", "compound", "measure-word", "other"]).default("other").notNull(),
  contextHint: varchar("contextHint", { length: 128 }).default("").notNull(),
  occurrenceCount: int("occurrenceCount").default(0).notNull(),
  observationCount: int("observationCount").default(0).notNull(),
  approvedSupplementId: varchar("approvedSupplementId", { length: 64 }),
  firstSeenAt: timestamp("firstSeenAt").defaultNow().notNull(),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("lexical_coverage_surface_uq").on(table.surface),
  index("lexical_coverage_status_priority_idx").on(table.status, table.occurrenceCount),
]);

/** Deduplicação da detecção por usuário, texto e hash de sentença, sem texto bruto. */
export const lexicalCoverageObservations = mysqlTable("lexicalCoverageObservations", {
  id: varchar("id", { length: 64 }).primaryKey(),
  queueId: varchar("queueId", { length: 64 }).notNull().references(() => lexicalCoverageQueue.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  textId: varchar("textId", { length: 64 }).notNull().references(() => texts.id, { onDelete: "cascade" }),
  sentenceHash: varchar("sentenceHash", { length: 64 }).notNull(),
  occurrences: int("occurrences").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("lexical_coverage_observation_uq").on(table.queueId, table.userId, table.textId, table.sentenceHash),
  index("lexical_coverage_observation_queue_idx").on(table.queueId),
]);

export const texts = mysqlTable("texts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 256 }).notNull(),
  original: text("original").notNull(),
  pinyin: text("pinyin").default("").notNull(),
  translation: text("translation").default("").notNull(),
  translationSegments: mediumtext("translationSegments").notNull(),
  tags: text("tags").notNull(),
  readingStatus: varchar("readingStatus", { length: 16 }).default("not-started").notNull(),
  lastPosition: int("lastPosition").default(0).notNull(),
  startedAt: timestamp("startedAt"),
  lastOpenedAt: timestamp("lastOpenedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("texts_user_updated_idx").on(table.userId, table.updatedAt)]);

export const pendingCaptures = mysqlTable("pendingCaptures", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  hanzi: varchar("hanzi", { length: 256 }).notNull(),
  pinyin: varchar("pinyin", { length: 512 }).default("").notNull(),
  example: text("example").default("").notNull(),
  textId: varchar("textId", { length: 64 }),
  textTitle: varchar("textTitle", { length: 256 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("pending_user_created_idx").on(table.userId, table.createdAt), uniqueIndex("pending_user_hanzi_idx").on(table.userId, table.hanzi)]);

export const reviews = mysqlTable("reviews", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  wordId: varchar("wordId", { length: 64 }).notNull().references(() => words.id, { onDelete: "cascade" }),
  rating: varchar("rating", { length: 16 }).notNull(),
  sessionMode: varchar("sessionMode", { length: 32 }).default("scheduled").notNull(),
  previousBox: int("previousBox").notNull(),
  nextBox: int("nextBox").notNull(),
  reviewedAt: timestamp("reviewedAt").defaultNow().notNull(),
}, table => [index("reviews_user_date_idx").on(table.userId, table.reviewedAt)]);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Word = typeof words.$inferSelect;
export type TextRecord = typeof texts.$inferSelect;
export type PendingCapture = typeof pendingCaptures.$inferSelect;
export type UserBadge = typeof userBadges.$inferSelect;
export type SocialConnection = typeof socialConnections.$inferSelect;
export type TextShare = typeof textShares.$inferSelect;
export type HskDictionaryEntry = typeof hskDictionaryEntries.$inferSelect;
export type HskLexicalCandidate = typeof hskLexicalCandidates.$inferSelect;
export type LexicalEditorialTranslation = typeof lexicalEditorialTranslations.$inferSelect;
