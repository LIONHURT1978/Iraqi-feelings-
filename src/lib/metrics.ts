import {
  EMO6_LIST,
  type AnalysisDomain,
  type CorpusPhrase,
  type DialectRegion,
  type Emo6Class,
  type OptionalEmo6Class,
} from '../types/emo6';

export function computeCohenKappa(phrases: CorpusPhrase[]): {
  kappa: number | null;
  dualAnnotatedCount: number;
  agreementPct: number | null;
} {
  const dual = phrases.filter(
    (p) =>
      p.reviewerEmotion &&
      p.reviewerEmotion !== 'none' &&
      EMO6_LIST.some((e) => e.id === p.reviewerEmotion)
  );
  if (dual.length === 0) {
    return { kappa: null, dualAnnotatedCount: 0, agreementPct: null };
  }

  const n = dual.length;
  let agree = 0;
  const countA: Record<string, number> = {};
  const countB: Record<string, number> = {};

  for (const e of EMO6_LIST) {
    countA[e.id] = 0;
    countB[e.id] = 0;
  }

  for (const p of dual) {
    if (p.primaryEmotion === p.reviewerEmotion) agree += 1;
    countA[p.primaryEmotion] = (countA[p.primaryEmotion] || 0) + 1;
    countB[p.reviewerEmotion] = (countB[p.reviewerEmotion] || 0) + 1;
  }

  const po = agree / n;
  let pe = 0;
  for (const e of EMO6_LIST) {
    pe += (countA[e.id] / n) * (countB[e.id] / n);
  }

  const kappa = pe >= 1 ? 1 : (po - pe) / (1 - pe);
  return {
    kappa: Math.round(kappa * 1000) / 1000,
    dualAnnotatedCount: n,
    agreementPct: Math.round(po * 1000) / 10,
  };
}

export function computeClassDistribution(phrases: CorpusPhrase[]) {
  const counts: Record<Emo6Class, number> = {
    frustration: 0,
    anxiety: 0,
    fatigue: 0,
    confusion: 0,
    hope: 0,
    joy: 0,
  };
  for (const p of phrases) {
    counts[p.primaryEmotion] = (counts[p.primaryEmotion] || 0) + 1;
  }
  return EMO6_LIST.map((meta) => ({
    ...meta,
    count: counts[meta.id],
    pct: phrases.length > 0 ? Math.round((counts[meta.id] / phrases.length) * 1000) / 10 : 0,
  }));
}

