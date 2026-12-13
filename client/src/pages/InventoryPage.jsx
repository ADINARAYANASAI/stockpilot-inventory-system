import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge, {
  StockStatusBadge,
  TransactionTypeBadge,
} from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';
import Modal from '../components/common/Modal';
import { InputField, SelectField, TextareaField } from '../components/common/FormField';
import { ErrorState, LoadingState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as inventoryService from '../services/inventoryService';
import * as productService from '../services/productService';
import { formatDateTime } from '../utils/formatters';

export default function InventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'alerts' ? 'alerts' : 'history';

  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [alerts, setAlerts] = useState({ lowStock: [], outOfStock: [], counts: {} });
  const [products, setProducts] = useState([]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state: 'in' | 'out' | 'adjust' | 'transfer' | null
  const [actionMode, setActionMode] = useState(null);
  const [actionForm, setActionForm] = useState({
    productId: '',
    quantity: '1',
    newQuantity: '0',
    fromLocation: 'Main Warehouse',
    toLocation: 'Retail Floor',
    reason: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const res = await productService.getProducts({ limit: 100, sortBy: 'name', sortOrder: 'asc' });
      setProducts(res.items);
    } catch {
      // handled in UI if needed
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await inventoryService.getInventoryTransactions({
        search: debouncedSearch,
        type: typeFilter,
        startDate,
        endDate,
        page,
        limit: 12,
      });
      setTransactions(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, startDate, endDate, page]);

  const fetchAlerts = useCallback(async () => {
    setAlertsLoading(true);
    try {
      const data = await inventoryService.getStockAlerts();
      setAlerts(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAlertsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, typeFilter, startDate, endDate]);

  const openModal = (mode, preselectedProductId = '') => {
    const targetId = preselectedProductId || products[0]?._id || '';
    const selected = products.find((p) => p._id === targetId);
    setActionForm({
      productId: targetId,
      quantity: '1',
      newQuantity: String(selected?.stockQuantity ?? 0),
      fromLocation: 'Main Warehouse - Zone A',
      toLocation: 'Dispatch Bay - Zone B',
      reason: '',
      notes: '',
    });
    setActionMode(mode);
  };

  const selectedProduct = products.find((p) => p._id === actionForm.productId);

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (actionMode === 'in') {
        await inventoryService.stockIn({
          productId: actionForm.productId,
          quantity: Number(actionForm.quantity),
          reason: actionForm.reason,
          notes: actionForm.notes,
        });
        toast.success('Stock-in recorded successfully');
      } else if (actionMode === 'out') {
        await inventoryService.stockOut({
          productId: actionForm.productId,
          quantity: Number(actionForm.quantity),
          reason: actionForm.reason,
          notes: actionForm.notes,
        });
        toast.success('Stock-out recorded successfully');
      } else if (actionMode === 'adjust') {
        await inventoryService.adjustStock({
          productId: actionForm.productId,
          newQuantity: Number(actionForm.newQuantity),
          reason: actionForm.reason,
          notes: actionForm.notes,
        });
        toast.success('Stock level adjusted');
      } else if (actionMode === 'transfer') {
        await inventoryService.transferStock({
          productId: actionForm.productId,
          quantity: Number(actionForm.quantity),
          fromLocation: actionForm.fromLocation,
          toLocation: actionForm.toLocation,
          notes: actionForm.notes,
        });
        toast.success('Stock transfer recorded');
      }

      setActionMode(null);
      window.dispatchEvent(new CustomEvent('stockpilot:stock-updated'));
      await Promise.all([loadProducts(), fetchTransactions(), fetchAlerts()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (row) => (
        <div className="max-w-[190px]">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-900 truncate">
              {row.product?.name || 'Unknown Product'}
            </span>
            {row.isDemo && <Badge tone="demo">Demo</Badge>}
          </div>
          <p className="text-xs text-slate-500">{row.product?.sku || '—'}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <TransactionTypeBadge type={row.type} />,
    },
    {
      key: 'quantityDelta',
      header: 'Change',
      align: 'right',
      render: (row) => (
        <span
          className={`font-semibold ${
            row.quantityDelta > 0
              ? 'text-emerald-600'
              : row.quantityDelta < 0
              ? 'text-rose-600'
              : 'text-indigo-600'
          }`}
        >
          {row.quantityDelta > 0
            ? `+${row.quantityDelta}`
            : row.quantityDelta === 0
            ? `${row.quantity} moved`
            : row.quantityDelta}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Balance',
      align: 'right',
      render: (row) => (
        <span className="text-xs text-slate-600 whitespace-nowrap">
          {row.previousStock} → <strong className="text-slate-900">{row.newStock}</strong>
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reference / Reason',
      render: (row) => (
        <div className="max-w-[165px]">
          <p className="text-xs text-slate-700 truncate" title={row.reason || ''}>
            {row.reason || '—'}
          </p>
          {row.referenceNumber && (
            <p className="text-[11px] text-slate-400 truncate">
              Ref: {row.referenceNumber}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'performedBy',
      header: 'User',
      render: (row) => (
        <span className="text-xs text-slate-500">
          {row.performedBy?.name || 'System'}
        </span>
      ),
    },
  ];

  const modalTitle = {
    in: 'Stock In (Add Inventory)',
    out: 'Stock Out (Remove Inventory)',
    adjust: 'Manual Stock Adjustment',
    transfer: 'Record Stock Transfer',
  }[actionMode];

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Inventory Operations
          </h2>
          <p className="text-xs text-slate-500">
            Record stock movements, monitor alerts, and audit inventory changes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="success" size="sm" onClick={() => openModal('in')}>
            <ArrowDownCircle className="w-4 h-4" />
            Stock In
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openModal('out')}>
            <ArrowUpCircle className="w-4 h-4 text-rose-600" />
            Stock Out
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openModal('adjust')}>
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            Adjust
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openModal('transfer')}>
            <ArrowLeftRight className="w-4 h-4 text-slate-600" />
            Transfer
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSearchParams({})}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Movement History
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'alerts' })}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors inline-flex items-center gap-2 ${
            activeTab === 'alerts'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Stock Alerts</span>
          <Badge tone={(alerts.counts?.totalAlerts || 0) > 0 ? 'warning' : 'neutral'}>
            {alerts.counts?.totalAlerts || 0}
          </Badge>
        </button>
      </div>

      {activeTab === 'history' ? (
        <Card>
          <CardHeader className="flex-col lg:flex-row lg:items-center gap-3">
            <CardTitle subtitle="Every stock change is logged immutably">
              Inventory Ledger
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search SKU, product, ref..."
                className="w-full sm:w-52"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="">All Types</option>
                <option value="STOCK_IN">Stock In</option>
                <option value="STOCK_OUT">Stock Out</option>
                <option value="ADJUSTMENT">Adjustment</option>
                <option value="TRANSFER">Transfer</option>
                <option value="PURCHASE">Purchase</option>
                <option value="SALE">Sale</option>
              </select>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
                aria-label="Start date"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
                aria-label="End date"
              />
            </div>
          </CardHeader>

          {error ? (
            <ErrorState message={error} onRetry={fetchTransactions} />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={transactions}
                loading={loading}
                emptyTitle="No movement records"
                emptyDescription="Stock-in, stock-out, purchase, and sale movements will appear here."
              />
              <Pagination pagination={pagination} onPageChange={setPage} />
            </>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Out of Stock Card */}
          <Card>
            <CardHeader>
              <CardTitle subtitle="Products with zero units remaining">
                Out-of-Stock Products ({alerts.outOfStock?.length || 0})
              </CardTitle>
              <AlertTriangle className="w-5 h-5 text-rose-500" />
            </CardHeader>
            <CardContent className="p-0">
              {alertsLoading ? (
                <LoadingState message="Checking alerts..." />
              ) : alerts.outOfStock?.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {alerts.outOfStock.map((item) => (
                    <div
                      key={item._id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {item.name}
                          </p>
                          <StockStatusBadge status="out_of_stock" />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.sku} · Supplier: {item.supplier?.name || 'N/A'} · Min:{' '}
                          {item.minStockThreshold} {item.unit}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openModal('in', item._id)}
                      >
                        Restock
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No out-of-stock products right now.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Low Stock Card */}
          <Card>
            <CardHeader>
              <CardTitle subtitle="Products at or below minimum threshold">
                Low-Stock Products ({alerts.lowStock?.length || 0})
              </CardTitle>
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            </CardHeader>
            <CardContent className="p-0">
              {alertsLoading ? (
                <LoadingState message="Checking alerts..." />
              ) : alerts.lowStock?.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {alerts.lowStock.map((item) => (
                    <div
                      key={item._id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {item.name}
                          </p>
                          <StockStatusBadge status="low_stock" />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.sku} · On hand:{' '}
                          <strong className="text-amber-700">
                            {item.stockQuantity}
                          </strong>{' '}
                          / Min: {item.minStockThreshold} {item.unit}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openModal('in', item._id)}
                      >
                        Restock
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-8 text-center">
                  All stocked items are above minimum thresholds.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Stock Movement Modal */}
      <Modal
        isOpen={Boolean(actionMode)}
        onClose={() => setActionMode(null)}
        title={modalTitle || 'Stock Operation'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setActionMode(null)}>
              Cancel
            </Button>
            <Button type="submit" form="inventory-action-form" loading={submitting}>
              Confirm Operation
            </Button>
          </>
        }
      >
        <form
          id="inventory-action-form"
          onSubmit={handleActionSubmit}
          className="space-y-4"
        >
          <SelectField
            label="Product"
            name="productId"
            value={actionForm.productId}
            onChange={(e) => {
              const prod = products.find((p) => p._id === e.target.value);
              setActionForm((prev) => ({
                ...prev,
                productId: e.target.value,
                newQuantity: String(prod?.stockQuantity ?? 0),
              }));
            }}
            required
          >
            <option value="">Select product...</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.sku}) — Stock: {p.stockQuantity} {p.unit}
              </option>
            ))}
          </SelectField>

          {selectedProduct && (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
              <span>Current available balance:</span>
              <strong className="text-slate-900">
                {selectedProduct.stockQuantity} {selectedProduct.unit}
              </strong>
            </div>
          )}

          {actionMode === 'adjust' ? (
            <InputField
              label="New Target Stock Quantity"
              name="newQuantity"
              type="number"
              min="0"
              value={actionForm.newQuantity}
              onChange={(e) =>
                setActionForm((p) => ({ ...p, newQuantity: e.target.value }))
              }
              required
            />
          ) : (
            <InputField
              label="Quantity"
              name="quantity"
              type="number"
              min="1"
              max={
                actionMode === 'out' || actionMode === 'transfer'
                  ? selectedProduct?.stockQuantity || undefined
                  : undefined
              }
              value={actionForm.quantity}
              onChange={(e) =>
                setActionForm((p) => ({ ...p, quantity: e.target.value }))
              }
              required
            />
          )}

          {actionMode === 'transfer' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="From Location"
                name="fromLocation"
                value={actionForm.fromLocation}
                onChange={(e) =>
                  setActionForm((p) => ({ ...p, fromLocation: e.target.value }))
                }
                required
              />
              <InputField
                label="To Location"
                name="toLocation"
                value={actionForm.toLocation}
                onChange={(e) =>
                  setActionForm((p) => ({ ...p, toLocation: e.target.value }))
                }
                required
              />
            </div>
          ) : (
            <InputField
              label="Reason"
              name="reason"
              value={actionForm.reason}
              onChange={(e) =>
                setActionForm((p) => ({ ...p, reason: e.target.value }))
              }
              placeholder={
                actionMode === 'adjust'
                  ? 'Cycle count reconciliation (Required)'
                  : 'e.g. Damaged units, internal issue, return'
              }
              required={actionMode === 'adjust'}
            />
          )}

          <TextareaField
            label="Notes (Optional)"
            name="notes"
            rows={2}
            value={actionForm.notes}
            onChange={(e) =>
              setActionForm((p) => ({ ...p, notes: e.target.value }))
            }
            placeholder="Additional reference details"
          />
        </form>
      </Modal>
    </div>
  );
}
