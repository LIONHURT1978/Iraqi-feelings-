import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeCohenKappa,
  downloadTextFile,
  exportCorpusToCsv,
  parseBulkPhrases,
  type ParsedPhraseInput,
} from '../lib/metrics';
import {
  DIALECT_LABELS,
  DOMAIN_LABELS,
  EMO6_LIST,
  EMO6_MAP,
  STATUS_LABELS,
  type AnalysisDomain,
  type CorpusPhrase,
  type DialectRegion,
  type Emo6Class,
  type OptionalEmo6Class,
  type PhraseStatus,
  type PlatformLevel,
} from '../types/emo6';
import { AcademicNoticeBanner } from './AcademicNoticeBanner';

interface Props {
  phrases: CorpusPhrase[];
  level: PlatformLevel;
  isSignedIn: boolean;
  onAddPhrase: (input: ParsedPhraseInput & { status: PhraseStatus; batchId: string }) => Promise<void>;
  onBulkImport: (items: ParsedPhraseInput[], batchId: string) => Promise<void>;
  onReviewPhrase: (
    phraseId: string,
    payload: {
      reviewerEmotion: OptionalEmo6Class;
      status: PhraseStatus;
      linguisticNotes: string;
    }
  ) => Promise<void>;
  onDeletePhrase: (phraseId: string) => Promise<void>;
}