export function exportCorpusToCsv(phrases: CorpusPhrase[], filename: string) {
  const headers = [
    'id',
    'text',
    'primaryEmotion',
    'secondaryEmotion',
    'dialectRegion',
    'domain',
    'status',
    'batchId',
    'reviewerEmotion',
    'sourceNote',
    'linguisticNotes',
  ];

  const escapeCsv = (val: string) => {
    const clean = (val || '').replace(/"/g, '""');
    return `"${clean}"`;
  };

  const rows = phrases.map((p) =>
    [
      p.id,
      p.text,
      p.primaryEmotion,
      p.secondaryEmotion,
      p.dialectRegion,
      p.domain,
      p.status,
      p.batchId,
      p.reviewerEmotion,
      p.sourceNote,
      p.linguisticNotes,
    ]
      .map(escapeCsv)
      .join(',')
  );

  // Add UTF-8 BOM so Microsoft Excel renders Arabic cleanly
  const content = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  downloadBlob(content, filename, 'text/csv;charset=utf-8;');
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  downloadBlob(content, filename, mime);
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const VALID_EMOTIONS = new Set<Emo6Class>([
  'frustration',
  'anxiety',
  'fatigue',
  'confusion',
  'hope',
  'joy',
]);
const VALID_REGIONS = new Set<DialectRegion>([
  'baghdadi',
  'southern',
  'mosuli',
  'western',
  'general',
]);
const VALID_DOMAINS = new Set<AnalysisDomain>(['education', 'energy', 'general']);

function normalizeEmotion(raw?: string): Emo6Class {
  const v = (raw || '').trim().toLowerCase();
  if (VALID_EMOTIONS.has(v as Emo6Class)) return v as Emo6Class;
  if (v.includes('إحباط') || v.includes('احباط') || v.includes('غضب')) return 'frustration';
  if (v.includes('قلق') || v.includes('توتر') || v.includes('خوف')) return 'anxiety';
  if (v.includes('حزن') || v.includes('إجهاد') || v.includes('اجهاد') || v.includes('تعب'))
    return 'fatigue';
  if (v.includes('حيرة') || v.includes('دهشة') || v.includes('استغراب')) return 'confusion';
  if (v.includes('أمل') || v.includes('امل') || v.includes('رضا')) return 'hope';
  if (v.includes('فرح') || v.includes('إيجاب') || v.includes('ايجاب') || v.includes('شكر'))
    return 'joy';
  return 'confusion';
}

function normalizeOptionalEmotion(raw?: string): OptionalEmo6Class {
  const v = (raw || '').trim().toLowerCase();
  if (!v || v === 'none' || v === 'لا يوجد') return 'none';
  return normalizeEmotion(v);
}

function normalizeRegion(raw?: string): DialectRegion {
  const v = (raw || '').trim().toLowerCase();
  if (VALID_REGIONS.has(v as DialectRegion)) return v as DialectRegion;
  if (v.includes('بغداد')) return 'baghdadi';
  if (v.includes('جنوب') || v.includes('بصر')) return 'southern';
  if (v.includes('موصل') || v.includes('شمال')) return 'mosuli';
  if (v.includes('غرب') || v.includes('أنبار') || v.includes('انبار')) return 'western';
  return 'general';
}

function normalizeDomain(raw?: string): AnalysisDomain {
  const v = (raw || '').trim().toLowerCase();
  if (VALID_DOMAINS.has(v as AnalysisDomain)) return v as AnalysisDomain;
  if (v.includes('طاق') || v.includes('كهرب')) return 'energy';
  if (v.includes('عام')) return 'general';
  return 'education';
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export interface ParsedPhraseInput {
  text: string;
  primaryEmotion: Emo6Class;
  secondaryEmotion: OptionalEmo6Class;
  dialectRegion: DialectRegion;
  domain: AnalysisDomain;
  sourceNote: string;
  linguisticNotes: string;
}

export function parseBulkPhrases(
  rawText: string
): { items: ParsedPhraseInput[]; skippedCount: number } {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { items: [], skippedCount: 0 };

  const items: ParsedPhraseInput[] = [];
  let skippedCount = 0;

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      for (const row of arr) {
        const text = String(row?.text || '').trim();
        if (text.length < 2 || text.length > 1000) {
          skippedCount += 1;
          continue;
        }
        items.push({
          text,
          primaryEmotion: normalizeEmotion(row?.primaryEmotion || row?.emotion || row?.label),
          secondaryEmotion: normalizeOptionalEmotion(row?.secondaryEmotion),
          dialectRegion: normalizeRegion(row?.dialectRegion || row?.region),
          domain: normalizeDomain(row?.domain),
          sourceNote: String(row?.sourceNote || 'استيراد JSON').slice(0, 200),
          linguisticNotes: String(row?.linguisticNotes || '').slice(0, 500),
        });
      }
      return { items, skippedCount };
    } catch {
      // Fall through to line-based parsing (JSONL or CSV)
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { items: [], skippedCount: 0 };

  // Try JSONL if first line starts with '{'
  if (lines[0].trim().startsWith('{')) {
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        const text = String(row?.text || '').trim();
        if (text.length < 2 || text.length > 1000) {
          skippedCount += 1;
          continue;
        }
        items.push({
          text,
          primaryEmotion: normalizeEmotion(row?.primaryEmotion || row?.emotion || row?.label),
          secondaryEmotion: normalizeOptionalEmotion(row?.secondaryEmotion),
          dialectRegion: normalizeRegion(row?.dialectRegion || row?.region),
          domain: normalizeDomain(row?.domain),
          sourceNote: String(row?.sourceNote || 'استيراد JSONL').slice(0, 200),
          linguisticNotes: String(row?.linguisticNotes || '').slice(0, 500),
        });
      } catch {
        skippedCount += 1;
      }
    }
    return { items, skippedCount };
  }

  // CSV parsing (skip header if detected)
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.includes('text') ||
    firstCols.includes('النص') ||
    firstCols.includes('primaryemotion') ||
    firstCols.includes('emotion');

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const textIdx = hasHeader
    ? Math.max(0, firstCols.findIndex((c) => c === 'text' || c === 'النص'))
    : 0;
  const emoIdx = hasHeader
    ? firstCols.findIndex((c) => c === 'primaryemotion' || c === 'emotion' || c === 'label' || c === 'الشعور')
    : 1;
  const secIdx = hasHeader
    ? firstCols.findIndex((c) => c === 'secondaryemotion' || c === 'الشعور_الثانوي')
    : -1;
  const regionIdx = hasHeader
    ? firstCols.findIndex((c) => c === 'dialectregion' || c === 'region' || c === 'اللهجة')
    : 2;
  const domainIdx = hasHeader
    ? firstCols.findIndex((c) => c === 'domain' || c === 'المجال')
    : 3;

  for (const line of dataLines) {
    const cols = splitCsvLine(line);
    const text = (cols[textIdx] || '').trim();
    if (text.length < 2 || text.length > 1000) {
      skippedCount += 1;
      continue;
    }
    items.push({
      text,
      primaryEmotion: normalizeEmotion(emoIdx >= 0 ? cols[emoIdx] : undefined),
      secondaryEmotion: normalizeOptionalEmotion(secIdx >= 0 ? cols[secIdx] : undefined),
      dialectRegion: normalizeRegion(regionIdx >= 0 ? cols[regionIdx] : undefined),
      domain: normalizeDomain(domainIdx >= 0 ? cols[domainIdx] : undefined),
      sourceNote: 'استيراد CSV جماعي',
      linguisticNotes: '',
    });
  }

  return { items, skippedCount };
}

export interface ModelEvaluationResult {
  sampleCount: number;
  accuracy: number | null;
  macroPrecision: number | null;
  macroRecall: number | null;
  macroF1: number | null;
  kappa: number | null;
  confusionMatrix: number[][];
  perClass: {
    id: Emo6Class;
    labelAr: string;
    support: number;
    precision: number;
    recall: number;
    f1: number;
  }[];
}

/**
 * Evaluates only analyzer-originated phrases that have a completed human review.
 * primaryEmotion is the model prediction; reviewerEmotion is the human reference.
 * Imported/manual corpus labels are intentionally excluded.
 */
export function computeModelEvaluation(phrases: CorpusPhrase[]): ModelEvaluationResult {
  const evaluated = phrases.filter(
    (phrase) =>
      phrase.sourceNote === 'من محلل الجمل التفاعلي' &&
      phrase.status === 'verified' &&
      phrase.reviewerEmotion !== 'none'
  );

  const size = EMO6_LIST.length;
  const confusionMatrix = Array.from({ length: size }, () => Array(size).fill(0));
  const perClass = EMO6_LIST.map((meta, index) => {
    const support = evaluated.filter((p) => p.reviewerEmotion === meta.id).length;
    const truePositive = evaluated.filter(
      (p) => p.reviewerEmotion === meta.id && p.primaryEmotion === meta.id
    ).length;
    const predictedPositive = evaluated.filter((p) => p.primaryEmotion === meta.id).length;
    const precision = predictedPositive ? truePositive / predictedPositive : 0;
    const recall = support ? truePositive / support : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    return { id: meta.id, labelAr: meta.labelAr, support, precision, recall, f1 };
  });

  for (const phrase of evaluated) {
    const goldIndex = EMO6_LIST.findIndex((meta) => meta.id === phrase.reviewerEmotion);
    const predictedIndex = EMO6_LIST.findIndex((meta) => meta.id === phrase.primaryEmotion);
    if (goldIndex >= 0 && predictedIndex >= 0) confusionMatrix[goldIndex][predictedIndex] += 1;
  }

  if (evaluated.length === 0) {
    return {
      sampleCount: 0,
      accuracy: null,
      macroPrecision: null,
      macroRecall: null,
      macroF1: null,
      kappa: null,
      confusionMatrix,
      perClass,
    };
  }

  const correct = evaluated.filter((p) => p.primaryEmotion === p.reviewerEmotion).length;
  const supportedClasses = perClass.filter((item) => item.support > 0);
  const mean = (key: 'precision' | 'recall' | 'f1') =>
    supportedClasses.reduce((sum, item) => sum + item[key], 0) / supportedClasses.length;

  return {
    sampleCount: evaluated.length,
    accuracy: correct / evaluated.length,
    macroPrecision: mean('precision'),
    macroRecall: mean('recall'),
    macroF1: mean('f1'),
    kappa: computeCohenKappa(evaluated).kappa,
    confusionMatrix,
    perClass,
  };
}
