export type PlatformLevel = 'demo' | 'research' | 'institutional';

export type ViewId =
  | 'overview'
  | 'analyzer'
  | 'corpus'
  | 'experiments'
  | 'reports'
  | 'institutional';

export type Emo6Class =
  | 'frustration'
  | 'anxiety'
  | 'fatigue'
  | 'confusion'
  | 'hope'
  | 'joy';

export type OptionalEmo6Class = 'none' | Emo6Class;

export type DialectRegion =
  | 'baghdadi'
  | 'southern'
  | 'mosuli'
  | 'western'
  | 'general';

export type AnalysisDomain = 'education' | 'energy' | 'general';

export type PhraseStatus = 'pending' | 'verified' | 'disputed';

export type ModelFamily =
  | 'arabert'
  | 'marbert'
  | 'bilstm'
  | 'svm_tfidf'
  | 'emo6_llm_zero_shot'
  | 'custom';

export type ValidationStatus = 'preliminary' | 'pending_review' | 'validated';

export type UserRole = 'researcher' | 'annotator' | 'institutional' | 'admin';

export type EnergyRegion =
  | 'baghdad'
  | 'basra'
  | 'mosul'
  | 'najaf'
  | 'erbil'
  | 'kirkuk';

export type EnergyCategory =
  | 'outage'
  | 'billing'
  | 'maintenance'
  | 'transformer'
  | 'support'
  | 'other';

export type FeedbackSeverity = 'low' | 'medium' | 'high' | 'critical';
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved';

export interface Emo6Meta {
  id: Emo6Class;
  labelAr: string;
  labelEn: string;
  shortDesc: string;
  color: string;
  bgSoft: string;
  textStrong: string;
}

export const EMO6_LIST: Emo6Meta[] = [
  {
    id: 'frustration',
    labelAr: 'إحباط / غضب',
    labelEn: 'Frustration',
    shortDesc: 'ضيق متكرر أو اعتراض حاد تجاه صعوبة دراسية أو خدمة متعثرة',
    color: '#DC2626',
    bgSoft: 'bg-red-50',
    textStrong: 'text-red-700',
  },
  {
    id: 'anxiety',
    labelAr: 'قلق / توتر',
    labelEn: 'Anxiety',
    shortDesc: 'خشية من الفشل أو عدم اليقين أو تفاقم المشكلة مستقبلاً',
    color: '#D97706',
    bgSoft: 'bg-amber-50',
    textStrong: 'text-amber-700',
  },
  {
    id: 'fatigue',
    labelAr: 'حزن / إجهاد',
    labelEn: 'Fatigue',
    shortDesc: 'إنهاك نفسي أو دراسي أو شعور بالعجز والاستنزاف',
    color: '#475569',
    bgSoft: 'bg-slate-100',
    textStrong: 'text-slate-700',
  },
  {
    id: 'confusion',
    labelAr: 'حيرة / دهشة',
    labelEn: 'Confusion',
    shortDesc: 'صعوبة في الفهم أو استغراب من تباين التوقعات والواقع',
    color: '#7C3AED',
    bgSoft: 'bg-violet-50',
    textStrong: 'text-violet-700',
  },
  {
    id: 'hope',
    labelAr: 'رضا / أمل',
    labelEn: 'Hope',
    shortDesc: 'تقبل متزن أو توقع إيجابي لتحسن الفهم أو جودة الخدمة',
    color: '#0F766E',
    bgSoft: 'bg-teal-50',
    textStrong: 'text-teal-700',
  },
  {
    id: 'joy',
    labelAr: 'فرح / إيجابية',
    labelEn: 'Joy',
    shortDesc: 'امتنان واضح أو ارتياح عالٍ أو إنجاز دراسي/خدمي ملموس',
    color: '#16A34A',
    bgSoft: 'bg-emerald-50',
    textStrong: 'text-emerald-700',
  },
];

export const EMO6_MAP: Record<Emo6Class, Emo6Meta> = EMO6_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Emo6Class, Emo6Meta>
);

export const DIALECT_LABELS: Record<DialectRegion, string> = {
  baghdadi: 'بغدادية',
  southern: 'جنوبية',
  mosuli: 'موصلية',
  western: 'غربية',
  general: 'عراقية عامة',
};

export const DOMAIN_LABELS: Record<AnalysisDomain, string> = {
  education: 'تعليمي / أكاديمي',
  energy: 'مزودو الطاقة',
  general: 'عام',
};

export const STATUS_LABELS: Record<PhraseStatus, string> = {
  pending: 'قيد المراجعة',
  verified: 'موثّق بشرياً',
  disputed: 'متنازع عليه',
};

export const MODEL_FAMILY_LABELS: Record<ModelFamily, string> = {
  marbert: 'MARBERTv2-IQ',
  arabert: 'AraBERTv2-IQ',
  bilstm: 'BiLSTM + FastText',
  svm_tfidf: 'SVM + TF-IDF',
  emo6_llm_zero_shot: 'LLM Zero-Shot (EMO-6)',
  custom: 'نموذج مخصص',
};

