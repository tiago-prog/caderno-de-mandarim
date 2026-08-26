import { describe, expect, it } from "vitest";
import { STREAK_BADGES, badgeState, nextBadge } from "./socialBadges";

describe("social streak badges", () => {
  it("keeps the badge ladder ordered by real study milestones", () => {
    expect(STREAK_BADGES.map(badge => badge.threshold)).toEqual([1, 3, 7, 14, 30]);
    expect(STREAK_BADGES.map(badge => badge.label)).toEqual(["初学", "渐进", "持续", "坚持", "温故"]);
  });

  it("marks achieved badges cumulatively and keeps the next milestone visible", () => {
    const achieved = new Set(["beginner", "progress"]);
    expect(badgeState("beginner", achieved, 4)).toBe("achieved");
    expect(badgeState("progress", achieved, 4)).toBe("achieved");
    expect(badgeState("consistent", achieved, 4)).toBe("locked");
    expect(nextBadge(4, achieved)?.key).toBe("consistent");
  });

  it("does not replace historical badges after a streak is broken", () => {
    const achieved = new Set(["beginner", "progress", "consistent"]);
    expect(badgeState("consistent", achieved, 1)).toBe("achieved");
    expect(nextBadge(1, achieved)?.key).toBe("persistent");
  });

  it("returns no next milestone after the complete ladder is earned", () => {
    const achieved = new Set(STREAK_BADGES.map(badge => badge.key));
    expect(nextBadge(30, achieved)).toBeNull();
  });
});
