import { useCallback, useEffect, useState } from 'react';
import { Building2, Eye, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { InputField, TextareaField } from '../components/common/FormField';
import { ErrorState, LoadingState } from '../components/common/States';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import * as supplierService from '../services/supplierService';
import { formatCurrency } from '../utils/formatters';

const EMPTY_FORM = {
  name: '',
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  notes: '',
  isActive: true,
};

export default function SuppliersPage() {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [detailSupplier, setDetailSupplier] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await supplierService.getSuppliers({
        search: debouncedSearch,
        page,
        limit: 10,
      });
      setSuppliers(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      name: sup.name || '',
      companyName: sup.companyName || '',
      contactPerson: sup.contactPerson || '',
      email: sup.email || '',
      phone: sup.phone || '',
      address: sup.address || '',
      notes: sup.notes || '',
      isActive: sup.isActive ?? true,
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await supplierService.updateSupplier(editing._id, form);
        toast.success('Supplier updated');
      } else {
        await supplierService.createSupplier(form);
        toast.success('Supplier added');
      }
      setFormOpen(false);
      fetchSuppliers();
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
      await supplierService.deleteSupplier(deleteTarget._id);
      toast.success('Supplier removed');
      setDeleteTarget(null);
      fetchSuppliers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openDetail = async (sup) => {
    setDetailSupplier({ ...sup, products: [] });
    setDetailLoading(true);
    try {
      const full = await supplierService.getSupplierById(sup._id);
      setDetailSupplier(full);
    } catch (err) {
      toast.error(err.message);
      setDetailSupplier(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Supplier',
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-900">{row.name}</span>
            {row.isDemo && <Badge tone="demo">Demo</Badge>}
          </div>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            <Building2 className="w-3 h-3" />
            {row.companyName}
          </p>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      header: 'Contact',
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <p className="font-medium text-slate-800">{row.contactPerson}</p>
          <p className="text-slate-500 flex items-center gap-1">
            <Mail className="w-3 h-3" /> {row.email}
          </p>
          <p className="text-slate-500 flex items-center gap-1">
            <Phone className="w-3 h-3" /> {row.phone}
          </p>
        </div>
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
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <Badge tone={row.isActive ? 'success' : 'neutral'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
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
            title="View supplied products"
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(row)}
            title="Edit supplier"
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            className="text-rose-600 hover:bg-rose-50"
            title="Delete supplier"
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
          <h2 className="text-lg font-semibold text-slate-900">Suppliers</h2>
          <p className="text-xs text-slate-500">
            Manage vendor contacts, company profiles, and supplied SKU catalogs
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Supplier
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle subtitle={`${pagination?.total || 0} suppliers registered`}>
            Vendor Directory
          </CardTitle>
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search supplier, company, email..."
            className="w-full sm:w-72"
          />
        </CardHeader>

        {error ? (
          <ErrorState message={error} onRetry={fetchSuppliers} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={suppliers}
              loading={loading}
              emptyTitle="No suppliers found"
              emptyDescription="Add your first supplier to link products and create purchase orders."
              emptyAction={
                <Button size="sm" onClick={openCreate}>
                  <Plus className="w-4 h-4" />
                  Add Supplier
                </Button>
              }
            />
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </Card>

      {/* Add / Edit Supplier Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="supplier-form" loading={saving}>
              {editing ? 'Update Supplier' : 'Save Supplier'}
            </Button>
          </>
        }
      >
        <form
          id="supplier-form"
          onSubmit={handleSave}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <InputField
            label="Supplier Display Name"
            name="name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Apex Hardware Supply"
            required
          />
          <InputField
            label="Legal Company Name"
            name="companyName"
            value={form.companyName}
            onChange={(e) =>
              setForm((p) => ({ ...p, companyName: e.target.value }))
            }
            placeholder="Apex Hardware Supply Co."
            required
          />
          <InputField
            label="Contact Person"
            name="contactPerson"
            value={form.contactPerson}
            onChange={(e) =>
              setForm((p) => ({ ...p, contactPerson: e.target.value }))
            }
            placeholder="Daniel Carter"
            required
          />
          <InputField
            label="Email Address"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="orders@supplier.com"
            required
          />
          <InputField
            label="Phone Number"
            name="phone"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            placeholder="+1-555-0142"
            required
          />
          <div className="flex items-center gap-2 pt-6">
            <input
              id="supplier-active"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label
              htmlFor="supplier-active"
              className="text-sm font-medium text-slate-700"
            >
              Active Vendor
            </label>
          </div>
          <InputField
            label="Street Address"
            name="address"
            value={form.address}
            onChange={(e) =>
              setForm((p) => ({ ...p, address: e.target.value }))
            }
            placeholder="420 Industrial Pkwy, Austin, TX"
            className="sm:col-span-2"
            required
          />
          <TextareaField
            label="Notes"
            name="notes"
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Payment terms, lead times, or account notes"
            className="sm:col-span-2"
          />
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Suppliers linked to products or purchase orders cannot be deleted.`}
      />

      {/* Supplier Detail + Associated Products */}
      <Modal
        isOpen={Boolean(detailSupplier)}
        onClose={() => setDetailSupplier(null)}
        title={detailSupplier?.name || 'Supplier Details'}
        subtitle={detailSupplier?.companyName}
        size="lg"
      >
        {detailLoading ? (
          <LoadingState message="Loading supplier catalog..." />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
              <div>
                <p className="text-slate-400 uppercase font-semibold">Contact</p>
                <p className="text-slate-800 font-medium mt-0.5">
                  {detailSupplier?.contactPerson}
                </p>
                <p className="text-slate-600">{detailSupplier?.email}</p>
                <p className="text-slate-600">{detailSupplier?.phone}</p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold">Address</p>
                <p className="text-slate-700 mt-0.5">
                  {detailSupplier?.address}
                </p>
                {detailSupplier?.notes && (
                  <p className="text-slate-500 mt-1 italic">
                    {detailSupplier.notes}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Supplied Products ({detailSupplier?.products?.length || 0})
              </h4>
              {detailSupplier?.products?.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {detailSupplier.products.map((p) => (
                    <div
                      key={p._id}
                      className="px-4 py-2.5 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.sku} · {p.category?.name || 'General'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-slate-900">
                          {p.stockQuantity} {p.unit}
                        </p>
                        <p className="text-xs text-slate-500">
                          Cost: {formatCurrency(p.costPrice)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                  No products are linked to this supplier yet.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
