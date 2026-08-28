export type MiniPlecoEntry = {
  id: string;
  candidateId?: string;
  simplified: string;
  traditional: string;
  pinyin: string;
  pinyinNumbered: string;
  meaningsEn: string[];
  meaningsPtBr: string[];
  partOfSpeechPtBr: string[];
  labels?: string[];
  hsk: { system: string; version: string; firstLevel: number; cumulativeLevels: number[] } | null;
  dictionaryKind: "hsk2" | "curated" | "supplementary";
  translation: { status: string; reviewedByHuman: boolean; confidence: string | null; needsReview: boolean; notes: string | null };
  source: unknown;
};

export type MiniPlecoToken = {
  value: string;
  surface: string;
  start: number;
  end: number;
  dictionaryEntryId: string | null;
  pinyinDisplay: string;
  pinyinByCharacter: string[];
  senseId: string | null;
  confidence: "high" | "medium" | "low" | "ai";
  entry: MiniPlecoEntry | null;
  candidateIds: string[];
};
