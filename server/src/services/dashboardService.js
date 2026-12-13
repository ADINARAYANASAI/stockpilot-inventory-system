const {
  Product,
  Category,
  Supplier,
  InventoryTransaction,
  Purchase,
  Sale,
} = require('../models');

async function getDashboardSummary() {
  const [
    productStats,
    totalSuppliers,
    totalCategories,
    lowStockProducts,
    recentTransactions,
    purchaseTotals,
    salesTotals,
  ] = await Promise.all([
    Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalInventoryQuantity: { $sum: '$stockQuantity' },
          totalInventoryValue: {
            $sum: { $multiply: ['$stockQuantity', '$costPrice'] },
          },
          totalRetailValue: {
            $sum: { $multiply: ['$stockQuantity', '$sellingPrice'] },
          },
          lowStockCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$stockQuantity', 0] },
                    { $lte: ['$stockQuantity', '$minStockThreshold'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          outOfStockCount: {
            $sum: {
              $cond: [{ $eq: ['$stockQuantity', 0] }, 1, 0],
            },
          },
        },
      },
    ]),
    Supplier.countDocuments(),
    Category.countDocuments(),
    Product.find({
      $expr: { $lte: ['$stockQuantity', '$minStockThreshold'] },
    })
      .populate('category', 'name')
      .select('name sku stockQuantity minStockThreshold unit category')
      .sort({ stockQuantity: 1 })
      .limit(8)
      .lean(),
    InventoryTransaction.find()
      .populate('product', 'name sku unit')
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    Purchase.aggregate([
      { $match: { status: 'RECEIVED' } },
      {
        $group: {
          _id: null,
          totalPurchaseAmount: { $sum: '$totalAmount' },
          purchaseCount: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'COMPLETED' } },
      {
        $group: {
          _id: null,
          totalSalesAmount: { $sum: '$totalAmount' },
          salesCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const stats = productStats[0] || {
    totalProducts: 0,
    totalInventoryQuantity: 0,
    totalInventoryValue: 0,
    totalRetailValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  };

  return {
    kpis: {
      totalProducts: stats.totalProducts,
      totalInventoryQuantity: stats.totalInventoryQuantity,
      totalInventoryValue: Number((stats.totalInventoryValue || 0).toFixed(2)),
      totalRetailValue: Number((stats.totalRetailValue || 0).toFixed(2)),
      lowStockCount: stats.lowStockCount,
      outOfStockCount: stats.outOfStockCount,
      totalSuppliers,
      totalCategories,
      totalPurchaseAmount: Number((purchaseTotals[0]?.totalPurchaseAmount || 0).toFixed(2)),
      purchaseCount: purchaseTotals[0]?.purchaseCount || 0,
      totalSalesAmount: Number((salesTotals[0]?.totalSalesAmount || 0).toFixed(2)),
      salesCount: salesTotals[0]?.salesCount || 0,
    },
    lowStockProducts,
    recentTransactions,
  };
}

async function getDashboardCharts({ months = 6 } = {}) {
  const monthCount = Math.min(12, Math.max(3, parseInt(months, 10) || 6));
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth() - (monthCount - 1), 1);

  const [monthlyPurchases, monthlySales, categoryDistribution] = await Promise.all([
    Purchase.aggregate([
      { $match: { status: 'RECEIVED', purchaseDate: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: '$purchaseDate' },
            month: { $month: '$purchaseDate' },
          },
          totalAmount: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'COMPLETED', saleDate: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: '$saleDate' },
            month: { $month: '$saleDate' },
          },
          totalAmount: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
    ]),
    Product.aggregate([
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'categoryInfo',
        },
      },
      { $unwind: '$categoryInfo' },
      {
        $group: {
          _id: '$categoryInfo._id',
          name: { $first: '$categoryInfo.name' },
          productCount: { $sum: 1 },
          totalStock: { $sum: '$stockQuantity' },
          inventoryValue: {
            $sum: { $multiply: ['$stockQuantity', '$costPrice'] },
          },
        },
      },
      { $sort: { totalStock: -1 } },
    ]),
  ]);

  const purchaseMap = new Map(
    monthlyPurchases.map((p) => [`${p._id.year}-${String(p._id.month).padStart(2, '0')}`, p])
  );
  const salesMap = new Map(
    monthlySales.map((s) => [`${s._id.year}-${String(s._id.month).padStart(2, '0')}`, s])
  );

  const monthlyActivity = [];
  for (let i = monthCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const purchase = purchaseMap.get(key);
    const sale = salesMap.get(key);

    monthlyActivity.push({
      monthKey: key,
      month: label,
      purchases: Number((purchase?.totalAmount || 0).toFixed(2)),
      sales: Number((sale?.totalAmount || 0).toFixed(2)),
      purchaseOrders: purchase?.orders || 0,
      salesOrders: sale?.orders || 0,
    });
  }

  return {
    monthlyActivity,
    categoryDistribution: categoryDistribution.map((c) => ({
      id: c._id,
      name: c.name,
      productCount: c.productCount,
      totalStock: c.totalStock,
      inventoryValue: Number((c.inventoryValue || 0).toFixed(2)),
    })),
  };
}

module.exports = {
  getDashboardSummary,
  getDashboardCharts,
};
