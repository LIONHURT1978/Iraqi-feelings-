import { useState } from 'react';
import { Download, Plus, Trash2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeModelEvaluation } from '../lib/metrics';
import { downloadTextFile } from '../lib/metrics';
import {
  EMO6_LIST,
  MODEL_FAMILY_LABELS,
  VALIDATION_STATUS_LABELS,
  type CorpusPhrase,
  type ModelExperiment,
  type ModelFamily,
  type PlatformLevel,
  type ValidationStatus,
} from '../types/emo6';
import { AcademicNoticeBanner } from './AcademicNoticeBanner';

interface Props {
  experiments: ModelExperiment[];
  corpus: CorpusPhrase[];
  level: PlatformLevel;
  onAddExperiment: (exp: Omit<ModelExperiment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteExperiment: (id: string) => Promise<void>;
}

export function ExperimentsView({
  experiments,
  corpus,
  level,
  onAddExperiment,
  onDeleteExperiment,
}: Props) {
  const [showModal, setShowModal] = useState(false);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [modelFamily, setModelFamily] = useState<ModelFamily>('marbert');
  const [datasetVersion, setDatasetVersion] = useState('iq-emo6-v1.0');
  const [trainCount, setTrainCount] = useState(2400);
  const [valCount, setValCount] = useState(400);
  const [testCount, setTestCount] = useState(400);
  const [accuracy, setAccuracy] = useState(0.82);
  const [macroF1, setMacroF1] = useState(0.8);
  const [weightedF1, setWeightedF1] = useState(0.815);
  const [precision, setPrecision] = useState(0.81);
  const [recall, setRecall] = useState(0.795);
  const [cohenKappa, setCohenKappa] = useState(0.76);
  const [humanReviewedPct, setHumanReviewedPct] = useState(85);
  const [isIndependentTestSet, setIsIndependentTestSet] = useState(false);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>('preliminary');
  const [notes, setNotes] = useState('');

  const evaluation = computeModelEvaluation(corpus);

  const chartData = experiments.map((exp) => ({
    name: MODEL_FAMILY_LABELS[exp.modelFamily],
    Accuracy: Math.round(exp.accuracy * 1000) / 10,
    MacroF1: Math.round(exp.macroF1 * 1000) / 10,
    Kappa: Math.round(Math.max(0, exp.cohenKappa) * 1000) / 10,
  }));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onAddExperiment({
        title: title.trim() || `تجربة ${MODEL_FAMILY_LABELS[modelFamily]}`,
        modelFamily,
        datasetVersion: datasetVersion.trim().slice(0, 64) || 'v1.0',
        trainCount: Math.max(0, Math.round(trainCount)),
        valCount: Math.max(0, Math.round(valCount)),
        testCount: Math.max(0, Math.round(testCount)),
        accuracy: Math.min(1, Math.max(0, Number(accuracy))),
        macroF1: Math.min(1, Math.max(0, Number(macroF1))),
        weightedF1: Math.min(1, Math.max(0, Number(weightedF1))),
        precision: Math.min(1, Math.max(0, Number(precision))),
        recall: Math.min(1, Math.max(0, Number(recall))),
        cohenKappa: Math.min(1, Math.max(-1, Number(cohenKappa))),
        humanReviewedPct: Math.min(100, Math.max(0, Number(humanReviewedPct))),
        isIndependentTestSet,
        validationStatus:
          isIndependentTestSet && humanReviewedPct >= 95 ? validationStatus : 'preliminary',
        notes: notes.trim().slice(0, 1500),
      });
      setShowModal(false);
      setTitle('');
      setNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            {level === 'demo' ? 'مقارنات مرجعية تجريبية' : 'سجل التجارب البحثية المحفوظ'}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            مختبر تدريب ومقارنة النماذج
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            تسجيل ومقارنة نتائج نماذج Transformer وBiLSTM والأساليب التقليدية مع
            تتبع دقة Macro F1 ومعامل كابا وحالة الاختبار المستقل.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                JSON.stringify(experiments, null, 2),
                `emo6-experiments-${Date.now()}.json`,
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
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            تسجيل تجربة جديدة
          </button>
        </div>
      </div>

      <AcademicNoticeBanner compact />

      {/* Chart Comparison */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              مقارنة الأداء بين النماذج (%)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مقارنة Accuracy وMacro F1 ومعامل الاتفاق κ لكل تجربة مسجلة
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            إجمالي التجارب: {experiments.length}
          </span>
        </div>

        {chartData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-slate-500">
            لا توجد تجارب مسجلة بعد. أضف أول تجربة مقارنة لبدء التحليل.
          </div>
        ) : (
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#334155', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#E2E8F0',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [`${String(v)}%`, '']}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Accuracy" name="الدقة Accuracy" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="MacroF1" name="Macro F1" fill="#1E293B" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Kappa" name="Cohen κ (مقيس %)" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Benchmark Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            جدول مقارنة مؤشرات الدقة والتحقق
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 text-right font-medium">التجربة / النموذج</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">الإصدار والتقسيم</th>
                <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Accuracy</th>
                <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Macro F1</th>
                <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Precision</th>
                <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Recall</th>
                <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Kappa κ</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">حالة التحقق</th>
                <th className="py-3 px-3 text-left font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {experiments.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{exp.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {MODEL_FAMILY_LABELS[exp.modelFamily]}
                      {exp.isIndependentTestSet ? ' · اختبار مستقل' : ' · مجموعة داخلية/أولية'}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                    {exp.datasetVersion}
                    <p className="text-slate-400">
                      {exp.trainCount}/{exp.valCount}/{exp.testCount}
                    </p>
                  </td>
                  <td dir="ltr" className="py-3 px-3 text-left font-mono tabular-nums text-slate-800">
                    {(exp.accuracy * 100).toFixed(1)}%
                  </td>
                  <td dir="ltr" className="py-3 px-3 text-left font-mono tabular-nums font-semibold text-teal-800">
                    {(exp.macroF1 * 100).toFixed(1)}%
                  </td>
                  <td dir="ltr" className="py-3 px-3 text-left font-mono tabular-nums text-slate-700">
                    {(exp.precision * 100).toFixed(1)}%
                  </td>
                  <td dir="ltr" className="py-3 px-3 text-left font-mono tabular-nums text-slate-700">
                    {(exp.recall * 100).toFixed(1)}%
                  </td>
                  <td dir="ltr" className="py-3 px-3 text-left font-mono tabular-nums text-slate-700">
                    {exp.cohenKappa.toFixed(3)}
                  </td>
                  <td className="py-3 px-3 text-xs whitespace-nowrap">
                    <span
                      className={
                        exp.validationStatus === 'validated'
                          ? 'text-emerald-700 font-medium'
                          : exp.validationStatus === 'pending_review'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-600'
                      }
                    >
                      {VALIDATION_STATUS_LABELS[exp.validationStatus]}
                    </span>
                    <p className="text-slate-400 tabular-nums">
                      مراجعة بشرية {exp.humanReviewedPct}%
                    </p>
                  </td>
                  <td className="py-3 px-3 text-left">
                    <button
                      type="button"
                      onClick={() => void onDeleteExperiment(exp.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="حذف التجربة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evidence-based evaluation from reviewed analyzer samples */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            تقييم EMO-6 على عينات محللة ومراجعة بشرياً
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            تُحسب المؤشرات حصراً من الجمل المحفوظة عبر المحلل التفاعلي ثم اعتمد مراجع بشري ووسمها «موثّق بشرياً».
            لا تدخل العبارات المستوردة أو الموسومة يدوياً في تقييم تنبؤ النموذج.
          </p>
        </div>

        {evaluation.sampleCount === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-700 leading-relaxed">
            لا توجد عينات مؤهلة للتقييم بعد. حلّل جملة من صفحة المحلل، اختر «إضافة للمجموعة الموسومة»،
            ثم افتح قاعدة العبارات واضغط «تحكيم» وحدد الوسم البشري واحفظ الحالة «موثّق بشرياً».
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                ['عدد العينات', String(evaluation.sampleCount)],
                ['Accuracy', evaluation.accuracy],
                ['Macro Precision', evaluation.macroPrecision],
                ['Macro Recall', evaluation.macroRecall],
                ['Macro F1', evaluation.macroF1],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
                    {typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : value}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-600">
              Cohen’s κ: <strong dir="ltr">{evaluation.kappa === null ? '—' : evaluation.kappa.toFixed(3)}</strong>
              {' · '}هذه مؤشرات أولية على العينات المراجعة المتاحة، وليست إثباتاً للتعميم أو اعتماداً بحثياً نهائياً.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse min-w-[620px]">
                <thead>
                  <tr>
                    <th className="p-2.5 text-right border border-slate-200 bg-slate-50">الوسم البشري \ تنبؤ النموذج</th>
                    {EMO6_LIST.map((item) => (
                      <th key={item.id} className="p-2.5 text-center border border-slate-200 bg-slate-50">{item.labelAr}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {EMO6_LIST.map((row, rowIndex) => (
                    <tr key={row.id}>
                      <th className="p-2.5 text-right border border-slate-200 bg-slate-50">{row.labelAr}</th>
                      {evaluation.confusionMatrix[rowIndex].map((value, colIndex) => (
                        <td key={colIndex} className={`p-2.5 text-center font-mono tabular-nums border border-slate-200 ${rowIndex === colIndex && value > 0 ? 'bg-teal-100 font-semibold text-teal-900' : 'text-slate-700'}`}>
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[520px]">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-2.5 text-right">الفئة</th>
                    <th className="p-2.5 text-left">الدعم</th>
                    <th className="p-2.5 text-left">Precision</th>
                    <th className="p-2.5 text-left">Recall</th>
                    <th className="p-2.5 text-left">F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evaluation.perClass.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-medium text-slate-800">{item.labelAr}</td>
                      <td className="p-2.5 font-mono">{item.support}</td>
                      <td className="p-2.5 font-mono">{(item.precision * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{(item.recall * 100).toFixed(1)}%</td>
                      <td className="p-2.5 font-mono">{(item.f1 * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add Experiment Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                تسجيل تجربة تدريب أو تقييم جديدة
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  عنوان التجربة
                </label>
                <input
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: ضبط دقيق MARBERTv2 على النسخة العراقية الثانية"
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  عائلة النموذج
                </label>
                <select
                  value={modelFamily}
                  onChange={(e) => setModelFamily(e.target.value as ModelFamily)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(MODEL_FAMILY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  إصدار مجموعة البيانات
                </label>
                <input
                  required
                  maxLength={64}
                  value={datasetVersion}
                  onChange={(e) => setDatasetVersion(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">تدريب (Train)</label>
                <input
                  type="number"
                  min={0}
                  value={trainCount}
                  onChange={(e) => setTrainCount(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">تحقق (Val)</label>
                <input
                  type="number"
                  min={0}
                  value={valCount}
                  onChange={(e) => setValCount(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">اختبار (Test)</label>
                <input
                  type="number"
                  min={0}
                  value={testCount}
                  onChange={(e) => setTestCount(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ['Accuracy (0..1)', accuracy, setAccuracy, 0, 1],
                ['Macro F1 (0..1)', macroF1, setMacroF1, 0, 1],
                ['Weighted F1 (0..1)', weightedF1, setWeightedF1, 0, 1],
                ['Precision (0..1)', precision, setPrecision, 0, 1],
                ['Recall (0..1)', recall, setRecall, 0, 1],
                ['Cohen κ (-1..1)', cohenKappa, setCohenKappa, -1, 1],
              ].map(([lbl, val, setter, min, max]) => (
                <div key={String(lbl)} className="space-y-1">
                  <label className="block text-xs text-slate-600">{String(lbl)}</label>
                  <input
                    type="number"
                    step="0.001"
                    min={Number(min)}
                    max={Number(max)}
                    value={Number(val)}
                    onChange={(e) =>
                      (setter as React.Dispatch<React.SetStateAction<number>>)(
                        Number(e.target.value)
                      )
                    }
                    className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">
                  نسبة المراجعة البشرية (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={humanReviewedPct}
                  onChange={(e) => setHumanReviewedPct(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">حالة التحقق</label>
                <select
                  value={validationStatus}
                  onChange={(e) => setValidationStatus(e.target.value as ValidationStatus)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(VALIDATION_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isIndependentTestSet}
                onChange={(e) => setIsIndependentTestSet(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              تم الاختبار على مجموعة بيانات عراقية مستقلة لم تُستخدم في التدريب
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                ملاحظات التجربة وتحليل الأخطاء
              </label>
              <textarea
                rows={3}
                maxLength={1500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'جاري الحفظ...' : 'حفظ التجربة'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}