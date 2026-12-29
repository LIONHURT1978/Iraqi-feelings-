import { useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  Database,
  Loader2,
  Send,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXAMPLE_IRAQI_SENTENCES } from '../data/demoData';
import {
  DIALECT_LABELS,
  DOMAIN_LABELS,
  EMO6_LIST,
  EMO6_MAP,
  type AnalysisDomain,
  type AnalysisResult,
  type DialectRegion,
} from '../types/emo6';
import { AcademicNoticeBanner } from './AcademicNoticeBanner';

interface Props {
  onSaveAnalysis: (result: AnalysisResult) => Promise<void>;
  onAddToCorpus: (result: AnalysisResult) => Promise<void>;
  savedAnalyses: AnalysisResult[];
  isSignedIn: boolean;
  level: 'demo' | 'research' | 'institutional';
}

const DEFAULT_SENTENCE = 'والله تعبت من المادة، كل ما أقرأ الموضوع ما أفهمه';

export function AnalyzerView({
  onSaveAnalysis,
  onAddToCorpus,
  savedAnalyses,
  isSignedIn,
  level,
}: Props) {
  const [text, setText] = useState(DEFAULT_SENTENCE);
  const [domain, setDomain] = useState<AnalysisDomain>('education');
  const [dialectRegion, setDialectRegion] = useState<DialectRegion | 'auto'>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [savingState, setSavingState] = useState<'idle' | 'saved' | 'added'>('idle');
  const [copied, setCopied] = useState(false);

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = text.trim();
    if (cleaned.length < 2) {
      setError('يرجى إدخال جملة عراقية لا تقل عن حرفين.');
      return;
    }

    setLoading(true);
    setError('');
    setSavingState('idle');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleaned,
          domain,
          dialectRegion,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'تعذر تنفيذ التحليل على الخادم.');
      }

      setResult(payload as AnalysisResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء الاتصال بخدمة التحليل.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    try {
      await onSaveAnalysis(result);
      setSavingState('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التحليل.');
    }
  };

  const handleAddCorpus = async () => {
    if (!result) return;
    try {
      await onAddToCorpus(result);
      setSavingState('added');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة العبارة إلى المجموعة.');
    }
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const primary = EMO6_MAP[result.primaryEmotion];
    const secondary =
      result.secondaryEmotion !== 'none'
        ? EMO6_MAP[result.secondaryEmotion].labelAr
        : 'لا يوجد';
    const summary = [
      `الجملة: ${result.inputText}`,
      `الشعور الأساسي (EMO-6): ${primary.labelAr}`,
      `الشعور الثانوي: ${secondary}`,
      `درجة الثقة: ${(result.confidence * 100).toFixed(1)}%`,
      `التفسير اللغوي: ${result.linguisticExplanation}`,
      `الاستجابة المقترحة: ${result.educationalResponse.empatheticReply}`,
    ].join('\n');

    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const chartData = result
    ? EMO6_LIST.map((m) => ({
        id: m.id,
        labelAr: m.labelAr,
        scorePct: Math.round((result.probabilityDistribution[m.id] || 0) * 1000) / 10,
        color: m.color,
      })).sort((a, b) => b.scorePct - a.scorePct)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            التحليل اللغوي والوجداني التفاعلي
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            محلل الجمل العراقية (EMO-6)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            أدخل عبارة باللهجة العراقية للحصول على درجات النموذج، ومدى الثقة، والتفسير
            اللهجي، واستجابة تعليمية أو خدمية ملائمة.
          </p>
        </div>
      </div>

      {/* Input Workbench */}
      <form
        onSubmit={handleAnalyze}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="space-y-2">
          <label
            htmlFor="iraqi-sentence"
            className="block text-sm font-medium text-slate-900"
          >
            الجملة العراقية
          </label>
          <textarea
            id="iraqi-sentence"
            rows={3}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="مثال: والله تعبت من المادة، كل ما أقرأ الموضوع ما أفهمه"
            className="w-full rounded-lg border border-slate-300 bg-slate-50/60 px-4 py-3 text-base text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 leading-relaxed resize-y"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="tabular-nums">{text.length} / 1000 حرف</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span>أمثلة سريعة:</span>
              {EXAMPLE_IRAQI_SENTENCES.slice(0, 4).map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setText(ex.text);
                    setDomain(ex.domain);
                  }}
                  className="text-teal-700 hover:text-teal-900 underline-offset-4 hover:underline cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-xl">
            <div className="space-y-1.5">
              <label htmlFor="analysis-domain" className="block text-xs font-medium text-slate-600">
                السياق
              </label>
              <select
                id="analysis-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value as AnalysisDomain)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
              >
                <option value="education">تعليمي / أكاديمي</option>
                <option value="energy">مزودو الطاقة والكهرباء</option>
                <option value="general">تواصل عام</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="dialect-hint" className="block text-xs font-medium text-slate-600">
                اللهجة الفرعية (اختياري)
              </label>
              <select
                id="dialect-hint"
                value={dialectRegion}
                onChange={(e) => setDialectRegion(e.target.value as DialectRegion | 'auto')}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
              >
                <option value="auto">اكتشاف تلقائي</option>
                <option value="baghdadi">بغدادية</option>
                <option value="southern">جنوبية</option>
                <option value="mosuli">موصلية</option>
                <option value="western">غربية</option>
                <option value="general">عراقية عامة</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 h-10 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                جاري التحليل اللغوي...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                تحليل الجملة
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}
      </form>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Top Verdict Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="space-y-2">
                <p className="text-xs text-slate-500">
                  {DOMAIN_LABELS[result.domain]} · لهجة{' '}
                  {DIALECT_LABELS[result.detectedDialectRegion]} · تقييم أولي عبر{' '}
                  {result.modelUsed}
                </p>
                <h2 className="text-xl font-semibold text-slate-900">
                  الشعور الأساسي المحتمل:{' '}
                  <span style={{ color: EMO6_MAP[result.primaryEmotion].color }}>
                    {EMO6_MAP[result.primaryEmotion].labelAr}
                  </span>
                </h2>
                <p className="text-sm text-slate-600">
                  الشعور الثانوي:{' '}
                  <span className="font-medium text-slate-900">
                    {result.secondaryEmotion !== 'none'
                      ? EMO6_MAP[result.secondaryEmotion].labelAr
                      : 'لا يوجد تداخل ثانوي بارز'}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'تم النسخ' : 'نسخ الملخص'}
                </button>
                <button
                  type="button"
                  onClick={handleAddCorpus}
                  disabled={savingState === 'added'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5" />
                  {savingState === 'added' ? 'أُضيفت للمجموعة' : 'إضافة للمجموعة الموسومة'}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={savingState === 'saved'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {savingState === 'saved'
                    ? 'تم الحفظ'
                    : isSignedIn && level !== 'demo'
                      ? 'حفظ في السجل البحثي'
                      : 'حفظ في الجلسة'}
                </button>
              </div>
            </div>

            {/* Key Numeric Indicators */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-xs text-slate-500">مدى ثقة النموذج</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                  {(result.confidence * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {result.confidence >= 0.78
                    ? 'ثقة عالية نسبياً'
                    : result.confidence >= 0.58
                      ? 'ثقة متوسطة — يُنصح بالمراجعة'
                      : 'ثقة منخفضة — تحكيم بشري لازم'}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-xs text-slate-500">القطبية الوجدانية (Valence)</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                  {result.valence > 0 ? `+${result.valence.toFixed(2)}` : result.valence.toFixed(2)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">النطاق: 1.00- إلى 1.00+</p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-xs text-slate-500">الاستثارة / الحدة (Arousal)</p>
                <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                  {(result.arousal * 100).toFixed(0)}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">شدة الانفعال المرصودة</p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-xs text-slate-500">مؤشر الغموض والتداخل</p>
                <p className="text-base font-semibold text-slate-900 mt-2">
                  {result.ambiguityFlag ? 'يحتوي على تداخل أو غموض' : 'دلالة واضحة نسبياً'}
                </p>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {result.ambiguityNote || 'لم تُرصد سخرية أو تناقض دلالي.'}
                </p>
              </div>
            </div>

            {/* Probability Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  درجات النموذج عبر فئات إطار EMO-6
                </h3>
                <div className="h-64 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="labelAr"
                        width={105}
                        tick={{ fill: '#1E293B', fontSize: 12 }}
                      />
                      <Tooltip
                        cursor={{ fill: '#F8FAFC' }}
                        contentStyle={{
                          borderRadius: 8,
                          borderColor: '#E2E8F0',
                          fontSize: 12,
                          direction: 'rtl',
                          textAlign: 'right',
                        }}
                        formatter={(value: unknown) => [`${String(value)}%`, 'الاحتمال']}
                      />
                      <Bar dataKey="scorePct" radius={[0, 6, 6, 0]} barSize={22}>
                        {chartData.map((item) => (
                          <Cell key={item.id} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  التوزيع الرقمي الدقيق
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3 text-right font-medium">الفئة</th>
                        <th className="py-2.5 px-3 text-left font-medium">الاحتمال</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {chartData.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            {item.labelAr}
                          </td>
                          <td
                            dir="ltr"
                            className="py-2.5 px-3 text-left font-mono tabular-nums text-slate-700"
                          >
                            {item.scorePct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Linguistic Analysis & Educational Response */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  التفسير اللغوي واللهجي
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  تفكيك المؤشرات الصرفية والتداولية في الجملة العراقية
                </p>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {result.linguisticExplanation}
              </p>

              {result.linguisticMarkers && result.linguisticMarkers.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3 text-right font-medium">العبارة</th>
                        <th className="py-2.5 px-3 text-right font-medium">الدور اللغوي</th>
                        <th className="py-2.5 px-3 text-right font-medium">الأثر العاطفي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.linguisticMarkers.map((m, idx) => (
                        <tr key={`${m.phrase}-${idx}`}>
                          <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                            «{m.phrase}»
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{m.role}</td>
                          <td className="py-2.5 px-3 text-slate-700">{m.affectiveEffect}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-teal-700 font-medium">
                    الاستجابة {domain === 'energy' ? 'المؤسسية المقترحة' : 'التعليمية المناسبة'}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    {result.educationalResponse.strategyTitle}
                  </h3>
                </div>

                <div className="p-4 rounded-lg bg-teal-50/60 border border-teal-100 text-sm text-slate-800 leading-relaxed">
                  {result.educationalResponse.empatheticReply}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    خطوات عملية موصى بها:
                  </p>
                  <ol className="space-y-2 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
                    {result.educationalResponse.actionSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>مستوى الأولوية والمتابعة</span>
                <span className="font-medium text-slate-900">
                  {result.educationalResponse.escalationLevel === 'priority'
                    ? 'أولوية عالية'
                    : result.educationalResponse.escalationLevel === 'supportive'
                      ? 'متابعة داعمة'
                      : 'متابعة اعتيادية'}
                </span>
              </div>
            </div>
          </div>

          <AcademicNoticeBanner compact />
        </div>
      )}

      {/* Recent Saved Analyses */}
      {savedAnalyses.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              سجل التحليلات المحفوظة ({savedAnalyses.length})
            </h3>
            <span className="text-xs text-slate-500">
              {isSignedIn && level !== 'demo' ? 'متزامن مع قاعدة البيانات' : 'محفوظ في الجلسة'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-right font-medium">الجملة</th>
                  <th className="py-2.5 px-4 text-right font-medium">الشعور</th>
                  <th className="py-2.5 px-4 text-right font-medium">الثقة</th>
                  <th className="py-2.5 px-4 text-right font-medium">السياق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedAnalyses.slice(0, 8).map((item, idx) => (
                  <tr
                    key={item.id || `${item.inputText.slice(0, 12)}-${idx}`}
                    onClick={() => setResult(item)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-slate-800 max-w-md truncate">
                      {item.inputText}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {EMO6_MAP[item.primaryEmotion].labelAr}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {(item.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {DOMAIN_LABELS[item.domain]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
