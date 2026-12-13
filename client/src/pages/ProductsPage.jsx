import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge, { StockStatusBadge } from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { InputField, SelectField, TextareaField } from '../components/common/FormField';
import { ErrorState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as productService from '../services/productService';
import * as categoryService from '../services/categoryService';
import * as supplierService from '../services/supplierService';
import { formatCurrency } from '../utils/formatters';

const EMPTY_FORM = {
  name: '',
  sku: '',
  barcode: '',
  brand: '',
  category: '',
  supplier: '',
  costPrice: '',
  sellingPrice: '',
  stockQuantity: '0',
  minStockThreshold: '10',
  unit: 'pcs',
  imageUrl: '',
  description: '',
};

export default function ProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([
      categoryService.getCategories(),
      supplierService.getSuppliers({ limit: 100 }),
    ])
      .then(([cats, sups]) => {
        setCategories(cats);
        setSuppliers(sups.items);
      })
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await productService.getProducts({
        search: debouncedSearch,
        category: categoryFilter,
        stockStatus: stockStatusFilter,
        sortBy,
        sortOrder,
        page,
        limit: 10,
      });
      setProducts(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, stockStatusFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, stockStatusFilter]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?._id || '',
      supplier: suppliers[0]?._id || '',
    });
    setFormOpen(true);
  };

  const openEdit = (prod) => {
    setEditing(prod);
    setForm({
      name: prod.name || '',
      sku: prod.sku || '',
      barcode: prod.barcode || '',
      brand: prod.brand || '',
      category: prod.category?._id || prod.category || '',
      supplier: prod.supplier?._id || prod.supplier || '',
      costPrice: String(prod.costPrice ?? ''),
      sellingPrice: String(prod.sellingPrice ?? ''),
      stockQuantity: String(prod.stockQuantity ?? 0),
      minStockThreshold: String(prod.minStockThreshold ?? 10),
      unit: prod.unit || 'pcs',
      imageUrl: prod.imageUrl || '',
      description: prod.description || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        costPrice: Number(form.costPrice),
        sellingPrice: Number(form.sellingPrice),
        stockQuantity: Number(form.stockQuantity),
        minStockThreshold: Number(form.minStockThreshold),
      };

      if (editing) {
        await productService.updateProduct(editing._id, payload);
        toast.success('Product updated');
      } else {
        await productService.createProduct(payload);
        toast.success('Product added to catalog');
      }
      setFormOpen(false);
      window.dispatchEvent(new CustomEvent('stockpilot:stock-updated'));
      fetchProducts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.deleteProduct(deleteTarget._id);
      toast.success('Product deleted');
      setDeleteTarget(null);
      window.dispatchEvent(new CustomEvent('stockpilot:stock-updated'));
      fetchProducts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Product',
      sortable: true,
      sortKey: 'name',
      render: (row) => (
        <div className="flex items-center gap-2.5 max-w-[260px]">
          {row.imageUrl ? (
            <img
              src={row.imageUrl}
              alt={row.name}
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link
                to={`/products/${row._id}`}
                className="font-medium text-slate-900 hover:text-indigo-600 truncate"
              >
                {row.name}
              </Link>
              {row.isDemo && <Badge tone="demo">Demo</Badge>}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {row.sku} · {row.brand}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <span className="text-slate-700">{row.category?.name || '—'}</span>
      ),
    },
    {
      key: 'costPrice',
      header: 'Cost',
      align: 'right',
      render: (row) => (
        <span className="text-slate-500">{formatCurrency(row.costPrice)}</span>
      ),
    },
    {
      key: 'sellingPrice',
      header: 'Price',
      align: 'right',
      sortable: true,
      sortKey: 'sellingPrice',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {formatCurrency(row.sellingPrice)}
        </span>
      ),
    },
    {
      key: 'stockQuantity',
      header: 'Stock',
      align: 'right',
      sortable: true,
      sortKey: 'stockQuantity',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">
            {row.stockQuantity}
          </span>{' '}
          <span className="text-xs text-slate-500">{row.unit}</span>
        </div>
      ),
    },
    {
      key: 'stockStatus',
      header: 'Status',
      render: (row) => <StockStatusBadge status={row.stockStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Link
            to={`/products/${row._id}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
            title="View product details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(row)}
            title="Edit product"
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            className="text-rose-600 hover:bg-rose-50"
            title="Delete product"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Product Catalog
          </h2>
          <p className="text-xs text-slate-500">
            Manage SKUs, pricing, thresholds, and supplier assignments
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Product
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center gap-3">
          <CardTitle subtitle={`${pagination?.total || 0} products matching filters`}>
            Inventory Items
          </CardTitle>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search name, SKU, barcode, brand..."
              className="w-full sm:w-64"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={stockStatusFilter}
              onChange={(e) => setStockStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Stock States</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </CardHeader>

        {error ? (
          <ErrorState message={error} onRetry={fetchProducts} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={products}
              loading={loading}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
              emptyTitle="No products found"
              emptyDescription="Try clearing filters or add a new product to your inventory."
              emptyAction={
                <Button size="sm" onClick={openCreate}>
                  <Plus className="w-4 h-4" />
                  Add Product
                </Button>
              }
            />
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Product' : 'Add New Product'}
        subtitle="SKU must be unique across your catalog"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={saving}>
              {editing ? 'Update Product' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form
          id="product-form"
          onSubmit={handleSave}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <InputField
            label="Product Name"
            name="name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Zebra Barcode Scanner"
            className="sm:col-span-2"
            required
          />
          <InputField
            label="SKU"
            name="sku"
            value={form.sku}
            onChange={(e) =>
              setForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))
            }
            placeholder="ELC-SCN-101"
            required
          />
          <InputField
            label="Brand"
            name="brand"
            value={form.brand}
            onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
            placeholder="Zebra"
            required
          />
          <SelectField
            label="Category"
            name="category"
            value={form.category}
            onChange={(e) =>
              setForm((p) => ({ ...p, category: e.target.value }))
            }
            required
          >
            <option value="">Select category...</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Supplier"
            name="supplier"
            value={form.supplier}
            onChange={(e) =>
              setForm((p) => ({ ...p, supplier: e.target.value }))
            }
            required
          >
            <option value="">Select supplier...</option>
            {suppliers.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </SelectField>

          <InputField
            label="Cost Price ($)"
            name="costPrice"
            type="number"
            step="0.01"
            min="0"
            value={form.costPrice}
            onChange={(e) =>
              setForm((p) => ({ ...p, costPrice: e.target.value }))
            }
            required
          />
          <InputField
            label="Selling Price ($)"
            name="sellingPrice"
            type="number"
            step="0.01"
            min="0"
            value={form.sellingPrice}
            onChange={(e) =>
              setForm((p) => ({ ...p, sellingPrice: e.target.value }))
            }
            required
          />
          <InputField
            label="Unit of Measurement"
            name="unit"
            value={form.unit}
            onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
            placeholder="pcs, box, kg, rolls"
            required
          />

          <InputField
            label={editing ? 'Current Stock Quantity' : 'Opening Stock Quantity'}
            name="stockQuantity"
            type="number"
            min="0"
            value={form.stockQuantity}
            onChange={(e) =>
              setForm((p) => ({ ...p, stockQuantity: e.target.value }))
            }
            required
          />
          <InputField
            label="Minimum Stock Threshold"
            name="minStockThreshold"
            type="number"
            min="0"
            value={form.minStockThreshold}
            onChange={(e) =>
              setForm((p) => ({ ...p, minStockThreshold: e.target.value }))
            }
            required
          />
          <InputField
            label="Barcode (Optional)"
            name="barcode"
            value={form.barcode}
            onChange={(e) =>
              setForm((p) => ({ ...p, barcode: e.target.value }))
            }
            placeholder="890100101001"
          />

          <InputField
            label="Product Image URL (Optional)"
            name="imageUrl"
            type="url"
            value={form.imageUrl}
            onChange={(e) =>
              setForm((p) => ({ ...p, imageUrl: e.target.value }))
            }
            placeholder="https://example.com/product.png"
            className="sm:col-span-2 lg:col-span-3"
          />

          <TextareaField
            label="Description"
            name="description"
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="Specifications, storage requirements, or notes"
            className="sm:col-span-2 lg:col-span-3"
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Product"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}" (${deleteTarget?.sku})?`}
      />
    </div>
  );
}