export const VALIDATION_STATUS_LABELS: Record<ValidationStatus, string> = {
  preliminary: 'أولي (غير مُتحقق)',
  pending_review: 'بانتظار مراجعة بشرية',
  validated: 'مُختبر ومُوثّق',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'مدير النظام',
  researcher: 'باحث رئيسي',
  annotator: 'موثّق لغوي',
  institutional: 'محلل مؤسسي (طاقة)',
};

export const ENERGY_REGION_LABELS: Record<EnergyRegion, string> = {
  baghdad: 'بغداد',
  basra: 'البصرة',
  mosul: 'الموصل',
  najaf: 'النجف',
  erbil: 'أربيل',
  kirkuk: 'كركوك',
};

export const ENERGY_CATEGORY_LABELS: Record<EnergyCategory, string> = {
  outage: 'انقطاع التيار',
  billing: 'الفوترة والجباية',
  maintenance: 'الصيانة الميدانية',
  transformer: 'المحولات والأحمال',
  support: 'الدعم الفني',
  other: 'أخرى',
};

export const SEVERITY_LABELS: Record<FeedbackSeverity, string> = {
  low: 'منخفضة',
  medium: 'متوسطة',
  high: 'مرتفعة',
  critical: 'حرجة',
};

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: 'مفتوحة',
  in_progress: 'قيد المعالجة',
  resolved: 'تمت المعالجة',
};

export const LEVEL_META: Record<
  PlatformLevel,
  { title: string; subtitle: string; badge: string }
> = {
  demo: {
    title: 'المستوى الأول: تشغيل تجريبي',
    subtitle: 'بيانات تجريبية محلية للتحقق من تدفق العمل وتحليل الجمل ومقارنة الواجهات',
    badge: 'تجريبي',
  },
  research: {
    title: 'المستوى الثاني: تشغيل بحثي',
    subtitle: 'حفظ فعلي لنتائج التجارب، ومجموعة عبارات عراقية موسومة يدوياً، ومؤشرات الدقة',
    badge: 'بحثي فعلي',
  },
  institutional: {
    title: 'المستوى الثالث: تشغيل مؤسسي',
    subtitle: 'مخصص لمزودي الطاقة مع صلاحيات مستقلة وتقارير وتنبؤات دورية',
    badge: 'مؤسسي',
  },
};

export const ACADEMIC_DISCLAIMER =
  'ملاحظة أكاديمية: لا تُعتبر أي نتائج أولية إثباتاً لصحة إطار EMO-6 حتى يتم اختباره على مجموعة بيانات عراقية مستقلة ومراجعة بشرية.';

export interface LinguisticMarker {
  phrase: string;
  role: string;
  affectiveEffect: string;
}

export interface EducationalResponse {
  strategyTitle: string;
  empatheticReply: string;
  actionSteps: string[];
  escalationLevel: 'routine' | 'supportive' | 'priority';
}

export interface AnalysisResult {
  id?: string;
  inputText: string;
  domain: AnalysisDomain;
  primaryEmotion: Emo6Class;
  secondaryEmotion: OptionalEmo6Class;
  confidence: number;
  ambiguityFlag: boolean;
  ambiguityNote: string;
  detectedDialectRegion: DialectRegion;
  probabilityDistribution: Record<Emo6Class, number>;
  valence: number;
  arousal: number;
  linguisticMarkers: LinguisticMarker[];
  linguisticExplanation: string;
  educationalResponse: EducationalResponse;
  modelBaselineNote: string;
  modelUsed: string;
  analyzedAt: string;
}

export interface CorpusPhrase {
  id: string;
  ownerId: string;
  text: string;
  primaryEmotion: Emo6Class;
  secondaryEmotion: OptionalEmo6Class;
  dialectRegion: DialectRegion;
  domain: AnalysisDomain;
  status: PhraseStatus;
  batchId: string;
  sourceNote: string;
  reviewerId: string;
  reviewerEmotion: OptionalEmo6Class;
  linguisticNotes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ModelExperiment {
  id: string;
  ownerId: string;
  title: string;
  modelFamily: ModelFamily;
  datasetVersion: string;
  trainCount: number;
  valCount: number;
  testCount: number;
  accuracy: number;
  macroF1: number;
  weightedF1: number;
  precision: number;
  recall: number;
  cohenKappa: number;
  humanReviewedPct: number;
  isIndependentTestSet: boolean;
  validationStatus: ValidationStatus;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResearchReport {
  id: string;
  ownerId: string;
  title: string;
  level: 'research' | 'institutional';
  organization: string;
  periodLabel: string;
  summary: string;
  methodologyNotes: string;
  emo6DisclaimerAccepted: boolean;
  corpusSize: number;
  verifiedPct: number;
  bestMacroF1: number;
  createdAt?: string;
}

export interface EnergyFeedbackRecord {
  id: string;
  ownerId: string;
  region: EnergyRegion;
  category: EnergyCategory;
  summary: string;
  primaryEmotion: Emo6Class;
  severity: FeedbackSeverity;
  status: FeedbackStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  organization: string;
  department: string;
  email?: string;
}
