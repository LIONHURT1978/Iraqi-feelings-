import { BookOpen } from 'lucide-react';
import { ACADEMIC_DISCLAIMER } from '../types/emo6';

interface Props {
  compact?: boolean;
}

export function AcademicNoticeBanner({ compact = false }: Props) {
  return (
    <div
      role="note"
      className={`border border-slate-200 bg-slate-100/70 rounded-lg text-slate-700 ${
        compact ? 'px-4 py-2.5 text-xs' : 'px-5 py-3.5 text-sm'
      }`}
    >
      <div className="flex items-start gap-3">
        <BookOpen className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-900">ملاحظة أكاديمية: </span>
          {ACADEMIC_DISCLAIMER.replace(/^ملاحظة أكاديمية:\s*/, '')}
        </p>
      </div>
    </div>
  );
}
