export type MiniPlecoEntry = {
  id: string;
  simplified: string;
  traditional: string;
  pinyin: string;
  pinyinNumbered: string;
  meaningsEn: string[];
  meaningsPtBr: string[];
  partOfSpeechPtBr: string[];
  hsk: { system: "HSK"; version: "2.0"; firstLevel: number; cumulativeLevels: number[] };
  translation: { status: string; reviewedByHuman: boolean; confidence: string | null; needsReview: boolean; notes: string | null };
  source: unknown;
};

export type MiniPlecoToken = { value: string; entry: MiniPlecoEntry | null };
