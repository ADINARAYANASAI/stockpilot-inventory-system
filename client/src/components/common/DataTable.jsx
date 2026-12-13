import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { EmptyState, LoadingState } from './States';

export default function DataTable({
  columns,
  data,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new record.',
  emptyAction = null,
  sortBy = '',
  sortOrder = 'desc',
  onSort = null,
  rowKey = (row) => row._id || row.id,
}) {
  if (loading) {
    return <LoadingState message="Loading records..." />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            {columns.map((col) => {
              const isSorted = col.sortKey && sortBy === col.sortKey;
              return (
                <th
                  key={col.key}
                  className={`px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.className || ''}`}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.sortKey || col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-800 transition-colors"
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {data.map((row, idx) => (
            <tr
              key={rowKey(row, idx)}
              className="hover:bg-slate-50/70 transition-colors"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3 py-2.5 text-sm text-slate-700 ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.cellClassName || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
