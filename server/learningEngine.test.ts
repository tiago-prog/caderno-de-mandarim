import { describe, expect, it } from "vitest";
import { currentIntervalDays, daysToBox, nextSchedule } from "./learningEngine";

describe("motor SRS legado", () => {
  it("usa um dia como intervalo inicial quando ainda não há revisão", () => {
    expect(currentIntervalDays({ lastReviewedAt: null, nextReviewAt: new Date("2026-08-22T00:00:00Z") })).toBe(1);
  });

  it("converte os intervalos para as cinco caixas legadas", () => {
    expect([1, 2, 5, 13, 14].map(daysToBox)).toEqual([1, 2, 3, 4, 5]);
  });

  it("mantém as regras esquecida, difícil e fácil do aplicativo original", () => {
    const word = { lastReviewedAt: new Date("2026-08-01T00:00:00Z"), nextReviewAt: new Date("2026-08-11T00:00:00Z") };
    const now = new Date("2026-08-21T00:00:00Z");
    expect(nextSchedule(word, "forgot", now)).toMatchObject({ days: 1, box: 1, nextReviewAt: new Date("2026-08-22T00:00:00Z") });
    expect(nextSchedule(word, "hard", now)).toMatchObject({ days: 5, box: 3, nextReviewAt: new Date("2026-08-26T00:00:00Z") });
    expect(nextSchedule(word, "easy", now)).toMatchObject({ days: 20, box: 5, nextReviewAt: new Date("2026-09-10T00:00:00Z") });
  });

  it("limita o crescimento da caixa fácil a 180 dias", () => {
    const word = { lastReviewedAt: new Date("2025-01-01T00:00:00Z"), nextReviewAt: new Date("2025-07-20T00:00:00Z") };
    expect(nextSchedule(word, "easy", new Date("2026-08-21T00:00:00Z"))).toMatchObject({ days: 180, box: 5 });
  });
});
