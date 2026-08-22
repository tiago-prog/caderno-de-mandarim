import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { reviewResponseCue } from "./reviewFeedback";

describe("feedback de resposta da revisão", () => {
  it("mantém uma pista discreta apenas quando a palavra será repetida", () => {
    expect(reviewResponseCue("forgot", false)).toBe("A palavra volta uma vez nesta sessão.");
    expect(reviewResponseCue("forgot", true)).toBe("A palavra volta uma vez ao fim da sessão.");
    expect(reviewResponseCue("hard", true)).toBeNull();
    expect(reviewResponseCue("easy", false)).toBeNull();
  });

  it("não usa toast de sucesso em respostas normais e preserva a notificação de erro", () => {
    const review = readFileSync(resolve(process.cwd(), "client/src/pages/Review.tsx"), "utf8");
    expect(review).not.toContain("toast.success");
    expect(review).toContain('toast.error("Não foi possível atualizar a agenda de revisão. Tente novamente.")');
  });
});
