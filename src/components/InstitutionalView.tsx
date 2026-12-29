import { useState } from 'react';
import { Plus, ShieldCheck, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMO_ENERGY_FORECAST, DEMO_REGION_PRESSURE } from '../data/demoData';
import {
  EMO6_LIST,
  EMO6_MAP,
  ENERGY_CATEGORY_LABELS,
  ENERGY_REGION_LABELS,
  FEEDBACK_STATUS_LABELS,
  ROLE_LABELS,
  SEVERITY_LABELS,
  type Emo6Class,
  type EnergyCategory,
  type EnergyFeedbackRecord,
  type EnergyRegion,
  type FeedbackSeverity,
  type FeedbackStatus,
  type UserProfile,
  type UserRole,
} from '../types/emo6';

interface Props {
  feedback: EnergyFeedbackRecord[];
  userProfile: UserProfile | null;
  onAddFeedback: (item: {
    region: EnergyRegion;
    category: EnergyCategory;
    summary: string;
    primaryEmotion: Emo6Class;
    severity: FeedbackSeverity;
  }) => Promise<void>;
  onUpdateFeedbackStatus: (id: string, status: FeedbackStatus) => Promise<void>;
  onUpdateSelfRole?: (role: UserRole) => Promise<void>;
  isAdmin: boolean;
}

const PERMISSION_MATRIX: {
  capability: string;
  admin: boolean;
  researcher: boolean;
  annotator: boolean;
  institutional: boolean;
}[] = [
  {
    capability: 'تحليل الجمل العراقية وحفظ النتائج',
    admin: true,
    researcher: true,
    annotator: true,
    institutional: true,
  },
  {
    capability: 'استيراد وتصدير دفعات العبارات الموسومة',
    admin: true,
    researcher: true,
    annotator: false,
    institutional: false,
  },
  {
    capability: 'التحكيم البشري المزدوج وتعديل حالة التوثيق',
    admin: true,
    researcher: true,
    annotator: true,
    institutional: false,
  },
  {
    capability: 'تسجيل ومقارنة تجارب تدريب النماذج',
    admin: true,
    researcher: true,
    annotator: false,
    institutional: false,
  },
  {
    capability: 'إدارة بلاغات وتنبؤات مزودي الطاقة (المستوى 3)',
    admin: true,
    researcher: false,
    annotator: false,
    institutional: true,
  },
  {
    capability: 'إدارة الصلاحيات وتعديل أدوار المستخدمين',
    admin: true,
    researcher: false,
    annotator: false,
    institutional: false,
  },
];

