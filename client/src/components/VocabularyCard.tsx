import { boxLabel, LearningWord, wordStatus } from "@/lib/learning";
import { Pencil, Trash2 } from "lucide-react";

type VocabularyCardProps = {
  word: LearningWord;
  onEdit: (word: LearningWord) => void;
  onRemove: (word: LearningWord) => void;
};

/**
 * Ficha lexical da página Palavras.
 *
 * O cabeçalho de controle ocupa sua própria faixa para que status, pinyin e
 * ações não disputem o mesmo canto. As ações permanecem dentro do contexto de
 * empilhamento do card e, portanto, nunca superam superfícies fixas da página.
 */
export function VocabularyCard({ word, onEdit, onRemove }: VocabularyCardProps) {
  const statusLabel = boxLabel(word.box);
  const titleId = `vocabulary-card-${word.id}`;

  return (
    <article className="vocab-card vocab-card--managed" aria-labelledby={titleId}>
      <header className="vocab-card-controls">
        <span className="vocab-study-state" aria-label={`Status de estudo: ${statusLabel}`}>
          <i className={`status-dot ${wordStatus(word.box)}`} aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
        <div className="vocab-card-actions" role="group" aria-label={`Ações para ${word.hanzi}`}>
          <button type="button" aria-label={`Editar ${word.hanzi}`} onClick={() => onEdit(word)}>
            <Pencil size={14} />
          </button>
          <button type="button" aria-label={`Excluir ${word.hanzi}`} onClick={() => onRemove(word)}>
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <div className="vocab-card-box" aria-label={`${word.hanzi}, ${word.pinyin || "pinyin pendente"}`}>
        <span className="vocab-pinyin">{word.pinyin || "pinyin pendente"}</span>
        <strong id={titleId} className="vocab-hanzi">{word.hanzi}</strong>
        <small className="vocab-box-mark">B{word.box}</small>
      </div>

      <div className="vocab-card-meta">
        <p className="vocab-card-meaning">{word.meaning}</p>
        <footer className="vocab-card-footer">
          <div className="tag-list" aria-label={word.tags.length ? "Etiquetas" : "Sem etiquetas"}>
            {word.tags.length ? word.tags.slice(0, 2).map(tag => <span key={tag}>{tag}</span>) : <span>sem etiqueta</span>}
          </div>
          <small>Caixa {word.box}</small>
        </footer>
      </div>
    </article>
  );
}
