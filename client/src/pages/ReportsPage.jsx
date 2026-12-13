import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import DataTable from '../components/common/DataTable';
import SearchBar from '../components/common/SearchBar';
import { ErrorState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as reportService from '../services/reportService';
import * as categoryService from '../services/categoryService';
import { downloadCsvBlob, formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const REPORT_TYPES = [
  { id: 'current-inventory', label: 'Current Inventory', hasCategory: true },
  { id: 'low-stock', label: 'Low-Stock Products', hasCategory: true },
  { id: 'out-of-stock', label: 'Out-of-Stock Products', hasCategory: true },
  { id: 'inventory-valuation', label: 'Inventory Valuation', hasCategory: true },
  { id: 'purchase-history', label: 'Purchase History', hasDates: true },
  { id: 'sales-history', label: 'Sales History', hasDates: true },
  { id: 'stock-movements', label: 'Stock Movements', hasDates: true },
  { id: 'category-inventory', label: 'Category-Wise Inventory' },
];

export default function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || 'current-inventory';
  const [reportType, setReportType] = useState(
    REPORT_TYPES.some((r) => r.id === initialType) ? initialType : 'current-inventory'
  );

  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    categoryService.getCategories().then(setCategories).catch(() => {});
  }, []);

  const activeConfig =
    REPORT_TYPES.find((r) => r.id === reportType) || REPORT_TYPES[0];

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportService.getReport(reportType, {
        search: debouncedSearch,
        startDate: activeConfig.hasDates ? startDate : '',
        endDate: activeConfig.hasDates ? endDate : '',
        category: activeConfig.hasCategory ? category : '',
      });
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reportType, debouncedSearch, startDate, endDate, category, activeConfig]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleSelectReport = (id) => {
    setReportType(id);
    setSearchParams({ type: id });
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await reportService.exportReportCsv(reportType, {
        search: debouncedSearch,
        startDate: activeConfig.hasDates ? startDate : '',
        endDate: activeConfig.hasDates ? endDate : '',
        category: activeConfig.hasCategory ? category : '',
      });
      const filename = `stockpilot-${reportType}-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;
      downloadCsvBlob(blob, filename);
      toast.success(`Exported ${filename}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  const tableColumns = (report?.columns || []).map((col) => ({
    key: col.key,
    header: col.header,
    render: (row) => {
      const val = row[col.key];
      if (
        [
          'costPrice',
          'sellingPrice',
          'costValuation',
          'retailValuation',
          'potentialMargin',
          'subtotal',
          'tax',
          'discount',
          'totalAmount',
          'costValue',
          'retailValue',
        ].includes(col.key)
      ) {
        return <span className="font-medium">{formatCurrency(val)}</span>;
      }
      return val ?? '—';
    },
  }));

  const summaryEntries = Object.entries(report?.summary || {});

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Inventory Reports & CSV Export
          </h2>
          <p className="text-xs text-slate-500">
            Generate real-time operational, valuation, and audit reports directly from MongoDB
          </p>
        </div>
        <Button onClick={handleExportCsv} loading={exporting}>
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Report Type Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {REPORT_TYPES.map((item) => {
          const active = item.id === reportType;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectReport(item.id)}
              className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors flex items-center gap-2 ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center gap-3">
          <CardTitle
            subtitle={
              report?.generatedAt
                ? `Generated ${formatDateTime(report.generatedAt)}`
                : 'Loading...'
            }
          >
            {report?.title || activeConfig.label}
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Filter report rows..."
              className="w-full sm:w-56"
            />
            {activeConfig.hasCategory && (
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            {activeConfig.hasDates && (
              <>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
                />
              </>
            )}
          </div>
        </CardHeader>

        {summaryEntries.length > 0 && (
          <CardContent className="border-b border-slate-100 bg-slate-50/50 py-3">
            <div className="flex flex-wrap gap-6">
              {summaryEntries.map(([key, value]) => {
                const label = key
                  .replace(/([A-Z])/g, ' $1')
                  .replace(/^./, (s) => s.toUpperCase());
                const isMoney =
                  key.toLowerCase().includes('value') ||
                  key.toLowerCase().includes('spend') ||
                  key.toLowerCase().includes('revenue') ||
                  key.toLowerCase().includes('margin');
                return (
                  <div key={key}>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                      {label}
                    </p>
                    <p className="text-base font-bold text-slate-900">
                      {isMoney ? formatCurrency(value) : formatNumber(value)}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        )}

        {error ? (
          <ErrorState message={error} onRetry={fetchReport} />
        ) : (
          <DataTable
            columns={tableColumns}
            data={report?.rows || []}
            loading={loading}
            rowKey={(row, idx) => `${reportType}-${idx}-${row.sku || row.poNumber || row.invoiceNumber || ''}`}
            emptyTitle="No matching rows for this report"
            emptyDescription="Try clearing the date range or search filter."
          />
        )}
      </Card>
    </div>
  );
}
