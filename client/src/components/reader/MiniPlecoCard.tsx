import { BookPlus, Volume2 } from "lucide-react";
import * as React from "react";
import { MiniPlecoEntry, MiniPlecoToken } from "@/lib/miniPleco";

type MiniPlecoCardProps = {
  token?: MiniPlecoToken | null;
  entry?: MiniPlecoEntry | null;
  sourceSentence?: string;
  sourceTextTitle?: string;
  onSpeak: (value: string) => void;
  onAdd: () => void;
  adding: boolean;
};

export function MiniPlecoCard({ token = null, entry: legacyEntry = null, sourceSentence, sourceTextTitle, onSpeak, onAdd, adding }: MiniPlecoCardProps) {
  const entry = token?.entry ?? legacyEntry;
  if (!entry) return <div className="mini-pleco-empty"><span className="card-kicker">DICIONÁRIO · BASE CURADA</span><h2>Consulte sem sair da leitura</h2><p>Toque em uma palavra destacada para ver hanzi, pinyin, tradução e nível pedagógico. Use Capturar para selecionar manualmente um trecho que não estiver reconhecido.</p></div>;
  const hasPortuguese = entry.meaningsPtBr.length > 0;
  const portuguese = hasPortuguese ? entry.meaningsPtBr : entry.meaningsEn;
  const isHsk = Boolean(entry.hsk);
  return <article className="mini-pleco-card" aria-label={`Consulta de ${token?.surface ?? entry.simplified}`}>
    <header><span className="card-kicker">{isHsk ? `DICIONÁRIO · ${entry.hsk!.system.toLocaleUpperCase("pt-BR")}` : "DICIONÁRIO · COMPLEMENTO"}</span>{isHsk && <span className="mini-pleco-level">Nível {entry.hsk!.firstLevel}</span>}</header>
    <div className="mini-pleco-word"><strong>{token?.surface ?? entry.simplified}</strong>{entry.traditional !== (token?.surface ?? entry.simplified) && <span>繁 {entry.traditional}</span>}</div>
    <p className="mini-pleco-pinyin">{token?.pinyinDisplay || entry.pinyin}</p>
    <div className="mini-pleco-meanings"><span>{hasPortuguese ? "PORTUGUÊS" : "REFERÊNCIA EM INGLÊS"}</span><ul>{portuguese.map((meaning, index) => <li key={`${entry.id}-pt-${index}`}>{meaning}</li>)}</ul>{hasPortuguese && entry.translation.needsReview && <small>Tradução editorial em revisão.</small>}</div>
    {hasPortuguese && <details className="mini-pleco-original"><summary>Referência original em inglês</summary><ul>{entry.meaningsEn.map((meaning, index) => <li key={`${entry.id}-en-${index}`}>{meaning}</li>)}</ul></details>}
    {sourceSentence && <div className="mini-pleco-source"><span>ORIGEM</span><strong>{sourceTextTitle || "Texto atual"}</strong><p>{sourceSentence}</p></div>}
    <footer><button type="button" className="button-quiet" onClick={() => onSpeak(token?.surface ?? entry.simplified)}><Volume2 size={15} />Ouvir</button><button type="button" className="button-seal" disabled={adding} onClick={onAdd}><BookPlus size={15} />{adding ? "Adicionando…" : "Adicionar ao caderno"}</button></footer>
  </article>;
}
