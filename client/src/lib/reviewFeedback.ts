export type ReviewRating = "forgot" | "hard" | "easy";

/** A progressão do cartão confirma respostas normais; apenas a repetição precisa de contexto adicional. */
export function reviewResponseCue(rating: ReviewRating, persisted: boolean): string | null {
  if (rating !== "forgot") return null;
  return persisted ? "A palavra volta uma vez ao fim da sessão." : "A palavra volta uma vez nesta sessão.";
}