export function CorpusView({
  phrases,
  level,
  isSignedIn,
  onAddPhrase,
  onBulkImport,
  onReviewPhrase,
  onDeletePhrase,
}: Props) {
  const [search, setSearch] = useState('');
  const [emotionFilter, setEmotionFilter] = useState<'all' | Emo6Class>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | DialectRegion>('all');
  const [domainFilter, setDomainFilter] = useState<'all' | AnalysisDomain>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PhraseStatus>('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [reviewing, setReviewing] = useState<CorpusPhrase | null>(null);

  // Add form state
  const [newText, setNewText] = useState('');
  const [newEmotion, setNewEmotion] = useState<Emo6Class>('fatigue');
  const [newSecondary, setNewSecondary] = useState<OptionalEmo6Class>('none');
  const [newRegion, setNewRegion] = useState<DialectRegion>('baghdadi');
  const [newDomain, setNewDomain] = useState<AnalysisDomain>('education');
  const [newSource, setNewSource] = useState('وسم يدوي مباشر');
  const [newNotes, setNewNotes] = useState('');
  const [newBatch, setNewBatch] = useState('batch-manual-01');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  // Bulk import state
  const [bulkRaw, setBulkRaw] = useState('');
  const [bulkBatchId, setBulkBatchId] = useState(`import-${new Date().toISOString().slice(0, 10)}`);

  // Review state
  const [reviewEmotion, setReviewEmotion] = useState<OptionalEmo6Class>('fatigue');
  const [reviewStatus, setReviewStatus] = useState<PhraseStatus>('verified');
  const [reviewNote, setReviewNote] = useState('');

  const kappaStats = useMemo(() => computeCohenKappa(phrases), [phrases]);
  const verifiedCount = useMemo(
    () => phrases.filter((p) => p.status === 'verified').length,
    [phrases]
  );
  const pendingCount = useMemo(
    () => phrases.filter((p) => p.status === 'pending').length,
    [phrases]
  );
  const disputedCount = useMemo(
    () => phrases.filter((p) => p.status === 'disputed').length,
    [phrases]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return phrases.filter((p) => {
      if (emotionFilter !== 'all' && p.primaryEmotion !== emotionFilter) return false;
      if (regionFilter !== 'all' && p.dialectRegion !== regionFilter) return false;
      if (domainFilter !== 'all' && p.domain !== domainFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.text.toLowerCase().includes(q) && !p.linguisticNotes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [phrases, search, emotionFilter, regionFilter, domainFilter, statusFilter]);

  const parsedPreview = useMemo(() => parseBulkPhrases(bulkRaw), [bulkRaw]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newText.trim().length < 2) return;
    setBusy(true);
    try {
      await onAddPhrase({
        text: newText.trim(),
        primaryEmotion: newEmotion,
        secondaryEmotion: newSecondary,
        dialectRegion: newRegion,
        domain: newDomain,
        sourceNote: newSource.trim().slice(0, 200),
        linguisticNotes: newNotes.trim().slice(0, 500),
        status: 'pending',
        batchId: newBatch.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'batch-manual',
      });
      setNewText('');
      setNewNotes('');
      setShowAddModal(false);
      setNotice('تمت إضافة العبارة العراقية بنجاح.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBulkRaw(String(reader.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleConfirmImport = async () => {
    if (parsedPreview.items.length === 0) return;
    setBusy(true);
    try {
      const safeBatch =
        bulkBatchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'import-batch';
      await onBulkImport(parsedPreview.items, safeBatch);
      setNotice(
        `تم استيراد ${parsedPreview.items.length.toLocaleString('en-US')} عبارة عراقية إلى المجموعة.`
      );
      setBulkRaw('');
      setShowImportModal(false);
    } finally {
      setBusy(false);
    }
  };

  const openReview = (p: CorpusPhrase) => {
    setReviewing(p);
    setReviewEmotion(p.reviewerEmotion !== 'none' ? p.reviewerEmotion : p.primaryEmotion);
    setReviewStatus(p.status === 'pending' ? 'verified' : p.status);
    setReviewNote(p.linguisticNotes || '');
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setBusy(true);
    try {
      await onReviewPhrase(reviewing.id, {
        reviewerEmotion: reviewEmotion,
        status: reviewStatus,
        linguisticNotes: reviewNote.trim().slice(0, 500),
      });
      setReviewing(null);
      setNotice('تم تحديث التحكيم البشري للعبارة.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            {level === 'demo' ? 'عينة تحقق تجريبية' : 'مجموعة البيانات البحثية الفعلية'}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            قاعدة العبارات العراقية الموسومة يدوياً
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            جمع واستيراد آلاف العبارات عبر CSV أو JSON، وإجراء المراجعة البشرية المزدوجة
            وحساب معامل اتفاق المحكمين (Cohen&apos;s Kappa).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportCorpusToCsv(filtered, `emo6-iraqi-corpus-${Date.now()}.csv`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                JSON.stringify(filtered, null, 2),
                `emo6-iraqi-corpus-${Date.now()}.json`,
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير JSON
          </button>
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            استيراد دفعة
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            إضافة عبارة
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-teal-700 hover:text-teal-900 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 divide-slate-200 lg:divide-x lg:divide-x-reverse">
        <div className="p-4">
          <p className="text-xs text-slate-500">الإجمالي</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {phrases.length.toLocaleString('en-US')}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">موثّق بشرياً</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
            {verifiedCount.toLocaleString('en-US')}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">قيد المراجعة</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
            {pendingCount.toLocaleString('en-US')}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">متنازع عليه</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-red-700 mt-1">
            {disputedCount.toLocaleString('en-US')}
          </p>
        </div>
        <div className="p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">معامل كابا (κ)</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {kappaStats.kappa !== null ? kappaStats.kappa.toFixed(3) : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            اتفاق {kappaStats.agreementPct !== null ? `${kappaStats.agreementPct}%` : '—'}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في نص العبارات أو الملاحظات اللغوية..."
            className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تصفية حسب الشعور"
            value={emotionFilter}
            onChange={(e) => setEmotionFilter(e.target.value as 'all' | Emo6Class)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">جميع المشاعر</option>
            {EMO6_LIST.map((m) => (
              <option key={m.id} value={m.id}>
                {m.labelAr}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب اللهجة"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as 'all' | DialectRegion)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">جميع اللهجات</option>
            {Object.entries(DIALECT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب المجال"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value as 'all' | AnalysisDomain)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">جميع المجالات</option>
            {Object.entries(DOMAIN_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب حالة التحكيم"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PhraseStatus)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">جميع الحالات</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 text-right font-medium">العبارة العراقية</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                  الوسم الأساسي
                </th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                  تحكيم المراجع
                </th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                  اللهجة / المجال
                </th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                  الحالة
                </th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-6 text-center text-slate-500">
                    لا توجد عبارات مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 120).map((p) => {
                  const emo = EMO6_MAP[p.primaryEmotion];
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-slate-900 leading-relaxed">{p.text}</p>
                        {p.linguisticNotes && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {p.linguisticNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className="font-medium text-xs"
                          style={{ color: emo.color }}
                        >
                          {emo.labelAr}
                        </span>
                        {p.secondaryEmotion !== 'none' && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            + {EMO6_MAP[p.secondaryEmotion].labelAr}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600">
                        {p.reviewerEmotion && p.reviewerEmotion !== 'none'
                          ? EMO6_MAP[p.reviewerEmotion].labelAr
                          : '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600">
                        {DIALECT_LABELS[p.dialectRegion]} · {DOMAIN_LABELS[p.domain]}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            p.status === 'verified'
                              ? 'text-emerald-700'
                              : p.status === 'disputed'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }
                        >
                          {STATUS_LABELS[p.status]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openReview(p)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            تحكيم
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeletePhrase(p.id)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            aria-label="حذف العبارة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 120 && (
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-500">
            يتم عرض أول 120 عبارة من أصل {filtered.length.toLocaleString('en-US')} مطابقة لتحسين الأداء. يمكنك استخدام التصدير لتحميل كامل المجموعة.
          </div>
        )}
      </div>

      <AcademicNoticeBanner compact />

      {/* Add Phrase Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                إضافة عبارة عراقية موسومة يدوياً
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                نص العبارة العراقية
              </label>
              <textarea
                required
                minLength={2}
                maxLength={1000}
                rows={3}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  الشعور الأساسي (EMO-6)
                </label>
                <select
                  value={newEmotion}
                  onChange={(e) => setNewEmotion(e.target.value as Emo6Class)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {EMO6_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  الشعور الثانوي
                </label>
                <select
                  value={newSecondary}
                  onChange={(e) => setNewSecondary(e.target.value as OptionalEmo6Class)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  <option value="none">لا يوجد</option>
                  {EMO6_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.labelAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">اللهجة</label>
                <select
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value as DialectRegion)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(DIALECT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">المجال</label>
                <select
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value as AnalysisDomain)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(DOMAIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  معرّف الدفعة
                </label>
                <input
                  type="text"
                  value={newBatch}
                  onChange={(e) => setNewBatch(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">المصدر</label>
                <input
                  type="text"
                  maxLength={200}
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                ملاحظات لغوية (اختياري)
              </label>
              <input
                type="text"
                maxLength={500}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="مثال: استخدام النفي المزدوج أو لفظ لهجي محدد"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'جاري الحفظ...' : 'حفظ العبارة'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                استيراد دفعة عبارات عراقية (CSV / JSON / JSONL)
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              يدعم الاستيراد ملفات CSV بالأعمدة: <code dir="ltr" className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">text,primaryEmotion,dialectRegion,domain</code>{' '}
              أو ملفات JSON/JSONL. يمكنك رفع ملف يحتوي على آلاف العبارات؛ في المستوى البحثي
              تُحفظ الدفعات مباشرة في قاعدة البيانات.
              {!isSignedIn && level !== 'demo' && ' (يرجى تسجيل الدخول للحفظ الدائم.)'}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-800 hover:bg-slate-100 cursor-pointer">
                <FileUp className="w-4 h-4" />
                اختر ملف CSV أو JSON
                <input
                  type="file"
                  accept=".csv,.json,.jsonl,.txt"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">معرّف الدفعة:</span>
                <input
                  type="text"
                  value={bulkBatchId}
                  onChange={(e) => setBulkBatchId(e.target.value)}
                  className="h-8 rounded-md border border-slate-300 px-2.5 text-xs font-mono"
                />
              </div>
            </div>

            <textarea
              rows={7}
              value={bulkRaw}
              onChange={(e) => setBulkRaw(e.target.value)}
              placeholder={`text,primaryEmotion,dialectRegion,domain\n"والله تعبت من الامتحانات",fatigue,baghdadi,education\n"الكهرباء انقطعت صارلها خمس ساعات",frustration,southern,energy`}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />

            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                تم التعرف على <strong className="text-slate-900">{parsedPreview.items.length}</strong> عبارة صالحة
                {parsedPreview.skippedCount > 0 ? ` · تم تخطي ${parsedPreview.skippedCount}` : ''}
              </span>
              {level !== 'demo' && parsedPreview.items.length > 200 && (
                <span className="text-amber-700">
                  تُرفع الدفعات الكبيرة بالتتابع التلقائي ضمن حد الحصة.
                </span>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy || parsedPreview.items.length === 0}
                onClick={() => void handleConfirmImport()}
                className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {busy
                  ? 'جاري الاستيراد...'
                  : `استيراد ${parsedPreview.items.length} عبارة`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dual-Annotation Review Modal */}
      {reviewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveReview}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                المراجعة البشرية المزدوجة
              </h2>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 leading-relaxed">
              {reviewing.text}
            </div>

            <p className="text-xs text-slate-500">
              الوسم الأولي: <strong className="text-slate-800">{EMO6_MAP[reviewing.primaryEmotion].labelAr}</strong>
              {' · '}
              {DIALECT_LABELS[reviewing.dialectRegion]}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  تقييم المراجع المستقل
                </label>
                <select
                  value={reviewEmotion}
                  onChange={(e) => setReviewEmotion(e.target.value as OptionalEmo6Class)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {EMO6_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  قرار التحكيم
                </label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as PhraseStatus)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  <option value="verified">موثّق بشرياً</option>
                  <option value="disputed">متنازع عليه</option>
                  <option value="pending">قيد المراجعة</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                ملاحظات المراجع اللغوية
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                اعتماد المراجعة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
