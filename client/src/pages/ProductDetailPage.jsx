import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Package, Truck, Tags } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/common/Card';
import Badge, { StockStatusBadge, TransactionTypeBadge } from '../components/common/Badge';
import { ErrorState, LoadingState } from '../components/common/States';
import * as productService from '../services/productService';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProduct = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await productService.getProductById(id);
      setProduct(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  if (loading) return <LoadingState message="Loading product details..." />;
  if (error) return <ErrorState message={error} onRetry={fetchProduct} />;
  if (!product) return null;

  const costValuation = product.stockQuantity * product.costPrice;
  const retailValuation = product.stockQuantity * product.sellingPrice;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Products
        </Link>
        <StockStatusBadge status={product.stockStatus} />
      </div>

      <Card>
        <CardContent className="flex flex-col md:flex-row gap-6">
          <div className="w-24 h-24 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <Package className="w-10 h-10 text-slate-400" />
            )}
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{product.name}</h2>
              {product.isDemo && <Badge tone="demo">Demo</Badge>}
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
              <span>
                SKU: <strong className="text-slate-800">{product.sku}</strong>
              </span>
              {product.barcode && (
                <span>
                  Barcode: <strong className="text-slate-800">{product.barcode}</strong>
                </span>
              )}
              <span>
                Brand: <strong className="text-slate-800">{product.brand}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Tags className="w-3.5 h-3.5" />
                {product.category?.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5" />
                {product.supplier?.name}
              </span>
            </div>

            {product.description && (
              <p className="text-sm text-slate-600">{product.description}</p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] uppercase font-medium text-slate-500">
                  On Hand
                </p>
                <p className="text-lg font-semibold text-slate-900 mt-0.5">
                  {product.stockQuantity} {product.unit}
                </p>
                <p className="text-[11px] text-slate-500">
                  Min threshold: {product.minStockThreshold}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] uppercase font-medium text-slate-500">
                  Unit Pricing
                </p>
                <p className="text-lg font-semibold text-slate-900 mt-0.5">
                  {formatCurrency(product.sellingPrice)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Cost: {formatCurrency(product.costPrice)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] uppercase font-medium text-slate-500">
                  Stock Cost Value
                </p>
                <p className="text-lg font-semibold text-slate-900 mt-0.5">
                  {formatCurrency(costValuation)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Retail: {formatCurrency(retailValuation)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] uppercase font-medium text-slate-500">
                  Last Updated
                </p>
                <p className="text-xs font-medium text-slate-800 mt-1">
                  {formatDateTime(product.updatedAt)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Created: {formatDateTime(product.createdAt)}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle subtitle="Latest 10 stock changes for this SKU">
            Recent Inventory Movements
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          {product.recentTransactions?.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Delta</th>
                  <th className="px-4 py-3 text-right">Stock Change</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {product.recentTransactions.map((tx) => (
                  <tr key={tx._id}>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <TransactionTypeBadge type={tx.type} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      <span
                        className={
                          tx.quantityDelta > 0
                            ? 'text-emerald-600'
                            : tx.quantityDelta < 0
                            ? 'text-rose-600'
                            : 'text-slate-600'
                        }
                      >
                        {tx.quantityDelta > 0
                          ? `+${tx.quantityDelta}`
                          : tx.quantityDelta}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-600">
                      {tx.previousStock} → <strong>{tx.newStock}</strong>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {tx.reason || tx.referenceNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {tx.performedBy?.name || 'System'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-500 py-8 text-center">
              No stock transactions recorded yet for this product.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
