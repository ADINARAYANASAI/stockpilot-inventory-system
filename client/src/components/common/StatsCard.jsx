const ACCENTS = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  slate: 'bg-slate-100 text-slate-700',
};

export default function StatsCard({
  label,
  value,
  subtitle = '',
  icon: Icon,
  accent = 'indigo',
  onClick,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border border-slate-200/90 p-4 shadow-sm transition-colors ${
        onClick ? 'hover:border-indigo-300 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tracking-tight truncate">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-1 truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              ACCENTS[accent] || ACCENTS.indigo
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Tag>
  );
}
