import { describe, expect, it } from "vitest";
import { extraReviewSchedule, selectExtraReviewQueue } from "./extraReview";

const now = new Date("2026-08-22T12:00:00.000Z");
const word = (id: string, box: number, offsetDays: number) => ({ id, box, lastReviewedAt: new Date("2026-08-20T12:00:00.000Z"), nextReviewAt: new Date(now.getTime() + offsetDays * 86400000) });

describe("prática agendada adicional", () => {
  it("permite repetir todo o caderno pequeno e prioriza caixas iniciais no caderno maior", () => {
    const small = [word("a", 1, 1), word("b", 4, 4)];
    expect(selectExtraReviewQueue(small, 10, () => 0.5).map(item => item.id).sort()).toEqual(["a", "b"]);
    const large = Array.from({ length: 14 }, (_, index) => word(String(index), index < 7 ? 1 : 4, index + 1));
    const queue = selectExtraReviewQueue(large, 10, () => 0.5);
    expect(queue).toHaveLength(10);
    expect(queue.slice(0, 7).every(item => item.box <= 3)).toBe(true);
    expect(selectExtraReviewQueue([{ ...word("hard", 4, 9), reinforcementScore: 2 }, word("new", 1, 1)], 1, () => 0.5)[0].id).toBe("hard");
  });

  it("altera caixas e próximas revisões em cada resposta adicional, incluindo repetição no mesmo dia", () => {
    const current = word("a", 1, 1);
    expect(extraReviewSchedule(current, "easy", now)).toMatchObject({ box: 4, advancesSchedule: true, nextReviewAt: new Date("2026-08-28T12:00:00.000Z") });
    expect(extraReviewSchedule(current, "hard", now)).toMatchObject({ box: 1, advancesSchedule: true, nextReviewAt: new Date("2026-08-23T12:00:00.000Z") });
    expect(extraReviewSchedule(current, "forgot", now)).toMatchObject({ box: 1, advancesSchedule: true, nextReviewAt: new Date("2026-08-23T12:00:00.000Z") });
    expect(extraReviewSchedule(word("capped", 5, 180), "easy", now)).toMatchObject({ days: 180, box: 5, advancesSchedule: true, nextReviewAt: new Date("2027-02-18T12:00:00.000Z") });
  });
});
