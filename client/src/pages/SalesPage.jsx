import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, Receipt, Trash2 } from 'lucide-react';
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
import * as saleService from '../services/saleService';
import * as productService from '../services/productService';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function SalesPage() {
  const toast = useToast();
  const [sales, setSales] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [products, setProducts] = useState([]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [paymentFilter, setPaymentFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    paymentMethod: 'CARD',
    invoiceNumber: '',
    tax: '0',
    discount: '0',
    notes: '',
    items: [{ productId: '', quantity: '1', unitPrice: '0' }],
  });
  const [saving, setSaving] = useState(false);

  const [detailSale, setDetailSale] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const res = await productService.getProducts({
        limit: 100,
        sortBy: 'name',
        sortOrder: 'asc',
      });
      setProducts(res.items);
    } catch {
      // handled in form
    }
  }, []);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await saleService.getSales({
        search: debouncedSearch,
        paymentMethod: paymentFilter,
        startDate,
        endDate,
        page,
        limit: 10,
      });
      setSales(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, paymentFilter, startDate, endDate, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, paymentFilter, startDate, endDate]);

  const inStockProducts = products.filter((p) => p.stockQuantity > 0);

  const openCreate = () => {
    const firstProd = inStockProducts[0] || products[0];
    setForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      paymentMethod: 'CARD',
      invoiceNumber: '',
      tax: '0',
      discount: '0',
      notes: '',
      items: [
        {
          productId: firstProd?._id || '',
          quantity: '1',
          unitPrice: String(firstProd?.sellingPrice ?? 0),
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
        current.unitPrice = String(prod?.sellingPrice ?? 0);
      }
      nextItems[index] = current;
      return { ...prev, items: nextItems };
    });
  };

  const addLineItem = () => {
    const firstProd = inStockProducts[0] || products[0];
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          productId: firstProd?._id || '',
          quantity: '1',
          unitPrice: String(firstProd?.sellingPrice ?? 0),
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
      sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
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
      await saleService.createSale({
        customerName: form.customerName,
        customerEmail: form.customerEmail || undefined,
        customerPhone: form.customerPhone || undefined,
        paymentMethod: form.paymentMethod,
        invoiceNumber: form.invoiceNumber || undefined,
        tax: Number(form.tax || 0),
        discount: Number(form.discount || 0),
        notes: form.notes,
        items: form.items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
      });
      toast.success('Sale confirmed and stock deducted');
      setCreateOpen(false);
      window.dispatchEvent(new CustomEvent('stockpilot:stock-updated'));
      await Promise.all([fetchSales(), loadProducts()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (sale) => {
    setDetailSale(sale);
    setDetailLoading(true);
    try {
      const full = await saleService.getSaleById(sale._id);
      setDetailSale(full);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">
            {row.invoiceNumber}
          </span>
          {row.isDemo && <Badge tone="demo">Demo</Badge>}
        </div>
      ),
    },
    {
      key: 'saleDate',
      header: 'Date',
      render: (row) => (
        <span className="text-slate-600">{formatDate(row.saleDate)}</span>
      ),
    },
    {
      key: 'customerName',
      header: 'Customer',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.customerName}</p>
          {row.customerEmail && (
            <p className="text-xs text-slate-500">{row.customerEmail}</p>
          )}
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Payment',
      render: (row) => (
        <Badge tone="neutral">{row.paymentMethod.replace('_', ' ')}</Badge>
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
            Sales & Invoices
          </h2>
          <p className="text-xs text-slate-500">
            Process customer orders with automatic stock verification and deduction
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          New Sale
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center gap-3">
          <CardTitle subtitle={`${pagination?.total || 0} completed sales`}>
            Sales History
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search invoice #, customer..."
              className="w-full sm:w-56"
            />
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="">All Payments</option>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="OTHER">Other</option>
            </select>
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
          <ErrorState message={error} onRetry={fetchSales} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={sales}
              loading={loading}
              emptyTitle="No sales recorded"
              emptyDescription="Create a new sale invoice to deduct stock and track revenue."
              emptyAction={
                <Button size="sm" onClick={openCreate}>
                  <Receipt className="w-4 h-4" />
                  New Sale
                </Button>
              }
            />
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Record Sale Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Confirm New Sale"
        subtitle="Stock availability is verified before completing the invoice"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="sale-form" loading={saving}>
              Confirm Sale & Deduct Stock
            </Button>
          </>
        }
      >
        <form id="sale-form" onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <InputField
              label="Customer Name"
              name="customerName"
              value={form.customerName}
              onChange={(e) =>
                setForm((p) => ({ ...p, customerName: e.target.value }))
              }
              placeholder="Acme Retail Ltd."
              className="sm:col-span-2"
              required
            />
            <SelectField
              label="Payment Method"
              name="paymentMethod"
              value={form.paymentMethod}
              onChange={(e) =>
                setForm((p) => ({ ...p, paymentMethod: e.target.value }))
              }
            >
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="OTHER">Other</option>
            </SelectField>
            <InputField
              label="Invoice # (Optional)"
              name="invoiceNumber"
              value={form.invoiceNumber}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  invoiceNumber: e.target.value.toUpperCase(),
                }))
              }
              placeholder="Auto-generated"
            />
            <InputField
              label="Customer Email (Optional)"
              name="customerEmail"
              type="email"
              value={form.customerEmail}
              onChange={(e) =>
                setForm((p) => ({ ...p, customerEmail: e.target.value }))
              }
              placeholder="buyer@acme.com"
              className="sm:col-span-2"
            />
            <InputField
              label="Customer Phone (Optional)"
              name="customerPhone"
              value={form.customerPhone}
              onChange={(e) =>
                setForm((p) => ({ ...p, customerPhone: e.target.value }))
              }
              placeholder="+1-555-0199"
              className="sm:col-span-2"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sale Items
              </label>
              <Button type="button" variant="secondary" size="sm" onClick={addLineItem}>
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </Button>
            </div>

            <div className="space-y-2.5">
              {form.items.map((item, idx) => {
                const selected = products.find((p) => p._id === item.productId);
                const maxQty = selected?.stockQuantity ?? 0;
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <SelectField
                      label={`Product ${selected ? `(Available: ${maxQty} ${selected.unit})` : ''}`}
                      name={`sale-product-${idx}`}
                      value={item.productId}
                      onChange={(e) =>
                        handleItemChange(idx, 'productId', e.target.value)
                      }
                      className="sm:col-span-6"
                      required
                    >
                      <option value="">Select product...</option>
                      {products.map((p) => (
                        <option
                          key={p._id}
                          value={p._id}
                          disabled={p.stockQuantity <= 0}
                        >
                          {p.name} ({p.sku}) — {p.stockQuantity} {p.unit} avail.
                        </option>
                      ))}
                    </SelectField>

                    <InputField
                      label="Qty"
                      name={`sale-qty-${idx}`}
                      type="number"
                      min="1"
                      max={maxQty > 0 ? maxQty : undefined}
                      value={item.quantity}
                      onChange={(e) =>
                        handleItemChange(idx, 'quantity', e.target.value)
                      }
                      className="sm:col-span-2"
                      required
                    />

                    <InputField
                      label="Unit Price ($)"
                      name={`sale-price-${idx}`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) =>
                        handleItemChange(idx, 'unitPrice', e.target.value)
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
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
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
                <span>Invoice Total</span>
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
          />
        </form>
      </Modal>

      {/* Sale Detail Modal */}
      <Modal
        isOpen={Boolean(detailSale)}
        onClose={() => setDetailSale(null)}
        title={detailSale?.invoiceNumber || 'Sale Invoice'}
        subtitle={`Customer: ${detailSale?.customerName || 'N/A'}`}
        size="lg"
      >
        {detailLoading ? (
          <LoadingState message="Loading invoice..." />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <p className="text-slate-400">Sale Date</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {formatDate(detailSale?.saleDate)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Payment Method</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {detailSale?.paymentMethod}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Subtotal</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {formatCurrency(detailSale?.subtotal)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Total Amount</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {formatCurrency(detailSale?.totalAmount)}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Qty</th>
                    <th className="px-4 py-2.5 text-right">Unit Price</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailSale?.items?.map((item, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">
                          {item.productName}
                        </p>
                        <p className="text-xs text-slate-500">{item.sku}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right">
                        {formatCurrency(item.unitPrice)}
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
