export type ReviewRating = "forgot" | "hard" | "easy";
export type SrsWord = { lastReviewedAt: Date | null; nextReviewAt: Date };

export function currentIntervalDays(word: SrsWord) {
  if (!word.lastReviewedAt || word.nextReviewAt <= word.lastReviewedAt) return 1;
  return Math.max(1, Math.round((word.nextReviewAt.getTime() - word.lastReviewedAt.getTime()) / 86400000));
}

export function daysToBox(days: number) {
  if (days <= 1) return 1;
  if (days <= 2) return 2;
  if (days <= 5) return 3;
  if (days <= 13) return 4;
  return 5;
}

export function nextSchedule(word: SrsWord, rating: ReviewRating, now = new Date()) {
  const current = currentIntervalDays(word);
  const days = rating === "forgot" ? 1 : rating === "hard" ? Math.max(1, Math.floor(current / 2)) : Math.max(3, Math.min(180, current * 2));
  return { days, box: daysToBox(days), nextReviewAt: new Date(now.getTime() + days * 86400000) };
}
