const TONES = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  demo: 'bg-violet-50 text-violet-700 border-violet-200',
};

export default function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function StockStatusBadge({ status }) {
  if (status === 'out_of_stock') {
    return <Badge tone="danger">Out of Stock</Badge>;
  }
  if (status === 'low_stock') {
    return <Badge tone="warning">Low Stock</Badge>;
  }
  return <Badge tone="success">In Stock</Badge>;
}

export function TransactionTypeBadge({ type }) {
  const map = {
    PURCHASE: { label: 'Purchase', tone: 'info' },
    SALE: { label: 'Sale', tone: 'success' },
    STOCK_IN: { label: 'Stock In', tone: 'success' },
    STOCK_OUT: { label: 'Stock Out', tone: 'warning' },
    ADJUSTMENT: { label: 'Adjustment', tone: 'neutral' },
    TRANSFER: { label: 'Transfer', tone: 'info' },
  };
  const cfg = map[type] || { label: type, tone: 'neutral' };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
