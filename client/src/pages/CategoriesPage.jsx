import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import SearchBar from '../components/common/SearchBar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { InputField, SelectField, TextareaField } from '../components/common/FormField';
import { ErrorState, LoadingState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as categoryService from '../services/categoryService';
import { formatCurrency } from '../utils/formatters';

export default function CategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignId, setReassignId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [detailCat, setDetailCat] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await categoryService.getCategories({ search: debouncedSearch });
      setCategories(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '' });
    setFormOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description || '' });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await categoryService.updateCategory(editing._id, form);
        toast.success('Category updated');
      } else {
        await categoryService.createCategory(form);
        toast.success('Category created');
      }
      setFormOpen(false);
      fetchCategories();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (cat) => {
    setDeleteTarget(cat);
    setReassignId('');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await categoryService.deleteCategory(deleteTarget._id, reassignId);
      toast.success(
        reassignId
          ? 'Products reassigned and category deleted'
          : 'Category deleted'
      );
      setDeleteTarget(null);
      fetchCategories();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openDetail = async (cat) => {
    setDetailCat({ ...cat, products: [] });
    setDetailLoading(true);
    try {
      const full = await categoryService.getCategoryById(cat._id);
      setDetailCat(full);
    } catch (err) {
      toast.error(err.message);
      setDetailCat(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const otherCategories = categories.filter(
    (c) => deleteTarget && c._id !== deleteTarget._id
  );

  const columns = [
    {
      key: 'name',
      header: 'Category Name',
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Tags className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-900">{row.name}</span>
              {row.isDemo && <Badge tone="demo">Demo</Badge>}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => (
        <span className="text-slate-600 line-clamp-1 max-w-md">
          {row.description || '—'}
        </span>
      ),
    },
    {
      key: 'productCount',
      header: 'Products',
      align: 'right',
      render: (row) => (
        <Badge tone={row.productCount > 0 ? 'info' : 'neutral'}>
          {row.productCount} SKUs
        </Badge>
      ),
    },
    {
      key: 'totalStock',
      header: 'Total Units',
      align: 'right',
      render: (row) => (
        <span className="font-medium text-slate-800">{row.totalStock || 0}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openDetail(row)}
            title="View products"
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(row)}
            title="Edit category"
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openDelete(row)}
            className="text-rose-600 hover:bg-rose-50"
            title="Delete category"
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
            Product Categories
          </h2>
          <p className="text-xs text-slate-500">
            Organize inventory items and monitor category-level product counts
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Category
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle subtitle={`${categories.length} total categories`}>
            Category Directory
          </CardTitle>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search categories..."
            className="w-full sm:w-64"
          />
        </CardHeader>

        {error ? (
          <ErrorState message={error} onRetry={fetchCategories} />
        ) : (
          <DataTable
            columns={columns}
            data={categories}
            loading={loading}
            emptyTitle="No categories found"
            emptyDescription="Create your first category to start organizing products."
            emptyAction={
              <Button size="sm" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Category
              </Button>
            }
          />
        )}
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Category' : 'New Category'}
        subtitle="Categories group related products for reporting and filtering"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="category-form" loading={saving}>
              {editing ? 'Update Category' : 'Create Category'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-4">
          <InputField
            label="Category Name"
            name="name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. Packaging Materials"
            required
          />
          <TextareaField
            label="Description"
            name="description"
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="Optional summary of products in this category"
          />
        </form>
      </Modal>

      {/* Delete Confirmation + Reassign */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Category"
        message={
          deleteTarget?.productCount > 0
            ? `"${deleteTarget.name}" currently has ${deleteTarget.productCount} assigned product(s). Select another category to reassign them before deleting, or cancel.`
            : `Are you sure you want to delete "${deleteTarget?.name}"?`
        }
        confirmLabel={
          deleteTarget?.productCount > 0 ? 'Reassign & Delete' : 'Delete'
        }
      >
        {deleteTarget?.productCount > 0 && (
          <SelectField
            label="Reassign Products To"
            name="reassignToCategoryId"
            value={reassignId}
            onChange={(e) => setReassignId(e.target.value)}
            required
          >
            <option value="">Select replacement category...</option>
            {otherCategories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.productCount} SKUs)
              </option>
            ))}
          </SelectField>
        )}
      </ConfirmDialog>

      {/* Category Products Modal */}
      <Modal
        isOpen={Boolean(detailCat)}
        onClose={() => setDetailCat(null)}
        title={detailCat?.name || 'Category Details'}
        subtitle={detailCat?.description || 'Assigned products'}
        size="lg"
      >
        {detailLoading ? (
          <LoadingState message="Loading category products..." />
        ) : detailCat?.products?.length > 0 ? (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {detailCat.products.map((p) => (
              <div
                key={p._id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">SKU: {p.sku}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-slate-900">
                    {p.stockQuantity} {p.unit}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatCurrency(p.sellingPrice)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-6 text-center">
            No products are currently assigned to this category.
          </p>
        )}
      </Modal>
    </div>
  );
}
