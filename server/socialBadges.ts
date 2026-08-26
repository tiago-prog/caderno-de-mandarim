import { eq, gte } from "drizzle-orm";
import { userBadges } from "../drizzle/schema";
import { getDb } from "./db";

export const STREAK_BADGES = [
  { key: "beginner", label: "初学", meaning: "Primeiros passos", threshold: 1, color: "jade" },
  { key: "progress", label: "渐进", meaning: "Avanço constante", threshold: 3, color: "ochre" },
  { key: "consistent", label: "持续", meaning: "Constância", threshold: 7, color: "coral" },
  { key: "persistent", label: "坚持", meaning: "Persistência", threshold: 14, color: "vermilion" },
  { key: "reviewer", label: "温故", meaning: "Prática contínua", threshold: 30, color: "ink" },
] as const;

export async function syncStreakBadges(userId: number, streakCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  if (streakCount < 1) return;

  const earned = STREAK_BADGES.filter(badge => badge.threshold <= streakCount);
  if (!earned.length) return;
  const existing = await db.select({ badgeKey: userBadges.badgeKey }).from(userBadges).where(eq(userBadges.userId, userId));
  const existingKeys = new Set(existing.map(item => item.badgeKey));
  const missing = earned.filter(badge => !existingKeys.has(badge.key));
  if (!missing.length) return;

  for (const badge of missing) {
    try {
      await db.insert(userBadges).values({
        id: `${userId}-${badge.key}`,
        userId,
        badgeKey: badge.key,
        threshold: badge.threshold,
      });
    } catch (error) {
      if (!isDuplicateEntry(error)) throw error;
    }
  }
}

export function isDuplicateEntry(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ER_DUP_ENTRY";
}

export function badgeState(badgeKey: string, achievedKeys: Set<string>, streakCount: number) {
  const badge = STREAK_BADGES.find(item => item.key === badgeKey);
  if (!badge) return "locked" as const;
  if (achievedKeys.has(badge.key)) return "achieved" as const;
  if (badge.threshold > streakCount) return "locked" as const;
  return "available" as const;
}

export function nextBadge(streakCount: number, achievedKeys: Set<string>) {
  return STREAK_BADGES.find(badge => !achievedKeys.has(badge.key) && badge.threshold > streakCount) ?? null;
}
