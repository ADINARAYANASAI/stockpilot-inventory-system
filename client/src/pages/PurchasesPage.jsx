import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';
import Modal from '../components/common/Modal';
import { InputField, SelectField, TextareaField } from '../components/common/FormField';
import { ErrorState, LoadingState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as purchaseService from '../services/purchaseService';
import * as supplierService from '../services/supplierService';
import * as productService from '../services/productService';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function PurchasesPage() {
  const toast = useToast();
  const [purchases, setPurchases] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    supplierId: '',
    poNumber: '',
    tax: '0',
    discount: '0',
    notes: '',
    items: [{ productId: '', quantity: '1', unitCost: '0' }],
  });
  const [saving, setSaving] = useState(false);

  const [detailPurchase, setDetailPurchase] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadMasterData = useCallback(async () => {
    try {
      const [supRes, prodRes] = await Promise.all([
        supplierService.getSuppliers({ limit: 100 }),
        productService.getProducts({ limit: 100, sortBy: 'name', sortOrder: 'asc' }),
      ]);
      setSuppliers(supRes.items);
      setProducts(prodRes.items);
    } catch {
      // handled gracefully
    }
  }, []);

  const fetchPurchases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await purchaseService.getPurchases({
        search: debouncedSearch,
        startDate,
        endDate,
        page,
        limit: 10,
      });
      setPurchases(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, startDate, endDate, page]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, startDate, endDate]);

  const openCreate = () => {
    const firstProd = products[0];
    setForm({
      supplierId: suppliers[0]?._id || '',
      poNumber: '',
      tax: '0',
      discount: '0',
      notes: '',
      items: [
        {
          productId: firstProd?._id || '',
          quantity: '1',
          unitCost: String(firstProd?.costPrice ?? 0),
        },
      ],
    });
    setCreateOpen(true);
  };

  const handleItemChange = (index, field, value) => {
    setForm((prev) => {
      const nextItems = [...prev.items];
      const current = { ...nextItems[index], [field]: value };
      if (field === 'productId') {
        const prod = products.find((p) => p._id === value);
        current.unitCost = String(prod?.costPrice ?? 0);
      }
      nextItems[index] = current;
      return { ...prev, items: nextItems };
    });
  };

  const addLineItem = () => {
    const firstProd = products[0];
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          productId: firstProd?._id || '',
          quantity: '1',
          unitCost: String(firstProd?.costPrice ?? 0),
        },
      ],
    }));
  };

  const removeLineItem = (index) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const subtotal = form.items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.unitCost || 0),
    0
  );
  const totalAmount = Math.max(
    0,
    subtotal + Number(form.tax || 0) - Number(form.discount || 0)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await purchaseService.createPurchase({
        supplierId: form.supplierId,
        poNumber: form.poNumber || undefined,
        tax: Number(form.tax || 0),
        discount: Number(form.discount || 0),
        notes: form.notes,
        items: form.items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      });
      toast.success('Purchase order saved and inventory restocked');
      setCreateOpen(false);
      window.dispatchEvent(new CustomEvent('stockpilot:stock-updated'));
      await Promise.all([fetchPurchases(), loadMasterData()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (po) => {
    setDetailPurchase(po);
    setDetailLoading(true);
    try {
      const full = await purchaseService.getPurchaseById(po._id);
      setDetailPurchase(full);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: 'poNumber',
      header: 'PO Number',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{row.poNumber}</span>
          {row.isDemo && <Badge tone="demo">Demo</Badge>}
        </div>
      ),
    },
    {
      key: 'purchaseDate',
      header: 'Date',
      render: (row) => (
        <span className="text-slate-600">{formatDate(row.purchaseDate)}</span>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.supplier?.name || 'N/A'}
          </p>
          <p className="text-xs text-slate-500">
            {row.supplier?.companyName || ''}
          </p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      align: 'right',
      render: (row) => (
        <span className="text-slate-600">
          {row.items?.length || 0} SKUs (
          {row.items?.reduce((s, i) => s + i.quantity, 0) || 0} units)
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {formatCurrency(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge tone="success">{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => openDetail(row)}>
          <Eye className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Purchase Orders
          </h2>
          <p className="text-xs text-slate-500">
            Receive vendor shipments and automatically replenish stock quantities
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          New Purchase Order
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center gap-3">
          <CardTitle subtitle={`${pagination?.total || 0} purchase orders`}>
            Purchase History
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search PO #, product, SKU..."
              className="w-full sm:w-56"
            />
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
          </div>
        </CardHeader>

        {error ? (
          <ErrorState message={error} onRetry={fetchPurchases} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={purchases}
              loading={loading}
              emptyTitle="No purchase orders recorded"
              emptyDescription="Create a purchase order to receive stock from a supplier."
              emptyAction={
                <Button size="sm" onClick={openCreate}>
                  <ShoppingCart className="w-4 h-4" />
                  New Purchase Order
                </Button>
              }
            />
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Create Purchase Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Purchase Order"
        subtitle="Saving this order immediately increments product stock levels"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="purchase-form" loading={saving}>
              Save Purchase & Receive Stock
            </Button>
          </>
        }
      >
        <form id="purchase-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Supplier"
              name="supplierId"
              value={form.supplierId}
              onChange={(e) =>
                setForm((p) => ({ ...p, supplierId: e.target.value }))
              }
              required
            >
              <option value="">Select supplier...</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.companyName})
                </option>
              ))}
            </SelectField>
            <InputField
              label="PO Number (Optional — Auto-generated if blank)"
              name="poNumber"
              value={form.poNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, poNumber: e.target.value.toUpperCase() }))
              }
              placeholder="PO-20261213-A1B2"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Line Items
              </label>
              <Button type="button" variant="secondary" size="sm" onClick={addLineItem}>
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </Button>
            </div>

            <div className="space-y-2.5">
              {form.items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <SelectField
                    label="Product"
                    name={`product-${idx}`}
                    value={item.productId}
                    onChange={(e) =>
                      handleItemChange(idx, 'productId', e.target.value)
                    }
                    className="sm:col-span-6"
                    required
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.sku}) — Stock: {p.stockQuantity}
                      </option>
                    ))}
                  </SelectField>

                  <InputField
                    label="Qty"
                    name={`qty-${idx}`}
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) =>
                      handleItemChange(idx, 'quantity', e.target.value)
                    }
                    className="sm:col-span-2"
                    required
                  />

                  <InputField
                    label="Unit Cost ($)"
                    name={`cost-${idx}`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.unitCost}
                    onChange={(e) =>
                      handleItemChange(idx, 'unitCost', e.target.value)
                    }
                    className="sm:col-span-3"
                    required
                  />

                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={form.items.length === 1}
                      onClick={() => removeLineItem(idx)}
                      className="text-rose-600 hover:bg-rose-50"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <InputField
              label="Tax ($)"
              name="tax"
              type="number"
              step="0.01"
              min="0"
              value={form.tax}
              onChange={(e) => setForm((p) => ({ ...p, tax: e.target.value }))}
            />
            <InputField
              label="Discount ($)"
              name="discount"
              type="number"
              step="0.01"
              min="0"
              value={form.discount}
              onChange={(e) =>
                setForm((p) => ({ ...p, discount: e.target.value }))
              }
            />
            <div className="p-3 rounded-lg bg-slate-900 text-white">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-base font-bold mt-1">
                <span>Total PO</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>
          </div>

          <TextareaField
            label="Notes (Optional)"
            name="notes"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Delivery instructions or supplier reference"
          />
        </form>
      </Modal>

      {/* PO Detail Modal */}
      <Modal
        isOpen={Boolean(detailPurchase)}
        onClose={() => setDetailPurchase(null)}
        title={detailPurchase?.poNumber || 'Purchase Order'}
        subtitle={`Supplier: ${detailPurchase?.supplier?.name || 'N/A'}`}
        size="lg"
      >
        {detailLoading ? (
          <LoadingState message="Loading purchase order..." />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <p className="text-slate-400">Order Date</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {formatDate(detailPurchase?.purchaseDate)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Status</p>
                <Badge tone="success" className="mt-0.5">
                  {detailPurchase?.status}
                </Badge>
              </div>
              <div>
                <p className="text-slate-400">Subtotal</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {formatCurrency(detailPurchase?.subtotal)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Total Amount</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {formatCurrency(detailPurchase?.totalAmount)}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Unit Cost</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailPurchase?.items?.map((item, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">
                          {item.productName}
                        </p>
                        <p className="text-xs text-slate-500">{item.sku}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right">
                        {formatCurrency(item.unitCost)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
