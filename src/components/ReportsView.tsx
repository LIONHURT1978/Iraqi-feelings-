import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Printer,
  Save,
} from 'lucide-react';
import {
  computeClassDistribution,
  computeCohenKappa,
  downloadTextFile,
} from '../lib/metrics';
import {
  ACADEMIC_DISCLAIMER,
  MODEL_FAMILY_LABELS,
  type CorpusPhrase,
  type ModelExperiment,
  type PlatformLevel,
  type ResearchReport,
} from '../types/emo6';
import { AcademicNoticeBanner } from './AcademicNoticeBanner';

interface Props {
  corpus: CorpusPhrase[];
  experiments: ModelExperiment[];
  reports: ResearchReport[];
  level: PlatformLevel;
  onSaveReport: (report: Omit<ResearchReport, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
}

export function ReportsView({
  corpus,
  experiments,
  reports,
  level,
  onSaveReport,
}: Props) {
  const [title, setTitle] = useState(
    level === 'institutional'
      ? 'التقرير الدوري لتحليل مشاعر مشتركي الطاقة'
      : 'تقرير تقييم إطار EMO-6 على اللهجة العراقية'
  );
  const [organization, setOrganization] = useState(
    level === 'institutional'
      ? 'قطاع توزيع الطاقة — الوحدة التحليلية'
      : 'مختبر أبحاث اللسانيات الحاسوبية'
  );
  const [periodLabel, setPeriodLabel] = useState('الربع الرابع 2026');
  const [methodologyNotes, setMethodologyNotes] = useState(
    'اعتمدت الدراسة تصنيف EMO-6 سداسي الفئات مع فصل مجموعة الاختبار عن بيانات التدريب، ومراجعة مزدوجة من محكمين مستقلين لرصد التداخل بين الإجهاد والإحباط.'
  );
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const kappaStats = useMemo(() => computeCohenKappa(corpus), [corpus]);
  const distribution = useMemo(() => computeClassDistribution(corpus), [corpus]);
  const verifiedCount = useMemo(
    () => corpus.filter((p) => p.status === 'verified').length,
    [corpus]
  );
  const verifiedPct =
    corpus.length > 0 ? Math.round((verifiedCount / corpus.length) * 1000) / 10 : 0;
  const bestExp = useMemo(
    () =>
      experiments.length > 0
        ? [...experiments].sort((a, b) => b.macroF1 - a.macroF1)[0]
        : null,
    [experiments]
  );

  // Academic EMO-6 Validity Checklist
  const checklist = [
    {
      label: 'حجم مجموعة بيانات كافٍ (≥ 1000 عبارة عراقية موسومة)',
      passed: corpus.length >= 1000,
      detail: `الحالي: ${corpus.length.toLocaleString('en-US')} عبارة`,
    },
    {
      label: 'مراجعة بشرية شاملة للمجموعة (≥ 95% موثّق)',
      passed: verifiedPct >= 95,
      detail: `الحالي: ${verifiedPct}%`,
    },
    {
      label: 'معامل اتفاق المحكمين مقبول (Cohen κ ≥ 0.75)',
      passed: kappaStats.kappa !== null && kappaStats.kappa >= 0.75,
      detail:
        kappaStats.kappa !== null ? `الحالي: κ = ${kappaStats.kappa.toFixed(3)}` : 'لم يُحسب بعد',
    },
    {
      label: 'وجود تجربة مختبرة على مجموعة عراقية مستقلة تماماً',
      passed: experiments.some((e) => e.isIndependentTestSet),
      detail: experiments.some((e) => e.isIndependentTestSet)
        ? 'متحقق ضمن التجارب'
        : 'غير متحقق بعد',
    },
  ];

  const allGatesPassed = checklist.every((c) => c.passed);

  const generatedMarkdown = useMemo(() => {
    const expRows = experiments
      .map(
        (e) =>
          `| ${e.title} | ${MODEL_FAMILY_LABELS[e.modelFamily]} | ${(e.accuracy * 100).toFixed(1)}% | ${(e.macroF1 * 100).toFixed(1)}% | ${e.cohenKappa.toFixed(3)} | ${e.isIndependentTestSet ? 'مستقل' : 'أولي'} |`
      )
      .join('\n');

    const distRows = distribution
      .map((d) => `| ${d.labelAr} | ${d.count} | ${d.pct}% |`)
      .join('\n');

    return `# ${title}

- **الجهة:** ${organization}
- **الفترة:** ${periodLabel}
- **حالة التحقق من إطار EMO-6:** ${allGatesPassed ? 'مكتمل الشروط الأولية' : 'نتائج أولية قيد الاستكمال'}

> ${ACADEMIC_DISCLAIMER}

## 1. ملخص مجموعة البيانات
- إجمالي العبارات: ${corpus.length}
- العبارات الموثّقة بشرياً: ${verifiedCount} (${verifiedPct}%)
- معامل اتفاق المحكمين (Cohen's Kappa): ${kappaStats.kappa !== null ? kappaStats.kappa.toFixed(3) : 'غير متاح'}

| الفئة (EMO-6) | العدد | النسبة |
| --- | ---: | ---: |
${distRows}

## 2. مقارنة النماذج
| التجربة | النموذج | Accuracy | Macro F1 | Kappa κ | الاختبار |
| --- | --- | ---: | ---: | ---: | --- |
${expRows || '| لا توجد تجارب مسجلة | — | — | — | — | — |'}

## 3. الملاحظات المنهجية
${methodologyNotes}
`;
  }, [
    title,
    organization,
    periodLabel,
    allGatesPassed,
    corpus.length,
    verifiedCount,
    verifiedPct,
    kappaStats.kappa,
    distribution,
    experiments,
    methodologyNotes,
  ]);

  const handleSave = async () => {
    setBusy(true);
    setSavedMsg('');
    try {
      await onSaveReport({
        title: title.trim() || 'تقرير بحثي EMO-6',
        level: level === 'institutional' ? 'institutional' : 'research',
        organization: organization.trim().slice(0, 160),
        periodLabel: periodLabel.trim().slice(0, 80),
        summary: `تقرير موثّق يتضمن ${corpus.length} عبارة (نسبة المراجعة البشرية ${verifiedPct}%) وأعلى Macro F1 يساوي ${bestExp ? (bestExp.macroF1 * 100).toFixed(1) : 0}%.`,
        methodologyNotes: methodologyNotes.trim().slice(0, 2500),
        emo6DisclaimerAccepted: true,
        corpusSize: corpus.length,
        verifiedPct,
        bestMacroF1: bestExp ? bestExp.macroF1 : 0,
      });
      setSavedMsg('تم حفظ التقرير الموثّق بنجاح.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 no-print">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            التوثيق البحثي وبوابة الاعتماد
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            التقارير البحثية الموثّقة
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            إعداد تقارير أكاديمية ومؤسسية قابلة للطباعة والتصدير، مع التحقق من شروط
            سلامة إطار EMO-6 قبل اعتماد أي استنتاج.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                generatedMarkdown,
                `emo6-report-${Date.now()}.md`,
                'text/markdown;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            تصدير Markdown
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            طباعة / PDF
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {busy ? 'جاري الحفظ...' : 'حفظ التقرير'}
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900 no-print">
          {savedMsg}
        </div>
      )}

      {/* EMO-6 Academic Validation Gate */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              بوابة التحقق الأكاديمي من صحة إطار EMO-6
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تبقى النتائج «أولية» حتى تستوفي الشروط الأربعة التالية مجتمعة.
            </p>
          </div>
          <span
            className={`text-xs font-semibold ${
              allGatesPassed ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {allGatesPassed ? 'مستوفٍ للشروط الأولية' : 'قيد الاستكمال — نتائج أولية'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {checklist.map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 bg-slate-50/60"
            >
              {item.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-medium text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Printable Report Preview */}
      <article className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-5 border-b border-slate-200 no-print">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">عنوان التقرير</label>
            <input
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">الجهة البحثية / المؤسسة</label>
            <input
              type="text"
              maxLength={160}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">الفترة الزمنية</label>
            <input
              type="text"
              maxLength={80}
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <header className="space-y-2 pb-4 border-b border-slate-200">
          <p className="text-xs text-slate-500">
            {organization} · {periodLabel}
          </p>
          <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
        </header>

        <AcademicNoticeBanner />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border border-slate-200">
            <p className="text-xs text-slate-500">حجم المجموعة</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {corpus.length}
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200">
            <p className="text-xs text-slate-500">المراجعة البشرية</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {verifiedPct}%
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200">
            <p className="text-xs text-slate-500">اتفاق المحكمين (κ)</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {kappaStats.kappa !== null ? kappaStats.kappa.toFixed(3) : '—'}
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200">
            <p className="text-xs text-slate-500">أعلى Macro F1</p>
            <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {bestExp ? `${(bestExp.macroF1 * 100).toFixed(1)}%` : '—'}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900">توزيع فئات EMO-6</h3>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-right font-medium">الفئة</th>
                  <th className="py-2.5 px-4 text-left font-medium">العدد</th>
                  <th className="py-2.5 px-4 text-left font-medium">النسبة المئوية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {distribution.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 px-4 text-slate-800">{row.labelAr}</td>
                    <td dir="ltr" className="py-2 px-4 text-left font-mono tabular-nums text-slate-700">
                      {row.count}
                    </td>
                    <td dir="ltr" className="py-2 px-4 text-left font-mono tabular-nums text-slate-700">
                      {row.pct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-semibold text-slate-900">الملاحظات المنهجية والقيود</h3>
          <textarea
            rows={4}
            maxLength={2500}
            value={methodologyNotes}
            onChange={(e) => setMethodologyNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-700 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </article>

      {/* Archive */}
      {reports.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              أرشيف التقارير المحفوظة ({reports.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{rep.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {rep.organization} · {rep.periodLabel} · {rep.corpusSize} عبارة · Macro F1 {(rep.bestMacroF1 * 100).toFixed(1)}%
                  </p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  {rep.level === 'institutional' ? 'مؤسسي' : 'بحثي'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
