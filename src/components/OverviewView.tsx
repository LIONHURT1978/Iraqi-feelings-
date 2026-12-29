import {
  ArrowLeft,
  BarChart3,
  Building2,
  Database,
  FlaskConical,
  MessageSquareText,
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
import { computeClassDistribution, computeCohenKappa } from '../lib/metrics';
import {
  LEVEL_META,
  type CorpusPhrase,
  type ModelExperiment,
  type PlatformLevel,
  type ViewId,
} from '../types/emo6';
import { AcademicNoticeBanner } from './AcademicNoticeBanner';

interface Props {
  level: PlatformLevel;
  onChangeLevel: (level: PlatformLevel) => void;
  onNavigate: (view: ViewId) => void;
  corpus: CorpusPhrase[];
  experiments: ModelExperiment[];
  isSignedIn: boolean;
  onRequestSignIn: () => void;
}

export function OverviewView({
  level,
  onChangeLevel,
  onNavigate,
  corpus,
  experiments,
  isSignedIn,
  onRequestSignIn,
}: Props) {
  const distribution = computeClassDistribution(corpus);
  const verifiedCount = corpus.filter((p) => p.status === 'verified').length;
  const verifiedPct =
    corpus.length > 0 ? Math.round((verifiedCount / corpus.length) * 1000) / 10 : 0;
  const kappaStats = computeCohenKappa(corpus);
  const bestExp =
    experiments.length > 0
      ? [...experiments].sort((a, b) => b.macroF1 - a.macroF1)[0]
      : null;

  const tiers: {
    id: PlatformLevel;
    icon: typeof FlaskConical;
    title: string;
    audience: string;
    desc: string;
    action: string;
    targetView: ViewId;
  }[] = [
    {
      id: 'demo',
      icon: FlaskConical,
      title: 'المستوى الأول: تشغيل تجريبي',
      audience: 'التحقق من عمل النظام',
      desc: 'بيانات تجريبية متكاملة لاختبار محلل الجمل العراقية، وجدول العبارات الموسومة، ومصفوفة الالتباس، وتدفق التقارير دون حاجة لتسجيل الدخول.',
      action: 'تفعيل المستوى التجريبي',
      targetView: 'analyzer',
    },
    {
      id: 'research',
      icon: Database,
      title: 'المستوى الثاني: تشغيل بحثي',
      audience: 'بيانات فعلية وحفظ دائم',
      desc: 'جمع واستيراد آلاف العبارات العراقية الموسومة يدوياً، وإجراء التحكيم المزدوج وحساب معامل كابا، وتوثيق تجارب مقارنة النماذج في قاعدة البيانات.',
      action: isSignedIn ? 'فتح ساحة البحث' : 'تسجيل الدخول للبحث الفعلي',
      targetView: 'corpus',
    },
    {
      id: 'institutional',
      icon: Building2,
      title: 'المستوى الثالث: تشغيل مؤسسي',
      audience: 'مزودو الطاقة والكهرباء',
      desc: 'إدارة صلاحيات مستقلة للفرق، ومتابعة شكاوى ومشاعر المشتركين حسب المحافظات، مع تنبؤات وتقارير تنفيذية دورية.',
      action: 'فتح مساحة مزودي الطاقة',
      targetView: 'institutional',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-teal-700">
            منصة EMO-6 · {LEVEL_META[level].badge}
          </p>
          <h1 className="text-2xl lg:text-3xl font-semibold text-slate-900 leading-tight">
            تحليل مشاعر اللهجة العراقية بين البحث اللغوي والتطبيق المؤسسي
          </h1>
          <p className="text-sm lg:text-base text-slate-600 leading-relaxed max-w-2xl">
            بيئة عربية متكاملة تتيح اختبار الجمل العراقية وتفسيرها لغوياً وتربوياً،
            وبناء مجموعة بيانات موسومة يدوياً، ومقارنة النماذج، وتقديم تقارير دورية
            لمزودي الطاقة.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareText className="w-4 h-4" />
            تحليل جملة عراقية
          </button>
          <button
            type="button"
            onClick={() => onNavigate('corpus')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            مجموعة البيانات
          </button>
        </div>
      </div>

      <AcademicNoticeBanner />

      {/* Three Platform Levels */}
      <section aria-labelledby="levels-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="levels-heading" className="text-lg font-semibold text-slate-900">
            مستويات تشغيل المنصة الثلاثة
          </h2>
          <span className="text-xs text-slate-500">
            المستوى النشط حالياً: {LEVEL_META[level].badge}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {tiers.map((tier) => {
            const Icon = tier.icon;
            const active = level === tier.id;
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between p-6 rounded-xl border bg-white transition-colors ${
                  active ? 'border-teal-700 ring-1 ring-teal-700/15' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Icon
                      className={`w-5 h-5 ${active ? 'text-teal-700' : 'text-slate-500'}`}
                    />
                    <span className="text-xs text-slate-500">
                      {active ? 'نشط حالياً' : tier.audience}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {tier.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{tier.desc}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      if (tier.id === 'research' && !isSignedIn) {
                        onChangeLevel('research');
                        onRequestSignIn();
                        return;
                      }
                      onChangeLevel(tier.id);
                      onNavigate(tier.targetView);
                    }}
                    className={`inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'text-teal-700 hover:text-teal-800'
                        : 'text-slate-700 hover:text-teal-700'
                    }`}
                  >
                    {tier.action}
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 divide-slate-200 lg:divide-x lg:divide-x-reverse">
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">العبارات في المجموعة الحالية</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {corpus.length.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-slate-500">
            {level === 'demo' ? 'عينة تجريبية' : 'بيانات بحثية محفوظة'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">نسبة المراجعة البشرية</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {verifiedPct}%
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {verifiedCount} موثّق بشرياً
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">معامل اتفاق المحكمين (κ)</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {kappaStats.kappa !== null ? kappaStats.kappa.toFixed(3) : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {kappaStats.dualAnnotatedCount} عبارة محكّمة مزدوجاً
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs text-slate-500">أعلى Macro F1 مسجل</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {bestExp ? `${(bestExp.macroF1 * 100).toFixed(1)}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 truncate">
            {bestExp ? `${bestExp.datasetVersion} · أولي` : 'لا توجد تجارب بعد'}
          </p>
        </div>
      </section>

      {/* Distribution & Quick Jump */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                توزيع العبارات وفق إطار EMO-6
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                توزيع الفئات الست داخل المجموعة المعروضة حالياً
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('experiments')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              مقارنة النماذج
            </button>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={distribution}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="labelAr"
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#E2E8F0',
                    fontSize: 12,
                    direction: 'rtl',
                    textAlign: 'right',
                  }}
                  formatter={(value: unknown) => [`${String(value)} عبارة`, 'العدد']}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {distribution.map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              الجملة المرجعية السريعة للتحقق
            </h2>
            <p className="text-base text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 leading-relaxed">
              «والله تعبت من المادة، كل ما أقرأ الموضوع ما أفهمه»
            </p>
            <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
              <p>
                يتضمن التحليل الكامل: المشاعر المحتملة عبر الفئات الست، ودرجات النموذج
                الموزونة، ومدى الثقة ومؤشر الالتباس، والتفسير اللغوي للمؤشرات العراقية،
                ثم استجابة تعليمية عملية قابلة للتطبيق.
              </p>
            </div>
          </div>

          <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors cursor-pointer"
            >
              جرّب التحليل الآن
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer"
            >
              بوابة التحقق الأكاديمي
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
