import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  Package,
  PackageX,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatsCard from '../components/common/StatsCard';
import { Card, CardContent, CardHeader, CardTitle } from '../components/common/Card';
import Badge, {
  StockStatusBadge,
  TransactionTypeBadge,
} from '../components/common/Badge';
import { ErrorState, LoadingState } from '../components/common/States';
import * as dashboardService from '../services/dashboardService';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const CHART_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [charts, setCharts] = useState(null);
  const [months, setMonths] = useState(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumData, chartData] = await Promise.all([
        dashboardService.getDashboardSummary(),
        dashboardService.getDashboardCharts(months),
      ]);
      setSummary(sumData);
      setCharts(chartData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return <LoadingState message="Loading live inventory analytics..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />;
  }

  const kpis = summary?.kpis || {};
  const monthlyActivity = charts?.monthlyActivity || [];
  const categoryDistribution = charts?.categoryDistribution || [];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatsCard
          label="Total Products"
          value={formatNumber(kpis.totalProducts)}
          subtitle={`${formatNumber(kpis.totalCategories)} categories`}
          icon={Package}
          accent="indigo"
          onClick={() => navigate('/products')}
        />
        <StatsCard
          label="Inventory Units"
          value={formatNumber(kpis.totalInventoryQuantity)}
          subtitle="Total units on hand"
          icon={Boxes}
          accent="slate"
          onClick={() => navigate('/inventory')}
        />
        <StatsCard
          label="Inventory Value"
          value={formatCurrency(kpis.totalInventoryValue)}
          subtitle={`Retail: ${formatCurrency(kpis.totalRetailValue)}`}
          icon={DollarSign}
          accent="emerald"
          onClick={() => navigate('/reports?type=inventory-valuation')}
        />
        <StatsCard
          label="Low-Stock Items"
          value={formatNumber(kpis.lowStockCount)}
          subtitle="Below min threshold"
          icon={AlertTriangle}
          accent="amber"
          onClick={() => navigate('/inventory?tab=alerts')}
        />
        <StatsCard
          label="Out-of-Stock"
          value={formatNumber(kpis.outOfStockCount)}
          subtitle="Immediate reorder"
          icon={PackageX}
          accent="rose"
          onClick={() => navigate('/inventory?tab=alerts')}
        />
        <StatsCard
          label="Total Suppliers"
          value={formatNumber(kpis.totalSuppliers)}
          subtitle={`${formatNumber(kpis.purchaseCount)} POs recorded`}
          icon={Truck}
          accent="indigo"
          onClick={() => navigate('/suppliers')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle subtitle="Monthly purchase spend vs. sales revenue">
              Purchase & Sales Activity
            </CardTitle>
            <select
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
              aria-label="Chart timeframe"
            >
              <option value={6}>Last 6 months</option>
              <option value={12}>Last 12 months</option>
            </select>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyActivity}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="purchases"
                  name="Purchases"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="sales"
                  name="Sales"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle subtitle="Units on hand across product categories">
              Stock Distribution by Category
            </CardTitle>
          </CardHeader>
          <CardContent className="h-80 flex flex-col">
            {categoryDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryDistribution}
                    dataKey="totalStock"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={58}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {categoryDistribution.map((entry, index) => (
                      <Cell
                        key={entry.id || entry.name}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, _name, props) => [
                      `${formatNumber(val)} units (${props.payload.productCount} SKUs)`,
                      props.payload.name,
                    ]}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                No category stock data available yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Inventory Transactions */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle subtitle="Latest stock-in, stock-out, purchase, and sale movements">
              Recent Inventory Transactions
            </CardTitle>
            <Link
              to="/inventory"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            {summary?.recentTransactions?.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5 text-right">Delta</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                    <th className="px-4 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {summary.recentTransactions.map((tx) => (
                    <tr key={tx._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-900 truncate max-w-[180px]">
                            {tx.product?.name || 'Product'}
                          </span>
                          {tx.isDemo && <Badge tone="demo">Demo</Badge>}
                        </div>
                        <p className="text-xs text-slate-500">
                          {tx.product?.sku || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <TransactionTypeBadge type={tx.type} />
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        <span
                          className={
                            tx.quantityDelta > 0
                              ? 'text-emerald-600'
                              : tx.quantityDelta < 0
                              ? 'text-rose-600'
                              : 'text-indigo-600'
                          }
                        >
                          {tx.quantityDelta > 0
                            ? `+${tx.quantityDelta}`
                            : tx.quantityDelta === 0
                            ? `${tx.quantity} moved`
                            : tx.quantityDelta}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-slate-600">
                        {tx.newStock}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                No transactions recorded yet.
              </p>
            )}
          </div>
        </Card>

        {/* Low / Out of Stock Attention */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle subtitle="Products requiring replenishment">
              Stock Attention List
            </CardTitle>
            <Link
              to="/inventory?tab=alerts"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Manage alerts <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </CardHeader>
          <div className="divide-y divide-slate-100">
            {summary?.lowStockProducts?.length > 0 ? (
              summary.lowStockProducts.map((item) => (
                <div
                  key={item._id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/products/${item._id}`}
                      className="text-sm font-medium text-slate-900 hover:text-indigo-600 truncate block"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {item.sku} · {item.category?.name || 'General'}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <StockStatusBadge
                      status={
                        item.stockQuantity === 0 ? 'out_of_stock' : 'low_stock'
                      }
                    />
                    <p className="text-xs text-slate-500">
                      {item.stockQuantity} / min {item.minStockThreshold}{' '}
                      {item.unit}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                All SKUs are stocked above minimum thresholds.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