export function InstitutionalView({
  feedback,
  userProfile,
  onAddFeedback,
  onUpdateFeedbackStatus,
  isAdmin,
}: Props) {
  const [regionFilter, setRegionFilter] = useState<'all' | EnergyRegion>('all');
  const [showModal, setShowModal] = useState(false);
  const [region, setRegion] = useState<EnergyRegion>('baghdad');
  const [category, setCategory] = useState<EnergyCategory>('outage');
  const [summary, setSummary] = useState('');
  const [primaryEmotion, setPrimaryEmotion] = useState<Emo6Class>('frustration');
  const [severity, setSeverity] = useState<FeedbackSeverity>('high');
  const [busy, setBusy] = useState(false);

  const visibleFeedback = feedback.filter((f) =>
    regionFilter === 'all' ? true : f.region === regionFilter
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (summary.trim().length < 2) return;
    setBusy(true);
    try {
      await onAddFeedback({
        region,
        category,
        summary: summary.trim().slice(0, 400),
        primaryEmotion,
        severity,
      });
      setSummary('');
      setShowModal(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            المستوى الثالث · مزودو الطاقة والكهرباء
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">
            التشغيل المؤسسي والتنبؤات الدورية
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            متابعة مؤشرات الرضا والإحباط عبر المحافظات، وإدارة شكاوى المشتركين، وتنظيم
            الصلاحيات المستقلة للفرق البحثية والمؤسسية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          تسجيل بلاغ مشترك
        </button>
      </div>

      {/* Forecast & Regional Pressure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                الاتجاه الفعلي والتنبؤ الدوري لمشاعر المشتركين
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                تقديرات دورية توضيحية لمؤشر الإحباط مقابل الرضا والأمل (أيلول فعلي — آذار تنبؤ)
              </p>
            </div>
          </div>

          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={DEMO_ENERGY_FORECAST}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="gradFrust" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DC2626" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#DC2626" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradPos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fill: '#334155', fontSize: 12 }} />
                <YAxis
                  domain={[0, 80]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="frustrationIndex"
                  name="مؤشر الإحباط والغضب"
                  stroke="#DC2626"
                  strokeWidth={2}
                  fill="url(#gradFrust)"
                />
                <Area
                  type="monotone"
                  dataKey="positiveIndex"
                  name="مؤشر الأمل والرضا"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#gradPos)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ضغط البلاغات حسب المحافظة
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              ملخص دوري لمتوسط زمن الاستجابة ونسبة الشكاوى السلبية
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 text-right font-medium">المحافظة</th>
                  <th className="py-2.5 px-3 text-left font-medium">البلاغات</th>
                  <th className="py-2.5 px-3 text-left font-medium">الإحباط</th>
                  <th className="py-2.5 px-3 text-left font-medium">الاستجابة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DEMO_REGION_PRESSURE.map((row) => (
                  <tr key={row.region} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {row.label}
                    </td>
                    <td dir="ltr" className="py-2.5 px-3 text-left font-mono tabular-nums text-slate-700">
                      {row.tickets.toLocaleString('en-US')}
                    </td>
                    <td
                      dir="ltr"
                      className={`py-2.5 px-3 text-left font-mono tabular-nums font-medium ${
                        row.frustrationPct >= 45 ? 'text-red-700' : 'text-slate-700'
                      }`}
                    >
                      {row.frustrationPct}%
                    </td>
                    <td dir="ltr" className="py-2.5 px-3 text-left font-mono tabular-nums text-slate-600">
                      {row.avgResponseHours} س
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Feedback Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            سجل شكاوى ومشاعر المشتركين ({visibleFeedback.length})
          </h2>
          <select
            aria-label="تصفية حسب المحافظة"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as 'all' | EnergyRegion)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700"
          >
            <option value="all">جميع المحافظات</option>
            {Object.entries(ENERGY_REGION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 text-right font-medium">ملخص البلاغ</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">المحافظة / الفئة</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">الشعور</th>
                <th className="py-3 px-3 text-right font-medium whitespace-nowrap">الخطورة</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleFeedback.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 text-slate-800 max-w-md">{item.summary}</td>
                  <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                    {ENERGY_REGION_LABELS[item.region]} · {ENERGY_CATEGORY_LABELS[item.category]}
                  </td>
                  <td
                    className="py-3 px-3 text-xs font-medium whitespace-nowrap"
                    style={{ color: EMO6_MAP[item.primaryEmotion].color }}
                  >
                    {EMO6_MAP[item.primaryEmotion].labelAr}
                  </td>
                  <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                    <span
                      className={
                        item.severity === 'critical'
                          ? 'text-red-700'
                          : item.severity === 'high'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }
                    >
                      {SEVERITY_LABELS[item.severity]}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label="تحديث حالة البلاغ"
                      value={item.status}
                      onChange={(e) =>
                        void onUpdateFeedbackStatus(item.id, e.target.value as FeedbackStatus)
                      }
                      className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                    >
                      {Object.entries(FEEDBACK_STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Independent RBAC Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              مصفوفة الصلاحيات المستقلة (RBAC)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            دورك الحالي:{' '}
            <strong className="text-slate-900">
              {userProfile ? ROLE_LABELS[userProfile.role] : 'ضيف (وضع تجريبي)'}
            </strong>
            {isAdmin ? ' · صلاحية إدارية كاملة' : ''}
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 px-4 text-right font-medium">الصلاحية / العملية</th>
                <th className="py-2.5 px-3 text-center font-medium">مدير النظام</th>
                <th className="py-2.5 px-3 text-center font-medium">باحث رئيسي</th>
                <th className="py-2.5 px-3 text-center font-medium">موثّق لغوي</th>
                <th className="py-2.5 px-3 text-center font-medium">محلل مؤسسي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="py-2.5 px-4 text-slate-800">{row.capability}</td>
                  {[row.admin, row.researcher, row.annotator, row.institutional].map(
                    (allowed, idx) => (
                      <td
                        key={idx}
                        className={`py-2.5 px-3 text-center text-xs font-medium ${
                          allowed ? 'text-emerald-700' : 'text-slate-300'
                        }`}
                      >
                        {allowed ? 'مصرّح' : '—'}
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Feedback Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                تسجيل بلاغ مشترك جديد
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">المحافظة</label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as EnergyRegion)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(ENERGY_REGION_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">الفئة</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EnergyCategory)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(ENERGY_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">الشعور المرصود</label>
                <select
                  value={primaryEmotion}
                  onChange={(e) => setPrimaryEmotion(e.target.value as Emo6Class)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {EMO6_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">الأولوية</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as FeedbackSeverity)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {Object.entries(SEVERITY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">ملخص البلاغ</label>
              <textarea
                required
                minLength={2}
                maxLength={400}
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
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
                {busy ? 'جاري الحفظ...' : 'تسجيل البلاغ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
