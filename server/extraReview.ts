import { nextSchedule, ReviewRating, SrsWord } from "./learningEngine";

export type ExtraReviewWord = SrsWord & { id: string; box: number; reinforcementScore?: number };

export function selectExtraReviewQueue<T extends ExtraReviewWord>(words: T[], limit = 10, random: () => number = Math.random) {
  if (words.length <= limit) return shuffle(words, random);
  const priority = [...words].sort((a, b) => {
    const scoreDifference = (b.reinforcementScore ?? 0) - (a.reinforcementScore ?? 0);
    if (scoreDifference !== 0) return scoreDifference;
    const boxDifference = a.box - b.box;
    if (boxDifference !== 0) return boxDifference;
    return a.nextReviewAt.getTime() - b.nextReviewAt.getTime();
  });
  const priorityLimit = Math.min(Math.ceil(limit * 0.7), priority.length);
  const selected = priority.slice(0, priorityLimit);
  const selectedIds = new Set(selected.map(word => word.id));
  const remaining = words.filter(word => !selectedIds.has(word.id));
  return [...selected, ...shuffle(remaining, random)].slice(0, limit);
}

export function extraReviewSchedule(word: ExtraReviewWord, rating: ReviewRating, reviewedToday: boolean, now = new Date()) {
  if (reviewedToday && rating !== "forgot") return { box: word.box, nextReviewAt: word.nextReviewAt, advancesSchedule: false };
  const schedule = nextSchedule(word, rating, now);
  return { ...schedule, advancesSchedule: true };
}

function shuffle<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}
