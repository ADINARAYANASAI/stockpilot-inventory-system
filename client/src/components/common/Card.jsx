export function Card({ children, className = '' }) {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/90 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return (
    <div
      className={`px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, subtitle = '', className = '' }) {
  return (
    <div className={className}>
      <h3 className="text-sm font-semibold text-slate-900">{children}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
