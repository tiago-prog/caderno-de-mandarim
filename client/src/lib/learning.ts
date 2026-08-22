export type Taggable = { tags: string[] };

export type LearningWord = {
  id: string; hanzi: string; pinyin: string; meaning: string; notes: string; tags: string[]; box: number;
  nextReviewAt: Date; lastReviewedAt: Date | null; createdAt: Date; updatedAt: Date;
};

export type LearningText = {
  id: string; title: string; original: string; pinyin: string; translation: string; translationSegments: string[]; tags: string[];
  readingStatus: "not-started" | "in-progress" | "completed"; lastPosition: number;
  startedAt: Date | null; lastOpenedAt: Date | null; completedAt: Date | null; createdAt: Date; updatedAt: Date;
};

export type PendingCapture = { id: string; userId: number; hanzi: string; pinyin: string; example: string; textId: string | null; textTitle: string; createdAt: Date };

export type LearningPreferences = { pinyinVisible: boolean; pinyinMode: "always" | "adaptive" | "on-demand"; inlineTranslationVisible: boolean; hanziSize: number; pinyinSize: number };
export type LearningStats = { due: number; totalWords: number; totalTexts: number; distribution: number[]; totalReviews: number; reviewsToday: number; reviewsThisWeek: number; streakCount: number };
export type DashboardReadModel = { recent: LearningWord[]; currentText: LearningText | null; stats: LearningStats };
export type WordsReadModel = { words: LearningWord[]; pending: PendingCapture[] };
export type TextsReadModel = { texts: LearningText[] };
export type ReaderReadModel = { text: LearningText | null; words: LearningWord[]; pending: PendingCapture[]; preferences: LearningPreferences };
export type ReviewReadModel = { words: LearningWord[]; stats: Pick<LearningStats, "due" | "streakCount" | "totalReviews"> };

export const isCjk = (value: string) => /[\u3400-\u9fff]/.test(value);
export const parseTags = (value: string) => value.split(",").map(tag => tag.trim()).filter(Boolean);
export const formatDate = (value: Date | null | undefined) => value ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(value)) : "—";
export const boxLabel = (box: number) => box >= 4 ? "Consolidada" : box >= 2 ? "Aprendendo" : "Nova";
export const wordStatus = (box: number) => box >= 4 ? "mastered" : box >= 2 ? "learning" : "unknown";
export const sentenceSplit = (text: string) => text.match(/[^。！？!?\n]+[。！？!?]?/g)?.map(item => item.trim()).filter(Boolean) ?? [];
export const textPreview = (value: string, length = 105) => value.length > length ? `${value.slice(0, length)}…` : value;
